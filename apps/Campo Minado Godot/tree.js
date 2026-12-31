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
"res://scripts/main.gd":function(m){
m._ready=function(){var _i,_tile;
m._build_faces();
for(_i=0;_i<m.POOL;_i++){
_tile=m.TILE.instantiate();
m.add_child(_tile);
_tile.visible=false;
_tile.game=m;
_tile.virtual_pos=_i;
m._pool.push(_tile);
}
m._refresh_setup();
m._new_game(9,9,10);
};m._ready.$owner=m;
m._build_faces=function(){var _faces26,_faces30,_faces40;
_faces40=[];
_faces40.push(m.HIDDEN_40);
_faces40.push(m.SAFE_40);
_faces40.push(m.FLAG_40);
_faces40.push(m.MINE_40);
_faces40.push(m.HIT_40);
_faces40.push(m.ONE_40);
_faces40.push(m.TWO_40);
_faces40.push(m.THREE_40);
_faces40.push(m.FOUR_40);
_faces40.push(m.FIVE_40);
_faces40.push(m.SIX_40);
_faces40.push(m.SEVEN_40);
_faces40.push(m.EIGHT_40);
_faces30=[];
_faces30.push(m.HIDDEN_30);
_faces30.push(m.SAFE_30);
_faces30.push(m.FLAG_30);
_faces30.push(m.MINE_30);
_faces30.push(m.HIT_30);
_faces30.push(m.ONE_30);
_faces30.push(m.TWO_30);
_faces30.push(m.THREE_30);
_faces30.push(m.FOUR_30);
_faces30.push(m.FIVE_30);
_faces30.push(m.SIX_30);
_faces30.push(m.SEVEN_30);
_faces30.push(m.EIGHT_30);
_faces26=[];
_faces26.push(m.HIDDEN_26);
_faces26.push(m.SAFE_26);
_faces26.push(m.FLAG_26);
_faces26.push(m.MINE_26);
_faces26.push(m.HIT_26);
_faces26.push(m.ONE_26);
_faces26.push(m.TWO_26);
_faces26.push(m.THREE_26);
_faces26.push(m.FOUR_26);
_faces26.push(m.FIVE_26);
_faces26.push(m.SIX_26);
_faces26.push(m.SEVEN_26);
_faces26.push(m.EIGHT_26);
m._faces.push(_faces40);
m._faces.push(_faces30);
m._faces.push(_faces26);
};m._build_faces.$owner=m;
m._face=function(_kind){
return m._faces[m._size][_kind];
};m._face.$owner=m;
m._new_game=function(_rows,_cols,_mines){
m._rows=_rows;
m._cols=_cols;
m._mines=_mines;
m._cell=m._cell_size(_cols,_rows);
if((m._cell===40)){
m._size=0;
}else{
if((m._cell===30)){
m._size=1;
}else{
m._size=2;
}
}
m._state=m.PLAYING;
m._first_click=true;
m._flags=0;
m._seconds=0;
m._timer.stop();
m._message.text="";
m._mines_text="";
m._time_text="";
m._layout_grid();
m._update_mines();
m._update_time();
};m._new_game.$owner=m;
m._cell_size=function(_cols,_rows){
if((((_cols * 40)<=m.BOARD_W)&&((_rows * 40)<=m.BOARD_H))){
return 40;
}
if((((_cols * 30)<=m.BOARD_W)&&((_rows * 30)<=m.BOARD_H))){
return 30;
}
return 26;
};m._cell_size.$owner=m;
m._layout_grid=function(){var _count,_hidden,_i,_ox,_oy,_side,_tile;
_count=(m._rows * m._cols);
_ox=gdAdd(m.BOARD_X,Number(gdInt((sub(m.BOARD_W,Number((m._cols * m._cell)))/2.0))));
_oy=gdAdd(m.BOARD_Y,Number(gdInt((sub(m.BOARD_H,Number((m._rows * m._cell)))/2.0))));
_side=Number(m._cell);
_hidden=m._face(m.FACE_HIDDEN);
gdClear(m._grid);
for(_i=0;_i<m.POOL;_i++){
_tile=m._pool[_i];
if((_i>=_count)){
if(_tile.visible){
_tile.visible=false;
}
continue;
}
_tile.visible=true;
_tile.position=vec(gdAdd(_ox,Number(mul((_i%m._cols),m._cell))),gdAdd(_oy,Number(mul(gdInt((_i/m._cols)),m._cell))));
_tile.size=vec(_side,_side);
_tile.texture_normal=_hidden;
_tile.row=gdInt((_i/m._cols));
_tile.column=(_i%m._cols);
_tile.virtual_pos=_i;
_tile.state=m.SAFE;
_tile.mines_nearby=0;
_tile.is_hidden=true;
_tile.is_flagged=false;
m._grid.push(_tile);
}
};m._layout_grid.$owner=m;
m.on_tile_pressed=function(_virtual_pos,_mouse_button){var _flag,_tile;
if((m._state!==m.PLAYING)){
return;
}
_tile=m._grid[_virtual_pos];
if((!_tile.is_hidden)){
return;
}
_flag=(_mouse_button===2);
if((m._flag_mode&&(_mouse_button===1))){
_flag=true;
}
if(_flag){
m._toggle_flag(_tile);
return;
}
if(_tile.is_flagged){
return;
}
if(m._first_click){
m._assign_mines(_tile);
m._first_click=false;
m._timer.start();
}
m._reveal(_tile);
m._update_mines();
if(((m._state===m.PLAYING)&&(m._hidden_count()===m._mines))){
m._win();
}
};m.on_tile_pressed.$owner=m;
m._toggle_flag=function(_tile){
_tile.is_flagged=(!_tile.is_flagged);
if(_tile.is_flagged){
m._flags=gdAdd(m._flags,1);
_tile.texture_normal=m._face(m.FACE_FLAG);
}else{
m._flags=sub(m._flags,1);
_tile.texture_normal=m._face(m.FACE_HIDDEN);
}
m._update_mines();
};m._toggle_flag.$owner=m;
m._assign_mines=function(_first){var _count,_free,_i,_mine,_nearby,_other,_tile;
_free=[];
for(var a1=gdIter(m._grid),i1=0;i1<lengthOf(a1);i1++){_tile=typeof a1==='number'?i1:a1[i1];{
if(((_tile.row<sub(_first.row,1))||(_tile.row>gdAdd(_first.row,1)))){
_free.push(_tile);
}else{
if(((_tile.column<sub(_first.column,1))||(_tile.column>gdAdd(_first.column,1)))){
_free.push(_tile);
}
}
}}
shuffle(_free);
for(_i=0;_i<m._mines;_i++){
_mine=_free.pop();
_mine.state=m.MINE;
}
for(var a2=gdIter(m._grid),i2=0;i2<lengthOf(a2);i2++){_tile=typeof a2==='number'?i2:a2[i2];{
if((_tile.state===m.MINE)){
continue;
}
_count=0;
_nearby=m._nearby(_tile);
for(var a3=gdIter(_nearby),i3=0;i3<lengthOf(a3);i3++){_other=typeof a3==='number'?i3:a3[i3];{
if((_other.state===m.MINE)){
_count=gdAdd(_count,1);
}
}}
if((_count>0)){
_tile.state=m.CAUTION;
_tile.mines_nearby=_count;
}
}}
};m._assign_mines.$owner=m;
m._nearby=function(_tile){var _c,_dx,_dy,_r,_result;
_result=[];
for(_dy=(-1);_dy<2;_dy++){
for(_dx=(-1);_dx<2;_dx++){
if(((_dx===0)&&(_dy===0))){
continue;
}
_c=gdAdd(_tile.column,_dx);
_r=gdAdd(_tile.row,_dy);
if(((_c<0)||(_r<0)||(_c>=m._cols)||(_r>=m._rows))){
continue;
}
_result.push(m._grid[((_r * m._cols) + _c)]);
}
}
return _result;
};m._nearby.$owner=m;
m._reveal=function(_start){var _nearby,_other,_stack,_tile;
_stack=[];
_stack.push(_start);
while((gdSize(_stack)>0)){
_tile=_stack.pop();
if((!_tile.is_hidden)){
continue;
}
m._open(_tile);
if((_tile.state===m.MINE)){
m._lose(_tile);
return;
}
if((_tile.state===m.CAUTION)){
continue;
}
_nearby=m._nearby(_tile);
for(var a4=gdIter(_nearby),i4=0;i4<lengthOf(a4);i4++){_other=typeof a4==='number'?i4:a4[i4];{
if(_other.is_hidden){
_stack.push(_other);
}
}}
}
};m._reveal.$owner=m;
m._open=function(_tile){var _kind;
_tile.is_hidden=false;
if(_tile.is_flagged){
_tile.is_flagged=false;
m._flags=sub(m._flags,1);
}
_kind=m.FACE_SAFE;
if((_tile.state===m.MINE)){
_kind=m.FACE_MINE;
}else{
if((_tile.state===m.CAUTION)){
_kind=gdAdd(m.FACE_ONE,_tile.mines_nearby);
}
}
_tile.texture_normal=m._face(_kind);
};m._open.$owner=m;
m._lose=function(_hit){var _tile;
m._state=m.LOST;
m._timer.stop();
_hit.texture_normal=m._face(m.FACE_HIT);
for(var a5=gdIter(m._grid),i5=0;i5<lengthOf(a5);i5++){_tile=typeof a5==='number'?i5:a5[i5];{
if((_tile.is_hidden&&(_tile.state===m.MINE)&&(!_tile.is_flagged))){
_tile.is_hidden=false;
_tile.texture_normal=m._face(m.FACE_MINE);
}
}}
m._message.text="Explodiu!";
};m._lose.$owner=m;
m._win=function(){var _tile;
m._state=m.WON;
m._timer.stop();
for(var a6=gdIter(m._grid),i6=0;i6<lengthOf(a6);i6++){_tile=typeof a6==='number'?i6:a6[i6];{
if(_tile.is_hidden){
_tile.is_flagged=true;
_tile.texture_normal=m._face(m.FACE_FLAG);
}
}}
m._flags=m._mines;
m._message.text="Vitória!";
m._update_mines();
};m._win.$owner=m;
m._hidden_count=function(){var _count,_tile;
_count=0;
for(var a7=gdIter(m._grid),i7=0;i7<lengthOf(a7);i7++){_tile=typeof a7==='number'?i7:a7[i7];{
if(_tile.is_hidden){
_count=gdAdd(_count,1);
}
}}
return _count;
};m._hidden_count.$owner=m;
m._update_mines=function(){var _text;
_text=formatText("Minas  %03d",[(m._mines - m._flags)]);
if(!gdEq(_text,m._mines_text)){
m._mines_text=_text;
m._mines_label.text=_text;
}
};m._update_mines.$owner=m;
m._update_time=function(){var _text;
_text=formatText("Tempo  %02d:%02d",[(m._seconds / 60),(m._seconds%60)]);
if(!gdEq(_text,m._time_text)){
m._time_text=_text;
m._time_label.text=_text;
}
};m._update_time.$owner=m;
m._refresh_setup=function(){
m._rows_value.text=String(m._custom_rows);
m._cols_value.text=String(m._custom_cols);
m._mines_value.text=String(m._custom_mines);
};m._refresh_setup.$owner=m;
m._clamp_mines=function(){
m._custom_mines=Math.max(5,Math.min(((m._custom_rows * m._custom_cols) - 9),m._custom_mines));
};m._clamp_mines.$owner=m;
m._on_timer_timeout=function(){
m._seconds=gdAdd(m._seconds,1);
m._update_time();
};m._on_timer_timeout.$owner=m;
m._on_easy_pressed=function(){
m._new_game(9,9,10);
};m._on_easy_pressed.$owner=m;
m._on_medium_pressed=function(){
m._new_game(16,16,40);
};m._on_medium_pressed.$owner=m;
m._on_hard_pressed=function(){
m._new_game(16,30,99);
};m._on_hard_pressed.$owner=m;
m._on_new_game_pressed=function(){
m._new_game(m._rows,m._cols,m._mines);
};m._on_new_game_pressed.$owner=m;
m._on_flag_toggled=function(_active){
m._flag_mode=_active;
};m._on_flag_toggled.$owner=m;
m._on_rows_minus=function(){
m._step(0,(-1));
};m._on_rows_minus.$owner=m;
m._on_rows_plus=function(){
m._step(0,1);
};m._on_rows_plus.$owner=m;
m._on_cols_minus=function(){
m._step(1,(-1));
};m._on_cols_minus.$owner=m;
m._on_cols_plus=function(){
m._step(1,1);
};m._on_cols_plus.$owner=m;
m._on_mines_minus=function(){
m._step(2,(-5));
};m._on_mines_minus.$owner=m;
m._on_mines_plus=function(){
m._step(2,5);
};m._on_mines_plus.$owner=m;
m._step=function(_field,_delta){
if((_field===0)){
m._custom_rows=Math.max(m.MIN_ROWS,Math.min(m.MAX_ROWS,(m._custom_rows + _delta)));
}else{
if((_field===1)){
m._custom_cols=Math.max(m.MIN_COLS,Math.min(m.MAX_COLS,(m._custom_cols + _delta)));
}else{
m._custom_mines=(m._custom_mines + _delta);
}
}
m._clamp_mines();
m._refresh_setup();
m._new_game(m._custom_rows,m._custom_cols,m._custom_mines);
};m._step.$owner=m;
m._abrir=function(_col,_lin){
m.on_tile_pressed(((_lin * m._cols) + _col),1);
};m._abrir.$owner=m;
m._bandeirar=function(_col,_lin){
m.on_tile_pressed(((_lin * m._cols) + _col),2);
};m._bandeirar.$owner=m;
m._abrir_id=function(_index){
m.on_tile_pressed(_index,1);
};m._abrir_id.$owner=m;
m._bandeira_id=function(_index){
m.on_tile_pressed(_index,2);
};m._bandeira_id.$owner=m;
m._modo_bandeira=function(_active){
m._flag_button.button_pressed=_active;
};m._modo_bandeira.$owner=m;
m._demo_derrota=function(){var _tile;
if(m._first_click){
m.on_tile_pressed(0,1);
}
for(var a8=gdIter(m._grid),i8=0;i8<lengthOf(a8);i8++){_tile=typeof a8==='number'?i8:a8[i8];{
if((_tile.is_hidden&&(_tile.state===m.MINE))){
m.on_tile_pressed(_tile.virtual_pos,1);
return;
}
}}
};m._demo_derrota.$owner=m;
m._demo_vitoria=function(){var _tile;
if(m._first_click){
m.on_tile_pressed(0,1);
}
for(var a9=gdIter(m._grid),i9=0;i9<lengthOf(a9);i9++){_tile=typeof a9==='number'?i9:a9[i9];{
if((m._state!==m.PLAYING)){
return;
}
if((_tile.is_hidden&&(_tile.state!==m.MINE))){
m.on_tile_pressed(_tile.virtual_pos,1);
}
}}
};m._demo_vitoria.$owner=m;
m.TILE=packed("res://scenes/tile.tscn");
m.HIDDEN_40=packed("res://sprites/hidden-40.svg");
m.SAFE_40=packed("res://sprites/safe-40.svg");
m.FLAG_40=packed("res://sprites/flag-40.svg");
m.MINE_40=packed("res://sprites/mine-40.svg");
m.HIT_40=packed("res://sprites/mine-hit-40.svg");
m.ONE_40=packed("res://sprites/n1-40.svg");
m.TWO_40=packed("res://sprites/n2-40.svg");
m.THREE_40=packed("res://sprites/n3-40.svg");
m.FOUR_40=packed("res://sprites/n4-40.svg");
m.FIVE_40=packed("res://sprites/n5-40.svg");
m.SIX_40=packed("res://sprites/n6-40.svg");
m.SEVEN_40=packed("res://sprites/n7-40.svg");
m.EIGHT_40=packed("res://sprites/n8-40.svg");
m.HIDDEN_30=packed("res://sprites/hidden-30.svg");
m.SAFE_30=packed("res://sprites/safe-30.svg");
m.FLAG_30=packed("res://sprites/flag-30.svg");
m.MINE_30=packed("res://sprites/mine-30.svg");
m.HIT_30=packed("res://sprites/mine-hit-30.svg");
m.ONE_30=packed("res://sprites/n1-30.svg");
m.TWO_30=packed("res://sprites/n2-30.svg");
m.THREE_30=packed("res://sprites/n3-30.svg");
m.FOUR_30=packed("res://sprites/n4-30.svg");
m.FIVE_30=packed("res://sprites/n5-30.svg");
m.SIX_30=packed("res://sprites/n6-30.svg");
m.SEVEN_30=packed("res://sprites/n7-30.svg");
m.EIGHT_30=packed("res://sprites/n8-30.svg");
m.HIDDEN_26=packed("res://sprites/hidden-26.svg");
m.SAFE_26=packed("res://sprites/safe-26.svg");
m.FLAG_26=packed("res://sprites/flag-26.svg");
m.MINE_26=packed("res://sprites/mine-26.svg");
m.HIT_26=packed("res://sprites/mine-hit-26.svg");
m.ONE_26=packed("res://sprites/n1-26.svg");
m.TWO_26=packed("res://sprites/n2-26.svg");
m.THREE_26=packed("res://sprites/n3-26.svg");
m.FOUR_26=packed("res://sprites/n4-26.svg");
m.FIVE_26=packed("res://sprites/n5-26.svg");
m.SIX_26=packed("res://sprites/n6-26.svg");
m.SEVEN_26=packed("res://sprites/n7-26.svg");
m.EIGHT_26=packed("res://sprites/n8-26.svg");
m.SAFE=0;
m.CAUTION=1;
m.MINE=2;
m.FACE_HIDDEN=0;
m.FACE_SAFE=1;
m.FACE_FLAG=2;
m.FACE_MINE=3;
m.FACE_HIT=4;
m.FACE_ONE=5;
m.FACES=13;
m.PLAYING=0;
m.LOST=1;
m.WON=2;
m.POOL=480;
m.MIN_ROWS=4;
m.MAX_ROWS=16;
m.MIN_COLS=4;
m.MAX_COLS=30;
m.BOARD_X=224.0;
m.BOARD_Y=8.0;
m.BOARD_W=792.0;
m.BOARD_H=584.0;
m._pool=[];
m._grid=[];
m._faces=[];
m._rows=9;
m._cols=9;
m._mines=10;
m._cell=40;
m._size=0;
m._state=0;
m._first_click=true;
m._flags=0;
m._seconds=0;
m._flag_mode=false;
m._custom_rows=12;
m._custom_cols=18;
m._custom_mines=30;
m._mines_text="";
m._time_text="";
m.$ready=function(){m._mines_label=m.get_node("Mines");m._time_label=m.get_node("Time");m._message=m.get_node("Message");m._timer=m.get_node("Timer");m._flag_button=m.get_node("Flag");m._rows_value=m.get_node("RowsValue");m._cols_value=m.get_node("ColsValue");m._mines_value=m.get_node("MinesValue");};},
"res://scripts/tile.gd":function(m){
m._on_gui_input=function(_event){
if((!m.is_hidden)){
return;
}
if(((_event.type==='InputEventMouseButton')&&_event.pressed)){
if(gdEq(_event.button_index,1)){
m.game.on_tile_pressed(m.virtual_pos,1);
}else{
if(gdEq(_event.button_index,2)){
m.game.on_tile_pressed(m.virtual_pos,2);
}
}
}
};m._on_gui_input.$owner=m;
m.virtual_pos=0;
m.row=0;
m.column=0;
m.state=0;
m.mines_nearby=0;
m.is_hidden=true;
m.is_flagged=false;
m.game=null;}
};
function createInput() { return null; }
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

function createPhysics() { return null; }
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
