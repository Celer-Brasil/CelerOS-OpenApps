// SceneTree 2D da C3D. O mesmo módulo roda no Node e no Duktape da placa.
module.exports = function (data, storage) {
    "use strict";
    var globals = {}, tree = {}, next = data.main, down, focus, hover, held, buttons, quit = false;
    
function gdEq(a,b) {
    if(a===b) return true;
    if(!Array.isArray(a)||!Array.isArray(b)||a.length!==b.length) return false;
    for(var i=0;i<a.length;i++) if(!gdEq(a[i],b[i])) return false;
    return true;
}
function gdCount(a,b) {
    if(typeof a==="string") return gdCountStr(a,String(b));
    var count=0;
    for(var i=0;i<a.length;i++) if(gdEq(a[i],b)) count++;
    return count;
}
function gdFind(a,b) {
    if(typeof a==="string") return a.indexOf(b);
    for(var i=0;i<a.length;i++) if(gdEq(a[i],b)) return i;
    return -1;
}
function gdHas(a,b) {
    if(Array.isArray(a)) return gdFind(a,b)>=0;
    if(typeof a==="string") return a.indexOf(b)>=0;
    return Object.prototype.hasOwnProperty.call(a,b);
}
function gdErase(a,b) {
    if(typeof a==="string") return;
    if(!Array.isArray(a)) { delete a[b]; return; }
    var i=gdFind(a,b); if(i>=0) a.splice(i,1);
}
function gdGet(a,k,b) { return Object.prototype.hasOwnProperty.call(a,k)?a[k]:b; }
function gdAdd(a,b) { return Array.isArray(a)?(a.length===3?[a[0]+b[0],a[1]+b[1],a[2]+b[2]]:[a[0]+b[0],a[1]+b[1]]):a+b; }
function gdMul(a,b) { return Array.isArray(a)?(a.length===3?[a[0]*b,a[1]*b,a[2]*b]:[a[0]*b,a[1]*b]):a*b; }
function gdInside(x,y,w,h,p) { return p[0]>=x&&p[1]>=y&&p[0]<x+w&&p[1]<y+h; }
function gdPosmod(x,n) {
    if(!n) throw Error("posmod: divisor zero");
    var r=x%n;
    return r===0 ? 0 : (r<0)!==(n<0) ? r+n : r;
}
function gdInt(x) { return x<0?Math.ceil(x):Math.floor(x); }
// Funcoes globais do Godot 4 com a mesma formula, para os dois compiladores ES5.
function gdSub(a,b) { return Array.isArray(a)?(a.length===3?[a[0]-b[0],a[1]-b[1],a[2]-b[2]]:[a[0]-b[0],a[1]-b[1]]):a-b; }
function gdRound(x) { return x<0?-Math.round(-x):Math.round(x); }
function gdFmod(x,y) { return x%y; }
function gdWrap(x,lo,hi) { return lo+gdPosmod(x-lo,hi-lo); }
function gdLerp(a,b,t) { return gdAdd(a,gdMul(gdSub(b,a),t)); }
function gdRemap(x,a,b,c,d) { return c+(x-a)*(d-c)/(b-a); }
function gdSmoothstep(a,b,x) { var t=Math.max(0,Math.min(1,(x-a)/(b-a))); return t*t*(3-2*t); }
function gdSnapped(x,s) { return s===0?x:Math.floor(x/s+0.5)*s; }
function gdEqApprox(a,b) { return a===b || Math.abs(a-b)<Math.max(1e-5,1e-5*Math.abs(a)); }
function gdZeroApprox(x) { return Math.abs(x)<1e-5; }
function gdRandRange(a,b) { return a+Math.random()*(b-a); }
function gdRandi() { return Math.floor(Math.random()*4294967296); }
function gdRandomize() {}
function gdRange(a,b,c) {
    var start=0,stop=a,step=1,n,r=[];
    if(arguments.length===2) { start=a; stop=b; }
    else if(arguments.length===3) { start=a; stop=b; step=c; }
    if(step>0) for(n=start;n<stop;n+=step) r.push(n);
    else if(step<0) for(n=start;n>stop;n+=step) r.push(n);
    return r;
}
function gdValues(d) { var r=[],k; for(k in d) if(Object.prototype.hasOwnProperty.call(d,k)) r.push(d[k]); return r; }
function gdSize(a) { return Array.isArray(a)||typeof a==="string"?a.length:a&&typeof a==="object"?Object.keys(a).length:0; }
function gdEmpty(a) { return gdSize(a)===0; }
function gdClear(a) {
    if(Array.isArray(a)) a.length=0;
    else for(var k in a) if(Object.prototype.hasOwnProperty.call(a,k)) delete a[k];
}
// Dictionary e iterado pela chave, como no Godot. Arrays e textos voltam como estao.
function gdIter(a) { return a&&typeof a==="object"&&!Array.isArray(a)?Object.keys(a):a; }
function gdBegins(s,p) { return s.indexOf(p)===0; }
function gdEnds(s,p) { return p.length===0 || s.lastIndexOf(p)===s.length-p.length; }
function gdReplace(s,a,b) { return a===""?s:s.split(a).join(b); }
function gdCountStr(s,a) {
    if(!a) return 0;
    var n=0,i=0;
    while((i=s.indexOf(a,i))>=0) { n++; i+=a.length; }
    return n;
}
function gdPad(s,n) { s=String(s); return s.length>=n?s:Array(n-s.length+1).join("0")+s; }
function gdRepeat(s,n) { return n>0?Array(n+1).join(s):""; }
function gdTrimPrefix(s,p) { return s.indexOf(p)===0?s.slice(p.length):s; }
function gdTrimSuffix(s,p) { return p && s.lastIndexOf(p)===s.length-p.length?s.slice(0,s.length-p.length):s; }
function gdToInt(s) { var v=parseInt(s,10); return isNaN(v)?0:gdInt(v); }
function gdToFloat(s) { var v=parseFloat(s); return isNaN(v)?0:v; }
function gdSpec(v,spec) {
    var m=/^([<>^-]?)(0?)(\d*)(?:\.(\d+))?([a-zA-Z])?$/.exec(spec);
    var out=String(v),pad,width=+m[3]||0,left=m[1]==="<" || m[1]==="-";
    if(m[5]==="d") out=String(gdInt(v));
    if(m[4]!==undefined) out=typeof v==="number"?v.toFixed(+m[4]):out.slice(0,+m[4]);
    if(m[5]==="x"||m[5]==="X") { out=(gdInt(v)>>>0).toString(16); if(m[5]==="X") out=out.toUpperCase(); }
    if(m[5]==="o") out=(gdInt(v)>>>0).toString(8);
    if(m[5]==="c") out=String.fromCharCode(v);
    if(m[5]==="e") out=Math.abs(v).toExponential(m[4]!==undefined?+m[4]:6);
    if(width>out.length) {
        pad=Array(width-out.length+1).join(" ");
        out=m[2]&&typeof v==="number"?(v<0?"-"+gdPad(out.slice(1),width-1):gdPad(out,width)):
            m[1]==="^"?pad.slice(0,(width-out.length)>>1)+out+pad.slice(0,width-out.length-((width-out.length)>>1)):
            left?out+pad:pad+out;
    }
    return out;
}
// "{}" posicional, "{nome}" por chave e "{{" literal, como String.format.
function gdFormat(s,values) {
    var next=0;
    return s.replace(/\{\{|\}\}|\{([^{}:]*)(?::([^{}]*))?\}/g,function(all,key,spec){
        if(all==="{{") return "{";
        if(all==="}}") return "}";
        // "{}" consome os valores em ordem; "{0}" e "{nome}" escolhem a chave.
        var k=key===""?next++:key;
        return gdSpec(Array.isArray(values)?values[+k]:values[k],spec||"");
    });
}
// str() do Godot para print e push_*: numeros, vetores, dicionarios e nos.
function gdStr(v) {
    if(typeof v==="number") return String(Math.round(v*1e6)/1e6);
    if(Array.isArray(v)) return "["+v.map(gdStr).join(", ")+"]";
    if(v===null || v===undefined) return "<null>";
    if(typeof v==="object") {
        if(typeof v.name==="string" && v.children) return v.name;
        var keys=Object.keys(v),i;
        for(i=0;i<keys.length;i++) keys[i]=keys[i]+": "+gdStr(v[keys[i]]);
        return "{"+keys.join(", ")+"}";
    }
    return String(v);
}
function gdText(args) {
    var i,out=[];
    for(i=0;i<args.length;i++) out.push(gdStr(args[i]));
    return out.join(" ");
}
// Metodo como Callable: uma unica funcao amarrada por objeto e nome, para
// disconnect e is_connected reconhecerem a mesma referencia.
function gdMethod(o,name) {
    var m=o.$methods || (o.$methods=Object.create(null));
    var f=m[name];
    if(!f) { f=o[name].bind(o); f.$base=o[name]; f.$owner=o; m[name]=f; }
    return f;
}

var scripts={
"res://main.gd":function(m){
m._process=function(_delta){
if(gdInput.is_action_just_pressed("pause")){
if((m._state===1)){
m._on_pause_pressed();
}else{
if((m._state===2)){
m._on_resume_pressed();
}
}
}
if((m._state!==1)){
return;
}
if((_delta>0.04)){
_delta=0.04;
}
if(m._right.cpu){
m._run_cpu(_delta);
}
};m._process.$owner=m;
m._input=function(_event){
if((m._state!==1)){
return;
}
if((_event.type==='InputEventScreenTouch')){
if((!_event.pressed)){
if((_event.index===m._left_index)){
m._left_touch=false;
m._left.touch_y=(-1.0);
}
if((_event.index===m._right_index)){
m._right_touch=false;
m._right.touch_y=(-1.0);
}
return;
}
if(((_event.position[1]<90.0)&&(_event.position[0]>440.0)&&(_event.position[0]<584.0))){
return;
}
if((_event.position[0]<512.0)){
m._left_touch=true;
m._left_index=_event.index;
m._left.touch_y=_event.position[1];
}else{
if((m._players===2)){
m._right_touch=true;
m._right_index=_event.index;
m._right.touch_y=_event.position[1];
}
}
}else{
if((_event.type==='InputEventScreenDrag')){
if(((_event.index===m._left_index)&&m._left_touch)){
m._left.touch_y=_event.position[1];
}else{
if(((_event.index===m._right_index)&&m._right_touch)){
m._right.touch_y=_event.position[1];
}
}
}
}
};m._input.$owner=m;
m._run_cpu=function(_delta){var _dy,_step,_target;
_target=m.CENTER_Y;
if((m._ball.direction[0]>0.0)){
_target=gdAdd(m._ball.position[1],m._cpu_offset);
}
_dy=sub(_target,m._right.position[1]);
if(((_dy<4.0)&&(_dy>(-4.0)))){
_dy=0.0;
}
_step=(m.CPU_SPEED * _delta);
if((_dy>_step)){
_dy=_step;
}else{
if((_dy<(-_step))){
_dy=(-_step);
}
}
invalidateLayout();m._right.position[1]=Math.max(m.TOP,Math.min(m.BOTTOM,gdAdd(m._right.position[1],_dy)));
};m._run_cpu.$owner=m;
m._bounce=function(_area,_paddle,_dir){var _offset;
if((_area.name!=="Ball")){
return;
}
_offset=Math.max((-1.0),Math.min(1.0,(sub(_area.position[1],_paddle.position[1])/m.REACH)));
_area.direction=unit(vec(Number(_dir),(_offset * 1.1)));
_area.boost();
m._cpu_offset=gdRandRange((-m.CPU_AIM),m.CPU_AIM);
};m._bounce.$owner=m;
m._point=function(_side){
if((_side===0)){
m._score_left=gdAdd(m._score_left,1);
m.get_node("Hud/LeftScore").text=String(m._score_left);
}else{
m._score_right=gdAdd(m._score_right,1);
m.get_node("Hud/RightScore").text=String(m._score_right);
}
if(((m._score_left>=m.WIN_SCORE)||(m._score_right>=m.WIN_SCORE))){
m._finish(_side);
return;
}
if((_side===0)){
m._ball.reset(1);
}else{
m._ball.reset((-1));
}
m._cpu_offset=gdRandRange((-m.CPU_AIM),m.CPU_AIM);
};m._point.$owner=m;
m._finish=function(_side){var _heading;
m._state=3;
m._ball.frozen=true;
m._ball.position=vec(512.0,m.CENTER_Y);
m._left.frozen=true;
m._right.frozen=true;
m._drop_touches();
_heading="Jogador 1 venceu!";
if((m._players===1)){
if((_side===0)){
_heading="Você venceu!";
}else{
_heading="A CPU venceu";
}
}else{
if((_side===1)){
_heading="Jogador 2 venceu!";
}
}
m.get_node("Over/Heading").text=_heading;
m.get_node("Over/Detail").text=formatText("%d x %d",[m._score_left,m._score_right]);
m.get_node("Over/Resume").visible=false;
m.get_node("Over/Again").visible=true;
m.get_node("Hud").visible=false;
m.get_node("Over").visible=true;
};m._finish.$owner=m;
m._drop_touches=function(){
m._left_touch=false;
m._right_touch=false;
m._left.touch_y=(-1.0);
m._right.touch_y=(-1.0);
};m._drop_touches.$owner=m;
m._on_one_player_pressed=function(){
m._start(1);
};m._on_one_player_pressed.$owner=m;
m._on_two_players_pressed=function(){
m._start(2);
};m._on_two_players_pressed.$owner=m;
m._on_again_pressed=function(){
m._start(m._players);
};m._on_again_pressed.$owner=m;
m._on_pause_pressed=function(){
if((m._state!==1)){
return;
}
m._state=2;
m._ball.frozen=true;
m._left.frozen=true;
m._right.frozen=true;
m._drop_touches();
m.get_node("Over/Heading").text="Pausado";
m.get_node("Over/Detail").text="A bola espera onde parou.";
m.get_node("Over/Again").visible=false;
m.get_node("Over/Resume").visible=true;
m.get_node("Hud").visible=false;
m.get_node("Over").visible=true;
};m._on_pause_pressed.$owner=m;
m._on_resume_pressed=function(){
if((m._state!==2)){
return;
}
m._state=1;
m._ball.frozen=false;
m._left.frozen=false;
m._right.frozen=false;
m.get_node("Over").visible=false;
m.get_node("Hud").visible=true;
};m._on_resume_pressed.$owner=m;
m._on_menu_pressed=function(){
m._state=0;
m._ball.frozen=true;
m._left.frozen=true;
m._right.frozen=true;
m._ball.position=vec(512.0,m.CENTER_Y);
m._left.position=vec(m.LEFT_X,m.CENTER_Y);
m._right.position=vec(m.RIGHT_X,m.CENTER_Y);
m._drop_touches();
m.get_node("Over").visible=false;
m.get_node("Hud").visible=false;
m.get_node("Start").visible=true;
};m._on_menu_pressed.$owner=m;
m._start=function(_players){
m._players=_players;
m._state=1;
m._score_left=0;
m._score_right=0;
m.get_node("Hud/LeftScore").text="0";
m.get_node("Hud/RightScore").text="0";
m._left.position=vec(m.LEFT_X,m.CENTER_Y);
m._right.position=vec(m.RIGHT_X,m.CENTER_Y);
m._left.solo=(_players===1);
m._right.cpu=(_players===1);
m._cpu_offset=0.0;
m._drop_touches();
m._left.frozen=false;
m._right.frozen=false;
m._ball.frozen=false;
m._ball.reset(sub(mul(randomRange(0,1),2),1));
m.get_node("Start").visible=false;
m.get_node("Over").visible=false;
m.get_node("Hud").visible=true;
m.get_node("Hud/PauseBtn").visible=true;
};m._start.$owner=m;
m._on_left_entered=function(_area){
m._bounce(_area,m._left,1);
};m._on_left_entered.$owner=m;
m._on_right_entered=function(_area){
m._bounce(_area,m._right,(-1));
};m._on_right_entered.$owner=m;
m._on_left_wall_entered=function(_area){
if((_area.name==="Ball")){
m._point(1);
}
};m._on_left_wall_entered.$owner=m;
m._on_right_wall_entered=function(_area){
if((_area.name==="Ball")){
m._point(0);
}
};m._on_right_wall_entered.$owner=m;
m._on_ceiling_entered=function(_area){
if(((_area.name==="Ball")&&(_area.direction[1]<0.0))){
_area.direction=vec(_area.direction[0],(-_area.direction[1]));
}
};m._on_ceiling_entered.$owner=m;
m._on_floor_entered=function(_area){
if(((_area.name==="Ball")&&(_area.direction[1]>0.0))){
_area.direction=vec(_area.direction[0],(-_area.direction[1]));
}
};m._on_floor_entered.$owner=m;
m.WIN_SCORE=7;
m.CPU_SPEED=430.0;
m.CPU_AIM=34.0;
m.REACH=57.0;
m.TOP=52.0;
m.BOTTOM=548.0;
m.LEFT_X=48.0;
m.RIGHT_X=976.0;
m.CENTER_Y=300.0;
m._state=0;
m._players=1;
m._score_left=0;
m._score_right=0;
m._cpu_offset=0.0;
m._left_index=(-1);
m._right_index=(-1);
m._left_touch=false;
m._right_touch=false;
m.$ready=function(){m._ball=m.get_node("Ball");m._left=m.get_node("Left");m._right=m.get_node("Right");};},
"res://ball.gd":function(m){
m._process=function(_delta){
if(m.frozen){
return;
}
if((m._wait>0.0)){
m._wait=sub(m._wait,_delta);
return;
}
if((_delta>0.04)){
_delta=0.04;
}
m._speed=gdAdd(m._speed,(_delta * m.RAMP));
if((m._speed>m.MAX_SPEED)){
m._speed=m.MAX_SPEED;
}
m.position=gdAdd(m.position,mul((m._speed * _delta),m.direction));
};m._process.$owner=m;
m.reset=function(_serve){
m.direction=unit(vec(Number(_serve),gdRandRange((-0.5),0.5)));
m.position=m._initial_pos;
m._speed=m.START_SPEED;
m._wait=m.SERVE_WAIT;
};m.reset.$owner=m;
m.boost=function(){
m._speed=gdAdd(m._speed,m.HIT_BOOST);
if((m._speed>m.MAX_SPEED)){
m._speed=m.MAX_SPEED;
}
};m.boost.$owner=m;
m.START_SPEED=320.0;
m.RAMP=10.0;
m.HIT_BOOST=16.0;
m.MAX_SPEED=700.0;
m.SERVE_WAIT=0.8;
m.direction=[-1, 0];
m.frozen=false;
m._speed=m.START_SPEED;
m._wait=0.0;
m.$ready=function(){m._initial_pos=m.position;};},
"res://paddle.gd":function(m){
m._ready=function(){var _n;
_n=String(m.name).toLowerCase();
m._up=gdAdd(_n,"_move_up");
m._down=gdAdd(_n,"_move_down");
};m._ready.$owner=m;
m._process=function(_delta){var _input;
if((m.frozen||m.cpu)){
return;
}
if((m.touch_y>=0.0)){
invalidateLayout();m.position[1]=Math.max(m.TOP,Math.min(m.BOTTOM,m.touch_y));
return;
}
_input=sub(gdInput.get_action_strength(m._down),gdInput.get_action_strength(m._up));
if(m.solo){
_input=gdAdd(_input,sub(gdInput.get_action_strength("right_move_down"),gdInput.get_action_strength("right_move_up")));
if((_input>1.0)){
_input=1.0;
}else{
if((_input<(-1.0))){
_input=(-1.0);
}
}
}
invalidateLayout();m.position[1]=Math.max(m.TOP,Math.min(m.BOTTOM,gdAdd(m.position[1],((_input * m.MOVE_SPEED) * _delta))));
};m._process.$owner=m;
m.MOVE_SPEED=560.0;
m.TOP=52.0;
m.BOTTOM=548.0;
m.touch_y=(-1.0);
m.solo=false;
m.cpu=false;
m.frozen=false;
m._up="";
m._down="";}
};
// InputMap do projeto. O teclado chega em usos HID, o gamepad em bitmasks
// do CelerOS. Nenhum evento é injetado no sistema pelo jogo.
function createInput() {
    var bindings=data.actions, actions=Object.keys(bindings);
    var state=Object.create(null), keys={}, pad=[], axes=[], mods=0, pointer=null, handled=false;
    var padBits=[0,1,2,3,8,10,9,11,12,4,5], dpadBits=[0,2,3,1];
    var api={};
    function entry(name) {
        if (!state[name]) throw Error("Ação não configurada: "+name);
        return state[name];
    }
    actions.forEach(function (name) {
        state[name]={raw:0,strength:0,pressed:false,manual:0};
    });
    function contribution(b) {
        switch (b[0]) {
            case "key": return keys[b[1]] && (mods & b[2])===b[2]?1:0;
            case "mouse": return pointer && b[1]===1?1:0;
            case "pad": return pad[b[1]]?1:0;
            case "axis": return Math.max(0,(axes[b[1]]||0)*b[2]);
        }
        return 0;
    }
    function refresh() {
        for (var i=0;i<actions.length;i++) {
            var name=actions[i],s=state[name],map=bindings[name],dead=map[0],events=map[1];
            var raw=s.touch?1:s.manual,strength=raw;
            for (var j=0;j<events.length;j++) {
                var v=contribution(events[j]);
                raw=Math.max(raw,v);
                if (events[j][0]==="axis" && v<1) v=dead>=1?0:Math.max(0,(v-dead)/(1-dead));
                strength=Math.max(strength,v);
            }
            s.raw=raw;
            s.strength=strength;
            if (s.pressed!==(strength>0)) {
                s.pressed=strength>0;
                if (s.pressed) s.down=true;
                else s.up=true;
            }
        }
    }
    api.is_action_pressed=function (name) { return entry(name).pressed; };
    api.is_action_just_pressed=function (name) { return !api.physicsStep && !!(entry(name).down || (api.physicsStep===0 && entry(name).nextDown)); };
    api.is_action_just_released=function (name) { return !api.physicsStep && !!(entry(name).up || (api.physicsStep===0 && entry(name).nextUp)); };
    api.get_action_strength=function (name) { return entry(name).strength; };
    api.get_action_raw_strength=function (name) { return entry(name).raw; };
    api.get_axis=function (neg,pos) { return entry(pos).strength-entry(neg).strength; };
    api.get_vector=function (left,right,up,down,dz) {
        var x=entry(right).raw-entry(left).raw,y=entry(down).raw-entry(up).raw,r=Math.sqrt(x*x+y*y);
        if (dz===undefined || dz<0)
            dz=(bindings[left][0]+bindings[right][0]+bindings[up][0]+bindings[down][0])*0.25;
        if (r<=dz) return [0,0];
        var gain=r>1?1/r:(r-dz)/((1-dz)*r);
        return [x*gain,y*gain];
    };
    api.action_press=function (name,strength) {
        entry(name).manual=strength===undefined?1:Math.min(1,Math.max(0,strength));
        refresh();
    };
    api.action_release=function (name) { api.action_press(name,0); };
    api.is_key_pressed=api.is_physical_key_pressed=function (key) { return !!keys[key]; };
    api.is_mouse_button_pressed=function (button) { return button===1 && !!pointer; };
    api.is_joy_button_pressed=function (device,button) { return device===0 && !!pad[button]; };
    api.get_joy_axis=function (device,axis) { return device===0?axes[axis]||0:0; };
    api.has_action=function (name) { return !!state[name]; };
    api.get_actions=function () { return actions.slice(); };
    api.action_get_deadzone=function (name) { return bindings[name][0]; };
    viewport.set_input_as_handled=function () { handled=true; };
    viewport.is_input_handled=function () { return handled; };
    function route(n,method,ev) {
        if (!n || handled || !n.$inside) return;
        for (var i=n.children.length-1;i>=0 && !handled;i--) route(n.children[i],method,ev);
        if (!handled && n[method]) n[method](ev);
    }
    function send(ev,kind,id) {
        var autoloads=Object.keys(globals);
        function dispatch(method) {
            route(tree.current_scene,method,ev);
            for (var i=autoloads.length-1;i>=0 && !handled;i--) route(globals[autoloads[i]],method,ev);
        }
        handled=false;
        ev.is_pressed=function () { return !!ev.pressed; };
        ev.is_echo=function () { return !!ev.echo; };
        ev.is_action=function (action) {
            return !!bindings[action] && bindings[action][1].some(function (b) {
                return b[0]===kind && b[1]===id && (kind!=="key" || (mods&b[2])===b[2]) &&
                    (kind!=="axis" || ev.axis_value*b[2]>0);
            });
        };
        ev.is_action_pressed=function (action,allowEcho) {
            return !!(ev.pressed && (!ev.echo || allowEcho) && ev.is_action(action));
        };
        ev.is_action_released=function (action) { return !ev.pressed && ev.is_action(action); };
        dispatch("_input");
        if (!handled && !(ev.position && hit(ev.position))) dispatch("_unhandled_input");
    }
    function keyboard(bus) {
        for (var i=0;i<64;i++) {
            var key=bus.poll();
            if (!key) break;
            var code=data.keys[key.key],echo=!!keys[code];
            mods=(key.mods|key.mods>>4)&15;
            if (!code) continue;
            keys[code]=!!key.down;
            refresh();
            send({type:"InputEventKey",keycode:code,physical_keycode:code,pressed:!!key.down,
                echo:echo && !!key.down,ctrl_pressed:!!(mods&1),shift_pressed:!!(mods&2),
                alt_pressed:!!(mods&4),meta_pressed:!!(mods&8)},"key",code);
        }
    }
    function gamepad(p) {
        var i,v;
        if (!p || !p.seq) return;
        for (i=0;i<15;i++) {
            v=!!(i<11?p.buttons & (1<<padBits[i]):p.dpad & (1<<dpadBits[i-11]));
            if (v===!!pad[i]) continue;
            pad[i]=v;
            refresh();
            send({type:"InputEventJoypadButton",button_index:i,pressed:v,device:0},"pad",i);
        }
        var a=[p.lx,p.ly,p.rx,p.ry,p.buttons&64?127:0,p.buttons&128?127:0];
        for (i=0;i<a.length;i++) {
            v=(a[i]||0)/127;
            if (v===(axes[i]||0)) continue;
            axes[i]=v;
            refresh();
            send({type:"InputEventJoypadMotion",axis:i,axis_value:v,pressed:Math.abs(v)>0.5,device:0},"axis",i);
        }
    }
    api.begin=function (p,bus,buttons) {
        var old=pointer;
        if (data.touch) {
            var changed=false;
            for (var i=0;i<data.touch.length;i++) {
                var name=data.touch[i][0],s=entry(name),value=!!(buttons && buttons[name]);
                if (!!s.touch!==value) {
                    s.touch=value;
                    changed=true;
                }
            }
            if (changed) refresh();
        }
        if (bus) {
            if (bus.poll) keyboard(bus);
            if (bus.padState) gamepad(bus.padState());
        }
        pointer=p;
        if (!!p!==!!old) {
            refresh();
            send({type:"InputEventScreenTouch",index:0,pressed:!!p,position:p||old});
            if (data.emulate_mouse)
                send({type:"InputEventMouseButton",button_index:1,pressed:!!p,position:p||old},"mouse",1);
        } else if (p && !gdEq(p,old)) {
            send({type:"InputEventScreenDrag",index:0,position:p,relative:sub(p,old)});
            if (data.emulate_mouse)
                send({type:"InputEventMouseMotion",position:p,relative:sub(p,old)});
        }
    };
    api.end=function (count) {
        for (var i=0;i<actions.length;i++) {
            var s=state[actions[i]];
            s.nextDown=!count && (s.down || s.nextDown);
            s.nextUp=!count && (s.up || s.nextUp);
            s.down=s.up=false;
        }
    };
    return api;
}

// Controles e retângulos em coordenadas lógicas. As dimensões iniciais,
// o tema e os mínimos intrínsecos vêm do processo de importação do Godot.
function rect2(x,y,w,h) {
    if (Array.isArray(x)) { w=y[0]; h=y[1]; y=x[1]; x=x[0]; }
    var box=Object.create(rectMethods);
    box.position=[x||0,y||0]; box.size=[w||0,h||0];
    return box;
}
var rectMethods={
    get end() { return gdAdd(this.position,this.size); },
    get_center:function () { return gdAdd(this.position,gdMul(this.size,0.5)); },
    get_area:function () { return this.size[0]*this.size[1]; },
    has_area:function () { return this.size[0]>0 && this.size[1]>0; },
    has_point:function (p) { return gdInside(this.position[0],this.position[1],this.size[0],this.size[1],p); },
    intersects:function (b,borders) {
        var a0=this.position,b0=b.position,a1=this.end,b1=b.end;
        return borders?a0[0]<=b1[0] && a0[1]<=b1[1] && b0[0]<=a1[0] && b0[1]<=a1[1]:
            a0[0]<b1[0] && a0[1]<b1[1] && b0[0]<a1[0] && b0[1]<a1[1];
    }
};
function controlMethods(proto) {
    proto.get_position=function () { return this.position.slice(); };
    proto.set_position=function (v) { this.position=v.slice(); };
    proto.get_global_position=function () { return this.global_position; };
    proto.set_global_position=function (v) { this.global_position=v; };
    proto.get_rect=function () { return rect2(this.position,this.size); };
    proto.get_global_rect=function () { return rect2(this.global_position,this.size); };
    proto.get_size=function () { return this.size.slice(); };
    proto.set_size=function (v) {
        var min=this.get_combined_minimum_size();
        this.size=[Math.max(v[0],min[0]),Math.max(v[1],min[1])];
    };
    proto.get_minimum_size=function () { return (this.minimum || [0,0]).slice(); };
    proto.get_custom_minimum_size=function () { return this.custom_minimum_size.slice(); };
    proto.set_custom_minimum_size=function (v) { this.custom_minimum_size=v.slice(); };
    proto.get_combined_minimum_size=function () {
        var a=this.minimum || [0,0],b=this.custom_minimum_size || [0,0];
        return [Math.max(a[0],b[0]),Math.max(a[1],b[1])];
    };
    proto.is_visible=function () { return this.visible!==false; };
    proto.is_visible_in_tree=function () {
        if (!this.$inside) return false;
        for (var n=this;n;n=n.$parent) if (n.visible===false) return false;
        return true;
    };
    proto.set_visible=function (v) { this.visible=!!v; };
    proto.get_text=function () { return this.text; };
    proto.set_text=function (s) { this.text=s; };
    proto.is_disabled=function () { return !!this.disabled; };
    proto.set_disabled=function (v) { this.disabled=!!v; };
    function buttonChanged(n) {
        // Texturas por estado ou estilos do tema: o botão precisa repintar ao mudar.
        if (data.buttonTextures && n.type==="TextureButton") invalidate(n);
        if (n.styles || n.icon_states) invalidate(n);
    }
    // A S31 so envia a posicao com o dedo pousado: sem mouse, nunca ha hover,
    // como um BaseButton sob InputEventScreenTouch no Godot.
    proto.is_hovered=function () { return false; };
    proto.get_draw_mode=function () {
        if (this.disabled) return 3;
        if (this.$pressing && this.action_mode===1 && this.toggle_mode) return this.$pressedState?0:1;
        if (this.button_pressed) return this.toggle_mode && hover===this?4:1;
        return hover===this?2:0;
    };
    proto.is_pressed=function () { return !!this.button_pressed; };
    proto.set_pressed=function (v) { this.button_pressed=v; };
    proto.set_pressed_no_signal=function (v) {
        if (this.toggle_mode && this.$pressedState!==!!v) {
            this.$pressedState=!!v;
            buttonChanged(this);
        }
    };
    Object.defineProperty(proto,"button_pressed",{
        get:function () { return this.toggle_mode?!!this.$pressedState:!!this.$pressing; },
        set:function (v) {
            if (!this.$inside) { this.$pressedState=v; return; }
            if (!this.toggle_mode || !!v===this.$pressedState) return;
            this.$pressedState=!!v;
            buttonChanged(this);
            emit(this,"toggled",[!!v]);
        }
    });
    function rangeValue(n,v,silent) {
        if ((n.type==="HSlider" || n.type==="ProgressBar" || n.type==="TextureProgressBar") && n.$inside) {
            if (n.step>0) v=n.min_value+Math.round((v-n.min_value)/n.step)*n.step;
            v=Math.max(n.min_value,Math.min(n.max_value,v));
            if (v===n.$rangeValue) return;
            n.$rangeValue=v;
            if (data.retained) invalidate(n);
            if (!silent) emit(n,"value_changed",[v]);
        } else n.$rangeValue=v;
    }
    Object.defineProperty(proto,"value",{
        get:function () { return this.$rangeValue; },
        set:function (v) { rangeValue(this,v,false); }
    });
    proto.set_value_no_signal=function (v) { rangeValue(this,v,true); };
    proto.set_value=function (v) { this.value=v; };
    proto.get_value=function () { return this.value; };
    proto.set_columns=function (v) { this.columns=v; };
    proto.get_columns=function () { return this.columns; };
    proto.queue_sort=function () { queueGrid(this); };
}

var pendingGrids=[];
function queueGrid(n) {
    if (n && n.type==="GridContainer" && !n.$sorting && !n.$queued) {
        n.$queued=true;
        pendingGrids.push(n);
    }
}
// Distribuir primeiro as faixas fixas. Uma faixa expansível nunca pode
// ficar menor que o maior mínimo dos controles que a ocupam.
function distribute(sizes,expand,available,gap) {
    var i,count=0,remaining=available-gap*(sizes.length-1),changed=true;
    for (i=0;i<sizes.length;i++) {
        if (expand[i]) count++;
        else remaining-=sizes[i];
    }
    while (changed && count) {
        changed=false;
        for (i=0;i<sizes.length;i++) if (expand[i] && sizes[i]*count>remaining) {
            remaining-=sizes[i]; count--; expand[i]=false; changed=true;
        }
    }
    if (!count) return;
    var share=Math.floor(remaining/count),extra=Math.floor(remaining)-share*count;
    for (i=0;i<sizes.length;i++) if (expand[i]) sizes[i]=share+(extra-- > 0?1:0);
}
function sortGrid(grid) {
    var cells=[],widths=[],heights=[],ex=[],ey=[],i,n,col,row;
    var cols=Math.max(1,Math.floor(grid.columns)),gap=grid.grid_gap;
    for (i=0;i<grid.children.length;i++) {
        n=grid.children[i];
        if (n.visible===false || !n.size) continue;
        col=cells.length%cols; row=Math.floor(cells.length/cols);
        var min=n.get_combined_minimum_size();
        widths[col]=Math.max(widths[col]||0,min[0]);
        heights[row]=Math.max(heights[row]||0,min[1]);
        if (n.size_flags_horizontal&2) ex[col]=true;
        if (n.size_flags_vertical&2) ey[row]=true;
        cells.push([n,min]);
    }
    var mw=0,mh=0;
    for (i=0;i<widths.length;i++) mw+=widths[i]+(i?gap[0]:0);
    for (i=0;i<heights.length;i++) mh+=heights[i]+(i?gap[1]:0);
    grid.minimum=[mw,mh];
    grid.set_size(grid.size);
    distribute(widths,ex,grid.size[0],gap[0]);
    distribute(heights,ey,grid.size[1],gap[1]);
    var x=0,y=0;
    for (i=0;i<cells.length;i++) {
        col=i%cols; row=Math.floor(i/cols);
        if (!col && i) { x=0; y+=heights[row-1]+gap[1]; }
        n=cells[i][0];
        var fx=n.size_flags_horizontal,fy=n.size_flags_vertical;
        var w=fx&1?widths[col]:cells[i][1][0],h=fy&1?heights[row]:cells[i][1][1];
        var dx=widths[col]-w,dy=heights[row]-h;
        n.position=[x+(fx&8?dx:fx&4?Math.floor(dx/2):0),y+(fy&8?dy:fy&4?Math.floor(dy/2):0)];
        n.size=[w,h];
        x+=widths[col]+gap[0];
    }
}
function flushGrids() {
    while (pendingGrids.length) {
        var n=pendingGrids.shift();
        n.$queued=false;
        if (!n.$inside) continue;
        n.$sorting=true;
        sortGrid(n);
        n.$sorting=false;
    }
}

// Colisões 2D analíticas em coordenadas lógicas. Incluído só em cenas físicas.
function createPhysics(proto) {
    var cfg=data.physics2d, bodies=[], areas=[], delta=1/cfg.ticks;
    var EPS=1e-7;
    function dot3(a,b) { return dot(a,b)+a[2]*b[2]; }
    function dot(a,b) { return a[0]*b[0]+a[1]*b[1]; }
    function rotate(v,c,s) { return [v[0]*c-v[1]*s,v[0]*s+v[1]*c]; }
    function shape(n,x,y,w,h,r,a,layer,mask,way) {
        var c=Math.cos(a),s=Math.sin(a);
        return {owner:n,x:x,y:y,w:w,h:h,r:r,u:[c,s],v:[-s,c],
            ex:Math.abs(c)*w+Math.abs(s)*h+r,ey:Math.abs(s)*w+Math.abs(c)*h+r,
            layer:layer,mask:mask,way:way};
    }
    // Caminho curto para corpos na raiz com uma só forma. Comparar também
    // componentes dos vetores, pois GDScript pode escrever position.x no lugar.
    function unchanged(n) {
        var parent=n.$parent,s=n.$single,ch;
        if (!s || !parent || parent.$parent || parent.rotation || parent.position &&
                (parent.position[0] || parent.position[1])) return false;
        ch=s.source;
        return n.position[0]===n.$world[0] && n.position[1]===n.$world[1] &&
            (n.rotation||0)===n.$angle && n.collision_layer===s.layer && n.collision_mask===s.mask &&
            !ch.disabled && ch.position[0]===s.px && ch.position[1]===s.py && ch.rotation===s.rot &&
            ch.one_way_collision===s.way;
    }
    function sync(n) {
        if (unchanged(n)) return;
        var t=transform(n),p=t[0],angle=t[1],i,ch,v;
        var list=n.$shapes||[],count=0,children=n.$ownerColliders||n.children;
        // Plataformas e mapas geralmente ficam parados. Reaproveitar os eixos
        // sem perder alterações por script, animação ou troca de máscara.
        var moved=!n.$world || n.$world[0]!==p[0] || n.$world[1]!==p[1] || n.$angle!==angle;
        if (n.tile_boxes) {
            if (!moved) return;
            list=[];
            for (i=0;i<n.tile_boxes.length;i++) {
                var b=n.tile_boxes[i];
                list.push(shape(n,p[0]+b[0]+b[2]/2,p[1]+b[1]+b[3]/2,b[2]/2,b[3]/2,0,0,b[4],b[5],b[6]));
            }
            count=list.length;
        } else for (i=0;i<children.length;i++) {
            ch=children[i];
            if (ch.type!=="CollisionShape2D" || ch.disabled || ch.separation) continue;
            var old=list[count];
            if (!moved && old && old.source===ch && old.px===ch.position[0] && old.py===ch.position[1] &&
                old.rot===ch.rotation && old.layer===n.collision_layer && old.mask===n.collision_mask &&
                old.way===ch.one_way_collision) {
                count++;
                continue;
            }
            v=angle?rotate(ch.position,Math.cos(angle),Math.sin(angle)):ch.position;
            var item=shape(n,p[0]+v[0],p[1]+v[1],ch.box?ch.box[0]:0,ch.box?ch.box[1]:0,ch.radius||0,
                angle+(ch.rotation||0),n.collision_layer,n.collision_mask,ch.one_way_collision);
            if(ch.boundary) {
                var normal=ch.shape.normal,theta=angle+(ch.rotation||0)+Math.atan2(normal[0],-normal[1]);
                var depth=1638000,offset=ch.shape.distance-depth;
                item=shape(n,item.x+Math.sin(theta)*offset,item.y-Math.cos(theta)*offset,
                    3276700,depth,0,theta,n.collision_layer,n.collision_mask,false);
            }
            item.source=ch; item.index=ch.$index===undefined?count:ch.$index;
            if(item.way && ch.one_way_collision_direction) {
                var theta2=angle+(ch.rotation||0);
                item.direction=rotate(unit(ch.one_way_collision_direction),Math.cos(theta2),Math.sin(theta2));
            }
            item.px=ch.position[0];
            item.py=ch.position[1];
            item.rot=ch.rotation;
            list[count++]=item;
        }
        list.length=count;
        n.$single=count===1 && !n.tile_boxes && n.$shapeCount===1?list[0]:null;
        var x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
        for (i=0;i<count;i++) {
            var q=list[i];
            q.left=q.x-q.ex; q.right=q.x+q.ex;
            q.top=q.y-q.ey; q.bottom=q.y+q.ey;
            if (q.left<x0) x0=q.left;
            if (q.top<y0) y0=q.top;
            if (q.right>x1) x1=q.right;
            if (q.bottom>y1) y1=q.bottom;
        }
        n.$left=x0; n.$top=y0; n.$right=x1; n.$bottom=y1;
        n.$shapes=list;
        n.$world=p;
        n.$angle=angle;
        n.$mask=n.collision_mask; n.$layer=n.collision_layer;
    }
    function register(n) {
        if (n.type==="Area2D") {
            areas.push(n);
            n.$overlap=[];
        } else if (n.type==="CharacterBody2D" || n.type==="StaticBody2D" || n.type==="AnimatableBody2D" || n.type==="RigidBody2D" || n.type==="PhysicalBone2D" || n.tile_boxes) {
            bodies.push(n);
        } else return;
        n.$shapeCount=0;
        for (var i=0;i<n.children.length;i++)
            if (n.children[i].type==="CollisionShape2D") n.$shapeCount++;
        n.$single=null;
        sync(n);
    }
    function unregister(n) {
        var list=n.type==="Area2D"?areas:bodies;
        var i=list.indexOf(n);
        if (i<0) return;
        list.splice(i,1);
        for (i=0;i<areas.length;i++) {
            var a=areas[i],idx=a.$overlap.indexOf(n);
            if (idx>=0) {
                a.$overlap.splice(idx,1);
                emit(a,n.type==="Area2D"?"area_exited":"body_exited",[n]);
            }
        }
    }
    function extent(b,axis) {
        return b.w*Math.abs(dot(b.u,axis))+b.h*Math.abs(dot(b.v,axis));
    }
    // SAT contínuo: intervalo em que as projeções nos quatro eixos se cruzam.
    function boxes(a,b,motion) {
        // Transitório vertical puro sobre células sem rotação. Os eixos
        // horizontais já foram filtrados pelo volume varrido.
        if (!motion[0] && motion[1] && !a.u[1] && !b.u[1]) {
            if (a.right<=b.left || a.left>=b.right) return null;
            if (a.bottom<=b.top && motion[1]>0)
                return a.bottom+motion[1]>=b.top?{t:(b.top-a.bottom)/motion[1],normal:[0,-1],depth:0}:null;
            if (a.top>=b.bottom && motion[1]<0)
                return a.top+motion[1]<=b.bottom?{t:(b.bottom-a.top)/motion[1],normal:[0,1],depth:0}:null;
        }
        var d=[a.x-b.x,a.y-b.y],axes=[a.u,a.v,b.u,b.v];
        var enter=-Infinity,exit=Infinity,normal=null,depth=Infinity,push;
        for (var i=0;i<4;i++) {
            var axis=axes[i],radius=extent(a,axis)+extent(b,axis);
            var x=dot(d,axis),speed=dot(motion,axis),pen=radius-Math.abs(x);
            if (pen<depth) { depth=pen; push=gdMul(axis,x<0?-1:1); }
            if (Math.abs(speed)<EPS) {
                if (pen<=EPS) return null;
                continue;
            }
            var t=-x/speed,dt=radius/Math.abs(speed);
            if (t-dt>enter) {
                enter=t-dt;
                normal=gdMul(axis,speed<0?1:-1);
            }
            exit=Math.min(exit,t+dt);
            if (exit<enter || exit<=0 || enter>1) return null;
        }
        if (depth>EPS) return {t:0,normal:push,depth:depth};
        if (enter < -EPS || !normal) return null;
        return {t:Math.max(0,enter),normal:normal,depth:0};
    }
    // Raio contra um retângulo dilatado por um disco. Testar as quatro
    // quinas circulares evita falsos contatos com a caixa envolvente.
    function rounded(circle,rect,motion) {
        var d=[circle.x-rect.x,circle.y-rect.y],r=circle.r+rect.r;
        var x=dot(d,rect.u),y=dot(d,rect.v),dx=dot(motion,rect.u),dy=dot(motion,rect.v);
        var w=rect.w,h=rect.h,px=x-Math.min(w,Math.max(-w,x)),py=y-Math.min(h,Math.max(-h,y));
        var len=Math.sqrt(px*px+py*py),best=null;
        function result(t,nx,ny,depth) {
            return {t:t,normal:rotate([nx,ny],rect.u[0],rect.u[1]),depth:depth};
        }
        if (len<r-EPS) {
            if (len>EPS) return result(0,px/len,py/len,r-len);
            if (w-Math.abs(x)<h-Math.abs(y)) return result(0,x<0?-1:1,0,r+w-Math.abs(x));
            return result(0,0,y<0?-1:1,r+h-Math.abs(y));
        }
        var vv=dx*dx+dy*dy;
        if (vv<EPS*EPS) return null;
        var i,j,t;
        for (i=-1;i<=1;i+=2) {
            if (dx*i<0) {
                t=(i*(w+r)-x)/dx;
                if (t>=-EPS && t<=1 && Math.abs(y+t*dy)<=h) best=result(Math.max(t,0),i,0,0);
            }
            if (dy*i<0) {
                t=(i*(h+r)-y)/dy;
                if (t>=-EPS && t<=1 && Math.abs(x+t*dx)<=w && (!best || t<best.t)) best=result(Math.max(t,0),0,i,0);
            }
            for (j=-1;j<=1;j+=2) {
                var vx=x-i*w,vy=y-j*h,proj=vx*dx+vy*dy,disc=proj*proj-vv*(vx*vx+vy*vy-r*r);
                if (disc<=0 || proj>=0) continue;
                t=(-proj-Math.sqrt(disc))/vv;
                if (t>=-EPS && t<=1 && (!best || t<best.t) && (vx+dx*t)*i>=-EPS && (vy+dy*t)*j>=-EPS)
                    best=result(Math.max(0,t),(vx+dx*t)/r,(vy+dy*t)/r,0);
            }
        }
        return best;
    }
    function sweep(a,b,m) {
        if (a.r) return rounded(a,b,m);
        if (!b.r) return boxes(a,b,m);
        var hit=rounded(b,a,gdMul(m,-1));
        if (hit) hit.normal=gdMul(hit.normal,-1);
        return hit;
    }
    function touches(a,b) {
        if (a.$right<=b.$left || a.$left>=b.$right || a.$bottom<=b.$top || a.$top>=b.$bottom) return false;
        var x,y;
        for (var i=0;i<a.$shapes.length;i++) {
            x=a.$shapes[i];
            for (var j=0;j<b.$shapes.length;j++) {
                y=b.$shapes[j];
                if (!(x.mask & y.layer) || x.right<=y.left || x.left>=y.right ||
                    x.bottom<=y.top || x.top>=y.bottom) continue;
                if ((!x.r && !y.r && !x.u[1] && !y.u[1]) || sweep(x,y,[0,0])) return true;
            }
        }
        return false;
    }
    function monitor(a) {
        var list=[],prev=a.$overlap,i,b;
        if (a.monitoring) {
            for (i=0;i<areas.length;i++) {
                b=areas[i];
                if (a!==b && b.monitorable && touches(a,b)) list.push(b);
            }
            for (i=0;i<bodies.length;i++) if (touches(a,bodies[i])) list.push(bodies[i]);
        }
        a.$overlap=list;
        var changed=prev.length!==list.length;
        for (i=0;i<prev.length;i++) if (list.indexOf(prev[i])<0)
            emit(a,prev[i].type==="Area2D"?"area_exited":"body_exited",[prev[i]]);
        for (i=0;i<list.length;i++) if (prev.indexOf(list[i])<0) {
            changed=true;
            emit(a,list[i].type==="Area2D"?"area_entered":"body_entered",[list[i]]);
        }
        return changed;
    }
    function cast(n,m,ignore) {
        var best=null,i,j,k,a,b,c,h;
        var left=n.$left+Math.min(0,m[0]),right=n.$right+Math.max(0,m[0]);
        var top=n.$top+Math.min(0,m[1]),bottom=n.$bottom+Math.max(0,m[1]);
        for (i=0;i<bodies.length;i++) {
            b=bodies[i];
            if (b===n || b===ignore || (n.$ignore && n.$ignore.indexOf(b)>=0) ||
                (b.$ignore && b.$ignore.indexOf(n)>=0) || b.$left>right || b.$right<left ||
                b.$top>bottom || b.$bottom<top) continue;
            for (j=0;j<b.$shapes.length;j++) {
                c=b.$shapes[j];
                if (c.left>right || c.right<left || c.top>bottom || c.bottom<top) continue;
                if (!(n.collision_mask & c.layer) && !(c.mask & n.collision_layer)) continue;
                for (k=0;k<n.$shapes.length;k++) {
                    a=n.$shapes[k];
                    h=sweep(a,c,m);
                    if (!h) continue;
                    if (c.way && (dot(h.normal,c.direction||c.v)>-0.999 || dot(m,c.direction||c.v)<=0)) continue;
                    if (!best || h.t<best.t || (h.t===best.t && h.depth>best.depth)) {
                        h.body=b;
                        h.shape=a; h.remote=c.index;
                        best=h;
                    }
                }
            }
        }
        return best;
    }
    function shift(n,amount) {
        // Uma translação preserva os eixos e a orientação de todas as formas.
        var dx=amount[0],dy=amount[1],p=n.$world;
        if (!dx && !dy) return;
        if (!n.$parent || (!n.$parent.$parent && !n.$parent.rotation))
            n.position=[n.position[0]+dx,n.position[1]+dy];
        else n.global_position=[p[0]+dx,p[1]+dy];
        n.$world=[p[0]+dx,p[1]+dy];
        n.$left+=dx; n.$right+=dx; n.$top+=dy; n.$bottom+=dy;
        for (var i=0;i<n.$shapes.length;i++) {
            var s=n.$shapes[i];
            s.x+=dx; s.y+=dy;
            s.left+=dx; s.right+=dx; s.top+=dy; s.bottom+=dy;
        }
    }
    // Conservar os resultados que o script pode guardar, sem criar cinco
    // closures em cada contato. As leituras públicas devolvem cópias.
    function Contact() {}
    function colliderShape(n,index) {
        for(var i=0;i<n.children.length;i++) {
            var c=n.children[i];
            if(/^Collision(Shape|Polygon)/.test(c.type) && index--===0) return c;
        }
        return null;
    }
    Contact.prototype.get_collider=function () { return this.body; };
    Contact.prototype.get_collider_id=Contact.prototype.get_collider_rid=function(){return this.body.$rid||0;};
    Contact.prototype.get_collider_shape_index=function(){return this.remote||0;};
    Contact.prototype.get_collider_shape=function(){return colliderShape(this.body,this.remote||0);};
    Contact.prototype.get_local_shape=function(){return colliderShape(this.owner,this.local||0);};
    Contact.prototype.get_depth=function(){return this.depth||0;};
    Contact.prototype.get_collision_count=function(){return 1;};
    Contact.prototype.get_collider_velocity=function(){
        return (this.body.linear_velocity||this.body.velocity||this.body.constant_linear_velocity||gdMul(this.normal,0)).slice();
    };
    Contact.prototype.get_angle=function(up){
        var d=this.normal.length===3?dot3(this.normal,up||[0,1,0]):dot(this.normal,up||[0,-1]);
        return Math.acos(Math.max(-1,Math.min(1,d)));
    };
    Contact.prototype.get_normal=function () { return this.normal.slice(); };
    Contact.prototype.get_position=function () { return this.point.slice(); };
    Contact.prototype.get_travel=function () { return this.travel.slice(); };
    Contact.prototype.get_remainder=function () { return this.remainder.slice(); };
    function collide(n,m,test,margin,ignore) {
        var h=cast(n,m,ignore);
        if (!h) {
            if (!test) shift(n,m);
            return null;
        }
        var axis=h.normal;
        // Manter a margem nas paredes e rampas. Uma folga menor no piso
        // plano evita alternar entre queda e repouso sob gravidade fraca.
        var flat=n.up_direction && dot(n.up_direction,axis)>1-EPS;
        var gap=flat && !h.depth?Math.min(margin,0.0125):margin;
        var c=new Contact(),push=h.depth+gap;
        c.body=h.body;c.owner=n;c.local=h.shape.index;c.remote=h.remote;c.depth=h.depth;
        c.normal=axis;
        c.travel=[m[0]*h.t+axis[0]*push,m[1]*h.t+axis[1]*push];
        c.remainder=[m[0]*(1-h.t),m[1]*(1-h.t)];
        var r=extent(h.shape,axis)+h.shape.r;
        c.point=[h.shape.x+c.travel[0]-axis[0]*r,h.shape.y+c.travel[1]-axis[1]*r];
        if (!test) shift(n,c.travel);
        return c;
    }
    function project(m,normal) { return sub(m,gdMul(normal,Math.min(0,dot(m,normal)))); }
    function isFloor(n,normal) {
        return n.motion_mode===0 && dot(normal,n.up_direction)>=Math.cos(n.floor_max_angle+0.01);
    }
    function land(n,hit) {
        var other=hit.body;
        n.$floor=hit.normal;
        var falling=dot(n.velocity,n.up_direction);
        if (falling<0) n.velocity=sub(n.velocity,gdMul(n.up_direction,falling));
        n.$platform=(other.collision_layer & n.platform_floor_layers)?other:null;
        n.$anchor=other.$world;
        n.$angle0=other.$angle;
    }
    function refreshBodies() {
        var root=tree.current_scene,stable=cfg.fixed_shapes && root && !root.rotation &&
            (!root.position || !(root.position[0] || root.position[1]));
        for (var i=0;i<bodies.length;i++) {
            var b=bodies[i];
            if (stable && b.$parent===root && b.position && b.position[0]===b.$world[0] &&
                b.position[1]===b.$world[1] && (b.rotation||0)===b.$angle &&
                b.$mask===b.collision_mask && b.$layer===b.collision_layer) continue;
            sync(b);
        }
    }
    proto.get_gravity=function () {
        if(this.area_defaults) return this.gravity;
        return (this.$gravity || (this.spatial?this.body3.gravity:cfg.gravity)).slice();
    };
    proto.get_overlapping_areas=function () { return this.$overlap.filter(function (n) { return n.type==="Area2D" || n.type==="Area3D"; }); };
    proto.get_overlapping_bodies=function () { return this.$overlap.filter(function (n) { return n.type!=="Area2D" && n.type!=="Area3D"; }); };
    proto.overlaps_area=proto.overlaps_body=function (n) { return this.$overlap.indexOf(n)>=0; };
    proto.has_overlapping_areas=function () { return this.get_overlapping_areas().length>0; };
    proto.has_overlapping_bodies=function () { return this.get_overlapping_bodies().length>0; };
    ["collision_layer","collision_mask"].forEach(function (key) {
        proto["set_"+key+"_value"]=function (i,v) {
            var bit=1<<(i-1);
            this[key]=(v?this[key]|bit:this[key]&~bit)>>>0;
            if (data.$native && !data.engines) data.$native(this.$nativeId+(key==="collision_layer"?40:41),this[key]|0);
        };
        proto["get_"+key+"_value"]=function (i) { return !!(this[key] & (1<<(i-1))); };
    });
    proto.get_slide_collision_count=function () { return (this.$slides||[]).length; };
    proto.get_slide_collision=function (i) { return (this.$slides||[])[i] || null; };
    proto.get_last_slide_collision=function () { return this.get_slide_collision(this.get_slide_collision_count()-1); };
    proto.get_position_delta=function () { return this.$motion || (this.spatial?[0,0,0]:[0,0]); };
    proto.get_real_velocity=function () { return gdMul(this.get_position_delta(),1/delta); };
    proto.is_on_floor=function () { return !!this.$floor; };
    proto.is_on_wall=function () { return !!this.$wall; };
    proto.is_on_ceiling=function () { return !!this.$ceiling; };
    proto.is_on_floor_only=function () { return !!this.$floor && !this.$wall && !this.$ceiling; };
    proto.is_on_ceiling_only=function () { return !!this.$ceiling && !this.$wall && !this.$floor; };
    proto.is_on_wall_only=function () { return !!this.$wall && !this.$ceiling && !this.$floor; };
    proto.get_platform_velocity=function () { return this.$platformVelocity || (this.spatial?[0,0,0]:[0,0]); };
    proto.get_floor_angle=function (up) {
        return Math.acos(Math.min(1,Math.max(-1,this.spatial?dot3(up||[0,1,0],this.get_floor_normal()):dot(up||[0,-1],this.get_floor_normal()))));
    };
    proto.get_floor_normal=function () { return this.$floor || (this.spatial?[0,0,0]:[0,0]); };
    proto.get_wall_normal=function () { return this.$wall || (this.spatial?[0,0,0]:[0,0]); };
    proto.move_and_collide=function (motion,test,margin) {
        refreshBodies();
        return collide(this,motion,test,margin===undefined?0.08:margin);
    };
    proto.apply_floor_snap=function () {
        if(this.$floor || this.motion_mode) return;
        refreshBodies();
        var hit=collide(this,gdMul(this.up_direction,-Math.max(this.safe_margin,this.floor_snap_length)),true,this.safe_margin);
        if(hit && isFloor(this,hit.normal)) {
            shift(this,hit.travel); land(this,hit);
        }
    };
    proto.move_and_slide=function () {
        var n=this,base=n.$platform,grounded=n.$floor,up=n.up_direction;
        var motion=gdMul(n.velocity,delta),hit,normal,i;
        refreshBodies();
        var from=n.$world;
        n.$slides=[];
        n.$floor=n.$wall=n.$ceiling=n.$platform=null;
        var inherited=[0,0];
        if (valid(base) && base.$inside && (base.constant_linear_velocity || base.$angle!==n.$angle0 ||
            base.$world[0]!==n.$anchor[0] || base.$world[1]!==n.$anchor[1])) {
            var a=base.$angle-n.$angle0,rel=sub(from,n.$anchor);
            // Velocidade instantânea no ponto do personagem, incluindo a parcela angular.
            a=Math.atan2(Math.sin(a),Math.cos(a));
            var carry=gdAdd(sub(base.$world,n.$anchor),[-a*rel[1],a*rel[0]]);
            if(base.constant_linear_velocity) {
                var spin=base.constant_angular_velocity;
                carry=gdAdd(carry,gdMul(gdAdd(base.constant_linear_velocity,[-spin*rel[1],spin*rel[0]]),delta));
            }
            inherited=gdMul(carry,1/delta);
            if (dot(carry,carry)>EPS*EPS) collide(n,carry,false,n.safe_margin,base);
        }
        for (i=0;i<n.max_slides && dot(motion,motion)>EPS*EPS;i++) {
            hit=collide(n,motion,false,n.safe_margin);
            if (!hit) break;
            n.$slides.push(hit);
            normal=hit.normal;
            motion=project(hit.remainder,normal);
            if (isFloor(n,normal)) {
                land(n,hit);
                if(n.floor_constant_speed && dot(motion,motion)>EPS*EPS) {
                    var horizontal=sub(hit.remainder,gdMul(up,dot(hit.remainder,up)));
                    motion=gdMul(motion,Math.sqrt(dot(horizontal,horizontal)/dot(motion,motion)));
                }
                if (n.floor_stop_on_slope && dot(n.velocity,n.velocity)<EPS) break;
            } else {
                if (isFloor(n,gdMul(normal,-1))) {
                    n.$ceiling=normal;
                    if(n.slide_on_ceiling===false) {
                        n.velocity=sub(n.velocity,gdMul(up,Math.max(0,dot(n.velocity,up))));
                        motion=sub(hit.remainder,gdMul(up,Math.max(0,dot(hit.remainder,up))));
                        continue;
                    }
                } else {
                    n.$wall=normal;
                    if(!n.$floor && (hit.body.collision_layer & n.platform_wall_layers)) {
                        n.$platform=hit.body;n.$anchor=hit.body.$world;n.$angle0=hit.body.$angle;
                    }
                    if(n.motion_mode && -dot(hit.remainder,normal)>Math.cos(n.wall_min_slide_angle)*Math.sqrt(dot(hit.remainder,hit.remainder))) break;
                    if(!n.motion_mode && n.floor_block_on_wall && (grounded || n.$floor) &&
                        dot(motion,up)>0 && dot(n.velocity,up)<=0) break;
                }
                if (n.motion_mode!==0 || Math.abs(dot(normal,up))<EPS || n.$ceiling)
                    n.velocity=project(n.velocity,normal);
            }
        }
        if (grounded && !n.$floor && dot(n.velocity,up)<=0 && n.floor_snap_length>0) {
            hit=collide(n,gdMul(up,-n.floor_snap_length),true,n.safe_margin);
            if (hit && isFloor(n,hit.normal)) {
                shift(n,hit.travel);
                land(n,hit);
            }
        }
        n.$platformVelocity=n.$platform===base?inherited:[0,0];
        if (!n.$platform && !n.$floor && n.platform_on_leave!==2 && base) {
            // Na transição de piso para parede, carregar só a componente
            // tangente à superfície. A normal já foi resolvida pela colisão.
            if (n.$wall) inherited=sub(inherited,gdMul(n.$wall,dot(inherited,n.$wall)));
            if (n.platform_on_leave===1) inherited=project(inherited,up);
            n.velocity=gdAdd(n.velocity,inherited);
        }
        n.$motion=sub(n.$world,from);
        return n.$slides.length>0;
    };

    return {
        register:register,unregister:unregister,
        step:function () {
            if (!areas.length) return;
            refreshBodies();
            areas.forEach(sync);
            var snapshot=areas.slice(),changed=false;
            for (var i=0;i<snapshot.length;i++) if (monitor(snapshot[i])) changed=true;
            return changed;
        }
    };
}

    var fixed=data.physics2d || data.clock, carry=0, processDelta=0, physicsDelta=fixed?1/fixed.ticks:1/60, camera=null;
    function signNumber(x) { return x<0?-1:x>0?1:0; }
    function moveToward(x,y,step) { return Math.abs(y-x)<=step?y:x+signNumber(y-x)*step; }
    function unit(a) {
        var len=Math.sqrt(a[0]*a[0]+a[1]*a[1]+(a.length===3?a[2]*a[2]:0));
        if(a.length===3) return len?gdMul(a,1/len):[0,0,0];
        return len?[a[0]/len,a[1]/len]:[0,0];
    }
    function transform(n) {
        var x=0,y=0,r=0,t,c,s;
        while (n) {
            if (n.spatial) break;
            if (n.rotation) {
                c=Math.cos(n.rotation); s=Math.sin(n.rotation);
                t=x*c-y*s; y=y*c+x*s; x=t; r+=n.rotation;
            }
            if (n.position) { x+=n.position[0]; y+=n.position[1]; }
            n=n.$parent;
        }
        return [[x,y],r];
    }
    function diagnostic(message) {
        if(data.$log) data.$log(String(message));
    }
    function audioResource(path) {
        if(!/\.(ogg|wav|mp3)$/i.test(path)) throw Error("Recurso sem suporte: "+path);
        return path;
    }
    function resizeArray(a,n) {
        if(n<0 || n>65536 || n!==Math.floor(n)) throw Error("Tamanho de array inválido");
        while(a.length<n) a.push(null);
        a.length=n;
        return 0;
    }
    function randomItem(a) { return a.length?a[randomRange(0,a.length-1)]:null; }
    function interpolateValue(a,b,t) { return gdAdd(a,mul(sub(b,a),t)); }
    function vectorMetric(a,b,dot) {
        var x=dot?a:sub(a,b), y=dot?b:x;
        var v=x[0]*y[0]+x[1]*y[1]+(x.length===3?x[2]*y[2]:0);
        return dot?v:Math.sqrt(v);
    }
    function lengthOf(a) { return typeof a === "number" ? a : a.length; }
    function vec3(x,y,z) { return arguments.length?[x,y,z]:[0,0,0]; }
    function vec(x,y) { return [x,y]; }
    function ivec(x,y) { return [gdInt(x),gdInt(y)]; }
    function sub(a,b) { return Array.isArray(a) ? (a.length===3?[a[0]-b[0],a[1]-b[1],a[2]-b[2]]:[a[0]-b[0],a[1]-b[1]]) : a-b; }
    function mul(a,b) {
        if (Array.isArray(a) && Array.isArray(b)) return a.length===3?[a[0]*b[0],a[1]*b[1],a[2]*b[2]]:[a[0]*b[0],a[1]*b[1]];
        return Array.isArray(b) ? gdMul(b,a) : gdMul(a,b);
    }
    function randomRange(lo,hi) { return lo + Math.floor(Math.random()*(hi-lo+1)); }
    function wrap(x,lo,hi) { return lo + gdPosmod(x-lo,hi-lo); }

    function duplicate(a) {
        return Array.isArray(a) ? a.map(duplicate) : a;
    }
    function shuffle(a) {
        for (var i=a.length-1;i>0;i--) {
            var j=randomRange(0,i), value=a[j];
            a[j]=a[i]; a[i]=value;
        }
    }
    function formatText(fmt,values) {
        var args=Array.isArray(values)?values:[values], i=0;
        return fmt.replace(/%([0-9]*)([ds%])/g,function (_,size,type) {
            if (type==="%") return "%";
            var text=String(type==="d"?gdInt(args[i++]):args[i++]);
            while (text.length<Number(size)) text=(size[0]==="0"?"0":" ")+text;
            return text;
        });
    }

    function key(path) {
        if (path.slice(0,7) !== "user://") throw Error("FileAccess: use user://");
        var h = 0, i;
        for (i=7; i<path.length; i++) h = ((h*31)+path.charCodeAt(i))|0;
        return "gd"+(h>>>0).toString(16);
    }
    var files = {
        READ:1, WRITE:2, error:0,
        get_open_error:function () { return this.error; },
        file_exists:function (path) { return storage.get(key(path),"") !== ""; },
        open:function (path,mode) {
            var k=key(path);
            this.error = mode===1 && !this.file_exists(path) ? 7 : 0;
            if (this.error) return null;
            return {
                get_as_text:function () { return storage.get(k,""); },
                store_string:function (s) {
                    if (mode!==2 || !storage.set(k,s)) throw Error("Falha ao salvar "+path);
                }
            };
        }
    };
    var Json = {stringify:JSON.stringify, "new":function () {
        var value;
        return {parse:function (s) {
            try { value=JSON.parse(s); return 0; } catch (e) { return 43; }
        }, get_data:function () { return value; }};
    }};

    // O relogio conta desde a abertura do app, como Time.get_ticks_msec do Godot.
    var timers=[], deferred=[], pendingFree=[], physicsUsed=false, elapsed=data.$millis?data.$millis():0, tweens=[];
    var slice=Array.prototype.slice;
    function valid(n) { return !!n && !n.$dead; }
    function bindArgs(fn,args) {
        function bound() { return fn.apply(null,slice.call(arguments).concat(args)); }
        bound.$owner=fn.$owner;
        bound.$base=fn;
        bound.$args=args;
        return bound;
    }
    function unbindArgs(fn,args) {
        function unbound() { return fn.apply(null,slice.call(arguments,0,arguments.length-args[0])); }
        unbound.$owner=fn.$owner;
        unbound.$base=fn;
        unbound.$drop=args[0];
        return unbound;
    }
    function same(a,b) {
        return a===b || (a.$base && b.$base && a.$owner===b.$owner && a.$drop===b.$drop &&
            gdEq(a.$args,b.$args) && same(a.$base,b.$base));
    }
    function invoke(item,args) {
        if (!item.owner || valid(item.owner)) item.fn.apply(item.owner,args);
    }
    function detach(item) {
        var incoming=item.owner && item.owner.$incoming;
        item.source.listeners.splice(item.source.listeners.indexOf(item),1);
        if (incoming) incoming.splice(incoming.indexOf(item),1);
    }
    function Signal(n) { this.node=n; this.listeners=[]; }
    Signal.prototype.find=function (fn) {
        for (var i=0;i<this.listeners.length;i++)
            if (same(fn,this.listeners[i].fn)) return this.listeners[i];
    };
    Signal.prototype.is_connected=function (fn) { return !!this.find(fn); };
    Signal.prototype.connect=function (fn,flags) {
        var owner=fn && fn.$owner,item=this.find(fn);
        if (typeof fn!=="function" || (flags & ~31)) throw Error("Conexão inválida");
        if (item) {
            if (!(flags & 8)) return 31;
            item.count++;
            return 0;
        }
        item={fn:fn,flags:flags||0,owner:owner,source:this,count:1};
        this.listeners.push(item);
        if (owner) (owner.$incoming || (owner.$incoming=[])).push(item);
        return 0;
    };
    Signal.prototype.disconnect=function (fn) {
        var item=this.find(fn);
        if (item && --item.count===0) detach(item);
    };
    Signal.prototype.emit=function () {
        var list=this.listeners.slice(), i,item,args;
        // Um callback pode emitir o sinal recursivamente ou instalar novos ouvintes.
        for (i=0;i<list.length;i++) if (list[i].flags & 4) detach(list[i]);
        for (i=0;i<list.length;i++) {
            item=list[i];
            args=item.flags & 16?slice.call(arguments).concat([this.node]):arguments;
            if (item.flags & 1) deferred.push([item,slice.call(args)]);
            else invoke(item,args);
        }
    };
    function signal(n,name) {
        if (name==="child_entered_tree" || name==="child_exiting_tree" || name==="child_order_changed")
            n.$childEvents=true;
        var signals=n.$signals || (n.$signals=Object.create(null));
        var s=signals[name] || (signals[name]=new Signal(n));
        if (n.$localSignal===name) {
            n.$localSignal=null;
            s.connect(n.$localCallback);
            n.$localCallback=null;
        }
        return s;
    }
    function emit(n,name,args) {
        if (n.$localSignal===name && valid(n)) {
            n.$localCallback.apply(n,args);
            return;
        }
        var s=n.$signals && n.$signals[name];
        if (s) s.emit.apply(s,args);
    }
    function coroutine(owner,run) {
        var done;
        function finish(value) {
            if (done) done.emit(value);
            return value;
        }
        function resume(value) {
            if (!(value instanceof Signal)) return run(resume,finish,value);
            if (!done) done=new Signal(owner);
            value.connect(wake,4);
            return done;
        }
        function wake(value) {
            run(resume,finish,arguments.length>1?slice.call(arguments):arguments.length?value:null);
        }
        wake.$owner=owner;
        return run(resume,finish,null);
    }
    tree.process_frame=new Signal(tree);
    tree.physics_frame=new Signal(tree);
    tree.scene_changed=new Signal(tree);
    tree.paused=false;
    // Efeitos curtos pedidos por play() neste passo; o main2d.js esvazia depois do quadro.
    tree.sounds=[];
    tree.create_timer=function (seconds,always,physics,ignoreScale) {
        var timer={time_left:seconds,always:always!==false,physics:!!physics};
        timer.timeout=new Signal(timer);
        timers.push(timer);
        return timer;
    };
    function updateTimers(dt,physics) {
        // Só processar os temporizadores já existentes no início desta fase.
        for (var i=0,end=timers.length;i<end;i++) {
            var timer=timers[i];
            if (timer.physics!==physics || (!timer.always && tree.paused)) continue;
            timer.time_left-=dt;
            if (timer.time_left<=1e-9) {
                timers.splice(i--,1);
                end--;
                timer.time_left=0;
                timer.timeout.emit();
            }
        }
    }
    // Tween do Godot 4: passos sequenciais, cada um com um ou mais itens em
    // paralelo. As equacoes sao as de Robert Penner, com EASE_OUT, EASE_IN_OUT e
    // EASE_OUT_IN derivadas da funcao de entrada.
    function gdBounceOut(x) {
        var s=7.5625,t=2.75;
        if(x<1/t) return s*x*x;
        if(x<2/t) return s*(x-=1.5/t)*x+0.75;
        if(x<2.5/t) return s*(x-=2.25/t)*x+0.9375;
        return s*(x-=2.625/t)*x+0.984375;
    }
    function gdEaseIn(kind,x) {
        switch(kind) {
            case 1: return 1-Math.cos(x*Math.PI/2);
            case 2: return x*x*x*x*x;
            case 3: return x*x*x*x;
            case 4: return x*x;
            case 5: return x*x*x;
            case 6: return -(Math.sqrt(1-x*x)-1);
            case 7: return x===0?0:Math.pow(2,10*(x-1));
            case 8: return x===0?0:x===1?1:-Math.pow(2,10*x-10)*Math.sin((x*10-10.75)*(2*Math.PI/3));
            case 9: return x*x*(2.70158*x-1.70158);
            case 10: return 1-gdBounceOut(1-x);
        }
        return x;
    }
    function gdEase(trans,ease,x) {
        if(ease===1) return 1-gdEaseIn(trans,1-x);
        if(ease===2) return x<0.5?gdEaseIn(trans,2*x)/2:1-gdEaseIn(trans,2-2*x)/2;
        if(ease===3) return x<0.5?(1-gdEaseIn(trans,1-2*x))/2:0.5+gdEaseIn(trans,2*x-1)/2;
        return gdEaseIn(trans,x);
    }
    function gdMix(a,b,u) {
        return Array.isArray(a)?a.map(function(v,i) { return v+(b[i]-v)*u; }):a+(b-a)*u;
    }
    function gdGet(target,key,sub) {
        var v=target[key];
        return sub?(Array.isArray(v)?v["xyzrgba".indexOf(sub)]:v[sub]):v;
    }
    function gdSet(target,key,sub,value) {
        if(!sub) { target[key]=value; return; }
        var v=target[key],list=Array.isArray(v)?v.slice():[v,v];
        if(Array.isArray(v)) list["xyzrgba".indexOf(sub)]=value;
        else { v[sub]=value; target[key]=v; return; }
        target[key]=list;
    }
    function Tween() {
        this.steps=[]; this.loops=1; this.speed=1; this.parallel=false; this.physics=false;
        this.trans=0; this.ease=2; this.delay=0; this.pauseMode=0; this.bound=null;
        this.valid=true; this.running=false; this.paused=false;
        this.elapsed=0; this.total=0; this.loop=0; this.index=0;
        this.finished=new Signal(this); this.loop_finished=new Signal(this); this.step_finished=new Signal(this);
    }
    Tween.prototype={
        $add:function (item) {
            item.tween=this; item.trans=-1; item.ease=-1; item.started=false; item.finished=false;
            item.delay=this.delay; this.delay=0;
            if (this.parallel && this.steps.length) this.steps[this.steps.length-1].items.push(item);
            else this.steps.push({items:[item],elapsed:0,length:0,done:false});
            return this;
        },
        tween_property:function (target,property,final,duration) {
            var parts=String(property).split(":");
            return this.$add({type:"property",target:target,key:parts[0],sub:parts[1],final:final,duration:Math.max(0,+duration||0)});
        },
        tween_interval:function (duration) { return this.$add({type:"interval",duration:Math.max(0,+duration||0)}); },
        tween_callback:function (callback) { return this.$add({type:"callback",callback:callback,duration:0}); },
        tween_method:function (callback,from,to,duration) {
            return this.$add({type:"method",callback:callback,from:from,to:to,duration:Math.max(0,+duration||0)});
        },
        set_trans:function (t) { this.trans=t; return this; },
        set_ease:function (e) { this.ease=e; return this; },
        set_parallel:function (p) { this.parallel=p!==false; return this; },
        parallel:function () { return this.set_parallel(true); },
        chain:function () { return this.set_parallel(false); },
        set_loops:function (loops) { this.loops=loops===undefined?0:Math.floor(loops); return this; },
        set_speed_scale:function (s) { this.speed=s; return this; },
        set_delay:function (d) { this.delay=d; return this; },
        set_process_mode:function (m) { this.physics=m===0; return this; },
        set_pause_mode:function (m) { this.pauseMode=m; return this; },
        bind_node:function (n) { this.bound=n; return this; },
        kill:function () { this.valid=false; this.running=false; gdErase(tweens,this); },
        stop:function () {
            this.running=false; this.loop=0; this.index=0; this.elapsed=0;
            this.steps.forEach(function (step) {
                step.elapsed=0; step.done=false;
                step.items.forEach(function (item) { item.started=item.finished=false; });
            });
        },
        pause:function () { this.paused=true; },
        play:function () { if (this.valid) { this.paused=false; this.running=true; } },
        is_running:function () { return this.running && this.valid; },
        is_valid:function () { return this.valid; },
        get_total_elapsed_time:function () { return this.total; },
        get_loops_left:function () { return this.loops?this.loops-this.loop:-1; },
        custom_step:function (delta) { gdStepTween(this,+delta||0); }
    };
    tree.create_tween=function () {
        var tween=new Tween();
        tweens.push(tween);
        return tween;
    };
    function gdItemStart(item) {
        if (item.trans<0) { item.trans=item.tween.trans; item.ease=item.tween.ease; }
        if (item.type==="property") {
            var v=gdGet(item.target,item.key,item.sub);
            // Nodes sem a propriedade na cena comecam do padrao zero.
            if (v===undefined || v===null) v=Array.isArray(item.final)?item.final.map(function () { return 0; }):0;
            item.initial=Array.isArray(v)?v.slice():v;
            if (Array.isArray(item.final)!==Array.isArray(v)) item.final=Array.isArray(item.final)?item.final[0]:[item.final,item.final];
        }
        if (item.type==="callback") item.callback();
    }
    function gdItemStep(item,t) {
        var u=t>=1?1:gdEase(item.trans,item.ease,t);
        if (item.type==="property") gdSet(item.target,item.key,item.sub,gdMix(item.initial,item.final,u));
        else if (item.type==="method") item.callback(gdMix(item.from,item.to,u));
    }
    function gdItemFinish(item) {
        if (item.type==="property") gdSet(item.target,item.key,item.sub,Array.isArray(item.final)?item.final.slice():item.final);
        else if (item.type==="method") item.callback(Array.isArray(item.to)?item.to.slice():item.to);
    }
    // Um passo por chamada enquanto houver tempo; o excedente passa ao seguinte.
    function gdStepTween(tween,delta) {
        var speed=tween.speed;
        if (!speed || !tween.steps.length) return;
        tween.total+=delta;
        delta/=speed;
        tween.running=true;
        while (tween.index<tween.steps.length && delta>0 || tween.index<tween.steps.length && !tween.steps[tween.index].done) {
            var step=tween.steps[tween.index],wait=0,done=true;
            step.elapsed+=delta;
            step.items.forEach(function (item) {
                if (!item.started && step.elapsed>=item.delay) { item.started=true; gdItemStart(item); }
                if (!item.started) { done=false; wait=Math.max(wait,item.delay); return; }
                // Seis passos de 1/60 somam 0,0999...: tolerancia para nao perder um quadro.
                var t=item.duration?Math.min(1,(step.elapsed-item.delay)/item.duration):1;
                if (t>=1-1e-9) {
                    if (!item.finished) { item.finished=true; gdItemFinish(item); }
                    step.length=Math.max(step.length,item.delay+item.duration);
                } else { done=false; gdItemStep(item,t); }
            });
            if (!done) { delta=0; break; }
            step.done=true;
            tween.step_finished.emit(tween.index);
            tween.index++;
            delta=Math.max(0,step.elapsed-step.length);
            step.elapsed=step.length;
        }
        if (tween.index>=tween.steps.length) {
            tween.loop++;
            tween.loop_finished.emit(tween.loop-1);
            if (!tween.loops || tween.loop<tween.loops) {
                // Como no Godot, cada repeticao devolve a propriedade ao valor
                // inicial da primeira volta antes de reler o estado.
                tween.index=0;
                tween.steps.forEach(function (step) {
                    step.elapsed=0; step.length=0; step.done=false;
                    step.items.forEach(function (item) {
                        if (item.started && item.type==="property")
                            gdSet(item.target,item.key,item.sub,Array.isArray(item.initial)?item.initial.slice():item.initial);
                        item.started=item.finished=false;
                    });
                });
                return;
            }
            tween.running=false; tween.valid=false; tween.finished.emit();
            gdErase(tweens,tween);
        }
    }
    function updateTweens(dt,physics) {
        // So os Tweens ja existentes no inicio desta fase, como nos temporizadores.
        // Um callback pode matar ou criar Tweens: percorrer uma copia.
        var list=tweens.slice();
        for (var i=0;i<list.length;i++) {
            var tween=list[i];
            if (!tween.valid || tween.physics!==physics) continue;
            // O Tween amarrado a um no livreto morre com ele.
            if (tween.bound && !valid(tween.bound)) { tween.kill(); continue; }
            if (tween.paused || tween.pauseMode!==2 && tree.paused) continue;
            gdStepTween(tween,dt);
        }
    }
    function flush() {
        for (var i=0;i<deferred.length;i++) invoke(deferred[i][0],deferred[i][1]);
        deferred.length=0;
        if (pendingFree.length) releaseQueued();
    }
    tree.change_scene_to_file = function (path) { next=path; return 0; };
    tree.quit = function () { quit=true; };
    tree.get_nodes_in_group=function (group) {
        var result=[];
        function scan(n) {
            if (!n || !n.$inside) return;
            if (n.is_in_group(group)) result.push(n);
            n.children.forEach(scan);
        }
        Object.keys(globals).forEach(function (key) { scan(globals[key]); });
        scan(tree.current_scene);
        return result;
    };
    tree.get_first_node_in_group=function (group) { return tree.get_nodes_in_group(group)[0] || null; };
    tree.get_node_count_in_group=function (group) { return tree.get_nodes_in_group(group).length; };
    tree.call_group=function (group,method) {
        var args=slice.call(arguments,2);
        tree.get_nodes_in_group(group).forEach(function (n) {
            if (typeof n[method]==="function" && method[0]!=="$" && method!=="constructor")
                n[method].apply(n,args);
        });
    };
    tree.set_group=function (group,prop,value) {
        if (prop[0]==="$" || prop==="__proto__" || prop==="constructor") throw Error("Propriedade inválida");
        tree.get_nodes_in_group(group).forEach(function (n) {
            if (prop in n && typeof n[prop]!=="function") n[prop]=value;
        });
    };
    var viewport={get_visible_rect:function () { return rect2(0,0,data.size[0],data.size[1]); }};
    var gdInput=createInput();

    // Uma tela de controles pode ficar vários segundos sem alteração.
    // Separar as mudanças de geometria (incluem os alvos de toque) das
    // alterações que afetam apenas os pixels do próprio controle.
    var lastDraw=null, layout=true, changes=[], rows=null, forcePaint=true;
    var buttonCount=0, reindex=true;
    function invalidateLayout() { layout=forcePaint=true; }
    function invalidate(n) {
        if (layout && n.$slot!==undefined && n.type!=="TextureButton") forcePaint=true;
        if (!layout && n.$inside && !n.$dirty) {
            n.$dirty=true;
            changes.push(n);
        }
    }
    var watched=Object.create(null);
    function watch(name) {
        var slot=watched[name]="$ui_"+name;
        Object.defineProperty(Node.prototype,name,{
            get:function () { return this[slot]; },
            set:function (value) {
                if (value===this[slot]) return;
                this[slot]=value;
                if (!this.$inside) {
                    if (this.$slot!==undefined) forcePaint=true;
                    return;
                }
                if (name==="disabled" && value && focus && focus[0]===this) {
                    focus=null;
                    this.$pressing=false;
                    emit(this,"button_up",[]);
                }
                if (name==="columns" || name==="size") queueGrid(this);
                if (name==="custom_minimum_size" || name==="size_flags_horizontal" ||
                        name==="size_flags_vertical" || name==="visible") queueGrid(this.$parent);
                if (data.retained && (name==="texture_normal" || name==="text" || name==="frame")) invalidate(this);
                else if (name==="position" && this.type==="TextureButton") layout=true;
                else invalidateLayout();
            }
        });
    }
    function Node() {}
    Node.prototype = {
        queue_redraw:invalidateLayout,
        connect:function (name,fn,flags) { return signal(this,name).connect(fn,flags); },
        disconnect:function (name,fn) { signal(this,name).disconnect(fn); },
        is_connected:function (name,fn) { return signal(this,name).is_connected(fn); },
        emit_signal:function (name) { emit(this,name,slice.call(arguments,1)); return 0; },
        call_deferred:function (method) {
            var fn=this[method];
            if (typeof fn!=="function" || method==="constructor" || method[0]==="$")
                throw Error("Método inválido "+method);
            deferred.push([{owner:this,fn:fn},slice.call(arguments,1)]);
        },
        add_to_group:function (group) {
            if (!this.groups) this.groups=[];
            if (!this.is_in_group(group)) this.groups.push(group);
        },
        remove_from_group:function (group) { if (this.groups) gdErase(this.groups,group); },
        is_in_group:function (group) { return !!this.groups && this.groups.indexOf(group)>=0; },
        get_groups:function () { return (this.groups||[]).slice(); },
        is_inside_tree:function () { return !!this.$inside; },
        is_queued_for_deletion:function () { return !!this.$free; },
        request_ready:function () { this.$started=false; },
        get_index:function () { return this.$parent?this.$parent.children.indexOf(this):-1; },
        get_viewport_rect:function () { return viewport.get_visible_rect(); },
        get_viewport_size:function () { return data.size.slice(); },
        get_physics_process_delta_time:function () { return physicsDelta; },
        get_process_delta_time:function () { return processDelta; },
        set_deferred:function (key,value) {
            if (key[0]==="$" || key==="__proto__" || key==="constructor" || typeof this[key]==="function")
                throw Error("Propriedade inválida "+key);
            deferred.push([{owner:this,fn:function () { this[key]=value; }},[]]);
        },
        get_viewport:function () { return viewport; },
        get_tree:function () { return tree; },
        get_parent:function () { return this.$parent; },
        get_children:function () { return this.children.slice(); },
        get_child_count:function () { return this.children.length; },
        get_child:function (i) { return this.children[i<0 ? this.children.length+i : i]; },
        get_node:function (path) {
            var n=this.get_node_or_null(path);
            if (!n) throw Error(this.name+": nó ausente "+path);
            return n;
        },
        has_node:function (path) { return !!this.get_node_or_null(path); },
        get_node_or_null:function (path) {
            var n=this, parts=path.split("/"), i, j, p;
            if (path.slice(0,6)==="/root/") {
                n=globals[parts[2]] || (tree.current_scene && tree.current_scene.name===parts[2]?tree.current_scene:null);
                if (!n) return null;
                parts=parts.slice(3);
            }
            for (i=0;i<parts.length;i++) {
                p=parts[i];
                if (p===".") continue;
                if (p==="..") n=n.$parent;
                else if (p[0]==="%") n=n.$scene.$unique && n.$scene.$unique[p.slice(1)];
                else {
                    for (j=0;j<n.children.length && n.children[j].name!==p;j++) {}
                    n=n.children[j];
                }
                if (!valid(n)) return null;
            }
            return n;
        },
        is_ancestor_of:function (node) {
            for (var p=node.$parent;p;p=p.$parent) if (p===this) return true;
            return false;
        },
        reparent:function (parent,keep) {
            if (!this.$parent || !valid(parent) || parent===this || this.is_ancestor_of(parent))
                throw Error("Novo pai inválido");
            if (parent===this.$parent) return;
            var pose=keep!==false && this.position && transform(this);
            this.$parent.remove_child(this);
            parent.add_child(this);
            if (pose) {
                this.global_position=pose[0];
                if (!this.size) this.rotation=pose[1]-transform(parent)[1];
            }
        },
        add_sibling:function (sibling) {
            if (!this.$parent) throw Error("Nó sem pai");
            this.$parent.$attach(sibling,this.get_index()+1);
        },
        $attach:function (child,at) {
            if (!valid(child) || child.$parent || child.$inside) throw Error("Nó já vinculado ou inválido");
            for (var p=this;p;p=p.$parent) if (p===child) throw Error("Ciclo na árvore");
            if (child.type==="CollisionShape2D") { this.$single=null; this.$shapeCount=-1; }
            if (child.$paint) for (var ancestor=this;ancestor;ancestor=ancestor.$parent)
                ancestor.$paint=true;
            if (at===undefined) this.children.push(child);
            else this.children.splice(at,0,child);
            child.$parent=this;
            if (this.$inside) {
                if (!world && !this.$childEvents && !child.children.length && !child.$signals && !child._enter_tree &&
                        !child.$ready && !child._ready && !child.autostart && !child.autoplay &&
                        child.type!=="Camera2D" && (!child.$localSignal || child.$localSignal==="gui_input")) {
                    // Folha sem callbacks de entrada ou inicialização.
                    ticks=null; layout=true; child.$inside=child.$started=true;
                } else ready(child);
                if (data.grids) queueGrid(this);
            }
            if (this.$childEvents) emit(this,"child_order_changed",[]);
        },
        add_child:function (child) {
            this.$attach(child);
        },
        remove_child:function (child) {
            var i=this.children.indexOf(child);
            if (i<0) throw Error("Filho ausente");
            var inside=child.$inside;
            if (inside) leave(child);
            if (child.type==="CollisionShape2D") { this.$single=null; this.$shapeCount=-1; }
            this.children.splice(i,1);
            child.$parent=null;
            if (this.$childEvents) emit(this,"child_order_changed",[]);
            if (inside) exited(child);
            if (this.$inside) queueGrid(this);
        },
        move_child:function (child,i) {
            var a=this.children, index=a.indexOf(child);
            if (index<0) throw Error("Filho ausente");
            ticks=null; layout=true;
            a.splice(index,1);
            a.splice(i<0?a.length+1+i:i,0,child);
            if (this.$childEvents) emit(this,"child_order_changed",[]);
            if (this.$inside) queueGrid(this);
        },
        queue_free:function () {
            if (!this.$free) pendingFree.push(this);
            this.$free=true;
        },
        show:function () { this.visible=true; },
        hide:function () { this.visible=false; },
        start:function (time) {
            if (time>0) this.wait_time=time;
            this.time_left=this.wait_time;
        },
        stop:function () { this.time_left=0; this.$clip=null; },
        is_stopped:function () { return !this.time_left; },
        play:function (name) {
            this.$clip=this.clips[name];
            if (!this.$clip) throw Error("Animação ausente "+name);
            this.$clipName=name;
            this.$time=0;
        },
        set_process:function (on) { this.$noProcess=!on; },
        set_physics_process:function (on) { this.$noPhysics=!on; },
        is_processing:function () { return !!this._process && !this.$noProcess; },
        is_physics_processing:function () { return !!this._physics_process && !this.$noPhysics; },
        // Limites da Camera2D. Sem campo exportado, valem os padrões do Godot.
        set_limit_left:function (v) { this.limit_left=v; },
        get_limit_left:function () { return this.limit_left!==undefined?this.limit_left:-10000000; },
        set_limit_top:function (v) { this.limit_top=v; },
        get_limit_top:function () { return this.limit_top!==undefined?this.limit_top:-10000000; },
        set_limit_right:function (v) { this.limit_right=v; },
        get_limit_right:function () { return this.limit_right!==undefined?this.limit_right:10000000; },
        set_limit_bottom:function (v) { this.limit_bottom=v; },
        get_limit_bottom:function () { return this.limit_bottom!==undefined?this.limit_bottom:10000000; },
        set_offset:function (v) { this.camera_offset=v; },
        get_offset:function () { return this.camera_offset || [0,0]; },
        set_anchor_mode:function (v) { this.center=v===1; },
        get_anchor_mode:function () { return this.center?1:0; },
        // O padrao aceita * e ?, como String.match do Godot. Dono e ignorado.
        find_child:function (pattern,recursive) {
            function match(text,p) {
                var ti=0,pi=0,star=-1,mark=0;
                while (ti<text.length) {
                    if (pi<p.length && (p[pi]==="?" || p[pi]===text[ti])) { pi++; ti++; }
                    else if (pi<p.length && p[pi]==="*") { star=pi++; mark=ti; }
                    else if (star>=0) { pi=star+1; ti=++mark; }
                    else return false;
                }
                while (pi<p.length && p[pi]==="*") pi++;
                return pi===p.length;
            }
            function walk(n) {
                for (var i=0;i<n.children.length;i++) {
                    var c=n.children[i];
                    if (valid(c) && match(String(c.name),String(pattern))) return c;
                    if (recursive!==false) { var hit=walk(c); if (hit) return hit; }
                }
                return null;
            }
            return walk(this);
        },
        set_meta:function (name,value) { (this.$meta || (this.$meta=Object.create(null)))[name]=value; },
        get_meta:function (name,otherwise) { return this.$meta && Object.prototype.hasOwnProperty.call(this.$meta,name)?this.$meta[name]:otherwise; },
        has_meta:function (name) { return !!this.$meta && Object.prototype.hasOwnProperty.call(this.$meta,name); },
        remove_meta:function (name) { if (this.$meta) delete this.$meta[name]; },
        create_tween:function () { var tween=tree.create_tween(); tween.bound=this; return tween; },
        // Valores guardados para os scripts. Esticar, inverter e ladrilhar sao
        // resolvidos no atlas na exportacao; so fill_mode muda o desenho.
        set_stretch_mode:function (v) { this.stretch_mode=v; },
        set_expand_mode:function (v) { this.expand_mode=v; },
        set_flip_h:function (v) { this.flip_h=!!v; },
        set_flip_v:function (v) { this.flip_v=!!v; },
        set_fill_mode:function (v) { this.fill_mode=v; },
        set_tint_under:function (c) { this.tint_under=c; },
        set_tint_progress:function (c) { this.tint_progress=c; },
        set_tint_over:function (c) { this.tint_over=c; },
        set_h_axis_stretch_mode:function (v) { this.axis_stretch_horizontal=v; },
        set_v_axis_stretch_mode:function (v) { this.axis_stretch_vertical=v; },
        set_patch_margin:function (side,value) { this["patch_margin_"+["left","top","right","bottom"][side]]=value; },
        get_patch_margin:function (side) { return this["patch_margin_"+["left","top","right","bottom"][side]]||0; },
        set_texture:function (t) { this.texture=t; },
        get_texture:function () { return this.texture; },
        set_region_rect:function (r) { this.region_rect=r; },
        get_region_rect:function () { return this.region_rect || [0,0,0,0]; },
        set_draw_center:function (v) { this.draw_center=!!v; },
        is_draw_center_enabled:function () { return this.draw_center!==false; },
        get_h_axis_stretch_mode:function () { return this.axis_stretch_horizontal; },
        get_v_axis_stretch_mode:function () { return this.axis_stretch_vertical; },
        set_as_ratio:function (v) { this.value=this.min_value+(this.max_value-this.min_value)*v; },
        get_stretch_mode:function () { return this.stretch_mode; },
        get_expand_mode:function () { return this.expand_mode; },
        get_flip_h:function () { return !!this.flip_h; },
        get_flip_v:function () { return !!this.flip_v; },
        get_fill_mode:function () { return this.fill_mode; }
    };
    controlMethods(Node.prototype);
    watch("disabled");
    if (data.buttonTextures)
        "texture_pressed texture_hover texture_hover_pressed texture_disabled action_mode toggle_mode".split(" ").forEach(watch);
    if (data.retained || data.grids) "size visible".split(" ").forEach(watch);
    if (data.grids) "columns custom_minimum_size size_flags_horizontal size_flags_vertical".split(" ").forEach(watch);
    if (data.retained)
        ("position rotation $alpha text texture_normal color image bg theme_type_variation frame fill_mode " +
            "offset centered font_size uppercase align valign border thickness min_value max_value enabled camera_offset " +
            "center limit_left limit_top limit_right limit_bottom limit_enabled")
            .split(" ").forEach(watch);
    // anchor_mode da Camera2D: ANCHOR_MODE_FIXED_TOP_LEFT e 0, ANCHOR_MODE_DRAG_CENTER
    // e 1. O campo do runtime e `center`, vigiado em modo retido.
    Object.defineProperty(Node.prototype,"anchor_mode",{
        get:function () { return this.center?1:0; },
        set:function (v) { this.center=v===1; }
    });
    Object.defineProperty(Node.prototype,"global_position",{
        get:function () { return this.spatial?this.position.slice():transform(this)[0]; },
        set:function (v) {
            if(this.spatial) { this.position=v.slice(); return; }
            var origin=transform(this.$parent),p=sub(v,origin[0]),r=origin[1],c=Math.cos(r),s=Math.sin(r);
            this.position=[c*p[0]+s*p[1],c*p[1]-s*p[0]];
        }
    });
    var world=createPhysics(Node.prototype);
    // Só alocar sinais acessados por código ou persistidos na cena.
    ("body_shape_entered body_shape_exited area_shape_entered area_shape_exited sleeping_state_changed area_entered area_exited body_entered body_exited timeout pressed button_down button_up toggled gui_input value_changed animation_finished ready tree_entered tree_exiting tree_exited child_entered_tree child_exiting_tree child_order_changed")
        .split(" ").forEach(function (name) {
            Object.defineProperty(Node.prototype,name,{
                get:function () { return signal(this,name); },
                set:function (v) { Object.defineProperty(this,name,{value:v,writable:true,configurable:true}); }
            });
        });

    function wire(n) {
        if(n.node_refs) for(var key in n.node_refs) n[key]=n.$scene.get_node(n.node_refs[key]);
        var links=n.links || [],i,link,target,fn;
        for (i=0;i<links.length;i++) {
            link=links[i];
            target=link[1]==="."?n.$scene:n.$scene.get_node(link[1]);
            fn=target[link[2]];
            if (typeof fn!=="function") throw Error("Callback ausente "+link[2]);
            // Um único evento local persistido não precisa de uma lista de
            // ouvintes até a primeira consulta, conexão ou desconexão em script.
            if (links.length===1 && !n.$signals && link.length===3 && n===target && fn.$owner===n &&
                    link[0].slice(0,6)!=="child_") {
                n.$localSignal=link[0]; n.$localCallback=fn;
                break;
            }
            if (!fn.$owner) { fn=fn.bind(target); fn.$owner=target; }
            if (link[4] && link[4].length) fn=bindArgs(fn,link[4]);
            if (link[5]) fn=unbindArgs(fn,[link[5]]);
            signal(n,link[0]).connect(fn,link[3]);
        }
        if (n.children.length) n.children.forEach(wire);
    }

    var constructed=0,removed=0;
    function make(def,scene,template) {
        if (data.$yield && ++constructed%32===0) data.$yield();
        var n=template?Object.create(template.base):new Node(), i,k;
        if (!scene) { scene=n; if (def.children && def.children.length) n.$unique={}; }
        n.$scene=scene;
        if (template) {
            for (i=0;i<template.arrays.length;i++) {
                var a=template.arrays[i],values=a[1];
                n[a[0]]=values.length===2?[values[0],values[1]]:values.slice();
            }
        } else for (k in def) if (k!=="children") n[k]=Array.isArray(def[k])?def[k].slice():def[k];
        if (n.unique) {
            if (!scene.$unique) scene.$unique={};
            scene.$unique[n.name]=n;
        }
        if (!template || template.base.$drawable===undefined) {
            var base=template?template.base:n;
            base.$drawable=n.image>=0 || n.bg>=0 || n.type==="Sprite2D" || n.type==="TextureRect" ||
                n.type==="NinePatchRect" || n.type==="TextureProgressBar" ||
                n.type==="Button" || n.type==="TextureButton" || n.type==="Label" || n.type==="ColorRect" ||
                n.type==="PanelContainer" || n.type==="Panel" || n.type==="ProgressBar" || n.type==="HSlider" || n.type==="TextureProgressBar" ||
                n.type==="CheckBox" || n.type==="CheckButton" || n.type==="HSeparator" || n.type==="VSeparator";
            base.$paint=base.$drawable;
            base.$button=n.type==="TextureButton" || n.type==="Button" || n.type==="HSlider";
        }
        if(n.type==="AudioStreamPlayer" || n.type==="AudioStreamPlayer3D") {
            n.playing=false;
            // O efeito curto existe como sfxN.wav. playWav bloqueia: o main2d.js
            // toca a fila depois de entregar o quadro, e nao no meio da simulacao.
            n.soundFile=n.sound && n.sound.file ? n.sound.file : null;
            n.play=function(){ this.playing=true; if (this.soundFile) tree.sounds.push(this.soundFile); };
            n.stop=function(){ this.playing=false; };
        }
        n.children=[];
        for (i=0;i<(def.children||[]).length;i++) n.add_child(make(def.children[i],scene));
        if (n.script) scripts[n.script](n);
        if (def.props && (!template || template.props)) for (k in def.props) n[k]=Array.isArray(def.props[k])?def.props[k].slice():def.props[k];
        if (n._physics_process || n.physics) physicsUsed=true;
        if (n===scene && (n.links || n.children.length)) wire(n);
        return n;
    }
    function packed(path) {
        if (data.textures[path]!==undefined) return data.textures[path];
        path=data.aliases[path] || path;
        var def=data.scenes[path],template;
        return {instantiate:function () {
            if (!def) throw Error("Cena ausente "+path);
            // Compartilhar os valores iniciais escalares de cenas instanciadas
            // repetidamente. Vetores, filhos, script e sinais seguem por instância.
            if (data.retained && !template) {
                template={base:new Node(),arrays:[],props:def.props && Object.keys(def.props).length};
                for (var k in def) if (k!=="children") {
                    if (Array.isArray(def[k]) && k!=="minimum" && k!=="grid_gap" && k!=="links") {
                        // O nó ainda está fora da árvore. O valor inicial
                        // não requer agendamento de layout nem redesenho.
                        template.arrays.push([watched[k] || k,def[k]]);
                    } else template.base[k]=def[k];
                }
            }
            return make(def,null,template);
        }};
    }
    function enter(n) {
        if (n.$inside) return;
        ticks=null; layout=true;
        n.$inside=true;
        if (world) world.register(n);
        if (n.type==="Camera2D" && n.enabled && !camera) camera=n;
        if (n._enter_tree) n._enter_tree();
        emit(n,"tree_entered",[]);
        if (n.$parent && n.$parent.$childEvents) emit(n.$parent,"child_entered_tree",[n]);
        if (n.children.length) n.children.forEach(enter);
    }
    function startNode(n) {
        if (n.children.length) n.children.forEach(startNode);
        if (n.$started) return;
        n.$started=true;
        if (n.autostart) n.start();
        if (n.autoplay) n.play(n.autoplay);
        if (n.$ready) n.$ready();
        if (n._ready) n._ready();
        emit(n,"ready",[]);
    }
    function ready(n) { enter(n); startNode(n); }
    function leave(n) {
        if (hover===n) hover=null;
        if (focus && focus[0]===n) { focus=null; n.$pressing=false; }
        for (var i=n.children.length-1;i>=0;i--) leave(n.children[i]);
        if (n._exit_tree) n._exit_tree();
        emit(n,"tree_exiting",[]);
        if (n.$parent && n.$parent.$childEvents) emit(n.$parent,"child_exiting_tree",[n]);
        if (world) world.unregister(n);
        if (camera===n) camera=null;
        ticks=null; layout=true;
        n.$inside=false;
    }
    // O Godot só avisa tree_exited depois de remover o ramo da lista
    // do pai e emitir child_order_changed.
    function exited(n) {
        for (var i=n.children.length-1;i>=0;i--) exited(n.children[i]);
        emit(n,"tree_exited",[]);
    }
    // A fila é FIFO. Uma sequência de irmãos sem observadores pode sair
    // com um só splice. Nunca antecipar a remoção além de um callback.
    function simpleLeaf(n) {
        return !n.children.length && !n.$signals && !n.$incoming && !n._exit_tree &&
            !n.unique && n.type!=="Camera2D" && n.type!=="CollisionShape2D" &&
            (!n.$localSignal || n.$localSignal==="gui_input");
    }
    function releaseQueued() {
        var i=0,first,p,a,index,n;
        while (i<pendingFree.length) {
            n=pendingFree[i];
            p=n.$parent;
            if (world || !p || p.$childEvents || i+1===pendingFree.length || pendingFree[i+1].$parent!==p || !simpleLeaf(n)) {
                i++;
                destroy(n);
                continue;
            }
            a=p.children;
            index=a.indexOf(n);
            if (index<0) throw Error("Filho ausente");
            first=i;
            do {
                if (n===hover) hover=null;
                if (focus && focus[0]===n) focus=null;
                n.$inside=false;
                n.$parent=null;
                n.$dead=true;
                if (n.$localSignal) n.$localSignal=n.$localCallback=null;
                if (data.$yield && ++removed%64===0) data.$yield();
                n=pendingFree[++i];
            } while (n && a[index+i-first]===n && simpleLeaf(n));
            a.splice(index,i-first);
            ticks=null; layout=true;
            if (p.$inside && data.grids) queueGrid(p);
        }
        pendingFree.length=0;
    }
    function destroy(n) {
        if (!valid(n)) return;
        if (data.$yield && ++removed%64===0) data.$yield();
        if (n.$parent) n.$parent.remove_child(n);
        else if (n.$inside) { leave(n); exited(n); }
        n.$dead=true;
        if (n.$localSignal) n.$localSignal=n.$localCallback=null;
        if (n===tree.current_scene) tree.current_scene=null;
        if (n.unique && n.$scene.$unique[n.name]===n) delete n.$scene.$unique[n.name];
        while (n.$incoming && n.$incoming.length) detach(n.$incoming[0]);
        if (n.$signals) Object.keys(n.$signals).forEach(function (key) {
            var a=n.$signals[key].listeners;
            while (a.length) detach(a[0]);
        });
        while (n.children.length) destroy(n.children[n.children.length-1]);
    }
    function change() {
        var path=next;
        next=null;
        focus=null;
        destroy(tree.current_scene);
        tree.current_scene=packed(path).instantiate();
        ready(tree.current_scene);
        tree.scene_changed.emit();
    }
    function ease(t,c) {
        if (c===1) return t;
        if (!c) return 0;
        if (c>0) return c<1?1-Math.pow(1-t,1/c):Math.pow(t,c);
        return t<0.5?Math.pow(t*2,-c)*0.5:1-Math.pow((1-t)*2,-c)*0.5;
    }
    function interpolate(track,clip,t) {
        var keys=track[1],j,p,q,end,u;
        for (j=keys.length-1;j>0 && keys[j][0]>t;j--) {}
        p=keys[j]; q=keys[j+1];
        if (!q && clip.loop && track[4]) q=keys[0];
        if (!q || track[3] || t<=p[0]) return p[1];
        end=q[0]+(q[0]<=p[0]?clip.length:0);
        u=ease((t-p[0])/(end-p[0]),p[2]);
        var a=p[1],b=q[1];
        if (typeof a==="number") return a+(b-a)*u;
        return [a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u];
    }
    // Refazer as duas listas em ordem de árvore apenas quando a hierarquia muda.
    var ticks=null;
    function collect(n) {
        if (n._process || (n.type==="Timer" || n.type==="AnimationPlayer") && !n.physics) ticks[0].push(n);
        if (n._physics_process || (n.type==="Timer" || n.type==="AnimationPlayer") && n.physics) ticks[1].push(n);
        for (var i=0;i<n.children.length;i++) collect(n.children[i]);
    }
    function tick(n,dt,physics) {
        var i,t,clip,track,target;
        if (physics) {
            if (n._physics_process && !n.$noPhysics) n._physics_process(dt);
        } else if (n._process && !n.$noProcess) n._process(dt);
        if (n.type==="Timer" && !!n.physics===physics && !n.paused && n.time_left>0) {
            n.time_left-=dt;
            if (n.time_left<=1e-9) {
                n.time_left=n.one_shot?0:Math.max(1e-8,n.time_left+n.wait_time);
                emit(n,"timeout",[]);
            }
        }
        clip=n.$clip;
        if (clip && !!n.physics===physics) {
            n.$time+=dt*n.speed_scale;
            t=clip.loop?n.$time%clip.length:Math.min(n.$time,clip.length);
            for (i=0;i<clip.tracks.length;i++) {
                track=clip.tracks[i];
                target=n.animation_root===".." && track[0]==="."?n.$parent:
                    n.get_node(n.animation_root).get_node(track[0]);
                target[track[2]==="modulate"?"$alpha":track[2]]=interpolate(track,clip,t);
                if (world && world.animated) world.animated(target,track[2]);
            }
            if (!clip.loop && t>=clip.length) { n.$clip=null; emit(n,"animation_finished",[n.$clipName]); }
        }
    }
    function processNodes(dt,physics) {
        if (tree.paused || (physics && !physicsUsed)) return;
        if (!ticks) {
            ticks=[[],[]];
            Object.keys(globals).forEach(function (name) { collect(globals[name]); });
            if (tree.current_scene) collect(tree.current_scene);
        }
        var list=ticks[physics?1:0];
        for (var i=0;i<list.length;i++) {
            var n=list[i];
            if (n.$inside && (!next || n.$scene!==tree.current_scene)) tick(n,dt,physics);
        }
    }
    function pointAt(n) {
        if (hover===n) return;
        var old=hover;
        hover=n;
        // Dedo sobre o controle: realce interno de toque, nao e hover do Godot.
        if (old) old.$finger=false;
        if (n) n.$finger=true;
        if (data.buttonTextures) {
            if (old && old.type==="TextureButton") invalidate(old);
            if (n && n.type==="TextureButton") invalidate(n);
        }
        // O slider do tema destaca a área e o grabber enquanto o dedo está nele.
        if (old && old.slider) invalidate(old);
        if (n && n.slider) invalidate(n);
    }
    function press(n) {
        if (n.disabled) return;
        if (n.toggle_mode) n.button_pressed=!n.button_pressed;
        emit(n,"pressed",[]);
    }
    function hit(p) {
        var i,b;
        var list=rows?(rows[Math.floor(p[1]/64)] || []):buttons;
        for (i=list.length-1;i>=0;i--) {
            b=list[i];
            var pad=b[0].type==="HSlider"?10:0;
            if (gdInside(b[1],b[2]-pad,b[0].size[0],b[0].size[1]+2*pad,p)) return b;
        }
        return null;
    }
    function indexButtons() {
        if (!reindex && buttons.length===buttonCount) return;
        reindex=false;
        buttons.length=buttonCount;
        rows=null;
        if (buttons.length<32) return;
        rows=Object.create(null);
        for (var i=0;i<buttons.length;i++) {
            var b=buttons[i],pad=b[0].type==="HSlider"?10:0;
            var lo=Math.floor((b[2]-pad)/64),hi=Math.floor((b[2]+b[0].size[1]+pad)/64);
            if (!(lo>=-1048576 && hi<=1048576) || hi-lo>128) { rows=null; return; }
            for (var j=lo;j<=hi;j++) (rows[j] || (rows[j]=[])).push(b);
        }
    }
    function visit(n,x,y,draw,angle) {
        if (!n || n.visible===false || n.$alpha===0) return;
        var pos=n.spatial?null:n.position;
        if (pos) {
            if (angle && (pos[0] || pos[1])) {
                var c=Math.cos(angle),s=Math.sin(angle);
                x+=c*pos[0]-s*pos[1]; y+=s*pos[0]+c*pos[1];
            } else { x+=pos[0]; y+=pos[1]; }
        }
        angle=(angle||0)+(n.spatial?0:n.rotation||0);
        if (n.$button) {
            if (!data.retained) buttons.push([n,x,y]);
            else {
                // A faixa depende só do alcance vertical. O alvo de toque, ao
                // contrário, deve apontar para a instância nova imediatamente.
                var b=buttons[buttonCount],height=n.size[1],slider=n.type==="HSlider";
                if (!b || b[2]!==y || b[3]!==height || b[4]!==slider) {
                    buttons[buttonCount]=[n,x,y,height,slider];
                    reindex=true;
                } else { b[0]=n; b[1]=x; }
                buttonCount++;
            }
        }
        if (draw && n.$drawable) draw(n,x,y,angle);
        for (var i=0;i<n.children.length;i++) if (n.children[i].$paint) visit(n.children[i],x,y,draw,angle);
    }
    // Limites da Camera2D como no Godot 4: o clamp recai sobre o canto da tela
    // dado pela posição global; o offset da câmera entra depois, sem sofrer
    // limite. Se a região é menor que a tela no modo DRAG_CENTER (ou os limites
    // estão invertidos), a tela é centrada na região. Em ANCHOR_MODE_FIXED o
    // Godot compara a própria posição com os limites, sem descontar o tamanho
    // da tela. Devolve o ponto de âncora: o centro da tela em DRAG_CENTER, o
    // canto superior esquerdo em FIXED.
    function cameraAnchor(cam) {
        var p=cam.global_position,centered=cam.center;
        var half=centered?data.size[0]*0.5:0,top=centered?data.size[1]*0.5:0;
        var width=centered?data.size[0]:0,height=centered?data.size[1]:0;
        var x=p[0]-half,y=p[1]-top;
        if (cam.limit_enabled!==false) {
            x=cameraLimit(x,cam.limit_left,cam.limit_right,width);
            y=cameraLimit(y,cam.limit_top,cam.limit_bottom,height);
        }
        return gdAdd([x+half,y+top],cam.camera_offset);
    }
    function cameraLimit(left,lo,hi,width) {
        if (lo===undefined) lo=-10000000;
        if (hi===undefined) hi=10000000;
        if (lo>hi-width) return (lo+hi-width)/2;
        return left<lo?lo:left+width>hi?hi-width:left;
    }
    Object.keys(data.globals).forEach(function (name) {
        var n=make({name:name,script:data.globals[name]});
        globals[name]=n;
        ready(n);
    });
    change();
    tree.step=function (dt,p,draw,bus,buttonsHeld) {
        var node, value, end;
        if (data.physics2d) dt=Math.min(dt,fixed.steps/fixed.ticks);
        if (gdInput) gdInput.begin(p,bus,buttonsHeld);
        if (p && !down) {
            held=0;
            focus=hit(p);
            if (focus && data.retained) focus=focus.slice();
            node=focus && focus[0];
            pointAt(node);
            if (node && node.disabled) focus=null;
            if (focus && node.type!=="HSlider") {
                node.$pressing=true;
                if (data.buttonTextures || node.styles || node.icon_states) invalidate(node);
                emit(node,"button_down",[]);
                if (focus && node.action_mode===0) press(node);
            }
        }
        if (focus && p) {
            node=focus[0];
            held+=dt;
            if (node.type!=="HSlider") {
                var inside=gdInside(focus[1],focus[2],node.size[0],node.size[1],p);
                pointAt(inside?node:null);
                if (node.$pressing!==inside && !node.disabled) {
                    node.$pressing=inside;
                    if (data.buttonTextures || node.styles || node.icon_states) invalidate(node);
                }
            } else {
                value=Math.min(1,Math.max(0,(p[0]-focus[1])/node.size[0]));
                value=node.min_value+value*(node.max_value-node.min_value);
                node.value=value;
            }
        }
        if (!p && down && focus) {
            end=hit(down);
            node=focus[0];
            if (end && end[0]===node && !node.disabled && (node.$pressing || node.type==="HSlider")) {
                // Esperar a soltura para distinguir clique curto de botão direito.
                emit(node,"gui_input",[{type:"InputEventMouseButton",pressed:true,button_index:held>=0.45?2:1}]);
                if (node.action_mode===1) press(node);
            }
            if (node.type!=="HSlider" && !node.disabled && node.$inside) {
                node.$pressing=false;
                if (data.buttonTextures || node.styles || node.icon_states) invalidate(node);
                emit(node,"button_up",[]);
            }
            focus=null;
        }
        // Sem dedo não há hover: o slider volta à variante normal, e um botão
        // desabilitado, que nunca chega a soltar, também perde o destaque.
        if (!p) pointAt(null);
        down=p;
        processDelta=dt;
        elapsed+=dt*1000;
        physicsDelta=fixed?1/fixed.ticks:dt;
        var count=1;
        if (fixed) {
            carry+=dt;
            count=Math.floor(carry*fixed.ticks+1e-7);
            carry-=count*physicsDelta;
            count=Math.min(fixed.steps,count);
        }
        for (var step=0;step<count;step++) {
            if (gdInput) gdInput.physicsStep=step;
            var idle=!physicsUsed && !timers.length && !tweens.length && !tree.physics_frame.listeners.length &&
                !deferred.length && !pendingFree.length;
            var changed=world && !tree.paused && world.step(step+1===count || idle);
            // Sem callbacks, timers ou contatos novos, nada altera os corpos
            // antes da próxima chamada de _process.
            if (idle && !changed) break;
            if (tree.physics_frame.listeners.length) tree.physics_frame.emit();
            processNodes(physicsDelta,true);
            if (deferred.length || pendingFree.length) flush();
            if (timers.length) updateTimers(physicsDelta,true);
            if (tweens.length) updateTweens(physicsDelta,true);
        }
        if (gdInput) gdInput.physicsStep=null;
        tree.process_frame.emit();
        processNodes(dt,false);
        flush();
        // Depois dos callbacks e das chamadas diferidas, como no SceneTree.
        if (tweens.length) updateTweens(dt,false);
        if (next) change();
        updateTimers(dt,false);
        if (pendingGrids.length) flushGrids();
        var offset=[0,0];
        var cached=data.retained && draw && draw.repaint;
        if (!(data.$packet && data.canvas_packet) &&
                (!cached || layout || draw!==lastDraw || !draw.repaint(changes))) {
            if (data.retained) buttonCount=0;
            else buttons=[];
            if (cached) draw.reset(forcePaint || draw!==lastDraw || changes.length>0);
            if (camera && camera.enabled) {
                offset=sub(camera.center?gdMul(data.size,0.5):[0,0],cameraAnchor(camera));
            }
            visit(tree.current_scene,offset[0],offset[1],draw);
            if (data.retained) indexButtons();
        }
        if (data.retained) {
            lastDraw=cached?draw:null;
            layout=forcePaint=!cached;
            for (var j=0;j<changes.length;j++) changes[j].$dirty=false;
            changes.length=0;
        }
        if (gdInput) gdInput.end(count);
        return !quit;
    };
    buttons=[];
    visit(tree.current_scene,0,0);
    tree.globals=globals;
    if (world && world.render) tree.render3D=world.render;
    return tree;
};
