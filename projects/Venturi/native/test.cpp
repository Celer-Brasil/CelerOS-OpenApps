// Host: faixas independentes, recorte em stride impar e copia DMA simulada.
#include <algorithm>
#include <cassert>
#include <cstdio>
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
                assert((result & 2047) >= 1500 && ((result & 2048) != 0) == (mode != 3));
                auto* list = reinterpret_cast<venturi::Geometry*>(reinterpret_cast<uint8_t*>(scratch) + venturi::listOffset);
                assert(!list[0].dropped && !list[1].dropped && list[0].triangles + list[1].triangles < 2048);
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
        screen.w = w + 1;
        assert(!core_frame(io,100,&screen));
    }
    printf("Listas: ate %u primitivas e %u referencias por metade.\n", worstPrims, worstRefs);
    printf("OK: %d quadros, cinco caminhos equivalentes, bordas preservadas.\n", frames);
}
