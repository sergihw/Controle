/* Modo Bibi: personagem para o motor de nyx/nyx.js, mais o Bento (gato), a borboleta e o cenário de cerejeira. */
{
const S=Math.sin,R=(a,b)=>a+Math.random()*(b-a),pick=a=>a[Math.random()*a.length|0];
const hora=()=>new Date().getHours();
let chico=null;
window.BibiPerso={
 cls:'bibi',img:'bibi.webp?v=42',chuva:'flores.webp',nuvem:1,mao:-62,polegar:-40,atlas:{"w":2048,"h":2406,"f":{"cry":[0,0,379,449,-281,676,574,680],"angry":[383,0,367,448,-273,674,556,679],"worry":[754,0,360,448,-279,674,546,679],"thumb":[1118,0,366,448,-278,674,554,679],"think":[1488,0,363,444,-263,668,550,673],"wave":[0,453,380,443,-295,666,576,671],"standc":[384,453,361,442,-272,664,547,669],"wallet":[749,453,358,442,-275,664,542,669],"stand":[1111,453,360,441,-258,663,545,668],"love":[1475,453,371,438,-275,659,562,664],"happy":[0,900,366,437,-289,658,555,662],"laugh":[370,900,366,437,-283,658,555,662],"kiss":[740,900,369,437,-285,657,559,662],"sleepy":[1113,900,366,436,-265,656,554,661],"party":[1483,900,363,436,-271,656,550,661],"shock":[0,1341,371,434,-284,653,562,658],"juice":[375,1341,369,424,-249,637,559,642],"phone":[748,1341,382,422,-277,636,579,640],"sit":[1134,1341,401,411,-276,618,608,622],"hug":[1539,1341,424,403,-352,606,643,610],"yawn":[0,1779,397,399,-284,600,601,605],"coins":[401,1779,373,391,-294,588,565,593],"look":[778,1779,426,389,-305,585,646,589],"sleep":[1208,1779,391,326,-283,490,592,494],"wave_0":[1603,1779,155,158,-280,558,235,240],"party_0":[1762,1779,133,156,-242,562,202,237],"party_1":[1899,1779,130,152,31,565,197,231],"yawn_0":[0,2182,167,143,-267,478,253,216],"yawn_1":[171,2182,176,135,42,446,267,205],"happy_0":[351,2182,65,96,-159,423,99,145],"love_b":[420,2182,151,96,-127,509,229,146],"think_b":[575,2182,152,96,-117,556,231,146],"coins_b":[731,2182,158,86,-157,414,239,130],"happy_b":[893,2182,154,85,-142,526,234,129],"sit_b":[1051,2182,164,84,-127,431,249,128],"wave_b":[1219,2182,162,81,-148,521,246,123],"kiss_0":[1385,2182,77,79,-182,379,116,120],"stand_b":[1466,2182,152,79,-115,522,231,119],"worry_b":[1622,2182,155,77,-132,509,235,116],"angry_b":[1781,2182,152,77,-128,501,231,117],"shock_b":[0,2329,154,77,-135,514,234,116],"wallet_b":[158,2329,150,73,-118,504,228,111],"phone_b":[312,2329,157,73,-122,439,238,111],"thumb_0":[473,2329,91,70,-181,407,138,106]},"pv":{"wave_0":[-68,345],"party_0":[-62,352],"party_1":[55,352],"yawn_0":[-45,292],"yawn_1":[62,285],"thumb_0":[-62,345],"kiss_0":[-90,280],"happy_0":[-92,296]}},
 cena:'<div class="nuv a"></div><div class="nuv b"></div><div class="nuv c"></div><div class="arv"></div><div class="chao"></div>',
 poses:{stand:{n:397},standc:{n:398},sleepy:{n:389},happy:{n:383,m:1},laugh:{n:389},love:{n:379},think:{n:385},worry:{n:381},shock:{n:376},angry:{n:381},wallet:{n:389},
  cry:{n:381},wave:{n:383,m:1},kiss:{n:377,m:1},party:{n:393,m:2},thumb:{n:386,m:1},
  sit:{n:293,s:1},look:{n:267,s:1},phone:{n:335,s:1},juice:{n:350,s:1},coins:{n:283,s:1,j:[[-62,178,62,-84,238]]},
  hug:{n:312,s:1,j:[[-115,232,66,-100,160]]},yawn:{n:314,s:1,m:2},sleep:{n:120,l:1,d:-10,r:.075,x:-7}},
 mov:{wave:t=>({j:[.15*S(t*9)],head:.035*S(t*2.4),rot:.014*S(t*3)}),
  party:t=>{const q=(t*2.2)%1;return{y:4*q*(1-q)*20,j:[-.13*S(t*13.8),.13*S(t*13.8)],head:.05*S(t*6.9),rot:.03*S(t*6.9),sq:1+.05*S(t*13.8-1.2)}},
  happy:t=>{const q=(t*2.1)%1;return{y:4*q*(1-q)*5,j:[.13*S(t*6.6+.6)],head:.045*S(t*6.6),rot:.018*S(t*6.6)}},
  thumb:t=>({j:[-.15*S(t*7)*Math.exp(-t*.7)-.03*S(t*3)],head:.04*S(t*2.4)}),
  kiss:t=>({j:[t<.9?.16*S(Math.min(1,t/.9)*Math.PI):.04*S(t*3)],head:.03*S(t*2),nod:t<.7?-5*S(t/.7*Math.PI):0,rot:.015*S(t*2.4)}),
  coins:t=>({j:[.07*S(t*4.2)],head:.022*S(t*2.1),nod:-2+3*S(t*4.2+.5)}),
  hug:t=>({j:[.045*S(t*3.4)],rot:.025*S(t*1.9),head:.03*S(t*1.9+.4)}),
  yawn:t=>{const e=Math.min(1,t/.5);return{j:[-.08*e*(1+.35*S(t*14)),.08*e*(1+.35*S(t*14))],sq:1+.045*S(Math.min(1,t/1.6)*Math.PI),head:.04*S(t*1.7)}}},
 falas:{oi:()=>pick(hora()<12&&hora()>=5?['Bom dia, meu bem!','Bom dia! Bora florescer?']:hora()<18&&hora()>=12?['Boa tarde! Senti sua falta.','Oi, oi! Cheguei com as flores.']:['Boa noite! Vamos ver as continhas?','Boa noite! O Bento já tá com sono.']),
  n:['Bora economizar!','Tô de olho na fatura, viu?','Um passinho de cada vez.','Guarda um pouquinho pro nosso passeio!','O Bento aprova essa economia.','Quer um gole do meu milkshake?'],
  worry:['Hmm, a sobra tá apertada...','Vamos segurar um pouquinho?','Calma, a gente ajusta!','Será que foi o sachê do Bento?'],
  pix:['Ai que tudo, Pix!','Entrou dinheirinho!','Dá até pra comprar sachê pro Bento!'],bom:['Isso aí!','Anotadinho!','Arrasou!'],dia:['Mais um dia na conta!','Dia marcado!','Trabalhou bonito hoje!'],
  caro:['Nossa, tudo isso?!','Foi o Bento que comprou isso?'],aperto:['A carteira tá vazia...','Snif... cadê as moedinhas?'],colo:['Ei! Me põe no chão!','Uiii, tô voando!'],bravo:['Para de me cutucar!','Olha que eu chamo o Bento!']},
 acoes:h=>{const{pose,W0,pula,fala,solta,coracoes,brilhos,pick,st}=h;
  const beijo=async W=>{await pose('kiss',W);for(let i=0;i<4;i++)solta('heart',-34+i*4,82+i*3,{dx:R(-60,-10),dy:R(-95,-60),s:14+i*4,r:R(-20,20),d:180+i*190,ms:1900});await W(2300)};
  const abraco=async W=>{if(!chico||!chico.livre()){await pose('love',W);coracoes(4);await W(2000);return}
   await pose('happy',W);fala(pick(['Vem cá, Bento!','Beeento!','Cadê meu gatinho?']),1700);const ok=await chico.vem(()=>st.x,W);if(!ok){await W(600);return}
   try{chico.some(true);await pose('hug',W);coracoes(4);chico.ronrona(st.x);/* espera em passos curtos: se ela for interrompida, o Bento reaparece na hora */for(let i=0;i<52;i++){if(i===26)coracoes(4);await W(100)}}finally{chico.some(false,st.x)}
   await pose('love',W);await W(1300)};
  return{tira:['morceguinho'],
   ACOES:{beijo:[2,beijo],abraco:[3,abraco],briga:[2,async W=>{if(!chico||!chico.livre()){await pose('laugh',W);await W(1300);return}await pose('look',W);fala(pick(['Bento, sai de cima da fatura!','Bento, desce daí!','Bento, larga essa moeda!']));await W(1500);chico.pula();await W(1100);await pose('laugh',W);await W(1500)}]},
   TRISTE:{abraco:[2,abraco]},EV:{beijo}}},
 depoisDeChegar:async(W,h)=>{await h.pose('kiss',W);for(let i=0;i<4;i++)h.solta('heart',-34+i*4,82+i*3,{dx:R(-60,-10),dy:R(-95,-60),s:14+i*4,r:R(-20,20),d:180+i*190,ms:1900});await W(2100)}};

/* ---------- Bento ---------- */
/* quadros da tira: 0-15 um ciclo completo de passos, 16 sentado, 17 sentado de olho fechado, 18 lambendo a pata, 19 espreguiçando */
window.ChicoV1=function({calma}){
 /* PASSO: px andados por ciclo; igual ao tanto que a pata varre no chão, para o pé não escorregar */
 const PASSO=17,LG=70,AL=LG*186/216,el=document.createElement('div'),bor=document.createElement('div');el.id='chico';el.hidden=true;bor.id='borb';bor.hidden=true;
 el.innerHTML='<div class="gt"></div><div class="cx"></div><span class="mi" hidden></span>';bor.innerHTML='<div class="nb bfly"><i class="wl"></i><i class="wr"></i><i class="bd"></i></div>';document.body.append(bor,el);
 const g=el.firstChild,mi=el.lastChild;let lig=false,mostra=true,x=60,alvo=0,dir=1,modo='senta',ate=0,tq=0,ql=-1,raf=0,ant=0,rapido=1,noite=false,sumido=false,alt=0,altV=0,va=0,meta=null,passo=0,tm=0;
 let bx=-60,by=200,bd=1,bw=performance.now()+4000,bt=0;
 const lim=()=>{const w=innerWidth,m=Math.min(w,560)/2;return[w/2-m+6,w/2+m-LG-6]};
 const quadro=n=>{if(n!==ql){ql=n;g.style.backgroundPosition=(n*100/19)+'% 0'}};
 const vai=(m,ms)=>{modo=m;ate=performance.now()+ms;tq=0;el.classList.toggle('caixa',m==='caixa')};
 function escolhe(){const[a,b]=lim();if(noite){if(Math.abs(x-a-14)>6){if(modo==='caixa'&&ate>1e8)return;alvo=a+14;rapido=1.5;vai('anda',1e9)}else vai('caixa',1e9);return}
  const r=Math.random();if(modo==='anda'||modo==='caixa'){if(modo==='caixa'){vai('estica',1500);return}r<.5?vai('senta',R(2500,5500)):r<.8?vai('lambe',R(2600,4200)):vai('estica',1700);return}
  if(r<.16&&modo!=='caixa'){vai('caixa',R(9000,16000));return}
  alvo=a+Math.random()*(b-a)*.72;if(Math.abs(alvo-x)<50)alvo=alvo>x?Math.min(b,x+80):Math.max(a,x-80);rapido=1;vai('anda',1e9)}
 function laco(t){raf=requestAnimationFrame(laco);if(t-ant<15)return;const dt=Math.min(.05,(t-ant)/1000);ant=t;if(document.hidden||!mostra)return;
  if(!sumido){
   if(meta!==null){alvo=meta()-LG*.5-46;rapido=2.5;const[a,b]=lim();alvo=Math.max(a,Math.min(b,alvo));if(modo!=='anda')vai('anda',1e9)}
   if(modo==='anda'){const d=alvo-x,v=27*rapido;if(Math.abs(d)<2.5){x=alvo;if(meta===null)escolhe();else quadro(16)}else{dir=d>0?1:-1;const an=Math.min(Math.abs(d),v*dt);x+=dir*an;passo+=an/PASSO*16;quadro((passo|0)%16)}}
   else if(modo==='senta'){tq-=dt;if(tq<0){if(ql===16){quadro(17);tq=.14}else{quadro(16);tq=R(1.2,3)}}}
   else if(modo==='lambe'){tq-=dt;if(tq<0){quadro(ql===18?16:18);tq=ql===18?.42:.2}}
   else if(modo==='estica')quadro(19);
   if(t>ate&&meta===null)escolhe();
   if(alt>0||va){va-=900*dt;alt+=va*dt;if(alt<=0){alt=0;va=0}}
   el.style.transform=`translate3d(${x.toFixed(1)}px,${(-alt).toFixed(1)}px,0)`;if(alt!==altV){altV=alt;el.style.setProperty('--alt',alt.toFixed(1)+'px');el.style.setProperty('--k',Math.min(.5,alt/90).toFixed(2))}
   const e=modo==='estica'?1+.03*S(t/160):modo==='anda'?1:1+.012*S(t/420);g.style.transform=`scale(${dir},${e.toFixed(3)})`;
   if(modo==='caixa'&&t>tm){tm=t+1500;zz()}}
  if(t>bw){bx+=bd*(46+26*S(t/700))*dt;if(bx>innerWidth+60||bx<-60){bd=bx<0?1:-1;bw=t+R(6000,14000);by=R(.16,.62)*innerHeight}}
  bor.style.transform=`translate3d(${bx.toFixed(1)}px,${(by+S(t/430)*16+S(t/1500)*34).toFixed(1)}px,0) rotate(${(bd*14+S(t/430)*9).toFixed(1)}deg)`}
 const solto=(cls,txt,x0,y0,k,ms)=>{if(calma||!lig||!mostra)return;const e=document.createElement('i');e.className='chf '+cls;e.textContent=txt||'';e.style.left=x0+'px';e.style.bottom=y0+'px';el.append(e);e.animate(k,{duration:ms,easing:'ease-out',fill:'both'}).onfinish=()=>e.remove()};
 const zz=()=>solto('zz','',LG*.55,AL*.8,[{transform:'scale(.3)',opacity:0},{transform:'translate(6px,-14px) scale(.9)',opacity:1,offset:.3},{transform:'translate(18px,-46px) scale(1.1) rotate(14deg)',opacity:0}],2300);
 const cor=()=>solto('co','',LG*.5+R(-14,14),AL*.8,[{transform:'scale(.2)',opacity:0},{transform:'translateY(-14px) scale(1.15)',opacity:1,offset:.25},{transform:`translate(${R(-14,14)}px,-52px) scale(.9)`,opacity:0}],1300);
 let tMi=0;const diz=(t,ms=1500)=>{mi.textContent=t;mi.hidden=false;const m=mi.offsetWidth/2+8;mi.style.left=Math.max(m-x,Math.min(innerWidth-m-x,LG/2))+'px';clearTimeout(tMi);tMi=setTimeout(()=>mi.hidden=true,ms)};
 el.addEventListener('click',()=>{if(sumido)return;if(modo==='caixa'){diz(pick(['Mrrr...','Zzz... miau?','Prrr...']));cor();if(!noite)vai('estica',1500);return}diz(pick(['Miau!','Miaaau!','Prrrr...','Mrrau?']));cor();setTimeout(cor,180);va=250;alt=.1;if(meta===null)vai('senta',2600)});
 const api={
  on(v){if(v===lig)return;lig=v;el.hidden=bor.hidden=!v||!mostra;cancelAnimationFrame(raf);meta=null;sumido=false;el.style.visibility='';if(v){const[a]=lim();x=a+24;if(calma){quadro(16);el.style.transform=`translate3d(${x}px,0,0)`;bor.hidden=true}else{vai('senta',2500);raf=requestAnimationFrame(laco)}}},
  mostra(v){mostra=v;el.hidden=!lig||!v;bor.hidden=!lig||!v||calma},
  noite(v){if(v===noite)return;noite=v;if(!lig||calma||sumido||meta!==null)return;if(v)escolhe();else if(modo==='caixa')vai('estica',1700)},
  livre:()=>lig&&mostra&&!calma&&!sumido&&meta===null&&!noite,
  /* corre até a Bibi; devolve false se não der tempo */
  async vem(f,W){meta=f;alvo=1e9;vai('anda',1e9);try{for(let i=0;i<220;i++){await W(30);if(Math.abs(alvo-x)<3)return true}return false}finally{meta=null;if(modo==='anda')vai('senta',1500)}},
  some(v,px){if(v===sumido)return;sumido=v;el.style.visibility=v?'hidden':'';if(!v){const[a,b]=lim();if(px!==undefined)x=Math.max(a,Math.min(b,px-LG*.5-60));vai('senta',noite?900:2600)}},
  ronrona(){},pula(){va=300;alt=.1;diz('Miau!',1100)},
  acao(k){if(!lig)return;if(k==='caixa')vai('caixa',7000);if(k==='anda'){modo='senta';const[a,b]=lim();alvo=x>(a+b)/2?a+10:(a+b)/2+40;rapido=1;vai('anda',1e9)}if(k==='lambe')vai('lambe',3500);if(k==='estica')vai('estica',1800)},
  estado:()=>({x,modo,sumido,noite,q:ql})};
 addEventListener('resize',()=>{const[a,b]=lim();x=Math.max(a,Math.min(b,x));alvo=Math.max(a,Math.min(b,alvo))});
 chico=api;return api};
}
