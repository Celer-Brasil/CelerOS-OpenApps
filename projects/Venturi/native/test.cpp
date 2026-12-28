// Host: faixas independentes, recorte em stride impar e copia DMA simulada.
#include <algorithm>
#include <cassert>
#include <cstdio>
#include <cmath>
#include <vector>
#include "flight.cpp"

struct Display {
    uint16_t* pixels;
    int stride;
    uint16_t* scratch;
};
static int transfer(void* context, const CelerVideoOp* op) {
    auto& d = *static_cast<Display*>(context);
    for (int i = 0; i < op->h; ++i) {
        auto dst = d.pixels + (op->y + i) * d.stride + op->x;
        if (op->op == CELER_VIDEO_FILL) std::fill_n(dst,op->w,op->color);
        else std::copy_n(d.scratch + op->srcOffset/2 + i*op->srcStride,op->w,dst);
    }
    return 1;
}
// Reconta pelas bases e pela altura de cada par, sem o cache do C3D.
static unsigned recount(const venturi::Geometry& g) {
    unsigned total = 0;
    for (unsigned k = 0; k < g.count; ++k) {
        const auto& p = g.prims[k];
        if (p.kind == venturi::Prim::Triangle) ++total;
        if (p.kind != venturi::Prim::Ribbon) continue;
        const int dy = p.y[1]-p.y[0];
        assert(dy > 0 && p.y[0] < g.height && p.y[1] > 0);
        for (int i = 0; i < p.mesh.count; ++i) {
            const auto& a = p.mesh.row[i];
            const auto& b = p.mesh.row[i+1];
            assert(a.upper <= b.upper && a.lower <= b.lower);
            if (std::max(b.upper,b.lower)+p.mesh.dx <= 0 ||
                std::min(a.upper,a.lower)+p.mesh.dx >= g.width) continue;
            if ((b.upper-a.upper)*dy > 0) ++total;
            if ((b.lower-a.lower)*dy > 0) ++total;
        }
    }
    return total;
}
// Uma volta longa sem rasterizacao. O contador usa a geometria submetida,
// depois do recorte pelo retangulo e antes do descarte por oclusao.
static void checkRoute(int w, int h) {
    using namespace venturi;
    static Geometry lists[2];
    int low = 16384, high = 0;
    float x = 0, y = 20, bank = 0;
    constexpr float dt = 1000.f/46.4f;
    for (int i = 0; i < 12000; ++i) {
        const float d = (i+1)*dt*0.12f;
        const float old = x;
        x += (41*std::sin((d+36)*0.0047f)-x)*dt/(dt+300);
        y += (23+10*std::sin((d+36)*0.0064f)-y)*dt/(dt+300);
        bank += (std::clamp((x-old)*18/dt,-0.72f,0.72f)-bank)*dt/(dt+130);
        const float u = std::round(x*16)/16, v = std::round(y*16)/16;
        Scene scene{{w,h,h*39/100,w*0.70f,u*0.47f,41+(v-20)*0.30f},
                    std::round(d*16)/16,u,v,std::round(bank*128)/128,false};
        scene.paint(lists[0],false);
        scene.paint(lists[1],true);
        assert(!lists[0].dropped && !lists[1].dropped);
        for (const auto& g : lists) assert(recount(g) == g.triangles);
        const int n = lists[0].triangles+lists[1].triangles;
        low = min(low,n); high = max(high,n);
    }
    assert(low >= 10000 && high <= 16383);
    printf("Rota %dx%d: %d a %d triangulos em 12000 quadros.\n",w,h,low,high);
}

// A fase depende so do voo. Checar o movimento sem alterar a camera
// e o retorno exato ao mesmo quadro, inclusive apos a volta do campo UV.
static void checkWater(int w, int h) {
    using namespace venturi;
    static Geometry g;
    Scene scene{{w,h,h*39/100,w*0.70f,0,41},0,0,20,0,false};
    auto reflection = [&](float distance) {
        scene.distance = distance;
        g.begin(w,h);
        scene.sunlight(g,w*69/100);
        assert(g.triangles > 20 && !g.dropped);
        std::vector<int> result;
        for (unsigned i = 0; i < g.count; ++i) {
            const auto& p = g.prims[i];
            result.insert(result.end(),{p.x[0],p.y[0],p.x[1],p.y[1],p.color});
        }
        return result;
    };
    const auto start = reflection(0);
    assert(reflection(37) != start);
    assert(reflection(4096) == start && reflection(0) == start);
    auto wake = [&](float altitude, float roll, float distance) {
        scene.y = altitude; scene.bank = roll; scene.distance = distance;
        g.begin(w,h);
        scene.wash(g);
        assert(!g.dropped);
        std::vector<int> result;
        for (unsigned i=0; i<g.count; ++i) {
            const auto& p = g.prims[i];
            assert(p.y[0] >= scene.horizon);
            result.insert(result.end(),{p.x[0],p.y[0],p.color});
        }
        return result;
    };
    assert(wake(26,0,0).empty());
    const auto low = wake(9,0,0);
    assert(low.size()>6 && low==wake(9,0,4096) && low!=wake(9,0,37));
    assert(wake(18,.6f,0)!=wake(18,-.6f,0));
    const Vec normal{0,0,1}, eye{0,-0.8f,0.6f};
    assert(water::specular(eye,normal,{0,-0.8f,-0.6f}) > 129);
    assert(water::specular(eye,normal,{0,0.8f,-0.6f}) < 1);
    assert(world.lake[0] != world.lake[World::depths-1]);
}

int main() {
    alignas(64) static uint16_t scratch[589824];
    auto* io = new (scratch) CelerIO{};
    io->magic = CELER_IO_V1;
    io->size = sizeof(*io);
    io->forkFrame = [](void*,void(*fn)(void*),void* arg) { fn(arg); return 1; };
    io->joinFrame = [](void*) {};
    int frames = 0;
    unsigned worstPrims = 0, worstRefs = 0;
    for (int w : {512,704,1024}) {
        int h = w == 1024 ? 464 : w * 9/16;
        int stride = w + 3;
        std::vector<uint16_t> px(stride*h+2);
        Display d{px.data()+1,stride,scratch};
        CelerVideo video{sizeof(CelerVideo),3,&d,transfer,0,unsigned(h)};
        CelerScreen screen{d.pixels,stride,w,h,0,5,nullptr,&video};
        for (int t = 0; t < 6400; t += 53) {
            std::vector<uint16_t> reference;
            for (unsigned mode : {3,0,1,2,4}) {
                std::fill(px.begin(),px.end(),0xdead);
                screen.arg = int((mode<<29) | (t*1234567u & 0x1fffffffu));
                auto result = core_frame(io,t*16,&screen);
                assert((result & 16383) >= 10000 && ((result & 16384) != 0) == (mode != 3));
                auto* list = reinterpret_cast<venturi::Geometry*>(reinterpret_cast<uint8_t*>(scratch) + venturi::Flight::listOffset);
                assert(!list[0].dropped && !list[1].dropped);
                assert(list[0].triangles + list[1].triangles == (result & 16383));
                for (int half = 0; half < 2; ++half) {
                    worstPrims = std::max(worstPrims,list[half].count);
                    worstRefs = std::max(worstRefs,unsigned(list[half].first[venturi::Geometry::strips]));
                }
                assert(px.front() == 0xdead && px.back() == 0xdead);
                for (int y = 0; y < h; y++)
                    for (int i = w; i < stride; ++i) assert(d.pixels[y*stride+i] == 0xdead);
                if (reference.empty()) reference = px;
                else assert(reference == px);
                ++frames;
            }
        }
        // Alterna duas paginas como o painel. Compara com quadros
        // escalares completos, incluindo um salto e uma invalidacao.
        std::vector<std::vector<uint16_t>> expected;
        for (unsigned i = 0; i < 16; ++i) {
            screen.arg = (3u << 29) | (i*1048583u + 655360u);
            std::fill(px.begin(),px.end(),0xdead);
            core_frame(io, i*43, &screen);
            expected.push_back(px);
        }
        std::vector<uint16_t> pages[2] = {px,px};
        for (int t = 0; t < 64; ++t) {
            auto& page = pages[t%2];
            bool retained = t >= 2 && t != 27 && t != 28;
            if (!retained) std::fill(page.begin(),page.end(),0xdead);
            screen.px = page.data()+1;
            screen.flags = 5 | CELER_SCREEN_SWAP | (retained ? CELER_SCREEN_RETAINED : 2);
            int i = t%16;
            screen.arg = i*1048583u + 655360u;
            auto result = core_frame(io,i*43,&screen);
            assert((result >> 30) == (retained ? 3u : 2u));
            assert(page == expected[i]);
            ++frames;
        }
        checkWater(w,h);
        checkRoute(w,h);
        screen.w = w + 1;
        assert(!core_frame(io,100,&screen));
    }
    printf("Listas: ate %u primitivas e %u referencias por metade.\n", worstPrims, worstRefs);
    printf("OK: %d quadros, cinco caminhos equivalentes, bordas preservadas.\n", frames);
}
