#include <algorithm>
#include <cassert>
#include <cstdio>
#include <vector>
#include "main.cpp"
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
int main(){
    using namespace trial;
    setup();
    assert(waterLayer.cache.ready && sunLayer.cache.ready);
    for (auto& layer:skyLayer) assert(layer.cache.ready);
    static uint8_t scratch[2][Flight::bytes] __attribute__((aligned(64)));
    static Flight player[2];
    // Recusa por capacidade deve voltar ao desenho direto sem perder faces.
    RibbonCache<1,1> tiny;
    static Geometry lists[2];
    assert(!tiny.prepare(river));
    lists[0].begin(W,H);
    tiny.draw(river,lists[0],W/2,120);
    assert(lists[0].count && !lists[0].dropped && lists[0].triangles==recount(lists[0]));
    assert(lists[0].triangles==2*104*61);
    std::vector<uint16_t> pixels[2][2];
    for (auto& path:pixels) for (auto& page:path) page.resize(W*H);
    reset();
    int low=30000,high=0;
    const Run profile={1,birds,0};
    static CelerSwarmGrid grid;
    for (unsigned i=0;i<12000;++i) {
        Route scene=flight(i,profile);
        if (i<180 || i%61==0) {
            unsigned expected=0;
            for (int k=0;k<2;++k) {
                Route copy=scene;
                copy.profile.mode=1+k;
                int flags=CELER_SCREEN_SWAP|CELER_SCREEN_RETAINED;
                CelerScreen screen{pixels[k][player[k].slot].data(),W,W,H,0,flags,nullptr,nullptr};
                auto stats=player[k].render(scratch[k],&screen,copy,Direct,scene.horizon,0);
                assert(!stats.dropped);
                if (!k) expected=stats.triangles;
                else {
                    assert(stats.triangles==expected);
                    assert(pixels[0][1-player[0].slot]==pixels[1][1-player[1].slot]);
                }
            }
        }
        scene.paint(lists[0],false);
        scene.paint(lists[1],true);
        for (auto& list: lists) {
            assert(!list.dropped);
            assert(list.triangles==recount(list));
        }
        int n=lists[0].triangles+lists[1].triangles-scene.extra;
        assert(n>=20000 && scene.extra==2*birds);
        low=std::min(n,low); high=std::max(n,high);
        celerSwarmIndex(&grid,scene.agents,birds);
        celerSwarmRange(&grid,scene.agents,0,birds,flock[1-(i&1)]);
    }
    printf("12000 quadros: %d..%d + %u faces\n",low,high,2*birds);
}
