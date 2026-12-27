// Visor 3D - bancada da Guition S31. O painel fica fora do alvo SWP1.
(function (S) {
    "use strict";
    var GLB = require("glb"), dir = "/sd/modelos", files = [], index = 0, h = 0;
    var P = require("painel"), text = P.label, bg = 0x0863, soft = 0x9699, gold = 0xfda8;
    var mode = 0, sizes = [[736,600],[640,520],[512,416]], size = 0, width = 736, height = 600;
    var yaw, pitch, zoom, spin = true, previous = null, distance = 0, model, error = "", dirty = true;
    var last, since, frames, dropped, fps = "-", ms = "-", tris = 0, work;
    var page = -1, full = false, start = null, moved = false;
    function meter() {
        if (!full) P.meter(fps,ms,tris,model ? model.total : 0,dropped);
    }
    function layout() {
        width = full ? 1024 : sizes[size][0]; height = full ? 600 : sizes[size][1];
        S.fillScreen(bg); resetStats();
    }
    function resetStats() {
        since = last = S.millis();
        frames = work = dropped = tris = 0; fps = ms = "-"; dirty = true;
    }
    function home() { yaw = 0.43; pitch = 0.26; zoom = 1; }
    function set(op, value) { S.nativeCall(h,0,op,Math.round(value)); }
    function light(id, x, y, z, color, power) {
        var base = id << 8;
        set(base+16,x); set(base+17,y); set(base+18,z);
        set(base+19,color); set(base+20,power);
    }
    function open(delta) {
        model = null; error = ""; home();
        S.fillScreen(bg);
        try {
            if (!files.length) {
                var list = FS.listDir(dir) || [];
                for (var i = 0; i < list.length; i++) {
                    var name = list[i].split("/").pop();
                    if (/\.glb$/i.test(name)) files.push(dir+"/"+name);
                }
                files.sort();
                if (!files.length) throw new Error("Copie arquivos .glb para " + dir + " e toque em >");
            }
            index = (index+delta+files.length)%files.length;
            text("Abrindo " + files[index].split("/").pop(),368,300,soft);
            model = GLB.load(S,h,files[index]);
            set(4,0x111e2c); set(5,0x394d59); set(7,0x9daac0);
            light(0,-2100,-2900,3600,0xffebce,18300);
            light(1,2100,1800,2000,0x88ccff,12100);
            S.nativeCall(h,5,4,mode);
            S.print("VISOR " + files[index] + " tris=" + model.total);
        } catch (e) {
            error = String(e.message || e);
            S.print("VISOR erro " + error);
        }
        S.fillScreen(bg); resetStats();
    }
    function clamp(x, lo, hi) { return Math.max(lo,Math.min(hi,x)); }
    function input(touches) {
        var p = touches[0], q = touches[1], d = 0;
        if (!p) {
            if (full && previous && start && !moved) { full = false; layout(); }
            previous = start = null; distance = 0;
            return true;
        }
        if (page >= 0) {
            if (!previous) {
                if (p.y < 90) { page = -1; layout(); }
                else if (p.y >= 510) {
                    var pages = Math.ceil(files.length/8);
                    page = (page+pages+(p.x < 512 ? -1 : 1))%pages;
                    dirty = true;
                } else if (p.y >= 98) {
                    var at = page*8 + 2*Math.floor((p.y-98)/103) + (p.x >= 512 ? 1 : 0);
                    if (at < files.length) { page = -1; open(at-index); }
                }
            }
        } else if (!previous && !full && p.x >= 750) {
            if (p.y < 65 && p.x >= 950) return false;
            if (p.y >= 120 && p.y < 185) {
                if (p.x < 818 || p.x >= 942 || !files.length) open(p.x < 818 ? -1 : 1);
                else page = Math.floor(index/8);
            } else if (p.y >= 280 && p.y < 342 && model) {
                mode = (mode+1)%3; S.nativeCall(h,5,4,mode); resetStats();
            } else if (p.y >= 342 && p.y < 403) {
                size = (size+1)%sizes.length; layout();
            } else if (p.y >= 403 && p.y < 464) {
                if (p.x < 818) zoom = Math.max(0.4,zoom/1.22);
                else if (p.x >= 942) zoom = Math.min(4,zoom*1.22);
                else home();
            } else if (p.y >= 464 && p.y < 536) {
                if (p.x < 942) spin = !spin;
                else if (model) { full = true; layout(); }
            }
            dirty = true;
        } else if (start || (!previous && (full || p.x < 736))) {
            if (!previous) { start = p; moved = false; }
            if (q || Math.abs(start.x-p.x)+Math.abs(start.y-p.y) > 5) moved = true;
            if (q) {
                d = Math.sqrt((q.x-p.x)*(q.x-p.x)+(q.y-p.y)*(q.y-p.y));
                if (distance > 8) zoom = clamp(zoom*d/distance,0.4,4);
                dirty = true;
            } else if (moved && previous && !distance && previous.id === p.id) {
                yaw -= (p.x-previous.x)*0.009;
                pitch = clamp(pitch+(p.y-previous.y)*0.009,-1.54,1.54);
            }
            if (spin && moved) { spin = false; dirty = true; }
        }
        distance = d; previous = p;
        return true;
    }
    function draw() {
        if (page >= 0) {
            if (dirty) { P.gallery(files,index,page); dirty = false; }
            S.delay(24); return;
        }
        var now = S.millis();
        if (spin) yaw += Math.min(now-last,100)*0.00046;
        last = now;
        if (dirty) {
            if (!full) {
                P.hud(files,index,spin,mode,width,height,zoom,model && model.textured);
                meter();
            }
            if (error) text(error.substring(0,68),368,300,gold);
            dirty = false;
        }
        if (!model) { S.delay(30); return; }
        var r = 4600*Math.cos(pitch);
        set(8,r*Math.sin(yaw)); set(9,-r*Math.cos(yaw)); set(10,4600*Math.sin(pitch));
        set(13,0); set(14,1920*height/width*zoom);
        var result = S.nativeScreen(h,2,0,0,full ? 0 : 368-width/2,300-height/2,width,height);
        if (!result || result === 4294967295) throw new Error("Falha no alvo de vídeo");
        if (!(result & 4)) S.present();
        frames++; work += S.nativeCall(h,1,6,0);
        dropped = Math.max(dropped,S.nativeCall(h,1,2,0));
        now = S.millis();
        if (now-since >= 1500) {
            tris = S.nativeCall(h,1,0,0);
            fps = (1000*frames/(now-since)).toFixed(1);
            ms = (work/(320000*frames)).toFixed(1);
            meter();
            S.print("VISOR " + index + " " + width + " modo=" + mode + " fps=" + fps + " ms=" + ms +
                " vis=" + tris + " drop=" + dropped + " dual=" + ((result>>1)&1) + " swap=" + ((result>>2)&1));
            since = now; frames = work = dropped = 0;
        }
    }
    try {
        if (!S.setNativeCanvas(true) || S.screenWidth() !== 1024 || S.screenHeight() !== 600 || !S.getInfo().hasNative)
            throw new Error("Requer Guition S31 com CLRN");
        h = S.nativeLoad(S.appDir()+"/visor.bin",2304);
        if (h < 1) throw new Error("Falha ao carregar o visor. Verifique a PSRAM e o CLRN.");
        S.keepAwake(true);
        P.readCatalog(dir);
        open(0);
        while (input(S.getTouches())) draw();
    } catch (e) {
        if (e.message === "app exit") throw e;
        S.print("VISOR " + (e.stack || e)); S.fillScreen(bg);
        text(String(e.message || e).substring(0,78),512,300,gold); S.delay(3000);
    } finally {
        if (h > 0) S.nativeFree(h);
        S.keepAwake(false);
    }
    S.exitApp();
})(System);
