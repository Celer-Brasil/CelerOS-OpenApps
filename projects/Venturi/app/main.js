// Venturi - voo sobre o rio. ES5 com renderizador CLRN opcional.
(function (S) {
    "use strict";
    if (!S.setNativeCanvas(true) || S.screenWidth() !== 1024 || S.screenHeight() !== 600) {
        S.print("Venturi requer a Guition S31 em 1024x600");
        S.exitApp();
        return;
    }
    var info = S.getInfo ? S.getInfo() : {};
    // O gesto parte do centro da base. Preserve a borda sem mover a cena.
    var edge = Math.max(7, Math.ceil((info.navigationBarHeight || 0) / 4));
    var buttonH = 600 - edge - 541, mid = 541 + Math.floor(buttonH / 2);
    var core = 0, profile = 0, flags = 0, work = 0, simd = 0;
    var profiles = ["SIMD", "PPA", "DMA2D", "1 CPU", "2 CPU", "JS"];
    if (typeof S.nativeScreen === "function" && info.hasNative) {
        core = S.nativeLoad(S.appDir() + "/flight.bin", 1152);
    }
    if (core < 1) profile = 5;
    var sin = Math.sin, cos = Math.cos, floor = Math.floor;
    var box = S.fillRect, line = S.drawLine, tri = S.fillTriangle;
    var dark = 0x0864, panel = 0x10e6, dim = 0x432e, gray = 0x85ba;
    var ice = 0xe7df, cyan = 0x475f, gold = 0xfe49, red = 0xfa88;
    var mode = core > 0 ? 1 : 0, auto = true, paused = false, held = false;
    var w, h, left, top, horizon, lens;
    var distance = 0, x = 0, y = 20, aimX = 0, aimY = 20, bank = 0;
    var cameraX = 0, cameraY = 41, hits = 0, gates = 0, flash = 0, success = false;
    var synced = false, reuse = false, fps = 0, polys = 0, dirty = true, resetStats = true;

    function clamp(n, lo, hi) { return n < lo ? lo : n > hi ? hi : n; }
    function text(str, px, py, color, size, align) {
        S.setTextDatum(align || 4);
        S.setTextSize(size || 1);
        S.setTextColor(color);
        S.drawString(str, px, py, 2);
    }
    function pad(n) { return n < 10 ? "0" + n : "" + n; }
    function quad(ax, ay, bx, by, cx, cy, dx, dy, c) {
        tri(ax, ay, bx, by, cx, cy, c);
        tri(ax, ay, cx, cy, dx, dy, c);
        polys += 2;
    }
    function button(cx, width, label, active) {
        box(cx - width / 2, 541, width, buttonH, active ? 0x126b : panel);
        box(cx - width / 2, 597 - edge, width, 3, active ? cyan : dim);
        text(label, cx, mid, active ? cyan : ice, 1, 5);
    }
    var shown = {};
    function setView() {
        shown = {};
        w = [704, 1024, 512][mode];
        h = [396, 464, 288][mode];
        left = 512 - w / 2;
        top = 298 - h / 2;
        horizon = top + floor(h * 0.39);
        lens = w * 0.70;
        S.fillScreen(dark);
        var i, j, a;
        for (i = 0; i < 3; i++) {
            a = 18 + 16 * i;
            quad(a, 45, a + 14, 16, a + 25, 16, a + 11, 45, i === 2 ? gold : cyan);
        }
        text("VENTURI", 88, 31, ice, 2);

        line(0, 60, 1023, 60, dim);
        line(0, 535, 1023, 535, dim);
        if (w < 1024) {
            S.drawRect(left - 3, top - 3, w + 6, h + 6, dim);
            for (j = 0; j < 2; j++) {
                var edge = j ? left + w + 12 : left - 12;
                var sign = j ? 1 : -1;
                for (i = -15; i <= 15; i++) {
                    line(edge, 298 + i * 12, edge + sign * (i % 5 ? 9 : 23), 298 + i * 12, i % 5 ? dim : gray);
                }
                tri(edge, 298, edge + 16 * sign, 291, edge + 16 * sign, 305, gold);
            }
            text("VEL", 60, 264, gray, 1, 5);
            text("432", 60, 298, ice, 2, 5);
            text("km/h", 60, 332, gray, 1, 5);
            text("ALT", 964, 264, gray, 1, 5);
            text("m", 964, 332, gray, 1, 5);
            text(w + " x " + h, 512, top - 22, gray, 1, 5);
        }
    }
    // A moldura vai a dois buffers. Redesenhar so o texto que mudou
    // deixa folga para a troca a cada varredura, inclusive nos portais.
    function hud() {
        var alt = Math.round(y), rate = fps ? fps.toFixed(1) : "--";
        if (w < 1024 && shown.alt !== alt) {
            box(917, 273, 94, 50, dark);
            text(pad(alt), 964, 298, ice, 2, 5);
            shown.alt = alt;
        }
        if (shown.profile !== profile) {
            box(349, 10, 146, 42, panel);
            text(profiles[profile] + (core > 0 ? " >" : ""), 422, 31, cyan, 1, 5);
            shown.profile = profile;
        }
        if (shown.gates !== gates) {
            if (shown.gates === undefined) text("ARCOS", 530, 31, gray);
            box(619, 12, 111, 38, dark);
            text(gates > 999 ? Math.round(hits * 100 / gates) + "%" : pad(hits) + "/" + pad(gates), 670, 31, gold, 1, 5);
            shown.gates = gates;
        }
        if (shown.polys !== polys) {
            box(738, 12, 140, 38, dark);
            text(polys + " TRI", 808, 31, gray, 1, 5);
            shown.polys = polys;
        }
        if (shown.rate !== rate) {
            box(879, 12, 140, 38, dark);
            text(rate + " FPS", 1003, 31, cyan, 1, 6);
            shown.rate = rate;
        }
        if (shown.auto !== auto) {
            button(95, 160, auto ? "AUTO" : "MANUAL", auto);
            shown.auto = auto;
        }
        if (shown.paused === undefined) {
            button(269, 164, "TELA  " + (mode + 1) + "/3", false);
            if (!info.navigationBarHeight) button(953, 108, "SAIR", false);
        }
        if (shown.paused !== paused) {
            box(370, 542, 340, 49, dark);
            text(paused ? (info.navigationBarHeight ? "Deslize da base para navegar" : "Voo em pausa") : "Arraste para pilotar", 538, mid, gray, 1, 5);
            button(802, 172, paused ? "VOLTAR" : "PAUSA", paused);
            shown.paused = paused;
        }
        dirty = false;
    }

    // Faixas de cor e silhuetas distantes. Plano de fundo independente da malha.
    var sky = [0x18ed,0x2190,0x3273,0x5336,0x83b7,0xbc38,0xe4b5,0xfd50,0xfe6e];
    function landscape() {
        var i, v, u, r, k, x0, x1, y0, y1;
        var sun = 512 + w * 0.19 - cameraX * 0.5;
        var sy = horizon - h * 0.16, radius = floor(h * 0.117);
        for (i = 0; i < 9; i++) {
            v = top + floor((horizon - top) * i / 9);
            box(left, v, w, top + floor((horizon - top) * (i + 1) / 9) - v, sky[i]);
        }
        S.fillCircle(sun, sy, radius, 0xffb4);
        for (i = 1; i <= 4; i++) {
            v = sy + i * radius * 0.2;
            box(sun - radius, v, radius * 2, i, sky[floor((v - top) * 9 / (horizon - top))]);
        }
        box(left, horizon, w, top + h - horizon, 0x1b54);
        for (i = 1; i <= 4; i++) {
            box(left, horizon + i * i * 3, w, i + 1, 0x24b8);
        }
        for (i = -1; i < 10; i++) {
            u = w / 9;
            x0 = left + i * u - cameraX;
            x1 = x0 + u;
            y0 = horizon - (0.08 + 0.043 * sin(i * 7.8)) * h;
            y1 = horizon - (0.08 + 0.043 * sin((i + 1) * 7.8)) * h;
            quad(x0, horizon, x0, y0, x1, y1, x1, horizon, i % 2 ? 0x93f5 : 0x8354);
            tri(x0, horizon, x0, y0, x0 + u * 0.6, horizon, 0x6af3);
            polys++;
        }
        // Reflexos do sol na agua. O espacamento cresce com a proximidade.
        for (i = 0; i < 13; i++) {
            k = (i + distance * 0.013) % 13;
            r = 5 + k * 1.8;
            box(sun - r + sin(i * 13) * r, horizon + 2 + k * k * 0.85, r * 2, 1 + k * 0.3, 0x763a);
        }
    }

    // Fatias do vale em ordem de profundidade. Reutiliza a aresta da
    // fatia anterior. O recorte em z=48 limita a projecao perto da camera.
    var shade = [0x20ed,0x3950,0x59b2,0x7a74,0x9355];
    var light = [0x62b6,0x8357,0xb3b5,0xdc73,0xfd91];
    var ridge = [], shore = [], height = [];
    for (var n = 0; n < 64; n++) {
        shore[n] = 84 + 13 * sin(n * 2.6);
        ridge[n] = shore[n] + 30 + 19 * cos(n * 1.7);
        height[n] = 60 + 36 * sin(n * 2.1) + 17 * cos(n);
    }
    var lastL = [], lastR = [];
    var step = 96, spacing = 4 * step, shipZ = 128;
    function valley() {
        var base = floor(distance / step), phase = distance % step;
        var i, z, p, edge, index, j, a, b, tint, lastY;
        var bx, tx, ty, by, f, g;
        for (i = 11; i >= 0; i--) {
            z = Math.max(48, 48 + step * i - phase);
            p = lens / z;
            by = horizon + cameraY * p;
            if (i < 11) {
                for (j = -1; j <= 1; j += 2) {
                    index = (base + i + (j > 0 ? 13 : 0)) & 63;
                    a = j > 0 ? lastR : lastL;
                    edge = i ? 0 : phase / step;
                    b = (index + 1) & 63;
                    bx = 512 + (j * (shore[index] + edge * (shore[b] - shore[index])) - cameraX) * p;
                    tx = 512 + (j * (ridge[index] + edge * (ridge[b] - ridge[index])) - cameraX) * p;
                    ty = horizon + (cameraY - height[index] - edge * (height[b] - height[index])) * p;
                    if (j * (a[0] - 512) < w / 2 || j * (bx - 512) < w / 2) {
                        tint = Math.min(3, floor(z / 270));
                        f = shade[tint + (index & 1)];
                        g = light[tint + (index & 1)];
                        tri(a[0], lastY, a[1], a[2], bx, by, f);
                        tri(a[1], a[2], tx, ty, bx, by, ridge[index] > ridge[b] ? g : shade[tint + 1]);
                        tri(a[1], a[2], tx, ty, tx, ty + p * 6, g);
                        polys += 3;
                        line(a[0], lastY, bx, by, 0x7e9d);
                    }
                    a[0] = bx; a[1] = tx; a[2] = ty;
                }
            } else {
                lastL[0] = 512 + (-90 - cameraX) * p;
                lastL[1] = 512 + (-130 - cameraX) * p;
                lastR[0] = 512 + (90 - cameraX) * p;
                lastR[1] = 512 + (130 - cameraX) * p;
                lastL[2] = lastR[2] = horizon - 20 * p;
            }
            lastY = by;
            if (i === 1 || i === 2) {
                // Marcas proximas passam mais rapido que a margem distante.
                for (j = 1; j < 4; j++) {
                    var depth = z - j * step / 4;
                    if (depth < 48) break;
                    var scale = lens / depth;
                    var ry = horizon + cameraY * scale;
                    if (ry >= top + h) break;
                    box(512 + (22 - cameraX) * scale, ry, 7 * scale, 2, 0x34d8);
                    box(512 - (31 + cameraX) * scale, ry, 9 * scale, 2, 0x34d8);
                }
            }
            if (i && i < 7 && by < top + h) {
                var mid = 512 - cameraX * p;
                for (j = -2; j <= 2; j++) {
                    box(mid + (j * 29 + 8 * sin((base + i + j) * 6.7)) * p, by, p * 8, 1 + p * 0.6, 0x34d8);
                }
            }
        }
    }

    // Os centros dos portais e a rota automatica usam a mesma curva.
    function pathX(d) { return 41 * sin(d * 0.0047); }
    function pathY(d) { return 23 + 10 * sin(d * 0.0064); }
    var ringX = [], ringY = [];
    for (n = 0; n <= 8; n++) {
        ringX[n] = cos((n + 0.5) * Math.PI / 4);
        ringY[n] = sin((n + 0.5) * Math.PI / 4);
    }
    function portal(d, z, near) {
        if (z < 36 || z > 980) return;
        var p = lens / z, cx = 512 + (pathX(d) - cameraX) * p;
        var cy = horizon + (cameraY - pathY(d)) * p;
        var outer = 23 * p, inner = 20 * p, i;
        for (i = 0; i < 8; i++) {
            var u = ringX[i], v = ringY[i], a = ringX[i + 1], b = ringY[i + 1];
            quad(cx + u * outer, cy + v * outer, cx + a * outer, cy + b * outer,
                 cx + a * inner, cy + b * inner, cx + u * inner, cy + v * inner,
                 near ? (i % 2 ? gold : 0xfca4) : 0x567b);
            line(cx + u * inner, cy + v * inner, cx + a * inner, cy + b * inner, ice);
        }
    }

    // Malha propria. Eixos locais: direita, cima, frente. Faces convexas
    // com cor fixa, em camadas (asas, fuselagem, canopy e motores).
    var vertices = [
        [0,10,30], [-6,0,-6], [6,0,-6], [0,5,-6], [0,-3,-8],
        [-25,1,-12], [25,1,-12], [-12,4,8], [12,4,8],
        [-16,1,-10], [16,1,-10], [-12,11,-12], [12,11,-12],
        [-9,0,-9], [9,0,-9], [-3,7,2], [3,7,2], [0,11,9],
        [0,9,17], [-5,0,-10], [5,0,-10], [0,1,-12]
    ];
    var faces = [
        [0,7,1,0xfb89],[0,2,8,0xfe07],[7,5,1,red],[8,2,6,0xfc24],
        [5,9,7,ice],[6,8,10,0xff72],[9,13,11,0xfd05],[10,12,14,red],
        [11,13,7,0xfeab],[12,8,14,0xfac6],[1,3,0,0xff0b],[2,0,3,0xfd03],
        [1,4,3,0xb184],[2,3,4,0x8906],[3,15,17,0x157b],[3,17,16,0x1150],
        [15,18,17,cyan],[16,17,18,0x2497],[1,19,21,0x31ac],[2,21,20,0x3190],
        [3,19,20,0x418c],[4,20,19,0x18a8]
    ];
    var px = [], py = [];
    function ship() {
        var i, v, p, c = cos(bank), s = sin(bank);
        for (i = 0; i < vertices.length; i++) {
            v = vertices[i];
            p = lens / (shipZ + v[2]);
            px[i] = 512 + (x - cameraX + c * v[0] + s * v[1]) * p;
            py[i] = horizon + (cameraY - y - c * v[1] + s * v[0]) * p;
        }
        for (i = 0; i < faces.length; i++) {
            v = faces[i];
            tri(px[v[0]], py[v[0]], px[v[1]], py[v[1]], px[v[2]], py[v[2]], v[3]);
        }
        polys += faces.length;
        for (i = 19; i <= 20; i++) {
            var cx = px[i], cy = py[i], r = lens / 62;
            tri(cx - r, cy, cx + r, cy, cx - s * 12, cy + r * (3 + sin(distance * 0.3)), cyan);
            polys++;
            S.fillCircle(cx, cy, r + 2, dark);
            S.fillCircle(cx, cy, r, cyan);
            S.fillCircle(cx, cy, r * 0.6, ice);
        }
    }
    function advance(dt) {
        var before = floor(distance / spacing), oldX = x;
        distance += dt * 0.12;
        if (auto) {
            aimX = pathX(distance + 36);
            aimY = pathY(distance + 36);
        }
        var k = dt / (dt + (auto ? 300 : 110));
        x += (aimX - x) * k;
        y += (aimY - y) * k;
        bank += (clamp((x - oldX) * 18 / dt, -0.72, 0.72) - bank) * dt / (dt + 130);
        cameraX = x * 0.47;
        cameraY = 41 + (y - 20) * 0.30;
        flash -= dt;
        if (distance >= (before + 1) * spacing) {
            var d = (before + 1) * spacing, dx = x - pathX(d), dy = y - pathY(d);
            gates++;
            success = dx * dx + dy * dy < 18 * 18;
            if (success) hits++;
            flash = 460;
            dirty = true;
        }
    }
    function render() {
        if (profile !== 5) {
            // Projetar, rasterizar e entregar ao painel em uma chamada.
            // SWP1 compoe o HUD no mesmo buffer da cena antes de trocar.
            if (dirty) hud();
            var state = Math.round((x + 64) * 16) | (Math.round(y * 16) << 11) |
                (Math.round((bank + 1) * 128) << 21) | (profile << 29);
            var result = S.nativeScreen(core, 0, Math.round(distance * 16), state, left, top, w, h);
            if (result > 0 && result !== 4294967295) {
                polys = result & 16383;
                flags = (result >>> 14) & 15;
                work = ((result >>> 18) & 0x7ff) * 16;
                simd = (result >>> 29) & 1;
                reuse = !!(result & 0x40000000);
                synced = !!(result >>> 31);
                return;
            }
            S.print("VENTURI sem alvo nativo, voltando ao JS");
            profile = 5; dirty = resetStats = true;
        }
        synced = reuse = false;
        polys = 0;
        S.setClip(left, top, w, h);
        landscape();
        valley();
        var next = (floor(distance / spacing) + 1) * spacing;
        for (var d = next + 2 * spacing; d >= next; d -= spacing) {
            portal(d, d - distance + shipZ, d === next);
        }
        ship();
        if (next > spacing) portal(next - spacing, next - spacing - distance + shipZ, true);
        if (flash > 0) text(success ? "+1" : "Fora", 512, top + 35, success ? cyan : red, 2, 5);
        S.clearClip();
        if (dirty) hud();
    }
    function input(t) {
        if (!t.touched) { held = false; return true; }
        if (!held && t.y < 61 && t.x >= 339 && t.x < 510 && core > 0) {
            profile = (profile + 1) % profiles.length;
            fps = flags = work = simd = 0;
            dirty = resetStats = true;
        } else if (!held && t.y >= 536 && t.y < 600 - edge) {
            if (t.x < 182) auto = !auto;
            else if (t.x < 360) {
                mode = (mode + 1) % 3;
                setView(); resetStats = true; fps = 0;
            }
            else if (t.x >= 897) return !!info.navigationBarHeight;
            else if (t.x >= 710) { paused = !paused; resetStats = true; }
            dirty = true;
        } else if (!paused && t.y >= top && t.y < top + h) {
            if (auto) dirty = true;
            auto = false;
            aimX = clamp((t.x - 512) * 150 / w, -58, 58);
            aimY = clamp(23 - (t.y - 298) * 42 / h, 6, 40);
        }
        held = true;
        return true;
    }
    S.keepAwake(true);
    var start = S.millis(), last = start, windows = 0, count = 0, draw = 0, push = 0;
    var least = 16384, most = 0;
    var previous = 0, longest = 0, late = 0, busy = 0, busiest = 0;
    while (true) {
        var touch = S.getTouch();
        if (!w) setView();
        if (!input(touch)) break;
        var now = S.millis(), dt = clamp(now - last, 1, 120);
        last = now;
        if (resetStats) {
            start = now;
            count = draw = push = windows = 0;
            previous = longest = late = busy = busiest = 0;
            least = 16384; most = 0;
            resetStats = false;
        }
        if (paused) {
            if (dirty) render();
            S.delay(30);
        } else {
            advance(dt);
            render();
            var ready = S.millis();
            // getTouch cede ao SO no inicio do proximo quadro. O swap ja apresentou.
            if (!synced) S.present();
            var end = S.millis();
            if (previous) {
                var period = end - previous;
                if (period > longest) longest = period;
                if (period > 25) late++;
            }
            previous = end;
            draw += ready - now;
            push += end - ready;
            count++;
            // O HUD e a escrita do log nao disputam a mesma varredura.
            if (count === 1 && windows && windows <= 6) dirty = true;
            if (polys < least) least = polys;
            if (polys > most) most = polys;
            busy += work;
            if (work > busiest) busiest = work;
            if (end - start >= 2000) {
                fps = 1000 * count / (end - start);
                // Limita as escritas no log persistente a seis janelas por ensaio.
                if (windows++ < 6) S.print("VENTURI " + w + "x" + h + " n=" + count + " ms=" + (end - start) +
                        " fps=" + fps.toFixed(1) + " draw=" + (draw / count).toFixed(1) +
                        " push=" + (push / count).toFixed(1) +
                        " gates=" + hits + "/" + gates + " via=" + profiles[profile] +
                        " tris=" + least + "/" + most + " flags=" + flags + " simd=" + simd +
                        " work=" + (busy / count / 1000).toFixed(1) + "/" + (busiest / 1000).toFixed(1) +
                        " swap=" + (synced ? 1 : 0) + " reuse=" + (reuse ? 1 : 0) + " max=" + longest + " over25=" + late);
                least = 16384; most = 0;
                longest = late = busy = busiest = 0;
                if (windows > 6) dirty = true;
                start = end;
                count = draw = push = 0;
            }
        }
    }
    if (core > 0) S.nativeFree(core);
    S.keepAwake(false);
    S.exitApp();
})(System);
