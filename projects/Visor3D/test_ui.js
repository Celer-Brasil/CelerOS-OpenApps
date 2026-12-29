// Percorre o painel ES5 com orcamentos simulados. Sem estimar FPS da placa.
const assert = require("node:assert/strict"), vm = require("vm"), fs = require("fs");
for (const ppa of [true,false]) {
    const modes = [], sizes = [], frames = [];
    let n = -1, closed = false;
    const taps = {10:[820,500],12:[820,500],52:[970,500],62:[340,330],
        65:[820,300],67:[820,300],69:[820,300],71:[820,300],73:[820,300],
        75:[820,370],77:[820,370],79:[820,370],81:[820,370],84:[990,32]};
    const System = {
        screenWidth:()=>1024,screenHeight:()=>600,setNativeCanvas:()=>true,getInfo:()=>({hasNative:true}),
        appDir:()=>"/app",millis:()=>22*n,keepAwake(){},fillScreen(){},exitApp(){},nativeFree(){closed=true;},
        nativeLoad:(_,kb)=>ppa || kb===2304 ? 1 : 0,
        getTouches(){
            const t=taps[++n]; assert.ok(n<=84);
            return t ? [{id:1,x:t[0],y:t[1]}] : [];
        },
        nativeCall(h,fn,k,v) {
            if (fn===5 && k===4) modes.push(v);
            if (fn===1 && k===6) return (n>=20 && n<52 ? 7 : 23)*320000;
            return 1;
        },
        nativeScreen(h,fn,t,scale,x,y,w,height) {
            frames.push(scale); sizes.push(w);
            return scale===1 ? 68 : 4;
        },
        print(s){assert.ok(!s.includes("erro"),s);}
    };
    const panel = {label(){},hud(){},meter(){},readCatalog(){}};
    vm.runInNewContext(fs.readFileSync(__dirname+"/app/main.js","utf8"),{
        System,FS:{listDir:()=>["modelo.glb"]},require:name=>name==="painel" ? panel : {load:()=>({total:100})}
    });
    assert.ok(closed);
    assert.deepEqual(modes,[0,1,2,3,4,0]);
    assert.deepEqual(frames.slice(0,11),[0,0,0,0,0,0,2,2,2,2,0]);
    assert.equal(frames[19],2); assert.equal(frames[51],0);
    assert.equal(sizes[52],1024); assert.equal(frames[61],2); assert.equal(sizes[63],736);
    assert.equal(frames.includes(1),ppa);
    assert.ok(sizes.includes(640) && sizes.includes(512));
}
console.log("OK: cinco materiais, troca de escala, giro, pausa, tela cheia e fallback sem PPA.");

// O X antigo nao responde no modo de navegacao. Saida do SO libera o CLRN.
let count=0, released=false, navHud=false;
const navSystem = {
    screenWidth:()=>1024,screenHeight:()=>600,setNativeCanvas:()=>true,
    getInfo:()=>({hasNative:true,navigationBarHeight:52}),
    appDir:()=>"/app",millis:()=>22*count,keepAwake(){},fillScreen(){},exitApp(){},
    print(s){assert.ok(!s.includes("erro"),s);},nativeLoad:()=>1,nativeFree(){ released=true; },nativeCall:()=>1,nativeScreen:()=>4,
    getTouches() {
        if (++count===4) throw "OS_EXIT";
        return count===2 ? [{x:980,y:35,id:0}] : [];
    }
};
const navPanel={label(){},meter(){},readCatalog(){},hud(...args){navHud=args.at(-1);}};
assert.throws(()=>vm.runInNewContext(fs.readFileSync(__dirname+"/app/main.js","utf8"),{
    System:navSystem,FS:{listDir:()=>["modelo.glb"]},require:name=>name==="painel" ? navPanel : {load:()=>({total:100})}
},{timeout:1000}), e=>e==="OS_EXIT");
assert(navHud && released && count===4);
console.log("OK: navegacao sem X e liberacao do visor pelo sistema.");
