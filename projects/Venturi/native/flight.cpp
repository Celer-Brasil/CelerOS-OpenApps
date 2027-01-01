// Venturi: cena procedural para o renderizador ordenado do C3D.
#if !__has_include("ordered.h") || !__has_include("core/water.h")
#error "Venturi requer C3D com ordered.h e core/water.h. Defina C3D_DIR para o checkout atualizado."
#endif
#include "ordered.h"
#include "core/water.h"

namespace venturi {
using namespace c3d::ordered;
using c3d::Vec;
namespace water = c3d::water;
using Flight = Renderer<1024,464>;
static_assert(Flight::bytes <= 1152*1024);
static Flight renderer;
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
    static constexpr int ribs = 16, bands = 18;
    uint16_t fabric[3][bands][ribs][2];
    static constexpr int layers = 12, lobes = 13;
    template<int Rows, int Cells>
    struct Surface {
        int edge[Rows+1];
        Geometry::PreparedRibbon<Cells+1> strip[Rows];
        void prepare() { for (auto& band : strip) band.prepare(); }
        void draw(Geometry& r, int cx, int cy) const {
            for (int j = 0; j < Rows; ++j)
                r.ribbonRef(cy+edge[j],cy+edge[j+1],strip[j],cx);
        }
        void vertex(int i, int j, int x) {
            if (j) strip[j-1].row[i].lower = int16_t(x);
            if (j < Rows) strip[j].row[i].upper = int16_t(x);
        }
    };
    Surface<layers,lobes> cloud[4];
    Surface<30,30> sun;
    Surface<12,10> jet;
    static constexpr int waves = 55, channels = 26;
    Surface<waves,channels> river;
    int8_t ripple[4096];
    uint16_t foam[256];
    static constexpr int depths = 20;
    uint16_t lake[depths];
    static constexpr int segments = 18;
    float hoop[segments+1][2], ridge[2][23];
    int surfaceHeight;
    bool ready;

    static uint16_t mix(uint16_t a, uint16_t b, int t, int n) {
        const int r = (a >> 11) + ((b >> 11) - (a >> 11)) * t / n;
        const int g = (a >> 5 & 63) + ((b >> 5 & 63) - (a >> 5 & 63)) * t / n;
        const int l = (a & 31) + ((b & 31) - (a & 31)) * t / n;
        return uint16_t(r << 11 | g << 5 | l);
    }
    // Espaco do C3D: +Y avanca no vale e +Z aponta para o ceu.
    static Vec sunRay() { return c3d::unit({-0.27f,-1.f,-0.18f}); }
    static int light(Vec a, Vec b, Vec c) {
        const Vec t = c3d::cross(b-a,c-a);
        Vec n = c3d::unit({t.x,t.z,t.y});
        if (n.z < 0) n = n * -1.f;
        const float sky = 0.75f + n.z*0.25f;
        const float diffuse = c3d::max(0.f,-c3d::dot(n,sunRay()));
        return min(shades-1,int(8*c3d::root(0.08f*sky + 1.16f*diffuse)));
    }
    // Quatro tamanhos aparentes. Modelar o contorno e iluminar os gomos
    // somente na troca de resolucao. A camera desloca as faixas no voo.
    void buildSurfaces(int w, int h) {
        static constexpr int left[]  = {-8,-14,-17,-19,-20,-33,-39,-41,-53,-60,-56,-43,-17};
        static constexpr int right[] = {10,18,23,26,37,43,45,47,54,60,53,33,12};
        const auto* tone = ramp[Cloud][0];
        for (int k = 0; k < 4; ++k) {
            auto& m = cloud[k];
            const int height = h*(52+k*13)/1000;
            const int width = h*(137+k*54)/1000;
            for (int j = 0; j <= layers; ++j) {
                m.edge[j] = (j-9)*height/layers;
                for (int i = 0; i <= lobes; ++i) {
                    const int u = left[j]*lobes + i*(right[j]-left[j]);
                    const int x = width*u/(120*lobes);
                    m.vertex(i,j,x);
                    if (j == layers) continue;
                    auto& c = m.strip[j].row[i];
                    // Tres volumes arredondados, luz quente a direita e base lilas.
                    const int crown = j < 5 ? 0 : j < 8 ? 4 : 7;
                    const int lobe = j < 5 ? i : j < 8 ? (i+1)%7*2 : i%5*3;
                    const int shade = 4 + lobe/3 - (j-crown) - (j > 8 ? 2 : 0);
                    c.a = tone[min(7,max(0,shade))];
                    c.b = tone[min(7,max(0,shade-1))];
                }
            }
        }
        buildDisc(sun,int(h*0.117f),false);
        buildDisc(jet,int(w*0.70f/62)+2,true);
        buildRiver(river,w,h);
        for (auto& m : cloud) m.prepare();
        jet.prepare();
        sun.prepare();
        river.prepare();
        surfaceHeight = h;
    }
    template<int waves, int channels>
    void buildRiver(Surface<waves,channels>& river, int w, int h,
                    float spread = 0.42f, float reach = 0.038f) {
        // O mesmo shader do z-buffer, amostrado por painel no plano da agua.
        const Vec ray = sunRay();
        // Reflexos no rio. O leque se abre em direcao a camera e as
        // faixas ficam mais largas e espacadas perto da nave.
        for (int j = 0; j <= waves; ++j) {
            const float t = j/float(waves);
            river.edge[j] = int(h*0.069f) + j + int(t*t*h*reach);
            const float span = w*(0.22f + t*spread);
            for (int i = 0; i <= channels; ++i) {
                const int seed = (i*137+j*53+i*j*31)&255;
                const float jitter = i && i<channels ? (seed-128)*0.0025f : 0;
                const float x = span*((i+jitter)/channels-0.5f);
                river.vertex(i,j,int(x));
                if (j == waves || i == channels) continue;
                auto& c = river.strip[j].row[i];
                const int y = river.edge[j];
                const float zoom = 1.0f/y;
                Vec pos{(x+span/(2*channels))*zoom, w*0.70f*zoom, 0};
                const auto wave = water::displace(pos,0,0.019f,3.2f);
                const Vec eye = c3d::unit(Vec{0,0,1}-pos);
                const int reflect = int(water::reflected(eye,wave));
                const int shine = int(water::specular(eye,wave.normal,ray));
                const int intensity = c3d::clamp(reflect+shine+14,0,220);
                const int edge = min(4,min(min(i,channels-1-i),min(j,(waves-1-j)/2)));
                const uint16_t base = lake[y*depths/(h-h*39/100)];
                c.a = mix(base,foam[intensity],edge,6);
                c.b = mix(base,foam[max(0,intensity-17)],edge,6);
            }
        }
    }
    // A luz do sol esfria no topo. O bocal tem aro metalico e nucleo branco.
    template<int Rows, int Cells>
    void buildDisc(Surface<Rows,Cells>& m, int radius, bool nozzle) {
        for (int j = 0; j <= Rows; ++j) {
            const int y = (2*j-Rows)*radius/Rows;
            m.edge[j] = y;
            const float span = c3d::root(float(radius*radius-y*y));
            for (int i = 0; i <= Cells; ++i) {
                const int x = int(span*(2*i-Cells)/Cells);
                m.vertex(i,j,x);
                if (j == Rows || i == Cells) continue;
                auto& c = m.strip[j].row[i];
                // Amostrar a luz no baricentro de cada face. As cores
                // proximas se juntam naturalmente depois da quantizacao.
                auto color = [&](int du, int dv) -> uint16_t {
                    const float u = (6*i+du)/float(3*Cells)-1;
                    const float v = (6*j+dv)/float(3*Rows)-1;
                    const float d = u*u*(1-v*v)+v*v;
                    if (nozzle) {
                        static constexpr uint16_t glow[] = {0xffff,0xbfff,0x475f,0x061d,0x21cc,0x0864};
                        return glow[min(5,int(d*6))];
                    }
                    return mix(0xfffc,0xfb25,int(15+v*16+d*16),48);
                };
                c.a = color(2,2);
                c.b = color(4,4);
            }
        }
    }
    void build() {
        for (int i = 0; i <= segments; ++i) {
            const float a = (i+0.5f)*(6.2831853f/segments);
            hoop[i][0] = cosine(a); hoop[i][1] = sine(a);
        }
        for (int l = 0; l < 2; ++l) for (int i = 0; i <= 22; ++i)
            ridge[l][i] = (l ? 0.045f : 0.085f) + (l ? 0.022f : 0.038f) * sine(i*(l ? 5.3f : 7.8f))
                       + 0.014f * sine(i*3.1f);
        water::initRipples(ripple);
        water::palette(foam,0x0b235e,0x18b5c5,0xffb15a);
        for (int j = 0; j < depths; ++j) {
            const int t = depths-1-j;
            lake[j] = foam[12 + t*133/(depths-1)];
        }
        static constexpr uint16_t tones[Materials][2] = {
            {0x212c,0xf4ef},{0x09ea,0xbdcd},{0x7435,0xffbc},{0x2905,0xa3a9},{0x72ed,0xffbb},{0x6063,0xfb49},
            {0x0949,0x856b},{0x39ac,0xff17},{0x9bd7,0xffda},{0xc260,0xffcc},{0xad15,0xffff}
        };
        for (int m = 0; m < Materials; ++m) for (int f = 0; f < fogs; ++f) for (int i = 0; i < shades; ++i)
            ramp[m][f][i] = mix(mix(tones[m][0],tones[m][1],i,shades-1),0xc495,f*(m == Cloud ? 0 : 5),52);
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
        // Gomos e faixa em losangos. Luz pela curvatura, com o sol a direita.
        static constexpr uint16_t silk[][3] = {
            {0xf983,0xfc66,0xff74},{0x05b8,0x0539,0xffb4},{0xaa3a,0xf370,0xfeb2}};
        for (int n = 0; n < 3; ++n) for (int j = 0; j < bands; ++j)
            for (int i = 0; i < ribs; ++i) for (int t = 0; t < 2; ++t) {
                const int zig = (i&3) < 2 ? (i&1) : 1-(i&1);
                int color = ((i/2+n)&1);
                if (j == 3 || j == 14 || (j>=7 && j<=10 && (j+zig+t)%4 < 2)) color = 2;
                uint16_t base = silk[n][color];
                const int shadow = min(13, (15-i)/2 + max(0,j-9)/2 + (i&1) + t);
                fabric[n][j][i][t] = mix(base,0x192d,shadow,16);
            }
        ready = true;
    }
};
static World world{};

struct Scene : Camera {
    float distance, x, y, bank;
    bool ppa;

    // A neblina troca em profundidades diferentes para cada fatia. Assim a
    // mudanca de cor nao cai toda no mesmo quadro.
    static int fog(float z, int k) {
        return max(0,min(World::fogs-1,int((z + ((k*37)&63)) * (1.f/135)) - 1));
    }
    // A distancia chega em Q4. O deslocamento inteiro preserva a fase
    // periodica mesmo em voos de varias horas.
    uint32_t flow() const { return uint32_t(distance*16.f)<<8; }
    template<class River, class Sun, class Clouds>
    void background(Geometry& r, const River& river, const Sun& disc, const Clouds& sky) const {
        static constexpr uint16_t colors[] = {
            0x18ed,0x2992,0x3a75,0x6af6,0x9b77,0xc3f6,0xec73,0xfd50,0xfe6e
        };
        for (int i = 0; i < 9; i++) {
            int t = i * horizon / 9;
            r.rect(0, t, w, (i + 1) * horizon / 9 - t, colors[i]);
        }
        int sun = int(w * 0.69f - cameraX * 0.5f);
        int sy = horizon - int(h * 0.16f), radius = int(h * 0.117f);
        r.disc(sun,sy,radius*5/4,0xdbf1);
        r.disc(sun,sy,radius*9/8,0xfd50);
        disc.draw(r,sun,sy);
        for (int i = 0; i < World::depths - int(ppa); ++i) {
            const int a = horizon + (h-horizon)*i/World::depths;
            const int b = horizon + (h-horizon)*(i+1)/World::depths;
            r.rect(0,a,w,b-a,world.lake[i]);
        }
        for (int i = 1; i <= 4; i++) {
            int v = sy + i * radius / 5;
            r.rect(sun - radius, v, 2 * radius, i, colors[v * 9 / horizon]);
        }
        river.draw(r,w/2-int(cameraX*0.5f),horizon);
        sunlight(r,sun);
        clouds(r,sky);
        for (int i = 0; i < 3; ++i) balloon(r,i);
        // Duas cadeias de montanhas com paralaxe propria.
        for (int layer = 0; layer < 2; ++layer) {
            const int cells = layer ? 22 : 16;
            const float u = w / float(cells-3), shift = cameraX * (layer ? 1.4f : 0.7f) + u*1.5f;
            const float* peak = world.ridge[layer];
            static constexpr uint16_t tone[2][3] = {{0x93f5,0xab95,0x7b34},{0x6ad2,0x8353,0x5250}};
            const float base = horizon;
            for (int i = 0; i < cells; ++i) {
                const float a = i*u - shift, b = a+u, l = base - peak[i]*h, m = base - peak[i+1]*h;
                const float mid = a + u*0.55f, dip = base - (peak[i]+peak[i+1])*0.24f*h;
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
    }
    // Cristas sobre o caminho do sol. O mesmo instante de voo reproduz
    // o mesmo reflexo na pausa e em todos os perfis.
    void sunlight(Geometry& r, int sun) const {
        const uint32_t phase = flow();
        const float time = float((phase>>12)&4095)*(1.f/128);
        const Vec ray = World::sunRay();
        for (int i = 0; i < 33; ++i) {
            const uint32_t uv = i*0x31432u;
            const int offset = water::ripple(world.ripple,uv,i*0x53210u,phase);
            Vec pos{0.27f*i, i*0.34f, 0};
            const auto wave = water::displace(pos,time,0.058f,1.12f);
            const int drift = int(160*wave.normal.x) + offset/2;
            const int row = horizon + h*(42 + i*10 + i*i/4)/1000 + int(pos.z*42);
            const int cx = sun + drift*(i+14)/40;
            const Vec eye = c3d::unit({float(w/2-cx),-lens,float(row-horizon)});
            const int spark = int(water::specular(eye,wave.normal,ray));
            const int length = 4 + (i+3)*(42+spark/3)/80;
            const int hot = c3d::clamp(185+spark/4-i/3+offset/4,135,222);
            const int thick = 2 + i/13;
            r.tri({cx-length,row},{cx+length,row},{cx+drift/4,row+thick},world.foam[hot]);
            if (spark > 42) r.rect(cx-length/2,row+thick,length,1,world.foam[hot-16]);
        }
    }
    // Aerostatos no vale distante. As secoes horizontais vao para a
    // malha de faixas do C3D. Cada painel tem duas faces iluminadas.
    void balloon(Geometry& r, int id) const {
        static constexpr int profile[] = {7,16,21,24,26,27,28,28,28,27,26,24,21,18,15,12,9,7,6};
        static_assert(sizeof(profile)/sizeof(*profile) == World::bands+1);
        static constexpr float centers[] = {-173,288,-12};
        const float phase = distance*0.0018f + id*2.3f;
        // Secoes voltadas para a camera em planos de profundidade diferentes.
        const float z = 568 + id*122 - 22*sine(phase);
        const float p = lens/z;
        const auto center = at(centers[id]+24*sine(phase),
                               133+8*id+5*cosine(phase*1.7f),p);
        const float cx = center.x, cy = center.y, size = 1.06f*p;
        Geometry::Column row[World::ribs+1];
        int top = int(cy-36*size);
        for (int j = 0; j < World::bands; ++j) {
            const int bottom = int(cy+(4*j-32)*size);
            for (int i = 0; i <= World::ribs; ++i) {
                const float u = size * ((i-8)*0.125f);
                row[i].upper = j ? row[i].lower : int16_t(cx+u*profile[0]);
                row[i].lower = int16_t(cx+u*profile[j+1]);
                const auto* colors = world.fabric[id][j][i == World::ribs ? 0 : i];
                row[i].a = colors[0]; row[i].b = colors[1];
            }
            r.ribbon(top,bottom,row);
            top = bottom;
        }
        const int x0 = int(cx-5*size), x1 = int(cx+5*size), y0 = top+int(6*size);
        r.rect(x0,top,1,y0-top,0x2905);
        r.rect(x1-1,top,1,y0-top,0x2905);
        r.rect(x0,y0,x1-x0,int(7*size),0x6248);
        r.rect(x0,y0,x1-x0,max(1,int(2*size)),0xfe48);
        r.tri({x0,top},{x1,top},pt(cx,top+5*size),0xff92);
    }
    template<class Clouds>
    void clouds(Geometry& r, const Clouds& sky) const {
        for (int i = 0; i < 7; ++i) {
            const int k = i%4;
            const auto& m = sky[k];
            const int cx = int(w*(0.07f + 0.145f*i) - cameraX*(0.18f + 0.07f*k));
            const int cy = int(h*(0.062f + 0.048f*((i*3)%4)));
            m.draw(r,cx,cy);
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
        const Point foot = at(px,0,p);
        // Reflexo local das velas sobre o plano z=0. Recortes horizontais
        // seguem o campo de ondas sem uma segunda passagem pela cena inteira.
        if (p > 1.0f && foot.y < h) {
            const int level = min(World::depths-1,max(0,(foot.y-horizon)*World::depths/(h-horizon)));
            const uint16_t tint = World::mix(world.lake[level],sail[6],1,3);
            const int dx = int(water::ripple(world.ripple,k*0x10000u,0,flow())*p*0.034f);
            const Point tip = at(px+sway,-16,p);
            r.tri(at(px-8,-4,p),at(px+8,-4,p),{tip.x+dx,tip.y},tint);
            for (int j = 0; j < 3; ++j)
                r.rect(foot.x+dx/2-int((8-j)*p),foot.y+int((6+j*3)*p),
                       int((16-2*j)*p),max(1,int(0.5f*p)),world.lake[level]);
        }
        const int shadow = int(10*p);
        r.tri({foot.x-shadow,foot.y},{foot.x+shadow,foot.y},
              {foot.x-shadow/2,foot.y+int(3*p)},0x122f);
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
    // Anel com face, borda interna e contorno: 18 gomos em perspectiva.
    void ring(Geometry& r, int d, bool near) const {
        const float z = d - distance + 128;
        if (z < 36 || z > 1040) return;
        const float p = lens/z, q = lens/(z+5);
        const float cx = 41*sine(d*0.0047f), cy = 23 + 10*sine(d*0.0064f);
        const uint16_t* tone = world.ramp[near ? World::Ring : World::Sail][near ? 0 : 3];
        static constexpr int parts = World::segments;
        // Reflexo quebrado do proximo arco. Recortar as secoes submersas
        // antes de espelhar e manter a cor do alvo mais forte que a da agua.
        if (near && z >= 128 && z < 512) {
            const int row = at(cx,0,p).y;
            const int level = c3d::clamp((row-horizon)*World::depths/(h-horizon),0,World::depths-1);
            const auto tint = World::mix(world.lake[level],tone[6],1,3);
            const uint32_t phase = flow();
            for (int i=0; i<parts; ++i) {
                const float y0 = cy+21*world.hoop[i][1], y1 = cy+21*world.hoop[i+1][1];
                if (min(y0,y1)<0) continue;
                const float wave = water::ripple(world.ripple,i*0x35000u,0,phase)*.042f;
                const Point a = at(cx+21*world.hoop[i][0]+wave,-y0,p);
                const Point b = at(cx+21*world.hoop[i+1][0]+wave,-y1,p);
                const Point c = at(cx+23*world.hoop[i][0]+wave,-y0-1,p);
                r.tri(a,b,c,tint);
            }
        }
        Point a{}, b{}, c{}, e{};
        for (int i = 0; i <= parts; i++) {
            const float u = world.hoop[i][0], v = world.hoop[i][1];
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
    static constexpr int depth = 22, middle = 13;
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
            const uint32_t flowPhase = flow();
            for (int j = -2; j <= 2; j += 1 + (i > 6)) {
                const int glint = water::ripple(world.ripple,uint32_t(j)*0x68000u,k*0x30000u,flowPhase);
                const int u = int(w/2 + (29*j + 8*sine(k*6.7f + j) - cameraX)*p);
                const int v = int(horizon + (cameraY+glint*0.055f+((k+j*7)&7)-3)*p);
                const int len = max(1,int(p*(7+glint*0.052f)));
                const int shade = c3d::clamp(97+3*i+glint/2,24,160);
                if (i < 7) {
                    // A crista recebe luz do ceu. O flanco projeta uma sombra curta.
                    const int rise = max(2,int(p));
                    const Point a{u-len,v}, b{u+len,v}, c{u+glint/5,v-rise};
                    const int level = min(World::depths-1,max(0,(v-horizon)*World::depths/(h-horizon)));
                    r.tri(a,c,b,World::mix(world.lake[level],world.foam[shade],1,2));
                    r.tri(a,b,{u-len/2,v+rise},World::mix(world.lake[level],0x092a,1,3));
                    r.rect(u-len/2,v,len,1,world.foam[shade]);
                } else r.rect(u,v,len,1,world.foam[shade]);
            }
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
    // Projeta no rio apenas enquanto a nave esta baixa. A asa do lado
    // da curva desce primeiro. A sombra e a espuma ficam atras da nave.
    void wash(Geometry& r) const {
        if (y >= 26) return;
        const int strength = c3d::clamp(int(26-y),1,20);
        const float roll = sine(bank);
        const float span = 23.f*cosine(bank);
        const auto surface = [&](float lateral, float depth) {
            return at(x+lateral,0,lens/depth);
        };
        const int line = surface(0,128).y;
        if (line >= h+int(lens*.07f)) return;
        const int level = c3d::clamp((line-horizon)*World::depths/(h-horizon),0,World::depths-1);
        const uint16_t base = world.lake[level];
        const uint16_t shade = World::mix(base,0x0027,strength,32);
        const Point nose = surface(0,157), tail = surface(0,113);
        const uint32_t phase = flow();
        for (int side = -1; side <= 1; side += 2) {
            const float limit = 68.f-side*x;
            const Point tip = surface(side*min(span,limit),116);
            const Point root = surface(side*min(7.f,limit),122);
            r.tri(nose,tip,root,shade);
            r.tri(nose,root,tail,shade);
            for (int j=0; j<4; ++j) {
                const int n = water::ripple(world.ripple,j*0x58000u,uint32_t(side)*0x77000u,phase);
                const Point fleck = surface(side*min(1.f+j*3.f+n*.042f,limit),144-j*8+n*.07f);
                r.rect(fleck.x,fleck.y,max(2,int(lens*.018f)),1,base);
            }
            const float height = y-9*side*roll;
            if (height >= 19) continue;
            const int power = c3d::clamp(int(19-height),1,14);
            const float spread = .28f+.018f*power;
            Point edge = surface(5*side,127);
            for (int j=1; j<=9 && edge.y<h; ++j) {
                const int n = water::ripple(world.ripple,uint32_t(side)*0x92000u,j*0x46000u,phase);
                const float reach = min(limit,5+j*6*spread+n*.021f);
                const Point next = surface(side*reach,127-6*j);
                const int width = max(1,int(lens*(.0011f*power+.00018f*(40+n))));
                const int tone = c3d::clamp(132+2*power+n/2-j*2,90,161);
                const uint16_t color = World::mix(base,world.foam[tone],power*(13-j),168);
                r.tri(edge,next,{next.x-side*width,next.y},color);
                const Point crest{next.x-side*max(1,width/3),next.y};
                r.tri(edge,next,crest,World::mix(color,0xdfff,power,22));
                if (n>0) r.rect(edge.x+side*width,edge.y,width,1,color);
                edge = next;
            }
        }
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
        const c3d::Mat model{{c,0,-s},{s,0,c},{0,1,0},{x,128,y}};
        r.mesh(*this,model,vertices,faces,v);
        // O brilho do vidro se desloca com a rolagem da nave.
        const Vec eye = c3d::unit({cameraX-x,-128,cameraY-y});
        const Vec ray = World::sunRay();
        for (int side = 0; side < 2; ++side) {
            const Vec normal = c3d::turn(model,c3d::unit({side ? 0.4f : -0.4f,1,-0.08f}));
            const int glint = int(water::specular(eye,normal,ray));
            if (glint > 4)
                r.tri(v[15+side],v[18],v[17],World::mix(faces[16+side][3],0xfffa,glint,130));
        }
        for (int i = 19; i <= 20; ++i) {
            int u = v[i].x, t = v[i].y, rad = int(lens/62);
            r.tri({u-rad,t},{u+rad,t},pt(u-s*12,t+rad*(3+sine(distance*0.3f))),0x475f);
            world.jet.draw(r,u,t);
        }
    }
    void paint(Geometry& r, bool front) const {
        r.begin(w,h);
        if (front) {
            valley(r,middle,0);
            wash(r);
            ship(r);
            crossings(r,36,128);
        } else {
            background(r,world.river,world.sun,world.cloud);
            birds(r);
            valley(r,depth,middle);
        }
        r.finish();
    }
};

} // namespace venturi

// a0 = distancia Q4; a1 = X Q4, Y Q4, inclinacao Q7 e perfil de video.
// CIO1 nos primeiros 128 bytes. O C3D organiza os 1152 KiB reservados.
extern "C" uint32_t core_frame(void* scratch, int32_t distance, CelerScreen* screen) {
    using namespace venturi;
    if (!scratch || !screen || !screen->px || screen->stride < screen->w ||
        distance < 0 || !((screen->w == 1024 && screen->h == 464) ||
        (screen->w == 704 && screen->h == 396) ||
        (screen->w == 512 && screen->h == 288))) return 0;
    const unsigned arg = screen->arg, profile = arg >> 29;
    const int w = screen->w, h = screen->h;
    const float x = (arg & 2047) / 16.f - 64, y = ((arg >> 11) & 1023) / 16.f;
    Scene scene{{w,h,h*39/100,w*0.70f,x*0.47f,41+(y-20)*0.30f},
                distance/16.f,x,y,((arg >> 21) & 255)/128.f-1,false};
    if (!world.ready) world.build();
    if (world.surfaceHeight != h) world.buildSurfaces(w,h);
    const auto stats = renderer.render(scratch,screen,scene,profile,scene.horizon,world.lake[World::depths-1]);
    if (stats.dropped || stats.triangles > 16383) return 0;
    // 14 bits de triangulos, 4 de caminhos, 11 de tempo (16 us), SIMD, delta e troca.
    const unsigned work = min(int(stats.ticks/5120),2047);
    return stats.triangles | (unsigned(stats.dual)<<14) | (unsigned(stats.fill)<<15)
        | (unsigned(stats.copied)<<16) | ((screen->flags&1u)<<17) | (work<<18)
        | (unsigned(stats.vectors)<<29) | (unsigned(stats.reuse)<<30)
        | (unsigned(stats.swapped)<<31);
}
