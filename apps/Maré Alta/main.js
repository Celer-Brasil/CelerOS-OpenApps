(function (S) {
    "use strict";
    var raster, handle=0, sheet, data, view, tree, now, last, points, bus, controls;
    S.keepAwake(true);
    S.setNativeCanvas(true);
    try {
        data=require("scenes");
        data.$log=function(s) { S.print("C3D: "+s); };
        if (data.bus && typeof Input!=="undefined") bus=Input;
        if (data.native2d) {
            if(typeof S.nativeLoad!=="function") {
                var message="Este jogo requer o firmware da S31 com suporte a CLRN.";
                S.fillScreen(0); S.setTextDatum(0); S.setTextColor(65535); S.setTextSize(1);
                S.drawString(message,24,40,2);
                System.delay(3500);
                throw Error(message);
            }
            handle=S.nativeLoad(S.appDir()+"/world.bin",4);
            if (handle<=0) throw Error("Falha ao abrir o módulo de física");
            data.$native=function (op,value) { return S.nativeCall(handle,0,op,value); };
        }
        if(data.bullet) {
            var level=require("models").levels[0];
            var kb=level.kb+Math.ceil(data.atlas[0]*data.atlas[1]/512);
            if(data.pose_packet && kb<=6141 && S.nativeRead && S.nativeWrite) {
                // Binary strings are opaque. Never decode or concatenate:
                // offsets are bytes, not JavaScript character counts.
                var offset=kb*1024;
                kb+=3;
                data.$packet=function() {
                    var bytes=S.nativeCall(handle,0,109,0);
                    if(bytes>2560 || (bytes&15)) throw Error("Pacote de poses inválido");
                    for(var i=0;i<bytes;i+=256) {
                        var len=Math.min(256,bytes-i),chunk=S.nativeRead(handle,64+i,len);
                        if(chunk===null || S.nativeWrite(raster.handle,offset+i,chunk)!==len)
                            throw Error("Transferência incompleta de poses");
                    }
                    if(bytes) batch(-7,bytes);
                };
            }
            raster=require("c3d").open({dir:S.appDir(),pack:"models",kb:kb,w:1024,h:600,pixelScale:2});
            if(!S.nativeCall(raster.handle,5,0,0)) throw Error("Falha na cena 3D");
        }
        sheet=S.createSprite(data.atlas[0],data.atlas[1]);
        if (!sheet) throw Error("Sem memória para as texturas");
        S.useSprite(sheet);
        if (!S.drawPNG(S.appDir()+"/atlas.png",0,0)) throw Error("Falha ao abrir o atlas");
        if (raster && !S.nativeGrab(raster.handle,level.kb*1024,0,0,data.atlas[0],data.atlas[1]))
            throw Error("Falha ao carregar o atlas na cena 3D");
        S.useSprite(0);
        S.fillScreen(0);
        function batch(op,v) {
            if (!S.nativeCall(raster.handle,5,op,v)) throw Error("Excedido o limite de 512 itens no canvas");
        }
        function pair(a,b) { return (Math.round(a)&65535)|(Math.round(b)<<16); }
        if (raster) data.$canvas={
            fillRect:function(x,y,w,h,color) {
                batch(-3,pair(x,y));batch(-4,pair(w,h));batch(-5,color);
            },
            copySprite:function(id,sx,sy,w,h,x,y) {
                batch(-3,pair(x,y));batch(-4,pair(w,h));batch(-6,pair(sx,sy));
            }
        };
        view=require("draw")(data.$canvas || S,data,sheet);
        // Dividir cenas grandes em lotes sem avançar a simulação durante a carga.
        data.$yield=function () { S.delay(1); };
        data.$millis=function () { return S.millis(); };
        S.delay(1);
        tree=require("tree")(data,Storage);
        function setPose(key,value) { S.nativeCall(raster.handle,0,key,value); }
        last=S.millis();
        var sample=last, frames=0, simulation=0, render=0;
        var deltaLimit=data.bullet?Math.min(200,1000*data.clock.steps/data.clock.ticks):200;
        while (true) {
            points=S.getTouches();
            if (data.touch) {
                controls=view.controls(points);
                points=controls.points;
            }
            if (points.length>1) break;
            now=S.millis();
            if(raster) batch(-2,0);
            view.clear(controls && controls.buttons);
            if (!tree.step(Math.min(deltaLimit,(now-last)>>>0)/1000,view.point(points[0]),view.draw,bus,controls && controls.buttons)) break;
            var pause=view.finish();
            // Efeitos curtos do ES5: depois do quadro, porque playWav bloqueia.
            while (tree.sounds.length) S.playWav(S.appDir()+"/"+tree.sounds.shift());
            var drawn=data.profile?S.millis():0;
            if(raster) {
                tree.render3D(setPose);
                if(!raster.frame(Math.min(200,(now-last)>>>0))) throw Error("Falha ao desenhar a cena");
            }
            if(data.profile) {
                frames++;
                simulation+=(drawn-now)>>>0;
                render+=(S.millis()-drawn)>>>0;
                var span=(S.millis()-sample)>>>0;
                if(span>=3000) {
                    S.print("C3D FPS "+(frames*1000/span).toFixed(2)+" tree_ms "+(simulation/frames).toFixed(1)+
                        " render_ms "+(render/frames).toFixed(1));
                    sample=S.millis();
                    frames=simulation=render=0;
                }
            }
            last=now;
            // With a busy script the display swap may already be complete.
            // Always give the idle task a tick even on the direct video path.
            if(raster && (raster.flags&4)) S.delay(1);
            else S.delay(pause||1);
        }
    } catch (e) {
        S.print("C3D 2D: "+(e.stack||e));
    } finally {
        S.useSprite(0);
        if (sheet) S.deleteSprite(sheet);
        if (raster) raster.close();
        if (handle>0) S.nativeFree(handle);
        S.keepAwake(false);
    }
    S.exitApp();
})(System);
