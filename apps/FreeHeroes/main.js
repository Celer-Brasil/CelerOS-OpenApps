// O modulo usa coordenadas do painel. Um contato codificado em y * 1024 + x + 1.
(function(S) {
    var h=0, base=S.appDir(), info=S.getInfo();
    try {
        if(info.board!=="guition-s31" || !info.hasNative || !S.setNativeCanvas(true) ||
           S.screenWidth()!==1024 || S.screenHeight()!==600) throw Error("Requer Guition S31 com CLRN");
        // Ao reabrir por Recentes, nao entregue o toque de selecao ao jogo.
        if (info.navigationBarHeight) {
            while (S.getTouches().length) S.delay(12);
        }
        // A tela de carga da lugar ao primeiro quadro sem atrasar o motor.
        if (info.navigationBarHeight) {
            S.fillScreen(0x1082);
            S.setTextColor(0xffff);
            S.drawString("FreeHeroes", 48, 212, 4);
            S.setTextColor(0xbdf7);
            S.drawString("Para mostrar a navegação, deslize para cima do centro da borda inferior.", 48, 278, 2);
            S.present();
        }
        h=S.nativeLoad(base+"/battle.bin",301);
        if(h<1) throw Error("Falha ao carregar o módulo");
        S.keepAwake(true);
        var prev=S.millis(), now, p, pos, state;
        var save=300*1024, i, size, cached=-1, scene;
        var scenes=["city","map","vale","tide","ash"],path;
        var slots=["/sd/freeheroes0.sav","/sd/freeheroes1.sav"];
        S.nativeCall(h,0,-2,prev);
        for(i=0;i<2;i++) S.nativeCall(h,0,-4,S.nativeLoadFile(h,save,slots[i]));
        while(true){
            now=S.millis();
            p=S.getTouches();
            pos=p.length>1 ? 1048576 : p.length ? p[0].x+p[0].y*1024+1 : 0;
            state=S.nativeCall(h,0,Math.max(1,now-prev),pos);
            prev=now;
            if(state===2) break;
            if(state===3 || state===4){
                size=S.nativeCall(h,0,-5,0);
                S.nativeCall(h,0,-6,S.nativeSaveFile(h,save,size,slots[state-3])?1:0);
                state=1;
            }
            if(state===1){
                scene=S.nativeCall(h,0,-7,0);
                if(scene!==cached){
                    path="/sd/freeheroes/v030/"+scenes[scene]+".bin";
                    size=S.nativeLoadFile(h,0,path);
                    if(size<0 || S.nativeCall(h,0,-8,size)!==1)
                        throw Error("Cena ausente ou inválida "+path);
                    cached=scene;
                }
                if(S.nativeScreen(h,0,-3,0,0,0,1024,600)!==1)
                    throw Error("Falha ao desenhar");
            }
            System.delay(Math.max(1,20-(S.millis()-now)));
        }
    }catch(e){
        if(e==="OS_EXIT" || (e && e.celerExit)) throw e;
        S.print("FreeHeroes "+e);
        S.fillScreen(0x1084);S.setTextColor(0xffff);
        S.drawString(String(e.message||e),24,100,2);
        S.present();System.delay(3000);
    }finally{
        if(h>0) S.nativeFree(h);
        S.keepAwake(false);
    }
    S.exitApp();
})(System);
