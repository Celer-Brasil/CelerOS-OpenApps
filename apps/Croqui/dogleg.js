// Regiao de confianca de Powell, como em PlaneGCS (System::solve_DL).
// Implementacao independente ES5. J esparso, sem Eigen ou matriz J'J.
// Cada linha guarda [residuo, indice, derivada, ...]. Indices repetidos
// somam (ex.: dois cantos de um comodo compartilham a mesma coordenada).
function norm2(a) {
    var n = 0;
    for (var i = 0; i < a.length; i++) n += a[i]*a[i];
    return n;
}
function mul(rows,x,out) {
    for (var i = 0; i < rows.length; i++) {
        var r = rows[i], v = 0;
        for (var j = 1; j < r.length; j+=2) v += x[r[j]]*r[j+1];
        out[i] = v;
    }
}
function transpose(rows,y,out) {
    var i;
    for (i = 0; i < out.length; i++) out[i] = 0;
    for (i = 0; i < rows.length; i++) {
        var r = rows[i];
        for (var j = 1; j < r.length; j+=2) out[r[j]] += y[i]*r[j+1];
    }
}
// CGLS a partir de zero da um passo de Gauss-Newton de norma minima
// em esbocos subdeterminados. A primeira iteracao ja da o ponto de Cauchy.
function step(rows,n,radius,budget) {
    var res = rows.map(function(r) { return -r[0]; });
    var g = new Array(n), q = [], i, j;
    transpose(rows,res,g);
    var p = g.slice(), h = [], cauchy, gg = norm2(g), tol = gg*1e-14;
    for (i = 0; i < n; i++) h[i] = 0;
    for (j = 0; j < 32 && gg > Math.max(tol,1e-16); j++) {
        budget.left -= budget.cost;
        if (budget.left < 0) return null;
        mul(rows,p,q);
        var denom = norm2(q);
        if (!(denom > 1e-20)) break;
        var alpha = gg/denom;
        for (i = 0; i < n; i++) h[i] += alpha*p[i];
        if (!j) {
            var len = Math.sqrt(norm2(h));
            if (len >= radius) return h.map(function(v) { return radius*v/len; });
            cauchy = h.slice();
        }
        for (i = 0; i < res.length; i++) res[i] -= alpha*q[i];
        transpose(rows,res,g);
        var next = norm2(g);
        for (i = 0; i < n; i++) p[i] = g[i]+next/gg*p[i];
        gg = next;
    }
    if (!cauchy) return null;
    if (norm2(h) <= radius*radius) return h;
    // Intersecao entre o segundo trecho do dogleg e a esfera de confianca.
    var ab = 0;
    for (i = 0; i < n; i++) {
        h[i] -= cauchy[i];
        ab += cauchy[i]*h[i];
    }
    var bb = norm2(h), c = radius*radius-norm2(cauchy);
    var t = c/(ab+Math.sqrt(ab*ab+bb*c));
    for (i = 0; i < n; i++) h[i] = cauchy[i]+t*h[i];
    return h;
}
function cost(m) {
    var s = 0;
    for (var i = 0; i < m.length; i++) s += m[i][0]*m[i][0];
    return s;
}
function iterate(x,evaluate,budget) {
    var rows = evaluate(x), radius, trial = [], prediction = [];
    var error = cost(rows);
    budget.cost = rows.reduce(function(n,r) { return n+r.length; },x.length);
    radius = Math.max(1,Math.sqrt(error)*0.6);
    for (var k = 0; k < 18 && error > 1e-9 && radius > 0.0001; k++) {
        var h = step(rows,x.length,radius,budget);
        if (!h) break;
        mul(rows,h,prediction);
        var i;
        for (i = 0; i < rows.length; i++) prediction[i] += rows[i][0];
        var reduction = error-norm2(prediction);
        if (!(reduction > 1e-12)) break;
        for (i = 0; i < x.length; i++) trial[i] = x[i]+h[i];
        var candidate = evaluate(trial), value = cost(candidate);
        var ratio = (error-value)/reduction;
        if (ratio > 0.001) {
            var temp = x; x = trial; trial = temp;
            rows = candidate; error = value;
        }
        if (!(ratio >= 0.25)) radius *= 0.25;
        else if (ratio > 0.75 && norm2(h) > 0.64*radius*radius) radius *= 2;
    }
    return {x:x,iterations:k,error:error};
}

// Resolver somente componentes atingidos por uma violacao. Uma diagonal
// valida em cm de outro desenho nao deve mudar por erro de arredondamento.
function affected(G,items,rules,issue) {
    var active = {}, pairs = [];
    function link(a,b,bad) {
        if (bad) active[a[0]] = true;
        if (b) pairs.push([a[0],b[0]]);
    }
    rules.forEach(function(r) { link(r.a,r.b,issue(items,[r])); });
    items.forEach(function(e) {
        if (e.lock) link(e.refs[0],e.refs[1],G.lockIssue([e]));
    });
    var changed = true;
    while (changed) {
        changed = false;
        pairs.forEach(function(p) {
            if (active[p[0]] !== active[p[1]]) {
                active[p[0]] = active[p[1]] = true; changed = true;
            }
        });
    }
    return active;
}
// Percorrer cadeias angulares a partir da referencia. Inicializar a
// direcao das linhas livres antes das iteracoes evita propagar pequenas
// correcoes por dezenas de elos. Fechos e travas continuam no sistema.
function seed(items,rules,active,opt,ids,x) {
    var adj = {}, known = {}, queue = [], hold = {};
    function push(i) {
        if (active[i] && !known[i]) { known[i] = true; queue.push(i); }
    }
    function link(a,b,perp) {
        var row = adj[a] || (adj[a] = []);
        row.push([b,perp]);
    }
    (opt.prefer || []).forEach(function(r) {
        if (r && active[r[0]]) hold[r[0]*128+r[1]*2] = true;
    });
    if (opt.fixed) hold[opt.fixed[0]*128+opt.fixed[1]*2] = true;
    rules.forEach(function(r) {
        if (r.kind === 'fix') hold[r.a[0]*128+r.a[1]*2] = true;
        if (r.kind !== 'parallel' && r.kind !== 'perp') return;
        var a = r.a[0], b = r.b[0];
        if (!active[a] || items[a].kind !== 'line' || items[b].kind !== 'line') return;
        link(a,b,r.kind === 'perp'); link(b,a,r.kind === 'perp');
    });
    function visit(i) {
        var k = i*128, dx = x[ids[k+2]]-x[ids[k]], dy = x[ids[k+3]]-x[ids[k+1]];
        var len = Math.sqrt(dx*dx+dy*dy);
        if (!len) return;
        adj[i].forEach(function(pair) {
            var other = pair[0], base = other*128;
            if (known[other]) return;
            push(other);
            var u = pair[1] ? -dy : dx, v = pair[1] ? dx : dy;
            var a = base+(hold[base+2] ? 2 : 0), b = a === base ? base+2 : base;
            var du = x[ids[b]]-x[ids[a]], dv = x[ids[b+1]]-x[ids[a+1]];
            var scale = Math.sqrt(du*du+dv*dv)/len;
            if (du*u+dv*v < 0) scale = -scale;
            x[ids[b]] = x[ids[a]]+scale*u;
            x[ids[b+1]] = x[ids[a+1]]+scale*v;
        });
    }
    var j = 0;
    for (var id in adj) if (hold[id*128] && hold[id*128+2]) push(+id);
    while (j < queue.length) visit(queue[j++]);
    for (id in adj) {
        push(+id);
        while (j < queue.length) visit(queue[j++]);
    }
}

// Arredondar cada eixo isolado pode perder 1 cm. Comparar os vizinhos
// pelo residuo linearizado e sempre revalidar a geometria inteira depois.
function snap(x,rows) {
    var q = x.map(Math.round), cols = [], errors = [];
    mul(rows,q.map(function(v,i) { return v-x[i]; }),errors);
    rows.forEach(function(r,i) {
        errors[i] += r[0];
        for (var j = 1; j < r.length; j+=2) {
            var col = cols[r[j]] || (cols[r[j]] = {});
            col[i] = (col[i] || 0)+r[j+1];
        }
    });
    for (var pass = 0; pass < 2; pass++) {
        cols.forEach(function(col,i) {
            var g = 0, h = 0, j;
            for (j in col) { g += errors[j]*col[j]; h += col[j]*col[j]; }
            if (2*Math.abs(g) <= h+1e-8) return;
            var d = g > 0 ? -1 : 1;
            if (Math.abs(q[i]+d-x[i]) > 1) return;
            q[i] += d;
            for (j in col) errors[j] += d*col[j];
        });
    }
    return q;
}

module.exports = function(G,key,end,system,issue) {
    function read(x,a,base) {
        var p = [x[a[0]],x[a[1]]];
        if (a.length === 2) return p;
        var q = [x[a[2]],x[a[3]]], t = a[4] === 'perp' ? G.fraction(p,q,base) : a[4];
        return [p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t,t];
    }
    function term(row,a,p,u,v) {
        var t = p[2] || 0;
        if (u) row.push(a[0],u*(1-t));
        if (v) row.push(a[1],v*(1-t));
        if (t) row.push(a[2],u*t,a[3],v*t);
    }
    function vector(x,s) {
        var a = read(x,s[0]), b = read(x,s[1],a);
        return {s:s,a:a,b:b,u:b[0]-a[0],v:b[1]-a[1],len:G.distance(a,b)};
    }
    function derivative(row,z,w,angle) {
        var k = w/Math.max(1e-12,angle ? z.len*z.len : z.len);
        var u = k*(angle ? -z.v : z.u), v = k*(angle ? z.u : z.v);
        term(row,z.s[0],z.a,-u,-v); term(row,z.s[1],z.b,u,v);
    }
    function model(items,rules,active,opt) {
        var ids = {}, initial = [], free = 0, tasks = [];
        items.forEach(function(e,i) {
            if (e.kind === 'dim' || (active && !active[i])) return;
            free += 2*e.p.length;
        });
        function id(r,d) {
            var k = key(items,r,d);
            if (ids[k] === undefined) {
                ids[k] = initial.length;
                initial.push(G.anchor(items,[r[0],r[1]])[d]);
            }
            return ids[k];
        }
        // A ancora e uma combinacao linear dos extremos. Na projecao
        // perpendicular a derivada da fracao some na direcao normal.
        function point(r) {
            var a = [id(r,0),id(r,1)];
            if (r.length === 2) return a;
            var b = end(items,r);
            return a.concat([id(b,0),id(b,1),r[2]]);
        }
        function pair(a,b) { return [point(a),point(b)]; }
        function side(a) { return pair(a,end(items,a)); }
        function pin(a,p) {
            var w = point(a);
            tasks.push(function(x,out) {
                var q = read(x,w);
                for (var d = 0; d < 2; d++) {
                    var row = [q[d]-p[d]];
                    term(row,w,q,1-d,d); out.push(row);
                }
            });
        }
        function length(s,n) {
            tasks.push(function(x,out) {
                var a = vector(x,s), row = [a.len-n];
                derivative(row,a,1,false); out.push(row);
            });
        }
        rules.forEach(function(r) {
            if (active && !active[r.a[0]]) return;
            var kind = r.kind;
            if (kind === 'fix') return pin(r.a,r.p);
            if (kind === 'h' || kind === 'v' || kind === 'co') {
                var a = point(r.a), b = point(r.b);
                tasks.push(function(x,out) {
                    if (kind !== 'h') out.push([x[a[0]]-x[b[0]],a[0],1,b[0],-1]);
                    if (kind !== 'v') out.push([x[a[1]]-x[b[1]],a[1],1,b[1],-1]);
                });
            } else if (kind === 'on') {
                var pt = point(r.a), line = side(r.b);
                tasks.push(function(x,out) {
                    var z = vector(x,line), p = read(x,pt);
                    var t = G.fraction(z.a,z.b,p), k = Math.max(1e-8,z.len);
                    var u = -z.v/k, v = z.u/k;
                    var row = [u*(p[0]-z.a[0])+v*(p[1]-z.a[1])];
                    term(row,pt,p,u,v); term(row,line[0],z.a,u*(t-1),v*(t-1));
                    term(row,line[1],z.b,-t*u,-t*v); out.push(row);
                    if (active && (t === 0 || t === 1)) {
                        var e = line[t], q = t ? z.b : z.a;
                        out.push([(p[0]-q[0])*v-(p[1]-q[1])*u,pt[0],v,pt[1],-u,e[0],-v,e[1],u]);
                    }
                });
            } else {
                var s = side(r.a), t = side(r.b);
                var scale = Math.min(vector(initial,s).len,vector(initial,t).len);
                tasks.push(function(x,out) {
                    var a = vector(x,s), b = vector(x,t), angle = kind !== 'equal';
                    var k = angle ? scale : 1, diff = a.len-b.len;
                    if (angle) {
                        // Angulo modulo pi. A derivada continua util mesmo
                        // ao pedir perpendicular entre duas paralelas.
                        diff = Math.atan2(a.v*b.u-a.u*b.v,a.u*b.u+a.v*b.v);
                        if (kind === 'perp') diff += Math.PI/2;
                        diff -= Math.round(diff/Math.PI)*Math.PI;
                    }
                    var row = [diff*k];
                    derivative(row,a,k,angle); derivative(row,b,-k,angle);
                    out.push(row);
                });
            }
        });
        items.forEach(function(e) {
            if (e.lock && (!active || active[e.refs[0][0]])) length(pair(e.refs[0],e.refs[1]),e.lock);
        });
        if (opt.fixed && opt.fixed.length === 2) pin(opt.fixed,G.anchor(items,opt.fixed));
        var hard = tasks.length;
        (opt.prefer || []).forEach(function(r) {
            if (r && r.length === 2 && active[r[0]]) pin(r,G.anchor(items,r));
        });
        if (opt.rotate) {
            var edge = side(opt.rotate);
            length(edge,vector(initial,edge).len);
        }
        function evaluate(x) {
            var rows = [];
            for (var j = 0; j < tasks.length; j++) tasks[j](x,rows);
            return rows;
        }
        function result(x) {
            return G.follow(items.map(function(e,i) {
                if (e.kind === 'dim' || !active[i]) return e;
                var copy = G.translate(e,0,0);
                copy.p.forEach(function(p,j) {
                    for (var d = 0; d < 2; d++) {
                        var ix = ids[i*128+j*2+d];
                        if (ix !== undefined) p[d] = Math.round(x[ix]);
                    }
                });
                return copy;
            }));
        }
        if (active) seed(items,rules,active,opt,ids,initial);
        return {x:initial,free:free,evaluate:evaluate,result:result,
            relax:function() { var had = tasks.length > hard; tasks.length = hard; return had; },
            // Romper o ciclo modelo -> equacoes -> modelo ao soltar o gesto.
            // O Duktape pode assim liberar as capturas por contagem de referencias.
            release:function() { tasks.length = 0; ids = initial = items = rules = active = opt = null; }};
    }
    function diagnose(items,rules) {
        var m = model(items,rules,null,{}), rows = m.evaluate(m.x), sys = system();
        m.release();
        rows.forEach(function(r) {
            var row = {};
            for (var j = 1; j < r.length; j+=2) row[r[j]] = (row[r[j]] || 0)+r[j+1];
            sys.add(row,0);
        });
        return {dof:m.free-sys.rank(),dependent:rows.length-sys.rank()};
    }
    function solve(items,rules,opt,accept) {
        var active = affected(G,items,rules,issue), m = model(items,rules,active,opt);
        var budget = {left:60000}, tries = 0;
        do {
            var fit = iterate(m.x.slice(),m.evaluate,budget);
            tries += fit.iterations;
            if (fit.error < 1 && fit.x.every(isFinite)) {
                var next = m.result(fit.x);
                if (!accept(next)) {
                    next = m.result(snap(fit.x,m.evaluate(fit.x)));
                    if (!accept(next)) continue;
                }
                m.release();
                return {items:next,iterations:tries,method:'DogLeg'};
            }
        } while (budget.left > 0 && m.relax());
        m.release();
        return {error:budget.left < 0 ? 'Cálculo muito complexo. Simplifique as restrições.' :
            'Sem solução em centímetros. Confira as medidas e os pontos fixos.'};
    }
    return {solve:solve,diagnose:diagnose};
};
