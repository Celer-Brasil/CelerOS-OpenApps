// Reproduz as chamadas do importador ES5 no executavel de teste.
const fs = require("fs"), assert = require("assert"), glb = require("./app/glb");
const base = process.argv[2] || "../VaelGo/assets/meshes/cenario";
const names = require("./samples.json"), catalog = {};
const out = "build-visor3d/modelos/";
fs.mkdirSync(out, {recursive: true});
for (const name of Object.keys(names)) {
    const path = base + "/" + name + "_lod0.glb";
    const b = fs.readFileSync(path), json = b.readUInt32LE(12);
    let count = 0;
    global.FS = { getFileSize: () => b.length };
    const calls = [];
    const S = {
        nativeLoadFile: () => b.length,
        nativeRead: (h, off, len) => b.toString("utf8",off-128,off-128+len),
        nativeCall(h, fn, op, val) {
            assert.strictEqual(fn, 5);
            if (op === 0) return 128;
            if (op === 1) return json;
            calls.push(op+" "+val);
            if (op === 18) this.vertices = val;
            if (op === 30) count += (val || this.vertices)/3;
            return op === 3 ? count : 1;
        }
    };
    glb.load(S,1,path);
    catalog[name+".glb"] = {name:names[name], tris:count, bytes:b.length};
    fs.copyFileSync(path,out+name+".glb");
    console.log(path+"\n"+count+" "+calls.length+"\n"+calls.join("\n"));
}
fs.writeFileSync(out+"galeria.json", JSON.stringify(catalog));
