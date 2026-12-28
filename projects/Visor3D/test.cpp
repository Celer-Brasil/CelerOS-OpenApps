/** @file test.cpp
 *  @brief Replay do importador JS e do raster C3D com buffers alternados.
 */
#include <cassert>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <vector>
#include <iostream>
#include <png.h>
#include "core.cpp"

// Miniatura 80x80 com 16 amostras por pixel. Fundo magenta fica transparente.
static void preview(void* memory, const std::string& path) {
    std::vector<uint16_t> buffer(320*320);
    CelerScreen screen{buffer.data(),320,320,320,0,2,nullptr,nullptr};
    core_set(memory,4,0xff00ff); core_set(memory,5,0xff00ff);
    core_set(memory,8,-3090); core_set(memory,9,-3190); core_set(memory,10,1182);
    core_set(memory,13,0); core_set(memory,14,1870);
    core_glb(memory,4,0);
    assert(core_frame(memory,16,&screen));
    std::vector<uint8_t> rgba;
    for (int y=0; y<320; y+=4) for (int x=0; x<320; x+=4) {
        unsigned r=0, g=0, b=0, n=0;
        for (int j=0; j<4; ++j) for (int i=0; i<4; ++i) {
            uint16_t v = __builtin_bswap16(buffer[(y+j)*320+x+i]);
            if (v == 0xf81f) continue;
            r += (v>>11)*255/31; g += ((v>>5)&63)*255/63; b += (v&31)*255/31; ++n;
        }
        rgba.push_back(n ? r/n : 0); rgba.push_back(n ? g/n : 0);
        rgba.push_back(n ? b/n : 0); rgba.push_back(n*255/16);
    }
    png_image img{};
    img.version = PNG_IMAGE_VERSION; img.width = img.height = 80; img.format = PNG_FORMAT_RGBA;
    auto name = path.substr(path.find_last_of('/')+1);
    auto out = "build-visor3d/modelos/"+name.substr(0,name.rfind("_lod0.glb"))+".png";
    assert(png_image_write_to_file(&img,out.c_str(),0,rgba.data(),0,nullptr));
}

int main() {
    alignas(64) static uint8_t memory[glb::kMemory];
    const unsigned offset = core_glb(memory,0,0);
    std::string path;
    int models = 0;
    while (std::getline(std::cin,path)) {
        FILE* file = fopen(path.c_str(),"rb");
        assert(file);
        int n = fread(memory+offset,1,glb::kLimit,file);
        fclose(file);
        assert(!core_glb(memory,1,n-1));
        assert(core_glb(memory,1,n));
        unsigned expected, commands;
        std::cin >> expected >> commands;
        for (unsigned i=0; i<commands; ++i) {
            int op, arg;
            std::cin >> op >> arg;
            assert(core_glb(memory,op,arg) == (op == 3 ? expected : 1));
        }
        std::cin.ignore();
        auto& data = *reinterpret_cast<glb::Import*>(memory+kArena);
        auto idx = data.parts[0].index;
        if (idx.count) {
            auto* item = memory+offset+data.bin+idx.offset;
            uint8_t old[4]; memcpy(old,item,4);
            memset(item,255,4);
            assert(!core_glb(memory,3,0));
            memcpy(item,old,4);
            assert(core_glb(memory,3,0) == expected);
        }
        core_set(memory,4,0x111f32); core_set(memory,5,0x495967);
        assert(!core_glb(memory,4,5));
        std::vector<uint16_t> pixels[2];
        for (auto& p:pixels) p.resize(800*600);
        unsigned maxVisible = 0;
        for (int frame=0; frame<60; ++frame) {
            float yaw = 0.43f+frame*0.175f;
            core_set(memory,8,4445*sin(yaw)); core_set(memory,9,-4445*cos(yaw));
            core_set(memory,10,1182); core_set(memory,13,0); core_set(memory,14,1440);
            if (frame%12 == 0) assert(core_glb(memory,4,frame/12));
            auto& px = pixels[frame%2];
            CelerScreen screen{px.data(),800,800,600,0,8|(frame>1?16:2),nullptr,nullptr};
            assert(core_frame(memory,16,&screen));
            assert(!core_get(memory,2,0));
            unsigned vis = core_get(memory,0,0);
            assert(vis && vis <= expected);
            if (vis > maxVisible) maxVisible = vis;
        }
        // A escala nao pode deixar blocos da outra pagina no retorno a 1x.
        for (int w : {736,1024}) {
            std::vector<uint16_t> target(w*600), original;
            CelerScreen screen{target.data(),w,w,600,0,2,nullptr,nullptr};
            for (int scale : {0,2,0}) {
                screen.arg = scale;
                assert(core_frame(memory,0,&screen) && !core_get(memory,2,0));
                if (original.empty()) original = target;
                else if (scale) {
                    assert(target != original);
                    for (int y=0; y<600; ++y) for (int x=0; x<w; ++x)
                        assert(target[y*w+x] == target[(y&~1)*w+(x&~1)]);
                } else assert(target == original);
                screen.flags = CELER_SCREEN_RETAINED;
            }
        }
        preview(memory,path);
        std::cout << path << " " << maxVisible << "/" << expected << " OK" << std::endl;
        ++models;
    }
    return models == 0;
}
