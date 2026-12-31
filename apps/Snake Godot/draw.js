// O atlas já está na escala física do painel. Todos os cálculos da cena
// e do toque continuam no espaço lógico do projeto.
module.exports = function (S, data, sheet) {
    "use strict";
    var z=data.scale, images=data.images;
    // O tema padrão do Godot 4 pinta com alfa. Com System.setAlpha (API 59) a
    // mistura é na tela; sem ele (canvas 3D em lote) vale a cor achatada que a
    // exportação calculou contra o fundo. O raio só entra com fillRoundRect.
    var alphaOK=typeof S.setAlpha==="function", roundOK=typeof S.fillRoundRect==="function";
    function fill(x,y,w,h,color,alpha,flat,radius) {
        // Alfa zero é um StyleBoxEmpty: não pinta nem a cor achatada sobre o que estiver atrás.
        if (color===undefined || color<0 || w<=0 || h<=0 || alpha<=0) return;
        if (alpha<255) {
            if (alphaOK) S.setAlpha(alpha);
            else color=flat;
        }
        radius=radius?Math.min(radius,Math.floor(Math.min(w,h)/2)):0;
        if (radius>0 && roundOK) S.fillRoundRect(x,y,w,h,radius,color);
        else S.fillRect(x,y,w,h,color);
        if (alpha<255 && alphaOK) S.setAlpha(255);
    }
    // Estilo do tema: [fundo, alfa, borda, alfa, espessuras, raios, fundo achatado, borda achatada].
    function box(x,y,w,h,style) {
        if (!style) return;
        var sides=style[4],i;
        fill(x,y,w,h,style[0],style[1],style[6],style[5] && style[5][0]);
        for (i=0;i<sides[0];i++) fill(x+i*z,y,z,h,style[2],style[3],style[7]);
        for (i=0;i<sides[1];i++) fill(x,y+i*z,w,z,style[2],style[3],style[7]);
        for (i=0;i<sides[2];i++) fill(x+w-(i+1)*z,y,z,h,style[2],style[3],style[7]);
        for (i=0;i<sides[3];i++) fill(x,y+h-(i+1)*z,w,z,style[2],style[3],style[7]);
    }
    function buttonState(n) {
        var mode=n.get_draw_mode?n.get_draw_mode():0;
        return mode===3?2:(mode===1 || mode===4?1:0);
    }
    // A imagem do no: a propria ou o quadro atual de uma folha de sprites.
    function picture(n) {
        if (!n.frames) return n.image;
        var f = n.frame | 0;
        return n.frames[f] !== undefined ? n.frames[f] : n.frames[0];
    }
    var ox=Math.floor((1024-z*data.size[0])/2), oy=Math.floor((600-z*data.size[1])/2);
    var xmax=ox+Math.round(data.size[0]*z),ymax=oy+Math.round(data.size[1]*z);
    var leftEdge=ox,topEdge=oy,rightEdge=xmax,bottomEdge=ymax;
    var partial=!data.bullet && !!(data.physics2d && (S.copySprite || S.setClip)),previous=[],current=[],fresh=true;
    function stamp(im,x,y,sx,sy,w,h) {
        var left=Math.max(0,leftEdge-Math.round(x)),top=Math.max(0,topEdge-Math.round(y));
        sx=Math.round((im[0]+sx)*z)+left; sy=Math.round((im[1]+sy)*z)+top;
        x=Math.round(x)+left; y=Math.round(y)+top;
        w=Math.min(Math.round(w*z)-left,rightEdge-x);
        h=Math.min(Math.round(h*z)-top,bottomEdge-y);
        if (w<=0 || h<=0) return;
        if (S.copySprite) {
            S.copySprite(sheet,sx,sy,w,h,x,y,data.key);
        } else {
            S.setClip(x,y,w,h);
            S.useSprite(sheet);
            S.pushSprite(x-sx,y-sy,data.key);
            S.useSprite(0);
            if (clipping) S.setClip(leftEdge,topEdge,rightEdge-leftEdge,bottomEdge-topEdge);
            else S.clearClip();
        }
    }
    // O FrameSprite da S31 preserva os pixels entre apresentações. Guardar
    // apenas o retângulo, a textura e a ordem da cópia, nunca a árvore da cena.
    // Agrupar movimentos próximos. O teto limita a quatro varreduras
    // mesmo que todos os sprites mudem. Sobreposição é segura porque cada
    // região repõe o fundo e redesenha todas as camadas na ordem original.
    var regions=[];
    function expand(r) {
        var i,b;
        for (i=0;i<regions.length;i++) {
            b=regions[i];
            if (i<3 && (r[0]>b[2]+12 || r[2]<b[0]-12 || r[1]>b[3]+12 || r[3]<b[1]-12)) continue;
            if (r[0]<b[0]) b[0]=r[0];
            if (r[1]<b[1]) b[1]=r[1];
            if (r[2]>b[2]) b[2]=r[2];
            if (r[3]>b[3]) b[3]=r[3];
            return;
        }
        regions.push([r[0],r[1],r[2],r[3]]);
    }
    function finish() {
        // Entre eventos, limitar a sondagem a aproximadamente 125 Hz.
        if (retained && rebuilding) finishLayout();
        if (!partial) return retained && record.idle?8:1;
        var i,r,p,j;
        if (fresh) regions.push([ox,oy,xmax,ymax]);
        else {
            for (i=0;i<current.length || i<previous.length;i++) {
                r=current[i]; p=previous[i];
                if (r===p || r && p && r[0]===p[0] && r[1]===p[1] && r[2]===p[2] &&
                    r[3]===p[3] && r[4]===p[4]) continue;
                if (r) expand(r);
                if (p) expand(p);
            }
        }
        for (j=0;j<regions.length;j++) {
            p=regions[j];
            leftEdge=Math.max(ox,p[0]); topEdge=Math.max(oy,p[1]);
            rightEdge=Math.min(xmax,p[2]); bottomEdge=Math.min(ymax,p[3]);
            if (rightEdge<=leftEdge || bottomEdge<=topEdge) continue;
            S.fillRect(leftEdge,topEdge,rightEdge-leftEdge,bottomEdge-topEdge,data.background);
            for (i=0;i<current.length;i++) {
                r=current[i];
                if (r[2]<=leftEdge || r[3]<=topEdge || r[0]>=rightEdge || r[1]>=bottomEdge) continue;
                if (typeof r[4]==="number") {
                    var x=Math.max(r[0],leftEdge),y=Math.max(r[1],topEdge);
                    S.fillRect(x,y,Math.min(r[2],rightEdge)-x,Math.min(r[3],bottomEdge)-y,r[4]);
                } else stamp(r[4],r[0],r[1],0,0,r[4][2],r[4][3]);
            }
        }
        leftEdge=ox; topEdge=oy; rightEdge=xmax; bottomEdge=ymax;
        regions.length=0;
        p=previous; previous=current; current=p; current.length=0; fresh=false;
    }
    function buttonImage(n) {
        if (data.buttonTextures) {
            var mode=n.get_draw_mode(),id;
            if (mode===3) id=n.texture_disabled;
            if (mode===1 || mode===4) id=n.texture_pressed;
            if (mode===2) id=n.texture_hover;
            if (mode===4 && images[n.texture_hover_pressed]) id=n.texture_hover_pressed;
            if (images[id]) return id;
        }
        return n.texture_normal;
    }
    function draw(n,x,y,angle) {
        if(n.$shapeDraw) n.$shapeDraw(S,ox+x*z,oy+y*z,angle,z);
        if (n.type==="TextureButton") {
            var texture=images[buttonImage(n)];
            if (texture && !partial) {
                stamp(texture,ox+Math.round(x*z),oy+Math.round(y*z),0,0,texture[2],texture[3]);
                return;
            }
        }
        if (partial && n.image>=0 && (n.type==="Sprite2D" || n.type==="TileMapLayer") &&
                !n.text && !(n.bg>=0)) {
            var last=previous[current.length],dx=n.offset?n.offset[0]:0,dy=n.offset?n.offset[1]:0;
            var shown=picture(n);
            if (last && last[5]===n && last[6]===x && last[7]===y && last[8]===angle &&
                    last[9]===shown && last[10]===dx && last[11]===dy && last[12]===n.centered) {
                current.push(last);
                return;
            }
            var sprite=images[shown];
            if (n.angles) {
                var len=n.angles.length,k=Math.round(angle*len/(2*Math.PI));
                sprite=images[n.angles[(k%len+len)%len]];
            }
            var px=Math.round(ox+Math.round(x*z)+dx*z-(n.centered?sprite[2]*z/2:0));
            var py=Math.round(oy+Math.round(y*z)+dy*z-(n.centered?sprite[3]*z/2:0));
            current.push([px,py,px+Math.round(sprite[2]*z),py+Math.round(sprite[3]*z),
                sprite,n,x,y,angle,shown,dx,dy,n.centered]);
            return;
        }
        if (!(n.image>=0 || n.bg>=0 || n.text || n.type==="ColorRect" || n.type==="PanelContainer" || n.type==="Panel" ||
            n.type==="ProgressBar" || n.type==="TextureButton" || n.type==="HSlider" || n.type==="TextureProgressBar" ||
            n.type==="HSeparator" || n.type==="VSeparator")) return;
        if (partial && (n.text || n.bg>=0 || n.type==="PanelContainer" || n.type==="Panel" || n.type==="ProgressBar" ||
            n.type==="TextureButton" || n.type==="Button" || n.type==="HSlider" || n.type==="TextureProgressBar" ||
            n.type==="CheckBox" || n.type==="CheckButton" || n.type==="HSeparator" || n.type==="VSeparator")) {
            // A interface pode sair dos limites de um sprite (fonte e bordas).
            // Reconstituir o fundo antes de voltar ao compositor integral.
            fresh=true; finish(); partial=false; previous=[];
        }
        var im, s, i, c, font, w, h, width, height, t, text, ink=n.color;
        x=ox+Math.round(x*z); y=oy+Math.round(y*z);
        if (n.size) { width=n.size[0]*z; height=n.size[1]*z; }
        // Traço do StyleBoxLine no centro do controle, arredondado como no Godot:
        // um traço ímpar cai no pixel inteiro mais próximo do centro.
        if (n.type==="HSeparator" || n.type==="VSeparator") {
            t=Math.max(1,Math.round(n.thickness*z));
            var across=n.type==="HSeparator"?height:width;
            var offset=t%2?Math.floor((across+1)/2)-Math.floor(t/2):Math.floor((across-t)/2);
            if (n.type==="HSeparator") S.fillRect(x,y+offset,width,t,n.color);
            else S.fillRect(x+offset,y,t,height,n.color);
            return;
        }
        if (n.type==="PanelContainer" || n.type==="Panel" || n.type==="ColorRect") {
            if (n.styles) box(x,y,width,height,n.styles[0]);
            else if (n.color>=0) {
                if (partial) current.push([x,y,x+Math.round(width),y+Math.round(height),n.color]);
                else S.fillRect(x,y,width,height,n.color);
            }
            for (i=0;!n.styles && i<n.thickness;i++) {
                t=i*z;
                S.fillRect(x,y+t,width,z,n.border);
                S.fillRect(x,y+height-t-z,width,z,n.border);
                S.fillRect(x+t,y,z,height,n.border);
                S.fillRect(x+width-t-z,y,z,height,n.border);
            }
        }
        // Como o Godot: fundo do tema, preenchimento ate o valor e a porcentagem no centro.
        if (n.type==="ProgressBar") {
            t=Math.min(1,Math.max(0,(n.value-n.min_value)/(n.max_value-n.min_value)));
            if (n.styles) {
                box(x,y,width,height,n.styles[0]);
                if (t>0) box(x,y,width*t,height,n.styles[1]);
            } else {
                if (n.bg>=0) S.fillRect(x,y,width,height,n.bg);
                if (t>0 && n.fill>=0) S.fillRect(x,y,width*t,height,n.fill);
            }
        }
        if (n.type==="TextureProgressBar") {
            t=Math.min(1,Math.max(0,(n.value-n.min_value)/(n.max_value-n.min_value)));
            var layers=n.progress_layers;
            if (layers) {
                // Como no Godot: as tres camadas no tamanho natural, so a de
                // progresso cortada pela fracao, na direcao do fill_mode.
                if (layers[0]>=0) stamp(images[layers[0]],x,y,0,0,images[layers[0]][2],images[layers[0]][3]);
                if (layers[1]>=0 && t>0) {
                    im=images[layers[1]];
                    if (n.fill_mode===1) stamp(im,x+im[2]*z*(1-t),y,im[2]*(1-t),0,im[2]*t,im[3]);
                    else if (n.fill_mode===2) stamp(im,x,y,0,0,im[2],im[3]*t);
                    else if (n.fill_mode===3) stamp(im,x,y+im[3]*z*(1-t),0,im[3]*(1-t),im[2],im[3]*t);
                    else stamp(im,x,y,0,0,im[2]*t,im[3]);
                }
                if (layers[2]>=0) stamp(images[layers[2]],x,y,0,0,images[layers[2]][2],images[layers[2]][3]);
            } else {
                // Sem texturas: o par de retangulos do tema.
                S.fillRect(x,y,width,height,0x2104);
                if(t>0) S.fillRect(x+(n.fill_mode===1?width*(1-t):0),y+(n.fill_mode===3?height*(1-t):0),
                    n.fill_mode<2?width*t:width,n.fill_mode<2?height:height*t,0x47ed);
            }
        }
        if (n.type==="HSlider") {
            t=Math.min(1,Math.max(0,(n.value-n.min_value)/(n.max_value-n.min_value)));
            if (n.slider) {
                // Como o Slider do Godot: trilho com a altura mínima do estilo,
                // área até o grabber e o ícone na posição do valor. Com o dedo,
                // a variante destacada.
                var slider=n.slider, lit=!n.disabled && !!n.$finger, grabber=images[slider.grabber[n.disabled?2:lit?1:0]];
                var gw=grabber?grabber[2]*z:0, gh=grabber?grabber[3]*z:0, reach=(width-gw)*t;
                box(x,y+(height-slider.track_size[1])/2,width,slider.track_size[1],slider.track);
                if (t>0) box(x,y+(height-slider.area_size[1])/2,reach+gw/2,slider.area_size[1],lit?slider.area_hi:slider.area);
                if (grabber) stamp(grabber,x+reach,y+(height-gh)/2,0,0,grabber[2],grabber[3]);
            } else {
                S.fillRect(x,y+height/2-2,width,4,0x2104);
                if (t>0) S.fillRect(x,y+height/2-2,width*t,4,0xad55);
                S.fillRect(x+Math.round((width-10)*t),y-2,10,height+4,0xefff);
            }
            return;
        }
        // Botões pelo estado do tema: normal, pressionado (ou toggle ligado sob
        // o dedo) e desabilitado. O texto acompanha a cor da fonte do estado.
        if ((n.styles || n.icon_states) && (n.type==="Button" || n.type==="CheckBox" || n.type==="CheckButton")) {
            var state=buttonState(n);
            if (n.styles && n.styles[state]) box(x,y,width,height,n.styles[state]);
            if (n.inks) ink=n.inks[state];
            if (n.icon_states) {
                var on=!!n.button_pressed;
                im=images[n.icon_states[on?(state===2?3:1):(state===2?2:0)]];
                if (im) {
                    // O interruptor do CheckButton fica à direita; a caixa do CheckBox, à esquerda.
                    stamp(im,n.icon_side===2?x+width-im[2]*z:x,y+(height-im[3]*z)/2,0,0,im[2],im[3]);
                    var room=im[2]*z+n.icon_gap*z;
                    if (n.icon_side===2) width-=room;
                    else { x+=room; width-=room; }
                }
            }
        } else if (n.bg>=0) S.fillRect(x,y,width,height,n.bg);
        if (n.image>=0) {
            if (n.offset) { x+=n.offset[0]*z; y+=n.offset[1]*z; }
            im=images[picture(n)];
            if (n.angles) {
                var count=n.angles.length, frame=Math.round(angle*count/(2*Math.PI));
                im=images[n.angles[(frame%count+count)%count]];
            }
            if (n.centered) { x-=im[2]*z/2; y-=im[3]*z/2; }
            if (n.type==="Button") {
                im=images[data.icons[n.theme_type_variation]] || im;
                x+=(width-im[2]*z)/2; y+=(height-im[3]*z)/2;
            }
            if (partial) {
                x=Math.round(x); y=Math.round(y);
                current.push([x,y,x+Math.round(im[2]*z),y+Math.round(im[3]*z),im]);
            } else stamp(im,x,y,0,0,im[2],im[3]);
        }
        // A porcentagem da barra muda com o valor e nunca entra no no exportado.
        if (n.type==="ProgressBar") text=n.show_percentage?Math.round(t*100)+" %":"";
        else text=n.text;
        if (!text) return;
        s=n.uppercase?text.toUpperCase():text;
        // CheckBox e CheckButton têm o texto à esquerda do ícone, como no Godot.
        var align=n.icon_states?0:n.align;
        font=n.font;
        if (!font || font.image===undefined) {
            t=Math.max(1,Math.round(n.font_size*z/22));
            S.setTextSize(t);
            var face=n.font_size*z<17 || S.textWidth(s,2)>width?1:2;
            S.setTextDatum(align+4*n.valign);
            S.setTextColor(ink);
            var lines=s.split("\n"), step=n.font_size*z*1.25;
            for (i=0;i<lines.length;i++)
                S.drawString(lines[i],x+Math.round(width*align/2),
                    y+Math.round((height-step*(lines.length-1))*n.valign/2+step*i),face);
            return;
        }
        im=images[font.image];
        w=im[2]/font.cols; h=im[3]/font.rows;
        if (n.expandLeft && s.length*w*z>width) {
            x-=s.length*w*z-width;
        } else if (align) x+=Math.round((width-s.length*w*z)*align/2);
        if (n.valign) y+=Math.round((height-h*z)*n.valign/2);
        for (i=0;i<s.length;i++) {
            c=s.charCodeAt(i)-font.first;
            if (c>=0 && c<font.cols*font.rows)
                stamp(im,x+i*w*z,y,c%font.cols*w,Math.floor(c/font.cols)*h,w,h);
        }
    }
    // O índice da árvore permanece válido até que mude a geometria.
    // O recorte do alvo também vale para texto, retângulos e bordas.
    var retained=!!(data.retained && S.setClip && S.clearClip),slots=[],clipping=false;
    function bounds(n,x,y,texture) {
        var px=ox+Math.round(x*z),py=oy+Math.round(y*z),w,h;
        if (n.type==="TextureButton") {
            var im=images[texture];
            w=im?Math.round(im[2]*z):0; h=im?Math.round(im[3]*z):0;
            return [px,py,px+w,py+h];
        }
        if (n.type==="HSlider") return [px-1,py-3,px+Math.ceil(n.size[0]*z)+1,py+Math.ceil(n.size[1]*z)+3];
        // Controles com estilo do tema redesenham só o próprio retângulo quando
        // o estado muda. Com texto na fonte do sistema, incluir a folga dele.
        var styled=!!(n.styles || n.icon_states), caption=n.text || (n.type==="ProgressBar" && n.show_percentage);
        if (styled && n.size) {
            if (!caption) return [px,py,px+Math.ceil(n.size[0]*z),py+Math.ceil(n.size[1]*z)];
            if (n.font && n.font.image!==undefined) return null;
        }
        if ((n.type==="Label" || caption && styled || n.type==="ProgressBar" && n.show_percentage) && n.size && !(n.font && n.font.image!==undefined)) {
            // A fonte do sistema pode ultrapassar o retângulo de Control.
            // Incluir as linhas antigas e novas, inclusive texto centralizado.
            var s=n.type==="ProgressBar"?"100 %":n.uppercase?n.text.toUpperCase():n.text,lines=s.split("\n");
            var size=Math.max(1,Math.round(n.font_size*z/22));
            S.setTextSize(size);
            var face=n.font_size*z<17 || S.textWidth(s,2)>n.size[0]*z?1:2;
            w=n.size[0]*z;
            for (var i=0;i<lines.length;i++) w=Math.max(w,S.textWidth(lines[i],face));
            var margin=(lines.length-1)*n.font_size*z*1.25+24*size;
            return [px-Math.ceil(w-n.size[0]*z)-4,py-Math.ceil(margin),
                px+Math.ceil(w)+4,py+Math.ceil(n.size[1]*z+margin)];
        }
        return null;
    }
    // Reutilizar os limites físicos já calculados para o recorte.
    function paintSlot(entry) {
        var n=entry[0],r=entry[4],im;
        if (n.type==="TextureButton" && (im=images[entry[5]])) {
            stamp(im,r[0],r[1],0,0,im[2],im[3]);
        } else draw(n,entry[1],entry[2],entry[3]);
    }
    // Uma cena pode substituir todos os botões mantendo o mesmo desenho.
    // Conferir a ordem e as texturas salvas, sem consultar nós já liberados.
    var rebuilding=false,refresh=false,cursor=0;
    function record(n,x,y,angle) {
        var i=cursor++,old=slots[i],texture=n.type==="TextureButton"?buttonImage(n):null;
        n.$slot=i;
        if (!refresh && old && old[1]===x && old[2]===y && old[3]===angle &&
                old[5]===texture && (old[0]===n || texture!=null && texture>=0)) {
            old[0]=n;
            return;
        }
        refresh=true;
        slots[i]=[n,x,y,angle,bounds(n,x,y,texture),texture];
    }
    record.reset=function (force) {
        rebuilding=true;
        refresh=force;
        cursor=0;
        regions.length=0;
    };
    function finishLayout() {
        rebuilding=false;
        if (!refresh && cursor===slots.length) return;
        slots.length=cursor;
        S.fillRect(ox,oy,data.size[0]*z,data.size[1]*z,data.background);
        var strips=data.strips,i,j,item,r,strip,width;
        for (i=0;i<cursor;i++) {
            item=slots[i];
            strip=strips && strips[item[5]];
            if (strip) {
                // Mesma camada, imagem e linha, sem vãos nem sobreposição.
                // O registro de toque e a invalidação continuam individuais.
                r=item[4];
                width=r[2]-r[0];
                for (j=i+1;j<cursor && j<i+strip[4];j++) {
                    var next=slots[j];
                    if (next[5]!==item[5] || next[4][1]!==r[1] ||
                        next[4][0]!==r[0]+(j-i)*width) break;
                }
                if (j>i+1) {
                    stamp(strip,r[0],r[1],0,0,strip[2]*(j-i),strip[3]);
                    i=j-1;
                    continue;
                }
            }
            paintSlot(item);
        }
    }
    record.repaint=function (changes) {
        if (!changes.length) { record.idle=true; return true; }
        var i,j,item,n,b;
        for (i=0;i<changes.length;i++) {
            n=changes[i];
            item=slots[n.$slot];
            if (!item || item[0]!==n) continue;
            if (!item[4]) return false;
            expand(item[4]);
            if (n.type==="TextureButton") item[5]=buttonImage(n);
            item[4]=bounds(n,item[1],item[2],item[5]);
            if (!item[4]) return false;
            expand(item[4]);
        }
        clipping=true;
        for (i=0;i<regions.length;i++) {
            b=regions[i];
            leftEdge=Math.max(ox,b[0]); topEdge=Math.max(oy,b[1]);
            rightEdge=Math.min(xmax,b[2]); bottomEdge=Math.min(ymax,b[3]);
            if (rightEdge<=leftEdge || bottomEdge<=topEdge) continue;
            S.setClip(leftEdge,topEdge,rightEdge-leftEdge,bottomEdge-topEdge);
            S.fillRect(leftEdge,topEdge,rightEdge-leftEdge,bottomEdge-topEdge,data.background);
            for (j=0;j<slots.length;j++) {
                item=slots[j]; b=item[4];
                if (b && (b[2]<=leftEdge || b[3]<=topEdge || b[0]>=rightEdge || b[1]>=bottomEdge)) continue;
                paintSlot(item);
            }
            S.clearClip();
        }
        clipping=false;
        regions.length=0;
        leftEdge=ox; topEdge=oy; rightEdge=xmax; bottomEdge=ymax;
        return true;
    };
    var pad=data.touch||[], margin=Math.min(ox,200),fontScale=0;
    function controls(points) {
        var pressed=Object.create(null), free=[];
        for (var i=0;i<points.length;i++) {
            var p=points[i], used=false;
            for (var j=0;j<pad.length;j++) {
                var b=pad[j], x=b[1]?1024-margin:0;
                if (p.x>=x && p.x<x+margin && p.y>=b[2] && p.y<b[2]+b[3]) {
                    pressed[b[0]]=true;
                    used=true;
                    break;
                }
            }
            if (!used) free.push(p);
        }
        return {buttons:pressed,points:free};
    }
    var shown=[];
    function clear(buttons) {
        if (retained) record.idle=false;
        if (!data.bullet && !partial && !retained) S.fillRect(ox,oy,data.size[0]*z,data.size[1]*z,data.background);
        if (!pad.length) return;
        if (!fontScale && !data.padFont) {
            fontScale=2;
            S.setTextSize(fontScale);
            for (var k=0;k<pad.length;k++) if (S.textWidth(pad[k][4],2)>margin-30) fontScale=1;
        }
        var styled=false;
        leftEdge=topEdge=0;rightEdge=1024;bottomEdge=600;
        for (var i=0;i<pad.length;i++) {
            var b=pad[i],x=b[1]?1024-margin:0,y=b[2],on=buttons && buttons[b[0]];
            if (!data.bullet && shown[i]===!!on) continue;
            shown[i]=!!on;
            if (!styled && !data.padFont) {
                S.setTextDatum(5);
                S.setTextSize(fontScale);
                styled=true;
            }
            var color=on?0xffff:0x761e;
            S.fillRect(x+10,y+5,margin-20,b[3]-10,on?0x1b8f:0x10e4);
            S.fillRect(b[1]?x+10:x+margin-14,y+5,4,b[3]-10,color);
            if (data.padFont) {
                var font=data.padFont,im=images[font.image],cw=im[2]/font.cols,ch=im[3]/font.rows;
                for(var j=0;j<b[4].length;j++) {
                    var code=b[4].charCodeAt(j)-font.first;
                    stamp(im,x+margin/2+(j-b[4].length/2)*cw*z,y+(b[3]-ch*z)/2,
                        code%font.cols*cw,Math.floor(code/font.cols)*ch,cw,ch);
                }
            } else {
                S.setTextColor(color);
                S.drawString(b[4],x+margin/2,y+b[3]/2,2);
            }
        }
        leftEdge=ox;topEdge=oy;rightEdge=xmax;bottomEdge=ymax;
    }
    return {
        controls:controls,
        point:function (p) { return p?[(p.x-ox)/z,(p.y-oy)/z]:null; },
        finish:finish,
        clear:clear,
        draw:retained?record:draw
    };
};
