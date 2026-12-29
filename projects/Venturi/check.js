// Executa o app ES5 com relogio simulado. Nao estima FPS de hardware.
const assert = require("assert");
const fs = require("fs");
const vm = require("vm");
const source = fs.readFileSync(__dirname + "/app/main.js", "utf8");
let time = 0, tick = 0, frames = 0, tris = 0, clip = false, awake, exited;
const labels = new Set(), sizes = new Set(), logs = [];
const touches = {
    300: [265, 565], 650: [265, 565], 1000: [265, 565],
    1100: [835, 103], 1120: [160, 470], 1200: [90, 560],
    1300: [800, 560], 1400: [800, 560], 1540: [950, 560]
};
function valid(...args) {
    assert(args.every(Number.isFinite), "coordenada ou cor invalida: " + args);
}
const System = {
    setNativeCanvas: () => true, screenWidth: () => 1024, screenHeight: () => 600,
    keepAwake: v => { awake = v; }, exitApp: () => { exited = true; },
    millis: () => time, delay: ms => { tris = 0; time += ms; },
    getTouch() {
        assert(tick < 1600, "nao saiu");
        const p = touches[tick++];
        return p ? { touched: true, x: p[0], y: p[1] } : { touched: false };
    },
    present() {
        assert(!clip && tris > 80 && tris < 225);
        assert(tick <= 1300 || tick > 1400, "avancou na pausa");
        tris = 0;
        frames++;
        time += 30 + tick % 67;
    },
    setClip(x, y, w, h) {
        assert(!clip && x * 2 + w === 1024 && y * 2 + h === 596);
        sizes.add(w + "x" + h);
        clip = true;
    },
    clearClip() { clip = false; },
    fillTriangle(...args) {
        assert.strictEqual(args.length, 7);
        valid(...args);
        if (clip) tris++;
    },
    fillRect: valid, drawRect: valid, drawLine: valid, fillCircle: valid, fillScreen: valid,
    setTextDatum: valid, setTextSize: valid, setTextColor: valid,
    drawString(s, ...args) { valid(...args); labels.add(s); },
    print: s => logs.push(s)
};
vm.runInNewContext(source, { System }, { timeout: 8000 });
assert(exited && !awake && frames === 1440);
assert.deepStrictEqual([...sizes], ["704x396", "1024x464", "512x288"]);
for (const label of ["AUTO", "MANUAL", "VOLTAR", "Fora", "+1"]) assert(labels.has(label), label);
for (const size of sizes) assert(logs.some(s => s.includes(size)));
for (const s of logs) assert(/fps=\d+\.\d draw=/.test(s), s);
console.log("OK: " + frames + " quadros, tres telas, voo manual, automatico, pausa e saida.");

// Confere tambem o empacotamento do estado e a volta ao JS sem alvo.
tick = time = tris = 0;
exited = false;
labels.clear();
logs.length = 0;
const paths = new Set();
let released = false, swapped = false;
const native = {
    ...System,
    getInfo: () => ({hasNative:true}),
    appDir: () => "/sd/apps/Venturi",
    nativeLoad(path, kb) {
        assert(path.endsWith("/flight.bin") && kb * 1024 >= 128 + 1024 * 464 * 2);
        return 1;
    },
    nativeFree(handle) { assert.strictEqual(handle, 1); released = true; },
    nativeScreen(handle, index, d, state, left, top, w, h) {
        assert(handle === 1 && index === 0 && d >= 0);
        assert(w === 1024 && h === 464 && left === 0 && top === 66);
        assert((state & 2047) >= 96 && (state & 2047) <= 1952);
        assert(((state >>> 11) & 1023) >= 96 && ((state >>> 11) & 1023) <= 640);
        paths.add(state >>> 29);
        if (tick > 172) return 0xffffffff;
        time += 22;
        swapped = true;
        return (0xe0000000 | (900 << 18) | (9 << 14) | 10542) >>> 0;
    },
    present() { assert(!swapped, "segunda apresentacao apos swap"); time += 16; },
    getTouch() {
        swapped = false;
        ++tick;
        if (tick === 190) return {touched:true, x:950, y:565};
        return {touched: tick > 100 && tick <= 160 && tick % 10 === 0, x:420, y:35};
    }
};
vm.runInNewContext(source, {System:native}, {timeout:1000});
assert.deepStrictEqual([...paths], [0,1,2,3,4]);
assert(labels.has("10542 TRI"));
assert(logs.some(s => s.includes("tris=10542/10542 flags=9 simd=1 work=14.4/14.4 swap=1 reuse=1")));
assert(exited && released && !awake && labels.has("JS >") && tris > 0);
console.log("OK: perfis CLRN, retorno ao JS e liberacao do modulo.");

// O modo amplo seleciona SIMD. Sem SWP1, present volta a ser obrigatorio.
tick = time = 0;
let presents = 0;
const modes = [];
const screens = {
    ...native,
    getTouch() {
        tick++;
        if (tick === 11) return {touched:true, x:950, y:565};
        return {touched:tick <= 8 && tick % 2 === 0, x:260, y:563};
    },
    nativeScreen(handle,index,d,state,left,top,w,h) {
        assert(left*2+w === 1024 && top*2+h === 596);
        if (tick <= 8 && tick % 2 === 0) modes.push([w, state >>> 29]);
        time += 22;
        return w === 1024 ? 0xc0100996 : 0x100b96;
    },
    present() { presents++; }
};
vm.runInNewContext(source, {System:screens}, {timeout:1000});
assert.deepStrictEqual(modes, [[512,0],[704,0],[1024,0],[512,0]]);
assert.strictEqual(presents, 7);
console.log("OK: selecao do perfil e compatibilidade com VID1.");

// Um toque no antigo Sair nao termina o voo no perfil de navegacao.
let navTick = 0;
const navLabels = [];
const stop = new Error("fim");
assert.throws(() => vm.runInNewContext(source, {System: {
    ...screens, getInfo: () => ({hasNative:true,navigationBarHeight:52}),
    getTouch() {
        if (++navTick > 5) throw stop;
        if (navTick === 2) return {touched:true,x:955,y:568};
        if (navTick === 4) return {touched:true,x:805,y:560};
        return {touched:false};
    },
    drawString(s) { navLabels.push(s); }
}}, {timeout:1000}), e => e === stop);
assert(!navLabels.includes("SAIR"));
assert(navLabels.includes("Deslize da base para navegar"));
console.log("OK: barra automatica e dica de navegacao na pausa.");
