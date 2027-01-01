#ifdef __riscv
#pragma GCC optimize("O3")
#endif
// Mesma cena do Venturi, mesmo passo de voo e mesma semente em todos os perfis.
#include "core/ordered_cache.h"
#define core_frame venturiFrame
#include "../native/flight.cpp"
#include "platforms/celeros/ordered_app.h"
#include "platforms/celeros/swarm.h"

namespace trial {
using namespace venturi;
using c3d::SwarmStep;
using c3d::SwarmBudget;
constexpr int W=1024, H=464, top=66;
constexpr unsigned birds=96, warm=30, frames=1000;
alignas(64) uint8_t mem[Flight::bytes];
World::Surface<104,61> river;
template<class Surface, unsigned Lines, unsigned Runs>
struct Layer {
    const Surface* mesh;
    RibbonCache<Lines,Runs> cache;
    void prepare(const Surface& m) { mesh=&m; cache.prepare(m); }
    void draw(Geometry& g, int dx, int dy) const { cache.draw(*mesh,g,dx,dy); }
};
Layer<decltype(river),112,13700> waterLayer;
Layer<decltype(world.sun),108,6600> sunLayer;
Layer<World::Surface<12,13>,44,1200> skyLayer[4];
CelerAgent flock[2][birds];
SwarmStep step;
SwarmBudget budget;
struct Run { unsigned mode, n, batch; };
constexpr Run plan[]={{2,birds,0},{2,birds,birds}};
float px,py,roll;
void reset() {
    px=0; py=20; roll=0;
    renderer={};
    budget.reset(birds);
    budget.limit=birds;
    uint32_t seed=382;
    auto rnd=[&](){seed=seed*1664525u+1013904223u; return seed>>8;};
    for (auto& a : flock[0])
        a={int16_t(int(rnd()%15600)-7800),int16_t(int(rnd()%8200)-4100),
           int16_t(rnd()%900),int16_t(int(rnd()%91)-45),int16_t(int(rnd()%91)-45),
           int16_t(rnd()%40),uint16_t(rnd()),0};
}

struct Route : Scene {
    Run profile;
    const CelerAgent* agents;
    mutable unsigned extra;
    void paint(Geometry& r, bool front) const {
        if (front || !profile.mode) return Scene::paint(r,front);
        r.begin(w,h);
        if (profile.mode==1) background(r,river,world.sun,world.cloud);
        else background(r,waterLayer,sunLayer,skyLayer);
        Scene::birds(r);
        const unsigned base=r.triangles;
        for (unsigned i=0; i<profile.n; ++i) {
            const auto& a=agents[i];
            const int x=w/2+a.x/17-int(cameraX*.6f);
            const int y=88+a.y/63-a.z/90;
            const int span=4+(i%3), flap=a.bank/180;
            const Point body{x,y};
            r.tri(body,{x-span,y-flap-1},{x-1,y+2},i&1 ? 0x39ec : 0xff77);
            r.tri(body,{x+span,y-flap-1},{x+1,y+2},i&1 ? 0x10e6 : 0xe471);
        }
        extra=r.triangles-base;
        valley(r,depth,middle);
        r.finish();
    }
};

Route flight(unsigned index, Run profile) {
    constexpr float dt=1000.f/46.4f;
    const float d=(index+1)*dt*.12f, old=px;
    px+=(41*sine((d+36)*.0047f)-px)*dt/(dt+300);
    py+=(23+10*sine((d+36)*.0064f)-py)*dt/(dt+300);
    roll+=(c3d::clamp((px-old)*18/dt,-.72f,.72f)-roll)*dt/(dt+130);
    auto q=[](float v){return int(v*16+(v<0 ? -.5f : .5f))/16.f;};
    const float x=q(px),y=q(py);
    return {{{W,H,H*39/100,W*.70f,x*.47f,41+(y-20)*.30f},q(d),x,y,q(roll*8)/8,false},
             profile,flock[index&1],0};
}
struct Totals {
    unsigned wall,work,sim,geo,minimum,maximum,extra,hits,used,dual,sram,slow,hash;
    int64_t start,last;
    void report(CelerAppFrame* f, Run r) {
        char line[188]="VL20";
        char* p=line+4;
        unsigned values[]={r.mode,r.n,r.batch,frames,wall,work,sim,geo,minimum,maximum,
                           extra,hits,used,dual,sram,slow,hash};
        for (auto v:values) {
            *p++=' ';
            char digits[10]; int i=0;
            do {digits[i++]=char('0'+v%10); v/=10;} while(v);
            while(i) *p++=digits[--i];
        }
        *p=0; f->log(line);
    }
};
unsigned run,index;
Totals samples[sizeof(plan)/sizeof(*plan)];
// Barras do painel ficam fora da area 3D. Preto azulado nas duas paginas.
void border(AppView& view, unsigned frame) {
    auto* page=view.page;
    const int stride=view.screen.stride;
    const bool clear=!(view.screen.flags & CELER_SCREEN_RETAINED) || frame<2;
    if (clear)
        for (int y=0;y<600;++y) if (y<top || y>=top+H)
            for (int x=0;x<W;++x) page[y*stride+x]=swap565(0x0864);
    int left=clear ? 0 : W*(frame-2)/(warm+frames), right=W*frame/(warm+frames);
    for (int y=558;y<562;++y) for (int x=left;x<(clear?W:right);++x)
        page[y*stride+x]=swap565(x < right ? 0x475f : 0x10e6);
}
void setup() {
    world.build();
    world.buildSurfaces(W,H);
    world.buildRiver(river,W,H,.42f,.012f);
    river.prepare();
    waterLayer.prepare(river);
    sunLayer.prepare(world.sun);
    for (int i=0;i<4;++i) skyLayer[i].prepare(world.cloud[i]);
}
}

extern "C" __attribute__((aligned(4))) uint32_t core_app(CelerAppFrame* f) {
    using namespace trial;
    if (f->width!=W || f->height!=600) return 10;
    if (run==sizeof(plan)/sizeof(*plan)) {
        for (unsigned i=0;i<run;++i) samples[i].report(f,plan[i]);
        return 1;
    }
    if (!run && !index) {
        setup();
        if (!waterLayer.cache.ready || !sunLayer.cache.ready) return 14;
        for (auto& layer:skyLayer) if (!layer.cache.ready) return 14;
    }
    const auto begin=f->micros();
    if (index) {
        Totals& s=samples[run];
        if (plan[run].n) {
            unsigned used=step.finish(f);
            s.sim+=unsigned(f->micros()-begin);
            budget.feedback(step.batch,used);
            s.hits+=used!=0;
            s.used+=used;
            for (unsigned i=0;i<step.n;++i) {
                const auto& a=step.dst[i];
                s.hash=(s.hash^uint16_t(a.x)^unsigned(uint16_t(a.y))<<16)*16777619u;
                s.hash=(s.hash^uint16_t(a.bank)^unsigned(uint16_t(a.z))<<16)*16777619u;
            }
        }
        if (index>warm && begin-s.last>26000) ++s.slow;
        if (index==warm+frames) {
            s.wall=unsigned(begin-s.start);
            if (auto* lp=SwarmStep::extension(f)) lp->stop(lp->swarmCtx);
            index=0;
            if (++run==sizeof(plan)/sizeof(*plan)) {
                return 0;
            }
        }
    }
    if (!index) reset();
    Totals& s=samples[run];
    if (index==warm) {s={};s.start=begin;s.minimum=~0u;}
    s.last=begin;
    Run r=plan[run];
    AppView view;
    if (!view.acquire(f,mem,sizeof(mem),0,top,W,H)) return 11;
    auto start=f->micros();
    if (r.n && !step.begin(f,flock[index&1],flock[1-(index&1)],r.n,r.batch ? budget.limit : 0)) return 12;
    auto mid=f->micros();
    auto scene=flight(index,r);
    auto result=renderer.render(mem,&view.screen,scene,Direct,scene.horizon,0);
    if (result.dropped || !result.triangles || scene.extra!=2*r.n ||
        (r.mode && result.triangles-scene.extra<20000)) return 13;
    border(view,index);
    view.present(f);
    s.work+=unsigned(f->micros()-mid);
    s.sim+=unsigned(mid-start);
    s.geo+=result.geometry/320;
    s.dual+=result.dual; s.sram+=result.sram;
    const unsigned base=result.triangles-scene.extra;
    if (base<s.minimum) s.minimum=base;
    if (base>s.maximum) s.maximum=base;
    s.extra+=scene.extra;
    ++index;
    return 0;
}
#ifdef __riscv
extern "C" void* memset(void* dst, int v, size_t n) {
    auto* p=static_cast<uint8_t*>(dst);
    for (size_t i=0;i<n;++i) p[i]=uint8_t(v);
    return dst;
}
#endif
#ifdef __riscv
extern "C" void* memcpy(void* dst, const void* src, size_t n) {
    auto* p=static_cast<uint8_t*>(dst);
    auto* q=static_cast<const uint8_t*>(src);
    for (size_t i=0;i<n;++i) p[i]=q[i];
    return dst;
}
#endif
