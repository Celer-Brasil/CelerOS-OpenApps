// Venturi: projecao em float na FPU e rasterizacao por faixas em RGB565.
#include "raster.h"
#include "platforms/celeros/celer_io.h"

namespace venturi {
using Point = Geometry::Point;
// Sem libm no blob. Reducao para [-pi/2,pi/2] e polinomio impar.
static float sine(float x) {
    constexpr float pi = 3.14159265f;
    x -= int(x / (2*pi)) * (2*pi);
    if (x > pi) x -= 2*pi;
    if (x < -pi) x += 2*pi;
    if (x > pi/2) x = pi - x;
    if (x < -pi/2) x = -pi - x;
    float t = x*x;
    return x * (1.f + t * (-0.16666667f + t * (0.00833333f +
               t * (-0.000198413f + t * 0.000002756f))));
}
static float cosine(float x) { return sine(x + 1.57079633f); }
static Point pt(float x, float y) { return {int(x), int(y)}; }

struct Vec { float x, y, z; };
// Vale pre-calculado: 64 fatias que se repetem, dois lados e cinco colunas
// da margem a encosta de tras. A cor de cada face sai uma vez da normal.
struct World {
    static constexpr int slices = 64, columns = 5;
    static constexpr float step = 48;
    enum Material { Rock, Grass, Snow, Wood, Wall, Roof, Pine, Stone, Cloud, Ring, Sail, Materials };
    static constexpr int fogs = 8, shades = 8;
    Vec point[slices][2][columns];
    uint8_t shade[slices][2][columns-1][2];
    uint8_t cover[slices][2][columns-1];
    uint16_t ramp[Materials][fogs][shades];
    bool ready;

    static uint16_t mix(uint16_t a, uint16_t b, int t, int n) {
        const int r = (a >> 11) + ((b >> 11) - (a >> 11)) * t / n;
        const int g = (a >> 5 & 63) + ((b >> 5 & 63) - (a >> 5 & 63)) * t / n;
        const int l = (a & 31) + ((b & 31) - (a & 31)) * t / n;
        return uint16_t(r << 11 | g << 5 | l);
    }
    static float root(float v) {
#ifdef __riscv
        asm("fsqrt.s %0, %1" : "=f"(v) : "f"(v));
        return v;
#else
        return __builtin_sqrtf(v);
#endif
    }
    // Sol baixo, a frente e a direita. Luz ambiente nas faces de costas.
    static int light(Vec a, Vec b, Vec c) {
        const Vec u{b.x-a.x,b.y-a.y,b.z-a.z}, v{c.x-a.x,c.y-a.y,c.z-a.z};
        Vec n{u.y*v.z-u.z*v.y,u.z*v.x-u.x*v.z,u.x*v.y-u.y*v.x};
        if (n.y < 0) n = {-n.x,-n.y,-n.z};
        const float size = root(n.x*n.x + n.y*n.y + n.z*n.z) + 0.001f;
        const float d = (n.x*0.62f + n.y*0.55f + n.z*0.56f) / size;
        return max(0,min(shades-1,int(1.5f + d*6.5f)));
    }
    void build() {
        static constexpr uint16_t tones[Materials][2] = {
            {0x28cd,0xc4d4},{0x1a08,0x7def},{0x8c9a,0xffff},{0x2905,0xa3a9},{0x72ed,0xffbb},{0x6063,0xfb49},
            {0x1186,0x4d4c},{0x39ac,0xce17},{0xb4b7,0xffbc},{0xc260,0xffcc},{0xad15,0xffff}
        };
        for (int m = 0; m < Materials; ++m) for (int f = 0; f < fogs; ++f) for (int i = 0; i < shades; ++i)
            ramp[m][f][i] = mix(mix(tones[m][0],tones[m][1],i,shades-1),0xcc55,f*(m == Cloud ? 0 : 5),48);
        static constexpr float along[] = {0,0.22f,0.55f,1,1.9f}, rise[] = {0,0.16f,0.55f,1,0.45f};
        for (int k = 0; k < slices; ++k) for (int s = 0; s < 2; ++s) {
            const float q = (k + s*21) * 0.09817477f; // 2pi/64: a costura fecha
            const float shore = 82 + 9*sine(q*5) + 4*sine(q*13);
            const float wide = 42 + 11*cosine(q*7) + 7*sine(q*17);
            const float high = 62 + 24*sine(q*6) + 17*cosine(q*11) + 10*sine(q*23);
            for (int c = 0; c < columns; ++c) {
                const float ridge = c && c < 4 ? 0.09f * sine(q*(19+c*8) + c) : 0;
                point[k][s][c] = {(s ? 1 : -1) * (shore + wide*(along[c]+ridge)), high*(rise[c]+ridge), 0};
            }
        }
        for (int k = 0; k < slices; ++k) for (int s = 0; s < 2; ++s) for (int c = 0; c < columns-1; ++c) {
            Vec a = point[k][s][c], b = point[k][s][c+1], d = point[(k+1)&63][s][c], e = point[(k+1)&63][s][c+1];
            d.z = e.z = step;
            shade[k][s][c][0] = uint8_t(light(a,b,d));
            shade[k][s][c][1] = uint8_t(light(b,e,d));
            const float top = (a.y+b.y+d.y+e.y)*0.25f;
            cover[k][s][c] = c == 0 ? Grass : c >= 2 && top > 68 ? Snow : Rock;
        }
        ready = true;
    }
};
static World world;

struct Scene {
    float distance, x, y, bank;
    int w, h, horizon;
    float lens, cameraX, cameraY;
    bool ppa;

    // Mundo para tela: X e Y em metros da cena, p = lente / profundidade.
    Point at(float px, float py, float p) const {
        return pt(w*0.5f + (px-cameraX)*p, horizon + (cameraY-py)*p);
    }
    // A neblina troca em profundidades diferentes para cada fatia. Assim a
    // mudanca de cor nao cai toda no mesmo quadro.
    static int fog(float z, int k) {
        return max(0,min(World::fogs-1,int((z + ((k*37)&63)) * (1.f/135)) - 1));
    }
    void background(Geometry& r) const {
        static constexpr uint16_t colors[] = {
            0x18ed,0x2190,0x3273,0x5336,0x83b7,0xbc38,0xe4b5,0xfd50,0xfe6e
        };
        for (int i = 0; i < 9; i++) {
            int t = i * horizon / 9;
            r.rect(0, t, w, (i + 1) * horizon / 9 - t, colors[i]);
        }
        int sun = int(w * 0.69f - cameraX * 0.5f);
        int sy = horizon - int(h * 0.16f), radius = int(h * 0.117f);
        r.disc(sun, sy, radius, 0xffb4);
        if (!ppa) r.rect(0, horizon, w, h - horizon, 0x1b54);
        for (int i = 1; i <= 4; i++) {
            int v = sy + i * radius / 5;
            r.rect(sun - radius, v, 2 * radius, i, colors[v * 9 / horizon]);
            r.rect(0, horizon + i * i * 3, w, i + 1, 0x24b8);
        }
        clouds(r);
        // Duas cadeias de montanhas com paralaxe propria.
        for (int layer = 0; layer < 2; ++layer) {
            const int cells = layer ? 22 : 16;
            const float u = w / float(cells-3), shift = cameraX * (layer ? 1.4f : 0.7f) + u*1.5f;
            auto peak = [&](int i) {
                return (layer ? 0.045f : 0.085f) + (layer ? 0.022f : 0.038f) * sine(i*(layer ? 5.3f : 7.8f))
                       + 0.014f * sine(i*3.1f);
            };
            static constexpr uint16_t tone[2][3] = {{0x93f5,0xab95,0x7b34},{0x6ad2,0x8353,0x5250}};
            const float base = horizon;
            for (int i = 0; i < cells; ++i) {
                const float a = i*u - shift, b = a+u, l = base - peak(i)*h, m = base - peak(i+1)*h;
                const float mid = a + u*0.55f, dip = base - (peak(i)+peak(i+1))*0.24f*h;
                r.tri(pt(a,l),pt(b,m),pt(mid,dip),tone[layer][1]);
                r.tri(pt(a,l),pt(mid,dip),pt(a,base),tone[layer][0]);
                r.tri(pt(b,m),pt(b,base),pt(mid,dip),tone[layer][2]);
                r.tri(pt(a,base),pt(mid,dip),pt(b,base),tone[layer][i&1 ? 0 : 2]);
                if (!layer) {
                    const float ice = (base-l)*0.28f;
                    r.tri(pt(a,l),pt(a,l+ice),pt(a+u*0.2f,l+(m-l)*0.2f+ice*0.6f),0xde9b);
                    r.tri(pt(a,l),pt(a-u*0.16f,l+ice*0.9f),pt(a,l+ice),0xb576);
                }
            }
        }
        for (int i = 0; i < 13; i++) {
            float k = i + distance * 0.013f;
            k -= int(k / 13) * 13;
            float len = 5 + k * 1.8f;
            r.rect(int(sun - len + sine(i * 13) * len), int(horizon + 2 + k*k*0.85f),
                   int(len * 2), 1 + int(k * 0.3f), 0x763a);
        }
    }
    // Nuvens facetadas quase paradas: muitos triangulos e pouca escrita.
    void clouds(Geometry& r) const {
        static constexpr int8_t rim[][2] = {{-30,0},{-22,-7},{-11,-9},{-3,-15},{9,-13},{17,-7},{30,0},{0,3}};
        const uint16_t* tone = world.ramp[World::Cloud][0];
        for (int i = 0; i < 7; ++i) {
            const float size = h * (0.0018f + 0.0011f * ((i*5)%4));
            const float cx = w * (0.07f + 0.145f*i) - cameraX*0.25f, cy = h * (0.055f + 0.052f*((i*3)%4));
            const Point core = pt(cx,cy - 3*size);
            for (int q = 0; q < 8; ++q) {
                const auto a = rim[q], b = rim[(q+1)&7];
                r.tri(core,pt(cx+a[0]*size,cy+a[1]*size),pt(cx+b[0]*size,cy+b[1]*size),tone[q < 6 ? 2+q : 1]);
            }
        }
    }
    // Piramide de duas faces voltadas para a camera, com o sol a direita.
    void spike(Geometry& r, float px, float py, float half, float tall, float p, const uint16_t* tone) const {
        const Point top = at(px,py+tall,p), left = at(px-half,py,p), right = at(px+half,py,p);
        const Point foot = {top.x + (right.x-top.x)/4, left.y + (right.x-left.x)/9};
        r.tri(top,left,foot,tone[1]);
        r.tri(top,foot,right,tone[6]);
    }
    void pine(Geometry& r, float px, float py, float size, float p, int mist) const {
        const uint16_t* tone = world.ramp[World::Pine][mist];
        const Point a = at(px-size*0.07f,py+size*0.3f,p), b = at(px+size*0.07f,py-1,p);
        r.quad(a,{b.x,a.y},b,{a.x,b.y},world.ramp[World::Wood][mist][2]);
        spike(r,px,py+size*0.18f,size*0.40f,size*0.55f,p,tone);
        spike(r,px,py+size*0.45f,size*0.31f,size*0.48f,p,tone);
        spike(r,px,py+size*0.72f,size*0.21f,size*0.42f,p,tone);
    }
    void house(Geometry& r, float px, float py, float p, int mist, int k) const {
        const uint16_t* wall = world.ramp[World::Wall][mist];
        const uint16_t* roof = world.ramp[World::Roof][mist];
        const float half = 6, tall = 7;
        const Point a = at(px-half,py+tall,p), b = at(px+half,py+tall,p), c = at(px+half,py-2,p), d = at(px-half,py-2,p);
        const Point e = at(px-half-5,py+tall+1,p*0.94f), f = at(px-half-5,py-2,p*0.94f);
        const Point peak = at(px,py+tall+7,p), back = at(px-5,py+tall+7,p*0.94f);
        r.quad(e,a,d,f,wall[2]);
        r.quad(a,b,c,d,wall[5]);
        r.tri(a,peak,b,wall[6]);
        r.quad(e,back,peak,a,roof[3]);
        r.tri(peak,b,at(px+half+1,py+tall-1,p),roof[6]);
        const uint16_t lamp = k & 4 ? 0xff2c : 0xfe49;
        for (int i = 0; i < 2; ++i) {
            const Point u = at(px-4+i*5,py+5,p), v = at(px-1.5f+i*5,py+2,p);
            r.quad(u,{v.x,u.y},v,{u.x,v.y},lamp);
        }
    }
    void boat(Geometry& r, float px, float p, int mist, int k) const {
        const uint16_t* hull = world.ramp[k & 2 ? World::Roof : World::Wood][mist];
        const uint16_t* sail = world.ramp[World::Sail][mist];
        const float sway = sine(distance*0.02f + k)*0.8f;
        r.quad(at(px-9,3,p),at(px+9,3.5f,p),at(px+6,0,p),at(px-6,0,p),hull[4]);
        r.tri(at(px+9,3.5f,p),at(px+4,3,p),at(px+6,0,p),hull[6]);
        r.quad(at(px-0.4f,17,p),at(px+0.4f,17,p),at(px+0.4f,3,p),at(px-0.4f,3,p),0x3126);
        r.tri(at(px-0.8f+sway,16,p),at(px-0.8f,4.5f,p),at(px-8,4.5f,p),sail[4]);
        r.tri(at(px+0.8f+sway,17,p),at(px+8,5,p),at(px+0.8f,5,p),sail[7]);
        r.tri(at(px+0.8f+sway,17,p),at(px+4,8,p),at(px+0.8f,5,p),sail[5]);
        r.rect(int(w*0.5f + (px-7-cameraX)*p),int(horizon+cameraY*p)+1,int(14*p),1+int(p*0.5f),0x5e19);
    }
    // Ponte em arco de margem a margem. A rota passa por baixo do tabuleiro.
    void bridge(Geometry& r, float z) const {
        if (z < 36 || z > 1040) return;
        const float p = lens/z, q = lens/(z+16);
        const uint16_t* tone = world.ramp[World::Stone][fog(z,0)];
        static constexpr int parts = 14;
        auto arch = [](int i) { const float t = (i*2.f/parts-1); return 58 - 44*t*t*t*t; };
        Point a{}, b{}, c{}, d{};
        for (int i = 0; i <= parts; ++i) {
            const float px = -92 + 184.f*i/parts, py = arch(i);
            const Point e = at(px,py,p), f = at(px,72,p), g = at(px,py,q), t = at(px,72,q);
            if (i) {
                r.quad(a,c,g,e,tone[1 + (i > parts/2)*2]);
                r.quad(a,b,f,e,tone[4 + (i&1)]);
                r.quad(b,d,t,f,tone[7]);
            }
            a = e; b = f; c = g; d = t;
            if (i < parts) {
                const Point u = at(px+4,78,p), v = at(px+7,72,p);
                r.quad(u,{v.x,u.y},v,{u.x,v.y},tone[6]);
            }
        }
        for (int s = -1; s <= 1; s += 2) {
            const Point u = at(s*92.f-7,86,p), v = at(s*92.f+7,-1,p), n = at(s*92.f+7,86,q);
            r.quad(u,{v.x,u.y},v,{u.x,v.y},tone[5]);
            r.quad(u,{n.x-(v.x-u.x),n.y},n,{v.x,u.y},tone[7]);
            spike(r,s*92.f,86,7,16,p,world.ramp[World::Roof][fog(z,0)]);
        }
    }
    void birds(Geometry& r) const {
        for (int i = 0; i < 9; ++i) {
            const float drift = distance*0.09f + i*37;
            const float px = w*(0.12f + 0.09f*i) + 26*sine(drift*0.021f), py = h*(0.10f + 0.021f*((i*5)%7));
            const float flap = sine(distance*0.10f + i*1.7f) * h*0.008f, span = h*(0.012f + 0.002f*(i%3));
            r.tri(pt(px,py),pt(px-span,py-flap),pt(px-span*0.4f,py+span*0.22f),0x18a8);
            r.tri(pt(px,py),pt(px+span,py-flap),pt(px+span*0.4f,py+span*0.22f),0x298b);
        }
    }
    // Anel com face, borda interna e contorno: 12 gomos em perspectiva.
    void ring(Geometry& r, int d, bool near) const {
        const float z = d - distance + 128;
        if (z < 36 || z > 1040) return;
        const float p = lens/z, q = lens/(z+5);
        const float cx = 41*sine(d*0.0047f), cy = 23 + 10*sine(d*0.0064f);
        const uint16_t* tone = world.ramp[near ? World::Ring : World::Sail][near ? 0 : 3];
        static constexpr int parts = 12;
        Point a{}, b{}, c{}, e{};
        for (int i = 0; i <= parts; i++) {
            const float angle = (i+0.5f)*(6.2831853f/parts), u = cosine(angle), v = sine(angle);
            const Point f = at(cx+23*u,cy+23*v,p), g = at(cx+20*u,cy+20*v,p);
            const Point m = at(cx+20*u,cy+20*v,q), n = at(cx+21.6f*u,cy+21.6f*v,p);
            if (i) {
                r.quad(b,g,m,c,tone[1 + (v < 0)*2]);
                r.quad(a,f,n,e,tone[i&1 ? 7 : 5]);
                r.quad(e,n,g,b,tone[i&1 ? 4 : 3]);
            }
            a = f; b = g; c = m; e = n;
        }
    }
    // Aneis e pontes cruzam o rio. Entram na ordem de profundidade do vale.
    static constexpr int gate = 384, span = 1152;
    void crossings(Geometry& r, float from, float to) const {
        const int next = (int(distance)/gate + 1)*gate;
        for (int d = next + 2*gate; d >= next - gate && d > 0; d -= gate) {
            const float z = d - distance + 128;
            if (z >= from && z < to) ring(r,d,d <= next);
        }
        for (int d = (int(distance)/span + 2)*span - gate/2; d >= int(distance) - 128; d -= span) {
            const float z = d - distance + 128;
            if (z >= from && z < to) bridge(r,z);
        }
    }
    // Fatias de from ate to, do fundo para a frente.
    static constexpr int depth = 22, middle = 10;
    void valley(Geometry& r, int from, int to) const {
        const int base = int(distance / World::step);
        const float phase = distance - base*World::step;
        Point old[2][World::columns]; // {} viraria memset, ausente no blob
        for (auto& side : old) for (auto& v : side) v = {0,0};
        float last = 1e9f;
        for (int i = from; i >= to; --i) {
            const int k = (base+i) & 63;
            const float z = i ? 48 + i*World::step - phase : 48;
            const float p = lens/z;
            if (i < from || i == depth) crossings(r,max(z,128.f),last);
            last = max(z,128.f);
            for (int s = 0; s < 2; ++s) {
                Point now[World::columns];
                for (int c = 0; c < World::columns; ++c) {
                    Vec v = world.point[k][s][c];
                    if (!i) {
                        const Vec& n = world.point[(k+1)&63][s][c];
                        const float t = phase / World::step;
                        v.x += t*(n.x-v.x);
                        v.y += t*(n.y-v.y);
                    }
                    now[c] = at(v.x,v.y,p);
                }
                if (i < from) for (int c = World::columns-1; c--;) {
                    const uint16_t* tone = world.ramp[world.cover[k][s][c]][fog(z,k)];
                    r.tri(now[c],now[c+1],old[s][c],tone[world.shade[k][s][c][0]]);
                    r.tri(now[c+1],old[s][c+1],old[s][c],tone[world.shade[k][s][c][1]]);
                }
                for (int c = 0; c < World::columns; ++c) old[s][c] = now[c];
                // A primeira fatia da metade da frente so inicia a malha.
                if (i && (i < from || i == depth)) scenery(r,s,k,z,p);
            }
            if (!i || i > 13 || (i == from && i < depth)) continue;
            for (int j = -2; j <= 2; j += 1 + (i > 6))
                r.rect(int(w/2 + (29*j + 8*sine(k*6.7f + j) - cameraX)*p),
                       int(horizon + cameraY*p), int(p * 8), 1 + int(p * 0.6f), 0x34d8);
        }
    }
    void scenery(Geometry& r, int s, int k, float z, float p) const {
        const int mist = fog(z,k), seed = k*7 + s*3;
        const float side = s ? 1 : -1;
        const auto& v = world.point[k][s];
        // Fora do quadro para o lado: nem projetar.
        if ((side*(v[0].x-cameraX) - 12)*p > w*0.5f) return;
        if (seed % 3) pine(r,v[2].x,v[2].y-1,13 + seed%5,p,mist);
        if (seed % 4 == 0) house(r,v[1].x + side*2,v[1].y,p,mist,k);
        else pine(r,v[1].x,v[1].y-1,14 + seed%6,p,mist);
        if (seed % 5 < 2) pine(r,v[0].x + side*5,1,11 + seed%4,p,mist);
        spike(r,v[0].x - side*(2 + seed%7),-0.5f,3.f + seed%3,3.f + seed%4,p,world.ramp[World::Stone][mist]);
        if (seed % 6 == 1) boat(r,side*67,p,mist,k);
    }
    void ship(Geometry& r) const {
        static constexpr int8_t vertices[][3] = {
            {0,10,30},{-6,0,-6},{6,0,-6},{0,5,-6},{0,-3,-8},
            {-25,1,-12},{25,1,-12},{-12,4,8},{12,4,8},
            {-16,1,-10},{16,1,-10},{-12,11,-12},{12,11,-12},
            {-9,0,-9},{9,0,-9},{-3,7,2},{3,7,2},{0,11,9},
            {0,9,17},{-5,0,-10},{5,0,-10},{0,1,-12}
        };
        static constexpr uint16_t faces[][4] = {
            {0,7,1,0xfb89},{0,2,8,0xfe07},{7,5,1,0xfa88},{8,2,6,0xfc24},
            {5,9,7,0xe7df},{6,8,10,0xff72},{9,13,11,0xfd05},{10,12,14,0xfa88},
            {11,13,7,0xfeab},{12,8,14,0xfac6},{1,3,0,0xff0b},{2,0,3,0xfd03},
            {1,4,3,0xb184},{2,3,4,0x8906},{3,15,17,0x157b},{3,17,16,0x1150},
            {15,18,17,0x475f},{16,17,18,0x2497},{1,19,21,0x31ac},{2,21,20,0x3190},
            {3,19,20,0x418c},{4,20,19,0x18a8}
        };
        Point v[22];
        float c = cosine(bank), s = sine(bank);
        for (int i = 0; i < 22; i++) {
            auto a = vertices[i];
            float p = lens / (128+a[2]);
            v[i] = pt(w/2 + (x-cameraX+c*a[0]+s*a[1])*p,
                      horizon + (cameraY-y-c*a[1]+s*a[0])*p);
        }
        for (auto& f : faces) r.tri(v[f[0]],v[f[1]],v[f[2]],f[3]);
        for (int i = 19; i <= 20; ++i) {
            int u = v[i].x, t = v[i].y, rad = int(lens/62);
            r.tri({u-rad,t},{u+rad,t},pt(u-s*12,t+rad*(3+sine(distance*0.3f))),0x475f);
            r.disc(u,t,rad+2,0x0864);
            r.disc(u,t,rad,0x475f);
            r.disc(u,t,rad*3/5,0xe7df);
        }
    }
    void paint(Geometry& r, bool front) const {
        r.begin(w,h);
        if (front) {
            valley(r,middle,0);
            ship(r);
            crossings(r,36,128);
        } else {
            background(r);
            birds(r);
            valley(r,depth,middle);
        }
        r.finish();
    }
};

// Listas no fim da scratch, depois do maior quadro intermediario do DMA2D.
constexpr size_t listOffset = 128 + 1024 * 464 * 2;

struct Band {
    const Geometry* lists; // fundo e frente
    Raster raster;
    bool simd;
    unsigned time = 0;
};
struct Build { const Scene* scene; Geometry* lists; };
static void buildBack(void* arg) {
    auto& b = *static_cast<Build*>(arg);
    b.scene->paint(b.lists[0],false);
}
static void paintBand(void* arg) {
    Band& b = *static_cast<Band*>(arg);
    const unsigned start = cycles();
    b.raster.vector = b.simd && hart() == 1;
    auto& r = b.raster;
    constexpr int strip = Geometry::strip;
    const int top = r.top, bottom = r.bottom;
    uint32_t closed[32];
    r.closed = closed;
    Raster::Palette palette;
    r.palette = &palette;
    for (int s = top / strip; s * strip < bottom; ++s) {
        r.top = max(top, s * strip);
        r.bottom = min(bottom, (s+1) * strip);
        if (r.rows) {
            r.begin();
            for (int y = r.top; y < r.bottom; y++) r.begin(y);
            for (auto& bits : closed) bits = 0;
            for (int half = 2; half--;) {
                const auto& g = b.lists[half];
                r.drawFront(g.prims,g.refs + g.first[s],g.first[s+1] - g.first[s]);
            }
            for (int y = r.top; y < r.bottom; y++) r.flush(y);
        } else for (int half = 0; half < 2; ++half) {
            const auto& g = b.lists[half];
            for (unsigned i = g.first[s]; i < g.first[s+1]; ++i) r.draw(g.prims[g.refs[i] >> 16]);
        }
    }
    b.time = cycles() - start;
}
} // namespace venturi

// a0 = distancia Q4; a1 = X Q4, Y Q4, inclinacao Q7 e perfil de video.
// CIO1 nos primeiros 128 bytes. Perfil DMA usa o resto da scratch de 1 MiB.
extern "C" uint32_t core_frame(void* scratch, int32_t distance, CelerScreen* screen) {
    using namespace venturi;
    if (!scratch || !screen || !screen->px || screen->stride < screen->w ||
        distance < 0 || !((screen->w == 1024 && screen->h == 464) ||
        (screen->w == 704 && screen->h == 396) ||
        (screen->w == 512 && screen->h == 288))) return 0;
    const unsigned start = cycles();
    unsigned arg = screen->arg, profile = arg >> 29;
    const int w = screen->w, h = screen->h, horizon = h * 39 / 100;
    float x = (arg & 2047) / 16.f - 64, y = ((arg >> 11) & 1023) / 16.f;
    Scene scene{distance / 16.f, x, y, ((arg >> 21) & 255) / 128.f - 1,
                w, h, horizon, w * 0.70f, x * 0.47f, 41 + (y-20) * 0.30f, false};
    auto* io = static_cast<CelerIO*>(scratch);
    auto* video = celer_video(screen);
    unsigned caps = video && video->submit ? video->caps : 0;
    if (profile == 1 && (caps & CELER_VIDEO_FILL)) {
        CelerVideoOp op{CELER_VIDEO_FILL, 0, uint16_t(horizon), uint16_t(w),
                        uint16_t(h-horizon), 0, 0, 0, 0, swap565(0x1b54)};
        scene.ppa = video->submit(video->ctx, &op);
    }
    const bool dma = profile == 2 && (caps & CELER_VIDEO_COPY);
    CelerScreen target = *screen;
    if (dma) {
        target.px = reinterpret_cast<uint16_t*>(static_cast<uint8_t*>(scratch) + 128);
        target.stride = w;
    }
    // 0 = direto, 1 = PPA, 2 = DMA2D, 3 = escalar em um nucleo,
    // 4 = dois nucleos escalares (isola o efeito do SIMD).
    // O corte segue o tempo de cada nucleo no quadro anterior. O historico
    // de trechos e por linha, entao a faixa pode mudar de dono.
    static unsigned balanced;
    static int split;
    const unsigned key = h * 16 + profile * 2 + scene.ppa + 1;
    if (key != balanced) {
        balanced = key;
        split = h * (scene.ppa ? 30 : 45) / 100;
    }
    static_assert(listOffset + 2*sizeof(Geometry) <= 1152 * 1024);
    auto* lists = reinterpret_cast<Geometry*>(static_cast<uint8_t*>(scratch) + listOffset);
    // Projecao tambem em dois nucleos: o fundo de um lado, a frente do outro.
    if (!world.ready) world.build();
    const bool pair = profile != 3 && io->magic == CELER_IO_V1 && io->size >= sizeof(CelerIO)
        && io->forkFrame && io->joinFrame;
    Build build{&scene,lists};
    const bool ahead = pair && io->forkFrame(io->ctx,buildBack,&build);
    scene.paint(lists[1],true);
    if (ahead) io->joinFrame(io->ctx);
    else buildBack(&build);
    Band upper{lists,{&target,0,split,false},profile < 3};
    Band lower{lists,{&target,split,h,false},profile < 3};
    // Um historico para cada buffer do painel, que alternam a cada quadro.
    // Cada buffer contem a imagem de duas apresentacoes atras. Nunca
    // guardamos o ponteiro de tela. DMA2D reutiliza a mesma scratch.
    static unsigned slot, valid;
    const bool track = profile == 0 && (screen->flags & CELER_SCREEN_SWAP);
    const bool reuse = track && valid == 2 && (screen->flags & CELER_SCREEN_RETAINED);
    if (profile <= 1) {
        static_assert(128 + 2 * 464 * sizeof(Raster::Row) + 2 * Geometry::strip * sizeof(Raster::Work) <= listOffset);
        auto* rows = reinterpret_cast<Raster::Row*>(static_cast<uint8_t*>(scratch) + 128);
        upper.raster.rows = lower.raster.rows = rows + slot*464;
        auto* work = reinterpret_cast<Raster::Work*>(rows + 2*464);
        upper.raster.work = work;
        lower.raster.work = work + Geometry::strip;
        slot ^= 1;
        upper.raster.retained = lower.raster.retained = reuse;
    }
    valid = track ? min(valid+1, 2) : 0;
    Band* worker = hart() == 1 ? &upper : &lower;
    Band* owner = worker == &upper ? &lower : &upper;
    const bool dual = pair && io->forkFrame(io->ctx,paintBand,worker);
    if (!dual) { owner->raster.top = 0; owner->raster.bottom = h; }
    paintBand(owner);
    if (dual) {
        io->joinFrame(io->ctx);
        // Metade do desvio por quadro: acompanha a cena sem oscilar.
        const int gap = int(upper.time - lower.time), sum = int(upper.time + lower.time);
        split = max(h / 8, min(h * 7 / 8, split - gap / max(sum / h, 1) / 4));
    }
    bool copied = false;
    if (dma) {
        CelerVideoOp op{CELER_VIDEO_COPY,0,0,uint16_t(w),uint16_t(h),128,
                        uint16_t(w),uint16_t(w),uint16_t(h),0};
        copied = video->submit(video->ctx,&op);
        if (copied) celer_video_rows(screen,0,0);
        else for (int row = 0; row < h; ++row)
            for (int i = 0; i < w; ++i)
                screen->px[row * screen->stride + i] = target.px[row * w + i];
    }
    // 0-10 triangulos visiveis, 11-14 caminhos, 15-28 tempo de desenho em
    // passos de 2 us a 320 MHz (sem a espera pela troca), 29 SIMD, 30 delta,
    // 31 SWP1.
    const unsigned time = (cycles() - start) / 640;
    const unsigned work = time < 0x3fff ? time : 0x3fff;
    const bool vectors = upper.raster.vectors + lower.raster.vectors;
    return (lists[0].triangles + lists[1].triangles) | (unsigned(dual) << 11) | (unsigned(scene.ppa) << 12)
        | (unsigned(copied) << 13) | ((screen->flags & 1u) << 14) | (work << 15)
        | (unsigned(vectors) << 29) | (unsigned(reuse) << 30)
        | ((screen->flags & CELER_SCREEN_SWAP) ? 0x80000000u : 0u);
}
