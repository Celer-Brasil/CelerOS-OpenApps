/** @file core.cpp
 *  @brief Importacao de glTF binario para a camera livre do C3D no S31.
 *  O JS resolve a cena. O blob valida os intervalos novamente e so acessa
 *  atributos do BIN, sem ponteiros fornecidos pelo arquivo ou pelo JS.
 */
#define C3D_BG_WIDTH 16
#define C3D_BG_HEIGHT 8
#define C3D_MAX_TRIANGLES 12288
#define C3D_STRIP_HEIGHT 4
#define C3D_SCALE_OFFSET (2304u * 1024u)
#define C3D_VERTEX_RGB
#define C3D_PIXEL_SCALE
#define C3D_DITHER_SKY
#include "engine.cpp"

namespace glb {
constexpr uint32_t kMemory = C3D_SCALE_OFFSET;
constexpr unsigned kParts = 64, kBatch = 682, kMax = kTris;
static_assert(kBatch * 3 <= kVerts && kBatch * kObjects >= kMax);
struct Attribute { uint32_t offset, stride, count, type; };
struct Part {
    Attribute pos, normal, color, index;
    Mat world;
    uint32_t rgb, flags;
};
struct Model {
    uint32_t magic, meshes;
    Mesh mesh[kObjects];
    Bone root;
    Face faces[kMax];
    // Cada lote termina com a tabela RGB usada pelo C3D.
    alignas(4) uint8_t data[3 * kMax * (sizeof(Vertex) + 3) + 4 * kObjects];
};
struct Import {
    Model model;
    Part parts[kParts];
    int32_t param[30]; // 4 atributos, matriz 3x4 em milionesimos, cor e flags
    uint32_t bin, bytes, count, total;
    uint16_t cache[65536];
};
// Durante a carga o C3D esta parado: seus lotes sao temporarios e
// podem receber o GLB. O primeiro quadro os reconstroi integralmente.
constexpr uint32_t kFile = kStateAt, kLimit = 1024 * 1024;
static_assert(kLimit <= offsetof(State,first) && kArena + sizeof(Import) <= kMemory);
static uint32_t word(const uint8_t* p) {
    uint32_t u;
    __builtin_memcpy(&u, p, 4);
    return u;
}
static uint32_t header(Import& d, const uint8_t* p, uint32_t n) {
    d.count = d.total = d.bytes = 0;
    if (n < 32 || n > kLimit || word(p) != 0x46546c67 || word(p+4) != 2 ||
        word(p+8) != n || word(p+16) != 0x4e4f534a) return 0;
    const uint32_t json = word(p+12);
    if (!json || json > 65536 || (json & 3) || json > n - 28) return 0;
    d.bin = 28 + json;
    if (word(p+d.bin-4) != 0x004e4942 || word(p+d.bin-8) != n-d.bin || (n & 3)) return 0;
    d.bytes = n-d.bin;
    return json;
}
static bool fits(Attribute a, unsigned bytes, unsigned components) {
    unsigned unit = a.type == 5121 ? 1 : a.type == 5123 ? 2 : 4;
    unsigned width = unit * components;
    return a.count && a.offset <= bytes && width <= bytes-a.offset &&
           a.stride >= width && a.stride <= 252 && (a.count-1) <= (bytes-a.offset-width)/a.stride;
}
static uint32_t add(Import& d) {
    if (d.count >= kParts || !d.bytes) return 0;
    Part& p = d.parts[d.count];
    const auto attribute = [&](int i) {
        return Attribute{uint32_t(d.param[i]),uint32_t(d.param[i+1]),uint32_t(d.param[i+2]),uint32_t(d.param[i+3])};
    };
    p.pos = attribute(0); p.normal = attribute(4);
    p.color = attribute(8); p.index = attribute(12);
    Vec* columns[] = {&p.world.x, &p.world.y, &p.world.z, &p.world.o};
    for (int i = 0; i < 4; ++i) {
        const auto* a = d.param + 16 + i*3;
        *columns[i] = {a[0]*1e-6f, a[1]*1e-6f, a[2]*1e-6f};
    }
    p.rgb = d.param[28]; p.flags = d.param[29] & FaceDouble;
    if (p.pos.type != 5126 || p.pos.count > 65536 || !fits(p.pos, d.bytes, 3)) return 0;
    if (p.normal.count && (p.normal.type != 5126 || p.normal.count != p.pos.count ||
                           !fits(p.normal, d.bytes, 3))) return 0;
    if (p.color.count && ((p.color.type != 5121 && p.color.type != 5123 && p.color.type != 5126) ||
                          p.color.count != p.pos.count || !fits(p.color, d.bytes, 3))) return 0;
    if (p.index.count && ((p.index.type != 5121 && p.index.type != 5123 && p.index.type != 5125) ||
                           !fits(p.index, d.bytes, 1))) return 0;
    const unsigned n = p.index.count ? p.index.count : p.pos.count;
    if (n % 3 || n/3 > kMax-d.total) return 0;
    d.total += n/3; ++d.count;
    return 1;
}
static float scalar(const uint8_t* p) {
    float v;
    __builtin_memcpy(&v, p, 4);
    return v;
}
static Vec vec(const uint8_t* bin, Attribute a, unsigned i) {
    const auto* p = bin + a.offset + i*a.stride;
    return {scalar(p), scalar(p+4), scalar(p+8)};
}
static unsigned indexAt(const uint8_t* bin, Attribute a, unsigned i) {
    if (!a.count) return i;
    const auto* p = bin + a.offset + i*a.stride;
    return a.type == 5121 ? *p : a.type == 5123 ? unsigned(p[0] | p[1]<<8) : word(p);
}
static bool valid(Vec a) {
    return size(a.x) <= 1e8f && size(a.y) <= 1e8f && size(a.z) <= 1e8f;
}
static uint8_t channel(const uint8_t* bin, Attribute a, unsigned i, unsigned k, unsigned factor) {
    float v = 1;
    if (a.count) {
        const auto* p = bin + a.offset + i*a.stride;
        if (a.type == 5121) v = p[k] / 255.0f;
        else if (a.type == 5123) v = (p[2*k] | p[2*k+1]<<8) / 65535.0f;
        else v = scalar(p+4*k);
    }
    return uint8_t(v > 0 ? lower(v, 1.0f)*float(factor & 255)+0.5f : 0);
}
static Vec convert(Vec a) { return {a.x,-a.z,a.y}; }

// A primeira passagem usa apenas os vertices referenciados. A segunda
// divide as faces entre os dois nucleos, com indices locais a cada metade.
static uint32_t build(Import& d, const uint8_t* bin) {
    if (!d.total) return 0;
    Vec hi{-1e9f,-1e9f,-1e9f}, lo{1e9f,1e9f,1e9f};
    for (unsigned j = 0; j < d.count; ++j) {
        const Part& p = d.parts[j];
        unsigned n = p.index.count ? p.index.count : p.pos.count;
        for (unsigned i = 0; i < n; ++i) {
            unsigned a = indexAt(bin,p.index,i);
            if (a >= p.pos.count) return 0;
            Vec v = place(p.world, vec(bin,p.pos,a));
            if (!valid(v)) return 0;
            lo = {lower(lo.x,v.x),lower(lo.y,v.y),lower(lo.z,v.z)};
            hi = {upper(hi.x,v.x),upper(hi.y,v.y),upper(hi.z,v.z)};
        }
    }
    const Vec center = (hi+lo)*0.5f, extent = hi-lo;
    const float span = upper(extent.x,upper(extent.y,extent.z));
    if (!(span > 1e-7f)) return 0;
    const float scale = 4096.0f / span;
    Model& m = d.model;
    m.magic = kPackMagic; m.meshes = 0; m.root = {-1,0,0,0};
    unsigned cursor = 0, face = 0, first = 0, serial = 0;
    Vertex* vertices = nullptr;
    uint8_t* rgb = nullptr;
    for (unsigned j = 0; j < d.count; ++j) {
        const Part& p = d.parts[j];
        const Mat& w = p.world;
        const bool reverse = dot(w.x,cross(w.y,w.z)) < 0;
        const Mat normal{cross(w.y,w.z),cross(w.z,w.x),cross(w.x,w.y),{}};
        const unsigned n = p.index.count ? p.index.count : p.pos.count;
        for (unsigned i = 0; i < p.pos.count; ++i) d.cache[i] = 0;
        for (unsigned i = 0; i < n; i += 3, ++face) {
            if (face % kBatch == 0) {
                Mesh& batch = m.mesh[m.meshes++];
                batch = {1,0,min<unsigned>(kBatch,d.total-face),0,offsetof(Model,root),
                         uint32_t(offsetof(Model,data)+cursor),uint32_t(offsetof(Model,faces)+face*sizeof(Face)),0,0,0,1.75f};
                batch.splitFace = (batch.faces+1)/2;
                vertices = reinterpret_cast<Vertex*>(m.data+cursor);
                rgb = reinterpret_cast<uint8_t*>(vertices+3*batch.faces);
                first = serial;
            }
            Mesh& batch = m.mesh[m.meshes-1];
            if (face % kBatch == batch.splitFace) first = serial;
            unsigned id[3];
            Vec xyz[3];
            for (unsigned k = 0; k < 3; ++k) {
                id[k] = indexAt(bin,p.index,i+(reverse ? 2-k : k));
                xyz[k] = convert((place(w,vec(bin,p.pos,id[k]))-center)*scale);
            }
            Vec flat = unit(cross(xyz[1]-xyz[0],xyz[2]-xyz[0]));
            uint16_t corner[3];
            for (unsigned k = 0; k < 3; ++k) {
                const unsigned a = id[k];
                if (p.normal.count && d.cache[a] > first) {
                    corner[k] = uint16_t(batch.verts - (serial+1-d.cache[a]));
                    continue;
                }
                Vec normalAt = flat;
                if (p.normal.count) {
                    Vec src = vec(bin,p.normal,a);
                    if (!valid(src)) return 0;
                    normalAt = unit(convert(turn(normal,src)) * (reverse ? -1.0f : 1.0f));
                }
                unsigned at = batch.verts++;
                corner[k] = uint16_t(at);
                d.cache[a] = uint16_t(++serial);
                Vec v = xyz[k];
                vertices[at] = {int16_t(v.x),int16_t(v.y),int16_t(v.z),
                    int8_t(normalAt.x*127),int8_t(normalAt.y*127),int8_t(normalAt.z*127),0,{}};
                for (int c = 0; c < 3; ++c) rgb[3*at+c] = channel(bin,p.color,a,c,p.rgb>>(16-8*c));
            }
            m.faces[face] = {corner[0],corner[1],corner[2],192,197,205,uint8_t(p.flags|FaceVertexRGB)};
            const unsigned done = face % kBatch + 1;
            if (done == batch.splitFace) batch.splitVert = batch.verts;
            if (done == batch.faces) {
                auto* to = reinterpret_cast<uint8_t*>(vertices+batch.verts);
                for (unsigned k = 0; k < 3*batch.verts; ++k) to[k] = rgb[k];
                cursor += (batch.verts*(sizeof(Vertex)+3)+3) & ~3u;
            }
        }
    }
    return m.meshes;
}

// Iluminacao no espaco do modelo. A orbita nao invalida o cache por vertice.
static void lighting(void* memory, int mode) {
    const auto lamp = [&](int id, int kind, int x, int y, int z, int color, int power) {
        const int k = id << 8;
        if (kind != DirectionalLight) {
            core_set(memory,k|SetLightX,x);
            core_set(memory,k|SetLightY,y);
            core_set(memory,k|SetLightZ,z);
        }
        if (kind != PointLight) {
            // O foco aponta para a origem. O C3D normaliza a direcao.
            const int scale = kind == SpotLight ? -100 : 100;
            core_set(memory,k|SetDirectionX,x*scale);
            core_set(memory,k|SetDirectionY,y*scale);
            core_set(memory,k|SetDirectionZ,z*scale);
            if (kind == SpotLight) {
                core_set(memory,k|SetConeInner,992546); // 7 graus
                core_set(memory,k|SetConeOuter,951057); // 18 graus
            }
        }
        core_set(memory,k|SetLightKind,kind);
        core_set(memory,k|SetLightColor,color);
        core_set(memory,k|SetLightPower,power);
    };
    if (mode == 3) {
        core_set(memory,SetAmbient,0x394158);
        lamp(0,DirectionalLight,4000,850,-950,0xffda99,1550);
        lamp(1,DirectionalLight,-2200,-2500,-900,0x6abfff,1250);
    } else if (mode == 4) {
        core_set(memory,SetAmbient,0x394257);
        lamp(0,SpotLight,1400,-3300,1800,0xfff2dc,21000);
        lamp(1,DirectionalLight,1000,-1800,-800,0x80aaff,750);
    } else {
        core_set(memory,SetAmbient,0x9daac0);
        lamp(0,PointLight,-2100,-2900,3600,0xffebce,18300);
        lamp(1,PointLight,2100,1800,2000,0x88ccff,12100);
    }
}
} // namespace glb

/** Entrada 5: arquivo, cabecalho, atributos, primitiva, concluir, iluminacao. */
extern "C" uint32_t core_glb(void* scratch, int32_t op, int32_t arg) {
    using namespace glb;
    auto* base = static_cast<uint8_t*>(scratch);
    auto& d = *reinterpret_cast<Import*>(base+kArena);
    if (op == 0) return kFile;
    if (op == 1) return header(d,base+kFile,uint32_t(arg));
    if (op >= 16 && op < 46) { d.param[op-16] = arg; return 1; }
    if (op == 2) return add(d);
    if (op == 3) {
        if (!d.bytes || !build(d,base+kFile+d.bin)) return 0;
        core_set(scratch,SetReset,0);
        core_set(scratch,SetPack,kArena);
        for (unsigned i = 0; i < d.model.meshes; ++i) core_set(scratch,SetMesh | (i<<8),i);
        return d.total;
    }
    if (op == 4 && unsigned(arg) < 5 && d.model.meshes && d.model.meshes <= kObjects && d.total <= kMax) {
        lighting(scratch,arg);
        for (unsigned i = 0; i < d.total; ++i) {
            auto& f = d.model.faces[i];
            f.flags = uint8_t((f.flags & FaceDouble) | (arg == 2 ? 0 : FaceVertexRGB) | (arg == 1 ? FaceGlow : 0));
        }
        // Reutiliza apenas a cauda ociosa dos vertices, com fallback por lote.
        const auto& last = d.model.mesh[d.model.meshes-1];
        size_t used = last.vertAt - offsetof(Model,data) + last.verts*(sizeof(Vertex)+3);
        used = (used + 3) & ~size_t(3);
        for (unsigned i = 0; i < d.model.meshes && used <= sizeof(d.model.data); ++i)
            used += cacheLighting(state(scratch), i, d.model.data+used, sizeof(d.model.data)-used);
        return 1;
    }
    return 0;
}
