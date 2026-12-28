/* Mascotes V3: personagem em alta definição, animada por malha deformável (WebGL).
   Sem perso é a Nyx; com perso (ver bibi/bibi.js) troca atlas, poses, falas, ações e cenário. Uso: const N=NyxV3({root,bub,cena,bat,calma}); N.on(true); N.mood('n'); N.event('pix'); */
window.NyxV3=function(o){
'use strict';
const E=o.perso||{};
const ATLAS=E.atlas||{"w":2048,"h":2027,"f":{"thumb":[0,0,333,436,-261,654,504,660],"worry":[337,0,312,433,-241,650,472,656],"angry":[653,0,308,432,-241,650,466,655],"shock":[965,0,333,432,-264,648,504,654],"happy":[1302,0,316,430,-247,647,479,652],"cry":[1622,0,305,430,-242,645,462,651],"laugh":[0,440,317,428,-248,644,480,649],"think":[321,440,312,428,-260,643,473,649],"standc":[637,440,306,428,-243,643,464,649],"love":[947,440,310,427,-239,641,470,647],"party":[1261,440,322,427,-259,641,488,647],"stand":[1587,440,299,426,-241,640,453,646],"sleepy":[0,872,344,426,-269,639,521,645],"wallet":[348,872,320,424,-264,638,485,643],"wave":[672,872,359,423,-278,636,544,641],"phone":[1035,872,350,416,-286,624,531,630],"juice":[1389,872,358,405,-286,608,542,614],"look":[0,1302,346,376,-269,564,525,569],"sit":[350,1302,348,375,-271,563,527,568],"coins":[702,1302,353,372,-274,558,535,564],"hug":[1059,1302,434,368,-329,552,657,557],"yawn":[1497,1302,390,356,-288,534,591,539],"sleep":[0,1682,510,261,-362,390,773,396],"party_0":[514,1682,117,128,-195,534,178,194],"party_1":[635,1682,104,117,48,527,158,177],"yawn_1":[743,1682,84,115,61,437,127,174],"wave_0":[831,1682,79,99,-125,398,120,150],"thumb_0":[914,1682,76,96,57,445,115,145],"yawn_0":[994,1682,126,93,-206,366,191,141],"love_b":[1124,1682,146,88,-101,516,221,133],"coins_b":[1274,1682,149,85,-129,391,226,129],"wave_b":[1427,1682,147,84,-108,486,223,128],"wallet_b":[1578,1682,148,82,-103,479,224,124],"happy_b":[1730,1682,149,81,-109,521,226,123],"angry_b":[1883,1682,152,81,-116,494,230,122],"juice_b":[0,1947,150,80,-122,443,228,121],"sit_b":[154,1947,154,77,-123,405,233,117],"shock_b":[312,1947,149,77,-110,508,226,117],"worry_b":[465,1947,152,75,-115,496,230,113],"phone_b":[621,1947,152,75,-110,454,230,113],"stand_b":[777,1947,148,74,-111,502,224,112]},"pv":{"wave_0":[-46,274],"thumb_0":[76,336],"party_0":[-44,368],"party_1":[70,378],"yawn_0":[-40,258],"yawn_1":[80,290]}};
const base=o.base||'nyx/',root=o.root,bub=o.bub,calma=!!o.calma;
const K=132/640;                       // px de tela por px do desenho
const CW=264,CH=236,PAD=16;            // tamanho do canvas e folga embaixo dos pés
const R=(a,b)=>a+Math.random()*(b-a),pick=a=>a[Math.random()*a.length|0],clamp=(v,a,b)=>v<a?a:v>b?b:v,S=Math.sin;
const el=(c,p,t='div')=>{const e=document.createElement(t);e.className=c;if(p)p.appendChild(e);return e};

/* ---------- peças na tela ---------- */
const BATH='<i class="wl"></i><i class="wr"></i><i class="bd"></i>';
let cv;const cls=E.cls?' '+E.cls:'',box=el('n3'+cls),halo=el('n3halo'+cls,document.body),aura=el('n3aura',halo),vela=el('n3vela',box),sombra=el('n3sombra',box);cv=el('n3cv',box,'canvas');const eu=el('n3bat nb',box);
vela.innerHTML='<u></u><u></u><u></u>';eu.innerHTML=BATH+(E.cls?'':'<i class="flor"></i>');
root.appendChild(box);const fxs=el('n3fx'+cls,root),chuva=el('n3chuva'+cls);document.body.appendChild(chuva);
if(o.bat)o.bat.innerHTML='<div class="nb">'+BATH+'</div>';

/* ---------- poses: n = altura do queixo (daí para cima a cabeça gira inteira, sem deformar);
   m = braços recortados em peça própria, giram rígidos no pivô do atlas; j = trecho que balança [centro x,y, raio, pivô x,y] ---------- */
box.hidden=fxs.hidden=halo.hidden=true;
const P=E.poses||{stand:{n:397},standc:{n:397},sleepy:{n:380},happy:{n:401},laugh:{n:397},love:{n:388},think:{n:396},worry:{n:387},shock:{n:389},angry:{n:384},wallet:{n:376},
 cry:{n:380},wave:{n:364,m:1},party:{n:395,m:2},thumb:{n:388,m:1},
 sit:{n:292,s:1},look:{n:300,s:1},phone:{n:334,s:1},juice:{n:326,s:1},coins:{n:277,s:1,j:[[-50,182,66,-66,252]]},
 hug:{n:250,s:1,j:[[64,186,58,64,130]]},yawn:{n:283,s:1,m:2},sleep:{n:120,l:1,d:-9,x:-17}};
const st={pose:'sit',x:-1,y:0,rot:0,sq:1,sqv:0,sqt:1,flip:1,head:0,nod:0,j:[0,0],dx:0,V:0,Vv:0,fecha:0,T:0,br:1};

/* ---------- WebGL ---------- */
let gl,prog,U={},tex,pronto=false,falhou=false,dpr=1;const N=22;let nIdx=0;
const VS=`attribute vec2 a;uniform vec4 uv,rc;uniform vec2 at,res,pos;uniform vec4 j0,j1;uniform vec4 pv;uniform vec2 ja;
uniform float n,mem,hd,nod,T,V,br,sit,lie,sx,sy,rot,k;varying vec2 t;
vec2 giro(vec2 p,vec2 c,float g){float s=sin(g),q=cos(g);p-=c;return vec2(p.x*q-p.y*s,p.x*s+p.y*q)+c;}
void main(){t=(uv.xy+a*uv.zw)/at;vec2 p=vec2(rc.x+a.x*rc.z,rc.y-a.y*rc.w),o=p;
 if(j0.z>0.)p=giro(p,pv.xy,ja.x*(1.-smoothstep(.5,1.,distance(o,j0.xy)/j0.z)));
 if(j1.z>0.)p=giro(p,pv.zw,ja.y*(1.-smoothstep(.5,1.,distance(o,j1.xy)/j1.z)));
 float h=smoothstep(n-58.,n-8.,o.y)*(1.-lie)*(1.-mem);p=giro(p,vec2(0.,n-30.),hd*h);p.y+=nod*h;
 float lado=(1.-mem)*smoothstep(92.,250.,abs(o.x)),baixo=1.-smoothstep(n-120.,n+230.,o.y),chao=mix(1.,smoothstep(12.,170.,o.y),max(sit,lie));
 float w=lado*mix(.25,1.,baixo)*chao*(1.-lie*.8);
 p.x+=w*(V+7.*sin(T*1.7+o.y*.013+sign(o.x)*.6)+2.5*sin(T*3.1+o.y*.03));p.y+=w*(3.*sin(T*1.7+o.x*.012)-abs(V)*.12);
 float b=br*(sin(T*2.1)*.5+.5);p.y+=b*mix(5.,11.,lie)*smoothstep(0.,n-58.,o.y);p.x*=1.+b*.008*(1.-h)*(1.-mem);
 p*=vec2(sx,sy);p=giro(p,vec2(0.),rot);
 vec2 c=(p*k+pos)/res*2.-1.;gl_Position=vec4(c,0.,1.);}`;
const FS=`precision mediump float;varying vec2 t;uniform sampler2D s;void main(){gl_FragColor=texture2D(s,t);}`;
function iniciaGL(){
 gl=cv.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:true});if(!gl){falhou=true;return}
 const sh=(ty,src)=>{const s=gl.createShader(ty);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)&&!gl.isContextLost())throw Error(gl.getShaderInfoLog(s));return s};
 prog=gl.createProgram();gl.attachShader(prog,sh(gl.VERTEX_SHADER,VS));gl.attachShader(prog,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(prog);gl.useProgram(prog);
 for(const u of['uv','rc','at','res','pos','j0','j1','pv','ja','n','mem','hd','nod','T','V','br','sit','lie','sx','sy','rot','k'])U[u]=gl.getUniformLocation(prog,u);
 const v=[],ix=[];for(let y=0;y<=N;y++)for(let x=0;x<=N;x++)v.push(x/N,y/N);
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=y*(N+1)+x;ix.push(i,i+1,i+N+1,i+1,i+N+2,i+N+1)}nIdx=ix.length;
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.STATIC_DRAW);
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(ix),gl.STATIC_DRAW);
 const l=gl.getAttribLocation(prog,'a');gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,2,gl.FLOAT,false,0,0);
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.clearColor(0,0,0,0);
 tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlasImg);
 for(const[p,x]of[[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D,p,x);
 gl.uniform2f(U.at,ATLAS.w,ATLAS.h);mede(true);pronto=true;}
function mede(f){const d=Math.min(3,window.devicePixelRatio||1);if(d===dpr&&!f)return;dpr=d;cv.width=CW*d;cv.height=CH*d;if(gl)gl.viewport(0,0,cv.width,cv.height)}
function ouveCv(){cv.addEventListener('webglcontextlost',e=>{if(e.target!==cv)return;e.preventDefault();pronto=false});
 cv.addEventListener('webglcontextrestored',e=>{if(e.target===cv)try{iniciaGL()}catch(e){falhou=true}})}
ouveCv();
/* o iPhone pode tirar o WebGL do app em segundo plano e não devolver: na volta, se continuar perdido, troca o canvas */
document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(revive,1500)});
function revive(){if(!ligada||document.hidden||!gl||!gl.isContextLost())return;const n=cv.cloneNode();cv.replaceWith(n);cv=n;ouveCv();try{iniciaGL()}catch(e){falhou=true}}
let atlasImg=null;
function carrega(){if(atlasImg)return;atlasImg=new Image();atlasImg.onload=()=>{try{iniciaGL()}catch(e){falhou=true;console.error(e)}if(ligada)chega(1)};
 atlasImg.onerror=()=>{atlasImg=null;setTimeout(()=>ligada&&carrega(),4000)};atlasImg.src=base+(E.img||'nyx.webp')}
function desenha(){
 const p=P[st.pose],sy=st.sq,sx=1/Math.sqrt(Math.max(.4,sy)),j=p.j||[];
 gl.clear(gl.COLOR_BUFFER_BIT);gl.uniform2f(U.res,CW,CH);gl.uniform1f(U.k,K);
 gl.uniform2f(U.pos,CW/2+st.dx,PAD+st.y+(p.d||0));
 const J=(u,a)=>a?gl.uniform4f(u,a[0],a[1],a[2],0):gl.uniform4f(u,0,0,0,0);J(U.j0,j[0]);J(U.j1,j[1]);
 gl.uniform4f(U.pv,j[0]?j[0][3]:0,j[0]?j[0][4]:0,j[1]?j[1][3]:0,j[1]?j[1][4]:0);gl.uniform2f(U.ja,j[0]?st.j[0]:0,j[1]?st.j[1]:0);gl.uniform1f(U.mem,0);
 for(const[u,v]of[['n',p.n],['hd',st.head],['nod',st.nod],['T',st.T],['V',st.V],['br',st.br],['sit',p.s?1:0],['lie',p.l?1:0],['sx',sx*st.flip],['sy',sy],['rot',st.rot+(p.r||0)]])gl.uniform1f(U[u],v);
 quad(ATLAS.f[st.pose]);if(st.fecha&&ATLAS.f[st.pose+'_b'])quad(ATLAS.f[st.pose+'_b']);
 for(let i=0;i<(p.m||0);i++){const v=ATLAS.pv[st.pose+'_'+i];gl.uniform1f(U.mem,1);gl.uniform4f(U.j0,v[0],v[1],1e5,0);gl.uniform4f(U.j1,0,0,0,0);gl.uniform4f(U.pv,v[0],v[1],0,0);gl.uniform2f(U.ja,st.j[i],0);quad(ATLAS.f[st.pose+'_'+i])}}
function quad(f){gl.uniform4f(U.uv,f[0],f[1],f[2],f[3]);gl.uniform4f(U.rc,f[4],f[5],f[6],f[7]);gl.drawElements(gl.TRIANGLES,nIdx,gl.UNSIGNED_SHORT,0)}

/* ---------- movimento contínuo de cada pose (t = segundos desde que entrou nela) ---------- */
const pulo=(t,f,h)=>{const q=(t*f)%1;return 4*q*(1-q)*h};
const MOV={
 stand:t=>({head:.022*S(t*1.2),rot:.008*S(t*.9)}),
 standc:t=>({head:.02*S(t*1.2)}),
 sit:t=>({head:.03*S(t*.8)+.012*S(t*2.1),nod:2*S(t*1.3)}),
 look:t=>({head:-.03+.025*S(t*1.1),nod:3*S(t*1.4)}),
 think:t=>({head:.04*S(t*1.5),rot:.012*S(t*.8)}),
 happy:t=>({y:pulo(t,2.1,5),head:.045*S(t*6.6),rot:.018*S(t*6.6)}),
 laugh:t=>({y:Math.abs(S(t*9))*3.5,head:.05*S(t*4.5),nod:5*S(t*18),sq:1+.018*S(t*18)}),
 love:t=>({rot:.05*S(t*3.2),head:.06*S(t*3.2+.5),y:2+2*S(t*6.4)}),
 party:t=>({y:pulo(t,2.2,20),j:[-.2*S(t*13.8),.2*S(t*13.8)],head:.05*S(t*6.9),rot:.03*S(t*6.9),sq:1+.05*S(t*13.8-1.2)}),
 wave:t=>({j:[.27*S(t*9)],head:.035*S(t*2.4),rot:.014*S(t*3)}),
 thumb:t=>({j:[.16*S(t*7)*Math.exp(-t*.7)+.03*S(t*3)],head:.04*S(t*2.4),y:t<.45?pulo(t,2.2,10):0}),
 worry:t=>({head:.025*S(t*2.2),dx:.35*S(t*31)*(S(t*.9)>.2?1:0),nod:-3+2*S(t*1.6)}),
 cry:t=>({nod:5*S(t*11),head:.03*S(t*5.5),sq:1+.012*S(t*11)}),
 angry:t=>({dx:t<1.1?1.3*S(t*46)*(1-t/1.1):0,head:.03*S(t*3.4),y:pulo(t*.9,1.1,(t*.99)%3<1?6:0),nod:-2}),
 shock:t=>({y:t<.42?4*(t/.42)*(1-t/.42)*22:0,dx:t>.42?.5*S(t*40)*Math.exp(-(t-.42)*1.4):0,head:.02*S(t*2),sq:t<.42?1.05:1}),
 wallet:t=>({head:.05*S(t*1.3)-.01,nod:-4+3*S(t*.9),rot:.01*S(t*1.3)}),
 phone:t=>({head:.018*S(t*.9),nod:-2+2.5*S(t*1.7)+(S(t*.7)>.93?2*S(t*22):0)}),
 juice:t=>({nod:-3*Math.max(0,S(t*2.4)),head:.02*S(t*1.2),sq:1+.006*S(t*4.8)}),
 coins:t=>({j:[.17*S(t*4.2)],head:.022*S(t*2.1),nod:-2+3*S(t*4.2+.5)}),
 hug:t=>({j:[.055*S(t*4)],rot:.025*S(t*1.9),head:.04*S(t*1.9+.4)}),
 yawn:t=>{const e=Math.min(1,t/.5);return{j:[-.1*e*(1+.35*S(t*14)),.1*e*(1+.35*S(t*14))],sq:1+.045*S(Math.min(1,t/1.6)*Math.PI),head:.05*S(t*1.7)}},
 sleepy:t=>{const q=(t*.32)%1,c=q<.75?q/.75:1-(q-.75)/.25;return{nod:-16*c*c,head:.07*c*c,rot:.012*S(t*.8)}},
 sleep:t=>({rot:0})};
Object.assign(MOV,E.mov);
let tp=0,ultimo=0,piscaEm=2,noBat=false,raf=0,ligada=false,alvoY=0,arr=null,caiu=null;

/* ---------- laço de desenho ---------- */
const visivel=()=>ligada&&!root.hidden&&!document.hidden;
function laco(t){raf=requestAnimationFrame(laco);
 const calmo=!arr&&!voo&&!caiu&&Math.abs(st.Vv)<4&&Math.abs(1-st.sq)<.01;
 if(t-ultimo<(calmo?30:14))return;const dt=Math.min(.05,(t-ultimo)/1000||.016);ultimo=t;
 const vis=visivel();if(halo.hidden===vis)halo.hidden=!vis;if(!vis)return;
 // sem desenho pronto (carregando ou WebGL perdido) não deixa sombra e brilho sozinhos
 const vz=pronto||noBat?'':'hidden';if(box.style.visibility!==vz)box.style.visibility=aura.style.visibility=vz;
 st.T+=dt;tp+=dt;const m=(MOV[st.pose]||MOV.stand)(tp),q=calma?0:1,k=1-Math.pow(.0005,dt);
 st.head+=((m.head||0)*q-st.head)*k;st.nod+=((m.nod||0)*q-st.nod)*k;st.rot+=(((m.rot||0)+(arr?clamp(-arr.v*.0006,-.35,.35):0))*q-st.rot)*k;
 for(let i=0;i<2;i++)st.j[i]+=(((m.j&&m.j[i])||0)*q-st.j[i])*Math.min(1,dt*24);
 st.y=(m.y||0)*q;st.dx=(m.dx||0)*q;st.br=calma?0:st.pose==='sleep'?1.5:1;
 // mola do amasso e do cabelo
 const al=st.sqt*(calma?1:(m.sq||1));st.sqv+=((al-st.sq)*520-st.sqv*19)*dt;st.sq=clamp(st.sq+st.sqv*dt,.6,1.3);
 st.Vv+=(-st.V*70-st.Vv*5.5)*dt;st.V=clamp(st.V+st.Vv*dt,-46,46);
 // piscar
 piscaEm-=dt;if(piscaEm<0){if(st.fecha){st.fecha=0;piscaEm=Math.random()<.22?.13:R(1.8,4.8)}else{st.fecha=1;piscaEm=.12}}
 if(caiu){caiu.v+=1900*dt;caiu.y-=caiu.v*dt;if(caiu.y<=0){const f=Math.min(1,caiu.v/700);caiu=null;alvoY=0;st.sqv-=4.5*f;st.Vv+=60*f;poeira()}else alvoY=caiu.y}
 if(pronto&&!noBat)desenha();
 poeRoot();
 // sombra: fica no chão (desconta a altura do pulo), encolhe e clareia quando ela sobe, e segue a largura da pose
 const pz=P[st.pose],alt=clamp((st.y+alvoY)/90,0,1),lg=(pz.l?1.62:pz.s?1.36:.96)*(2-st.sq);larg+=(lg-larg)*Math.min(1,dt*14);
 sombra.style.transform=`translate(${(st.dx+st.V*.12).toFixed(1)}px,${(alvoY-(pz.d||0)).toFixed(1)}px) scale(${(larg*(1-alt*.45)).toFixed(3)},${(1-alt*.4).toFixed(3)})`;sombra.style.opacity=noBat?(.35*(1-alt*.7)).toFixed(2):(.95-alt*.6).toFixed(2);}
let larg=1;
/* no lado esquerdo a pose não recua para fora da tela e a vela passa para a direita dela */
const xis=()=>{const x=P[st.pose].x||0;return st.x+(st.x<=innerWidth/2?Math.max(0,x):x)};
function poeRoot(){root.style.transform=halo.style.transform=`translate3d(${(xis()-root.offsetWidth/2).toFixed(1)}px,${(-alvoY).toFixed(1)}px,0)`;box.classList.toggle('esq',st.x<=innerWidth/2)}
const lim=()=>{const w=innerWidth,m=Math.min(w,560)/2;return[w/2-m+84,w/2+m-84]};
const casa=()=>lim()[1];
addEventListener('resize',()=>{mede();if(!ligada)return;const[a,b]=lim();if(st.x>=0)st.x=clamp(st.x,a,b);if(lado>.5&&!voo)st.x=b;arruma()});
let ys=scrollY;addEventListener('scroll',()=>{const d=clamp(scrollY-ys,-40,40);ys=scrollY;if(!ligada)return;st.Vv+=d*2.2*(Math.random()<.5?1:.7);vento+=d*.02},{passive:true});

/* ---------- efeitos ---------- */
const FX={heart:0,z:1,drop:2,anger:3,bang:4,scrib:5,coin:6,spark:7,lines:8};
function solta(k,x,y,q={}){if(calma||!visivel())return;const e=el('n3f',q.em||fxs,'i'),s=q.s||22;
 e.style.cssText=`width:${s}px;height:${s}px;left:${x-s/2}px;${q.em?'top':'bottom'}:${y-s/2}px;background-position:${FX[k]*12.5}% 0`;
 const dx=q.dx||0,dy=q.dy??-40,r=q.r||0,g=q.g||0,ms=q.ms||1400;
 const f=q.fica?[{transform:'scale(0)',opacity:0},{transform:'scale(1.25)',opacity:1,offset:.18},{transform:'scale(1)',opacity:1,offset:.3},{transform:'scale(1.06)',opacity:1,offset:.8},{transform:'scale(.7)',opacity:0}]
  :[{transform:'translate(0,0) scale(.2)',opacity:0},{transform:`translate(${dx*.25}px,${dy*.35}px) scale(1.1) rotate(${r*.2}deg)`,opacity:1,offset:.2},{transform:`translate(${dx*.7}px,${dy*.85+g*.25}px) rotate(${r*.7}deg)`,opacity:1,offset:.68},{transform:`translate(${dx}px,${dy+g}px) scale(.8) rotate(${r}deg)`,opacity:0}];
 const a=e.animate(f,{duration:ms,delay:q.d||0,easing:'ease-out',fill:'both'});a.onfinish=a.oncancel=()=>e.remove()}
const topo=()=>P[st.pose].l?64:P[st.pose].s?112:130;
const coracoes=(n=5)=>{for(let i=0;i<n;i++)solta('heart',R(-46,46),topo()-R(5,40),{dx:R(-22,22),dy:R(-62,-34),r:R(-25,25),s:R(14,25),d:i*170,ms:1500})};
const brilhos=(n=5)=>{for(let i=0;i<n;i++)solta('spark',R(-58,58),R(40,topo()),{fica:1,s:R(12,22),d:i*110,ms:800})};
const moedas=(n=7)=>{for(let i=0;i<n;i++)solta('coin',(i%2?1:-1)*R(30,46),topo()+2,{dx:R(-70,70),dy:R(-78,-46),g:R(80,130),r:R(-300,300),s:R(15,21),d:i*70,ms:1300})};
const lagrimas=()=>{for(const k of[-1,1])solta('drop',k*20,topo()-42,{dx:k*R(24,40),dy:-18,g:46,s:13,r:k*50,ms:900})};
function nuvem(){if(calma)return;if(E.nuvem){for(let i=0;i<20;i++){const e=el('n3pt',fxs,'i'),a=i/20*6.283+R(-.2,.2),d=R(30,74),s=R(13,25),g=R(90,320)*(i%2?1:-1);e.style.cssText=`width:${s}px;height:${s}px;left:${-s/2}px;bottom:${62-s/2}px;background-position:${(Math.random()*12|0)*100/11}% 0`;
  const p=(k,t,z,u)=>`translate(${Math.cos(a+k)*d*z}px,${Math.sin(a+k)*d*z*.9+u}px) rotate(${g*t}deg)`,n=e.animate([{transform:'scale(.2)',opacity:0},{transform:p(.6,.35,.7,-6),opacity:1,offset:.25},{transform:p(1.5,.7,1,0),opacity:1,offset:.6},{transform:p(2.1,1,1.25,34)+' scale(.6)',opacity:0}],{duration:R(700,1150),easing:'ease-out',fill:'both'});n.onfinish=()=>e.remove()}return}for(let i=0;i<12;i++){const e=el('n3fum',fxs,'i'),a=i/12*6.283+R(-.2,.2),d=R(26,58),s=R(24,46);e.style.cssText=`width:${s}px;height:${s}px;left:${-s/2}px;bottom:${62-s/2}px`;
  const n=e.animate([{transform:'scale(.3)',opacity:.95},{transform:`translate(${Math.cos(a)*d}px,${Math.sin(a)*d}px) scale(1.15)`,opacity:.75,offset:.45},{transform:`translate(${Math.cos(a)*d*1.35}px,${Math.sin(a)*d*1.35-12}px) scale(.35)`,opacity:0}],{duration:R(480,760),easing:'ease-out',fill:'both'});n.onfinish=()=>e.remove()}}
function poeira(){if(calma)return;for(const k of[-1,-.6,.6,1]){const e=el('n3fum p',fxs,'i');e.style.cssText='width:16px;height:12px;left:-8px;bottom:-4px';const n=e.animate([{transform:`translateX(${k*18}px) scale(.4)`,opacity:.7},{transform:`translate(${k*56}px,-7px) scale(1.2)`,opacity:0}],{duration:430,easing:'ease-out'});n.onfinish=()=>e.remove()}}
function chuvaMoedas(n=22){if(calma||!visivel())return;const H=innerHeight;for(let i=0;i<n;i++){const e=el('n3f m',chuva,'i'),s=R(18,34),x=R(.04,.92)*innerWidth,g=R(-1,1);
  e.style.cssText=`width:${s}px;height:${s}px;left:${x}px;top:${-s}px`;const chao=H-150-R(0,24),v=R(900,1350);
  const a=e.animate([{transform:'translateY(0) rotateY(0)',easing:'cubic-bezier(.5,0,.9,.6)'},{transform:`translate(${g*14}px,${chao}px) rotateY(${R(500,900)}deg)`,offset:.6,easing:'ease-out'},{transform:`translate(${g*30}px,${chao-R(24,60)}px) rotateY(1100deg)`,offset:.77,easing:'ease-in',opacity:1},{transform:`translate(${g*42}px,${chao}px) rotateY(1300deg)`,opacity:0}],{duration:v*1.7,delay:i*55,fill:'both'});a.onfinish=()=>e.remove()}}
function coracaoAlado(){if(calma||!visivel())return;const e=el('n3cor',chuva);e.innerHTML='<i class="wl"></i><i class="wr"></i><i class="bd"></i>';const x=st.x-48,y=innerHeight-300,vx=x>innerWidth/2?-1:1;
  const a=e.animate([{transform:`translate(${x}px,${y+90}px) scale(.1)`,opacity:0},{transform:`translate(${x+vx*30}px,${y-20}px) scale(1.1)`,opacity:1,offset:.2},{transform:`translate(${x+vx*innerWidth*.3}px,${y*.55}px) scale(1)`,opacity:1,offset:.6},{transform:`translate(${x+vx*innerWidth*.12}px,-110px) scale(.8)`,opacity:.9}],{duration:3200,easing:'ease-in-out',fill:'both'});a.onfinish=()=>e.remove()}

/* ---------- balão ---------- */
let tb=0;function fala(t,ms=2600){if(!t||!visivel())return;bub.textContent=t;bub.hidden=false;bub.style.animation='none';void bub.offsetWidth;bub.style.animation='';arruma();clearTimeout(tb);clearTimeout(bub._t);tb=setTimeout(()=>bub.hidden=true,ms)}
function arruma(){if(bub.hidden)return;const w=bub.offsetWidth,l=clamp(xis()-w/2,10,Math.max(10,innerWidth-w-10));bub.style.left=(l-(xis()-root.offsetWidth/2))+'px';bub.style.setProperty('--rabo',clamp(xis()-l,18,w-18)+'px');bub.style.bottom=(topo()+16)+'px'}

/* ---------- roteiro: cada ação cancela a anterior sem deixar resto ---------- */
const PARE={};let vez=0,ocupada=false,humor='n',tIdle=0,voo=null,lado=1,ultimaAcao='';
function roda(f,forca){const eu_=++vez;ocupada=forca||1;clearTimeout(tIdle);limpa();
 const W=ms=>new Promise((r,j)=>setTimeout(()=>eu_===vez?r():j(PARE),ms));
 return f(W).then(()=>{if(eu_===vez){ocupada=false;repousa()}},e=>{if(e!==PARE){console.error(e);if(eu_===vez){ocupada=false;repousa()}}})}
function limpa(){if(voo||noBat){voo=null;mostraBat(false)}if(st.x>=0||ligada){const[a,b]=lim();if(!(arr&&arr.on))st.x=clamp(st.x,a,b)}if(alvoY>0&&!caiu&&!(arr&&arr.on))caiu={y:alvoY,v:0};st.sqt=1;st.flip=1;bub.hidden=true;clearTimeout(tb);box.classList.remove('dorme');
 Promise.resolve().then(()=>ligada&&arruma())/* o index pode escrever no balão logo depois */}
/* troca de pose com amasso: abaixa, troca no ponto mais baixo, estica de volta */
async function pose(p,W,seco){if(st.pose===p)return;if(calma||seco){poeP(p);return}st.sqt=.8;await W(75);poeP(p);st.sq=Math.min(st.sq,.86);st.sqt=1;st.Vv+=R(-1,1)*70}
function poeP(p){st.pose=p;tp=0;st.fecha=0;piscaEm=R(.9,2.6);arruma()}
async function pula(W,h=26){if(calma)return;while(caiu)await W(16);st.sqt=.82;await W(95);st.sqt=1.08;const t0=performance.now(),D=430;while(true){const q=(performance.now()-t0)/D;if(q>=1)break;alvoY=4*q*(1-q)*h;await W(12)}alvoY=0;st.sqt=1;st.sqv-=3.2;poeira()}
function mostraBat(v){noBat=v;box.classList.toggle('voando',v);halo.classList.toggle('voando',v)}
/* vira morcego, voa até xf e volta a ser ela */
async function voa(W,xf,altura=120){if(calma){st.x=xf;return}while(caiu)await W(16);nuvem();st.sqt=.6;await W(90);const x0=st.x,d=Math.abs(xf-x0),D=750+d*3.4,t0=performance.now(),meu={};voo=meu;mostraBat(true);eu.classList.toggle('vira',xf<x0);
 while(true){const q=Math.min(1,(performance.now()-t0)/D),e=q<.5?2*q*q:1-Math.pow(-2*q+2,2)/2;if(voo!==meu)throw PARE;
  st.x=x0+(xf-x0)*e+S(q*Math.PI*4)*Math.min(14,d*.08);alvoY=S(q*Math.PI)*altura+S(q*19)*7*(1-q);if(q>=1)break;await W(12)}
 alvoY=0;st.x=xf;lado=xf>innerWidth/2?1:0;voo=null;nuvem();mostraBat(false);st.sq=.7;st.sqt=1;st.Vv+=50}
/* dancinha: troca de pose no ritmo, sempre de frente (nunca vira de lado: o desenho é plano) */
async function danca(W){for(const p of['happy','laugh','happy','party']){await pose(p,W);await pula(W,12);await W(260)}}

const FALA={oi:()=>{const h=new Date().getHours();return pick(h<12&&h>=5?['Bom dia... que sol forte!','Bom dia! Dormi no caixão hoje.']:h<18&&h>=12?['Boa tarde! Bora ver as contas?','Oi! Cheguei voando.']:['Boa noite! Minha hora preferida.','Boa noite! Tô acordadíssima.'])},
 n:['Bora economizar!','Tô de olho na fatura, hein.','Seu cofre tá bem guardado comigo.','Prometo não morder o seu saldo.','Um real de cada vez.','Quer um gole? É suco, juro.'],
 worry:['Hmm, a sobra tá apertada...','Vamos segurar os gastos?','Calma, dá pra ajustar!','Isso me dá mais medo que alho.'],
 pix:['Pix! Pix! Pix!','Entrou dinheiro!','Mais moedas pro caixão!'],bom:['Isso aí!','Mandou bem!','Anotado!'],dia:['Mais um dia na conta!','Dia marcado!','Trabalhou bonito hoje!'],
 caro:['Nossa, tudo isso?!','Ai, essa doeu no caninho!'],aperto:['A carteira tá vazia...','Snif... cadê as moedinhas?'],colo:['Ei! Me põe no chão!','Uaaa, tô voando!'],bravo:['Para de me cutucar!','Hunf! Vou morder, hein.']};
Object.assign(FALA,E.falas);
const MX=E.mao??46,PX=E.polegar??42;

/* ações espontâneas: [peso, função] */
const ACOES={
 olha:[3,async W=>{await pose('look',W);await W(R(1800,3000));await pose('sit',W);await W(500)}],
 pensa:[2,async W=>{await pose('think',W);await W(700);solta('scrib',34,132,{fica:1,s:26,ms:1500});await W(2300);await pose('thumb',W);brilhos(3);await W(1500)}],
 suco:[3,async W=>{await pose('juice',W);await W(R(4200,6000));await pose('happy',W);solta('heart',34,120,{s:18});await W(1300)}],
 celular:[3,async W=>{await pose('phone',W);await W(R(3500,5200));if(Math.random()<.5){await pose('laugh',W);await W(1500);await pose('phone',W);await W(2200)}}],
 morceguinho:[2,async W=>{await pose('hug',W);coracoes(3);await W(2400);coracoes(3);await W(2400)}],
 conta:[2,async W=>{await pose('coins',W);for(let i=0;i<4;i++){await W(1100);solta('coin',-6,62,{dy:-34,g:24,r:200,s:14,ms:900})}await pose('happy',W);brilhos(4);await W(1300)}],
 aceno:[1,async W=>{await pose('wave',W);solta('lines',MX,118,{fica:1,s:24,ms:1100});await W(2200)}],
 pulinhos:[2,async W=>{await pose('happy',W);await W(300);await pula(W,22);await W(120);await pula(W,30);await W(900)}],
 danca:[2,async W=>{await danca(W);await pose('love',W);brilhos(4);await W(1700)}],
 pisca:[2,async W=>{await pose('thumb',W);solta('spark',PX,96,{fica:1,s:24,d:250,ms:900});await W(2000)}],
 espreguica:[1,async W=>{await pose('yawn',W);await W(2400)}],
 passeio:[3,async W=>{const[a,b]=lim();await pose('stand',W);await W(300);await voa(W,st.x>(a+b)/2?a:(a+b)/2,R(90,170));await pose('wave',W);await W(1900);await pose(pick(['juice','phone','sit','hug']),W);await W(R(5000,8000));await voa(W,b,R(90,170));await pose('happy',W);await W(1200)}]};
const TRISTE={suspira:[2,async W=>{await pose('wallet',W);solta('scrib',38,126,{fica:1,s:26,ms:1700});await W(3400)}],pensa:ACOES.pensa,
 conta:[2,async W=>{await pose('coins',W);await W(3800)}],olha:ACOES.olha,chora:[1,async W=>{await pose('cry',W);for(let i=0;i<4;i++){lagrimas();await W(650)}}]};
function sorteia(m){const e=Object.entries(m).filter(([k])=>k!==ultimaAcao);let r=Math.random()*e.reduce((a,[,v])=>a+v[0],0);for(const[k,v]of e){r-=v[0];if(r<=0){ultimaAcao=k;return v[1]}}return e[0][1][1]}
/* pose de descanso do humor atual e agenda a próxima ação */
function repousa(){clearTimeout(tIdle);if(!ligada||ocupada)return;const meu=vez,W=ms=>new Promise((r,j)=>setTimeout(()=>meu===vez?r():j(PARE),ms));
 if(humor==='sleep'){pose('sleep',W).then(()=>box.classList.add('dorme')).catch(()=>{});tIdle=setTimeout(ronca,900);return}
 pose(humor==='worry'?'worry':'sit',W).catch(()=>{});
 tIdle=setTimeout(proxima,R(3200,6500))}
function proxima(){if(!visivel()||arr){tIdle=setTimeout(proxima,2000);return}
 if(!solto&&Math.abs(st.x-casa())>24){roda(async W=>{await pose('stand',W);await voa(W,casa(),110);await pose('happy',W);await W(900)});return}roda(sorteia(humor==='worry'?TRISTE:ACOES))}
function ronca(){if(humor!=='sleep'||ocupada)return;solta('z',R(2,14),66,{dx:R(20,36),dy:-62,s:R(13,24),r:R(-10,24),ms:2600});tIdle=setTimeout(ronca,1150)}
const adormece=async W=>{await pose('sleepy',W);await W(3400);await pose('yawn',W);await W(2100);await pose('sleepy',W);await W(1500)};

/* ---------- eventos do app ---------- */
const EV={
 pix:async W=>{await pose('party',W);fala(pick(FALA.pix));chuvaMoedas();moedas(8);await W(700);coracaoAlado();await W(900);moedas(6);await W(1100);await pose('love',W);coracoes(6);await W(2200)},
 bom:async W=>{await pose('thumb',W);fala(pick(FALA.bom));brilhos(5);await W(1500);await pose('happy',W);await W(1100)},
 dia:async W=>{await pose('party',W);fala(pick(FALA.dia));brilhos(6);await W(1700);await pose('happy',W);await W(900)},
 caro:async W=>{await pose('shock',W);solta('bang',44,122,{fica:1,s:30,ms:1500});fala(pick(FALA.caro));await W(1900);await pose('wallet',W);solta('scrib',38,126,{fica:1,s:26,ms:1500});await W(2300)},
 aperto:async W=>{await pose('worry',W);solta('drop',-34,128,{fica:1,s:17,ms:1200});fala(pick(FALA.aperto));await W(1500);await pose('cry',W);for(let i=0;i<3;i++){lagrimas();await W(620)}},
 acorda:async W=>{await pose('yawn',W);solta('lines',44,104,{fica:1,s:26,ms:1300});await W(2300);await pose('stand',W);await W(500);await pula(W,28);await pose('wave',W);await W(1800)},
 cutuca:async W=>{const r=Math.random();fala(pick(humor==='worry'?FALA.worry:FALA.n));if(r<.34){await pose('laugh',W);brilhos(3);await W(1700)}else if(r<.6){await pose('love',W);coracoes(5);await W(2100)}else if(r<.8){await pose('happy',W);await pula(W,30);await W(700)}else{await pose('happy',W);await pula(W,16);await pose('thumb',W);brilhos(3);await W(1300)}},
 bravo:async W=>{await pose('angry',W);solta('anger',42,124,{fica:1,s:28,ms:1900});fala(pick(FALA.bravo));await W(2300)},
 mexe:async W=>{poeP('sleep');st.sqv+=2.2;await W(700)},
 troca:async W=>{await pose(pick(['happy','stand','thumb']),W);await pula(W,20);await W(900)}};
const CHEGADA=async W=>{const b=casa();st.x=b;alvoY=0;if(calma){await pose('stand',W);return}
  mostraBat(true);const meu=voo={};eu.classList.add('vira');const x0=-60,y0=innerHeight*.45,t0=performance.now(),D=1700;st.x=x0;
  while(true){const q=Math.min(1,(performance.now()-t0)/D),e=1-Math.pow(1-q,2);if(voo!==meu)throw PARE;st.x=x0+(b-x0)*e;alvoY=y0*(1-e)*(1-q*.2)+S(q*17)*16*(1-q);eu.classList.toggle('vira',false);if(q>=1)break;await W(12)}
  voo=null;alvoY=0;lado=1;nuvem();mostraBat(false);poeP('happy');st.sq=.68;await W(500);if(humor==='sleep')return;await pose('wave',W);solta('lines',MX,118,{fica:1,s:24,ms:1100});fala(FALA.oi(),3000);await W(2500);if(E.depoisDeChegar)await E.depoisDeChegar(W,{pose,coracoes,solta})};
if(E.acoes){const x=E.acoes({pose,pula,voa,fala,solta,coracoes,brilhos,moedas,lagrimas,pick,R,st,lim,FALA,humor:()=>humor});for(const k of x.tira||[])delete ACOES[k];Object.assign(ACOES,x.ACOES);Object.assign(TRISTE,x.TRISTE);Object.assign(EV,x.EV)}
let chegou=false;function chega(f){if(!ligada||!pronto&&!falhou)return;if(chegou&&!f)return;chegou=true;roda(async W=>{await CHEGADA(W);if(humor==='sleep')await adormece(W)},2)}

/* ---------- tocar e arrastar ---------- */
let arrastou=false,solto=false;
root.addEventListener('pointerdown',e=>{if(!ligada||voo||e.button||arr)return;arr={id:e.pointerId,x:e.clientX,y:e.clientY,x0:st.x,y0:alvoY,v:0,ux:e.clientX,ut:performance.now(),on:0};arrastou=false;try{root.setPointerCapture(e.pointerId)}catch(_){}});
root.addEventListener('pointermove',e=>{if(!arr||e.pointerId!==arr.id)return;const dx=e.clientX-arr.x,dy=e.clientY-arr.y;
 if(!arr.on){if(Math.hypot(dx,dy)<9)return;arr.on=1;arrastou=true;vez++;ocupada=true;clearTimeout(tIdle);limpa();caiu=null;alvoY=arr.y0;poeP('shock');fala(pick(FALA.colo),1800)}
 const n=performance.now(),dt=Math.max(8,n-arr.ut);const v=(e.clientX-arr.ux)/dt*1000;arr.v+=(v-arr.v)*.35;st.Vv-=clamp(v*.05,-60,60);arr.ux=e.clientX;arr.ut=n;
 const[a,b]=lim();st.x=clamp(arr.x0+dx,a-30,b+30);alvoY=clamp(arr.y0-dy,0,Math.max(60,innerHeight-400));arruma()});
const larga=e=>{if(!arr||e.pointerId!==arr.id)return;const on=arr.on;arr=null;if(!on)return;solto=true;const[a,b]=lim();st.x=clamp(st.x,a,b);lado=st.x>innerWidth/2?1:0;caiu={y:alvoY,v:0};
 roda(async W=>{while(caiu)await W(16);if(humor==='sleep'){await W(200);return}await pose(pick(['laugh','angry']),W);if(st.pose==='angry')solta('anger',42,124,{fica:1,s:28,ms:1500});await W(1600)})};
root.addEventListener('pointerup',larga);root.addEventListener('pointercancel',larga);root.addEventListener('lostpointercapture',larga);
root.addEventListener('click',e=>{if(arrastou){arrastou=false;e.stopImmediatePropagation();e.preventDefault()}},true);
let cut=0,cutT=0;

/* ---------- cenário: lua, castelo, névoa e pétalas de rosa ---------- */
const cena=o.cena;let cx=null,cc=null,pet=[],longe=[],spr=[],uc=0,vento=0,CWx=0,CHx=0;
if(cena){cena.innerHTML=E.cena||'<div class="lua"></div><div class="nv a"></div><div class="nv b"></div><div class="cast"></div><div class="nv c"></div>';cc=el('pet',cena,'canvas');cx=cc.getContext('2d')}
function sprites(){if(E.chuva){const im=new Image();im.onload=()=>{for(let i=0;i<12;i++){const c=document.createElement('canvas');c.width=c.height=96;c.getContext('2d').drawImage(im,i*96,0,96,96,0,0,96,96);spr.push(c)}};im.src=base+E.chuva;spr=[];return}const F=[['#e0284f','#7c0d26'],['#c41c40','#5e0a1e'],['#f04a68','#93132f']];spr=F.map(([a,b],i)=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),q=g.createLinearGradient(12,8,50,58);q.addColorStop(0,a);q.addColorStop(1,b);g.fillStyle=q;g.beginPath();
  g.moveTo(32,4);g.bezierCurveTo(52,2+i*3,62,22,56,38);g.bezierCurveTo(50,54,38,61,32,60);g.bezierCurveTo(20,60,8,48,6,34);g.bezierCurveTo(4,18,14,4,25,6);g.quadraticCurveTo(29,10,32,4);g.fill();
  g.strokeStyle='#ff9db044';g.lineWidth=2;g.beginPath();g.moveTo(32,56);g.quadraticCurveTo(28,32,33,12);g.moveTo(31,50);g.quadraticCurveTo(18,36,16,20);g.moveTo(32,50);g.quadraticCurveTo(45,36,48,22);g.stroke();
  g.fillStyle='#ffd0da55';g.beginPath();g.ellipse(22,20,9,5,-.7,0,7);g.fill();return c})}
function nova(p,ini){const z=Math.random();Object.assign(p,{z,s:7+z*13,x:R(-.1,1.05)*CWx,y:ini?R(-.05,1)*CHx:-24,vy:16+z*30,a:R(0,6.3),va:R(-1.1,1.1),f:R(0,6.3),vf:R(1.1,2.6),b:R(0,6.3),i:E.chuva?(Math.random()<.5?4+(Math.random()*4|0):[0,1,2,3,8,9,10,11][Math.random()*8|0]):Math.random()*3|0});if(E.chuva)p.s*=p.i>3&&p.i<8?.72:.95;return p}
function medeCena(){if(!cc)return;const d=Math.min(2,window.devicePixelRatio||1);CWx=innerWidth;CHx=innerHeight;cc.width=CWx*d;cc.height=CHx*d;cx.setTransform(d,0,0,d,0,0);cx.imageSmoothingQuality='high';const n=Math.round(clamp(CWx*CHx/15500,16,44));while(pet.length<n)pet.push(nova({},1));pet.length=n;
  if(!longe.length)for(let i=0;i<4;i++)longe.push({x:R(0,CWx),y:R(.08,.36)*CHx,v:R(10,20),f:R(0,6),s:R(5,9)})}
let rafC=0,temSpr=0;
function lacoC(t){rafC=requestAnimationFrame(lacoC);if(t-uc<30)return;const dt=Math.min(.05,(t-uc)/1000);uc=t;if(!ligada||document.hidden||cena.hidden)return;
 cx.clearRect(0,0,CWx,CHx);vento*=Math.pow(.25,dt);const w=S(t/4300)*12+S(t/1700)*5+clamp(vento,-3,3)*30;
 cx.globalAlpha=.55;cx.fillStyle='#0b0616';if(!E.cls)for(const b of longe){b.x+=b.v*dt;b.f+=dt*9;if(b.x>CWx+20){b.x=-20;b.y=R(.08,.36)*CHx}const y=b.y+S(b.f*.22)*7,h=S(b.f)*b.s*.55,s=b.s;cx.beginPath();cx.moveTo(b.x,y+s*.25);cx.quadraticCurveTo(b.x-s*.6,y-s*.2,b.x-s*1.5,y-h);cx.quadraticCurveTo(b.x-s*.8,y+s*.3,b.x,y+s*.5);cx.quadraticCurveTo(b.x+s*.8,y+s*.3,b.x+s*1.5,y-h);cx.quadraticCurveTo(b.x+s*.6,y-s*.2,b.x,y+s*.25);cx.fill()}
 for(const p of pet){p.y+=p.vy*dt*(1+Math.max(-8,vento)*.12);p.x+=(w*(.4+p.z)+S(t/900+p.b)*14)*dt;p.a+=p.va*dt;p.f+=p.vf*dt;if(p.y>CHx+24||p.x<-60||p.x>CWx+60)nova(p,0);
  cx.save();cx.translate(p.x,p.y);cx.rotate(p.a);cx.scale(1,.25+.75*Math.abs(Math.cos(p.f)));cx.globalAlpha=(E.chuva?.6:.35)+p.z*(E.chuva?.4:.6);if(spr[p.i])cx.drawImage(spr[p.i],-p.s,-p.s,p.s*2,p.s*2);cx.restore()}
 cx.globalAlpha=1}
addEventListener('resize',()=>{if(ligada)medeCena()});

/* ---------- porta de entrada ---------- */
return{
 on(v){if(v===ligada)return;ligada=v;root.classList.toggle('v3',v);box.hidden=fxs.hidden=!v;halo.hidden=true;arrastou=false;vento=0;vez++;ocupada=false;clearTimeout(tIdle);bub.hidden=true;bub.removeAttribute('style');limpa();caiu=arr=null;alvoY=0;fxs.textContent='';chuva.textContent='';
  if(v){root.style.width=root.style.height='';st.x=casa();carrega();if(!raf)raf=requestAnimationFrame(laco);if(cena&&!temSpr){temSpr=1;sprites()};medeCena();if(calma){if(cena)cc.hidden=true}else if(cena&&!rafC)rafC=requestAnimationFrame(lacoC);chegou=false;chega()}
  else{root.style.transform='';cancelAnimationFrame(raf);cancelAnimationFrame(rafC);raf=rafC=0}},
 mood(m){const h=m==='sleep'?'sleep':m==='worried'?'worry':'n';if(h===humor)return;const a=humor;humor=h;if(!ligada||!chegou||ocupada===2)return;
  if(h==='sleep')roda(adormece);else if(a==='sleep')roda(EV.acorda);else if(!ocupada)repousa()},
 event(k){if(ligada&&EV[k]&&!(arr&&arr.on))return roda(EV[k])},
 tap(){const n=Date.now();cut=n-cutT<900?cut+1:1;cutT=n;roda(cut>=4?EV.bravo:EV.cutuca);if(cut>=4)cut=0},
 tab(){if(!ligada||humor==='sleep'||ocupada===2||voo)return;st.Vv+=70;if(Math.random()<.7)roda(EV.troca)},
 volta(){if(ligada&&!root.hidden){chega(1)}},
 acao(k){if(ligada){const f=ACOES[k]?ACOES[k][1]:k==='dorme'?async W=>{await adormece(W);await pose('sleep',W);box.classList.add('dorme');for(let i=0;i<8;i++){solta('z',R(2,14),66,{dx:R(20,36),dy:-62,s:R(13,24),ms:2600});await W(1000)}}:k==='chega'?CHEGADA:EV[k];if(f)return roda(f)}},
 fala,estado:()=>({pose:st.pose,x:st.x,y:alvoY,sq:st.sq,V:st.V,humor,ocupada:!!ocupada,voando:noBat,pronto,falhou})};
};
