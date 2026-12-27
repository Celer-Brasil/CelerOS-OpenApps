// glTF 2.0 binario. So o JSON entra no heap do Duktape.
var identity = [1,0,0, 0,1,0, 0,0,1, 0,0,0];
function check(ok, reason) {
    if (!ok) throw new Error(reason || "Estrutura GLB inválida");
}
function integer(n) {
    check(typeof n === "number" && n >= 0 && n === (n | 0));
    return n;
}
function item(list, i) {
    check(list && integer(i) < list.length && list[i]);
    return list[i];
}
function local(node) {
    var m = node.matrix;
    if (m) {
        check(m.length === 16);
        return [m[0],m[1],m[2], m[4],m[5],m[6], m[8],m[9],m[10], m[12],m[13],m[14]];
    }
    var t = node.translation || [0,0,0], s = node.scale || [1,1,1];
    var q = node.rotation || [0,0,0,1], x = q[0], y = q[1], z = q[2], w = q[3];
    return [
        (1-2*(y*y+z*z))*s[0], 2*(x*y+w*z)*s[0], 2*(x*z-w*y)*s[0],
        2*(x*y-w*z)*s[1], (1-2*(x*x+z*z))*s[1], 2*(y*z+w*x)*s[1],
        2*(x*z+w*y)*s[2], 2*(y*z-w*x)*s[2], (1-2*(x*x+y*y))*s[2],
        t[0],t[1],t[2]
    ];
}
function compose(a, b) {
    var r = [], i, j;
    for (i = 0; i < 12; i += 3) for (j = 0; j < 3; j++) {
        r.push(a[j]*b[i] + a[j+3]*b[i+1] + a[j+6]*b[i+2] + (i === 9 ? a[j+9] : 0));
    }
    return r;
}
function load(S, h, path) {
    function send(op, arg) { return S.nativeCall(h, 5, op, arg || 0); }
    check(FS.getFileSize(path) <= 1048576, "Limite de 1 MiB por GLB");
    var offset = send(0), size = S.nativeLoadFile(h, offset, path);
    check(size > 0, "Falha ao ler o cartão");
    var length = send(1, size), chunks = [], i;
    check(length, "GLB 2.0 inválido ou JSON acima de 64 KB");
    for (i = 0; i < length; i += 256) chunks.push(S.nativeRead(h, offset+20+i, Math.min(256, length-i)));
    var doc = JSON.parse(chunks.join("")), buffer = item(doc.buffers, 0);
    check(doc.asset.version === "2.0" && doc.buffers.length === 1 && !buffer.uri);
    check(integer(buffer.byteLength) <= size-28-length);
    var total = 0, textured = false, visited = [], nodes = 0;
    function attribute(id, kind) {
        if (id === undefined && kind !== "pos") return [0,0,0,0];
        var a = item(doc.accessors, id), view = item(doc.bufferViews, a.bufferView);
        check(!a.sparse && view.buffer === 0, "Accessor sparse ou externo");
        var c = a.componentType, bytes = c === 5121 ? 1 : c === 5123 ? 2 : 4;
        var dims = a.type === "VEC3" ? 3 : a.type === "VEC4" ? 4 : a.type === "SCALAR" ? 1 : 0;
        if (kind === "index") check(dims === 1 && (c === 5121 || c === 5123 || c === 5125));
        else if (kind === "color") check(dims >= 3 && (c === 5126 || ((c === 5121 || c === 5123) && a.normalized)));
        else check(dims === 3 && c === 5126, "Posição ou normal sem FLOAT");
        var width = bytes*dims, stride = integer(view.byteStride || width);
        var start = integer(view.byteOffset || 0), at = integer(a.byteOffset || 0), count = integer(a.count);
        check(count && stride >= width && stride <= 252 && start+integer(view.byteLength) <= buffer.byteLength);
        check(at+stride*(count-1)+width <= view.byteLength, "Atributo fora do buffer");
        return [start+at, stride, count, c];
    }
    function primitive(p, world) {
        check(p.mode === undefined || p.mode === 4, "Apenas malhas de triângulos");
        var a = p.attributes, pos = attribute(a.POSITION, "pos"), idx = attribute(p.indices, "index");
        var data = pos.concat(attribute(a.NORMAL, "normal"), attribute(a.COLOR_0, "color"), idx);
        var material = p.material === undefined ? {} : item(doc.materials, p.material);
        var pbr = material.pbrMetallicRoughness || {}, factor = pbr.baseColorFactor || [1,1,1,1];
        if (pbr.baseColorTexture) textured = true;
        var rgb = 0, k;
        for (k = 0; k < 3; k++) rgb = (rgb << 8) | Math.round(255*Math.min(1,Math.max(0,factor[k])));
        for (k = 0; k < 12; k++) {
            check(Math.abs(world[k]) <= 2147, "Transformação fora de escala");
            data.push(Math.round(world[k]*1000000));
        }
        data.push(rgb, material.doubleSided ? 2 : 0);
        total += (idx[2] || pos[2])/3;
        check(total <= 12288, "Limite de 12.288 triângulos");
        for (k = 0; k < data.length; k++) send(16+k, data[k]);
        check(send(2), "Excesso de partes ou atributo inválido");
    }
    function visit(id, parent, depth) {
        var node = item(doc.nodes, id), k;
        check(depth <= 24 && ++nodes <= 256 && !visited[id], "Hierarquia inválida ou grande demais");
        visited[id] = true;
        var world = compose(parent, local(node));
        if (node.mesh !== undefined) {
            var parts = item(doc.meshes, node.mesh).primitives;
            for (k = 0; k < parts.length; k++) primitive(parts[k], world);
        }
        if (node.children) for (k = 0; k < node.children.length; k++) visit(node.children[k], world, depth+1);
    }
    var roots = item(doc.scenes, doc.scene || 0).nodes;
    for (i = 0; i < roots.length; i++) visit(roots[i], identity, 0);
    check(total && send(3) === total, "Malha vazia ou índices inválidos");
    return { total: total, textured: textured };
}
module.exports = { load: load };
