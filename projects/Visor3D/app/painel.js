// Coordenadas em pixels fisicos. Toda a interface fica fora do alvo C3D.
var S = System, catalog = {};
function readCatalog(dir) {
    var path = dir+"/galeria.json";
    try {
        if (FS.exists(path) && FS.getFileSize(path) <= 16384) catalog = JSON.parse(FS.readTextFile(path)) || {};
    } catch (e) { catalog = {}; }
}
var panel = 0x10e4, tile = 0x1926, edge = 0x2a0a, ink = 0xef7e, soft = 0x9699;
var mint = 0x56b7, gold = 0xfda8, dark = 0x0863;
var box = S.fillSmoothRoundRect, line = S.drawWideLine;
function label(s,x,y,color,font,anchor) {
    S.setTextDatum(anchor || 5); S.setTextColor(color); S.setTextSize(1);
    S.drawString(String(s),x,y,font || 1);
}
function title(path) {
    var meta = catalog[path.split("/").pop()];
    if (meta && typeof meta.name === "string") return meta.name.slice(0,80);
    var s = path.split("/").pop().replace(/\.glb$/i,"").replace(/_lod[0-9]+$/i,"").replace(/[-_]/g," ");
    return s.charAt(0).toUpperCase()+s.slice(1);
}
function fit(s,x,y,w,anchor) {
    S.setTextSize(1);
    var font = S.textWidth(s,2) <= w ? 2 : 1;
    if (S.textWidth(s,font) > w) {
        while (s.length && S.textWidth(s+"...",font) > w) s = s.slice(0,-1);
        s += "...";
    }
    label(s,x,y,ink,font,anchor);
}
function arrow(x,y,d) {
    line(x-4*d,y-8,x+4*d,y,3,ink);
    line(x-4*d,y+8,x+4*d,y,3,ink);
}
function cube(x,y) {
    for (var i = -1; i <= 1; i+=2) {
        line(x,y-14,x+13*i,y-7,2,mint);
        line(x,y,x+13*i,y-7,2,mint);
        line(x+13*i,y-7,x+13*i,y+7,2,mint);
        line(x,y+14,x+13*i,y+7,2,mint);
    }
    line(x,y,x,y+14,2,mint);
}
function meter(fps,ms,tris,total,drop) {
    S.fillRect(760,218,240,28,tile);
    label(fps,796,231,mint,2);
    label(ms,880,231,ink,2);
    label(tris,964,231,drop ? gold : ink,tris >= 10000 ? 1 : 2);
    S.fillRect(756,252,248,25,panel);
    label(drop ? drop+" descartes" : total+" triângulos",880,265,drop ? gold : soft);
}
function option(y, name, value) {
    box(754,y,252,52,11,tile);
    label(name,768,y+26,soft,1,4); label(value,966,y+26,ink,2,6);
    arrow(985,y+26,1);
}
function hud(files,index,spin,mode,w,h,zoom,textured,screenMode,nav) {
    S.fillRect(736,0,288,600,panel);
    cube(768,34); label("Visor 3D",795,34,ink,2,4);
    if (!nav) {
        box(957,12,49,44,10,tile);
        line(975,27,989,41,2,soft); line(989,27,975,41,2,soft);
    }
    S.fillRect(754,68,252,1,edge);
    fit(files.length ? title(files[index]) : "Sem modelos",880,99,252);
    box(754,128,60,49,11,edge); arrow(784,152,-1);
    box(946,128,60,49,11,edge); arrow(976,152,1);
    box(822,128,116,49,11,tile);
    for (var j=0; j<4; j++) S.fillRect(837+(j%2)*9,145+Math.floor(j/2)*9,6,6,mint);
    label(files.length ? (index+1)+" / "+files.length : "-",894,152,ink);
    box(754,192,252,59,11,tile);
    label("FPS",796,206,soft); label("ms",880,206,soft); label("Faces",964,206,soft);
    option(285,"Material",["Estúdio","Cor base","Argila","Rasante","Foco"][mode]);
    option(346,"Tela",screenMode || w+" x "+h);
    box(754,407,60,50,11,tile); line(775,432,793,432,2,ink);
    box(946,407,60,50,11,tile); line(967,432,985,432,2,ink); line(976,423,976,441,2,ink);
    box(822,407,116,50,11,tile);
    label(zoom === 1 ? "Centrar" : Math.round(zoom*100)+"%",880,432,ink,2);
    box(754,471,184,57,12,mint);
    if (spin) {
        S.fillRect(772,491,5,18,dark); S.fillRect(781,491,5,18,dark);
    } else S.fillTriangle(772,490,772,509,788,500,dark);
    label(spin ? "Pausar giro" : "Girar",856,500,dark,2);
    box(946,471,60,57,12,edge);
    for (var a=-1; a<=1; a+=2) for (var b=-1; b<=1; b+=2) {
        line(976+11*a,500+11*b,976+4*a,500+11*b,2,ink);
        line(976+11*a,500+11*b,976+11*a,500+4*b,2,ink);
    }
    label(textured ? "Texturas indisponíveis" : "Arraste para girar",880,552,textured ? gold : soft);
    label(nav ? "Deslize da base para navegar" : "Use a pinça para ampliar",880,576,soft);
}
function gallery(files,index,page) {
    S.fillScreen(dark);
    cube(52,48); label("Modelos no cartão",82,48,ink,2,4);
    label("Voltar",942,48,mint,2);
    for (var i=0; i<8 && page*8+i<files.length; ++i) {
        var at = page*8+i, x = 36+(i%2)*482, y = 98+Math.floor(i/2)*103;
        box(x,y,469,88,14,at === index ? edge : tile);
        var file = files[at], data = catalog[file.split("/").pop()];
        var preview = file.slice(0,-4)+".png";
        if (!data || !FS.exists(preview) || !S.drawPNG(preview,x+12,y+4)) cube(x+52,y+44);
        fit(title(file),x+106,y+32,330,4);
        var info = data && data.tris ? data.tris+" triângulos   /   "+Math.ceil(data.bytes/1024)+" KB" : "GLB";
        label(info,x+106,y+63,at === index ? mint : soft,1,4);
        if (at === index) S.fillSmoothCircle(x+443,y+44,5,mint);
    }
    if (files.length > 8) {
        arrow(385,550,-1); arrow(639,550,1);
        label((page+1)+" / "+Math.ceil(files.length/8),512,550,soft);
    }
}
module.exports = {readCatalog:readCatalog, hud:hud, meter:meter, gallery:gallery, label:label};
