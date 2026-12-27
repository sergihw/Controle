// roda na página: desenha um cupom fictício e o deforma como uma foto
function rng(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const NOMES=['ARROZ TIPO 1 SERRANO 5KG','FEIJAO CARIOCA BOM 1KG','LEITE INTEGRAL VALE 1L','CAFE TORRADO MOIDO 500G','ACUCAR CRISTAL DOCE 1KG','OLEO SOJA CLARO 900ML','MACARRAO ESPAGUETE 500G','MOLHO TOMATE SACHE 340G','DETERGENTE NEUTRO 500ML','SABAO PO FLORAL 1,6KG','PAPEL HIG FOLHA DUPLA C12','AMACIANTE AZUL 2L','BISCOITO CREAM CRACKER','MARGARINA C/SAL 500G','QUEIJO MUSSARELA FAT','PRESUNTO COZIDO FAT','BANANA PRATA','TOMATE ITALIANO','CEBOLA BRANCA','PEITO FRANGO RESF','CARNE MOIDA PATINHO','REFRIG COLA 2L','SUCO UVA INTEGRAL 1L','OVOS BRANCOS C/30','PAO FORMA TRAD 500G','IOGURTE MORANGO 170G','SABONETE ERVA DOCE 85G','CREME DENTAL MENTA 90G','FARINHA TRIGO 1KG','ALHO GRANEL']
const QUILO=new Set(['QUEIJO MUSSARELA FAT','PRESUNTO COZIDO FAT','BANANA PRATA','TOMATE ITALIANO','CEBOLA BRANCA','PEITO FRANGO RESF','CARNE MOIDA PATINHO','ALHO GRANEL'])
const br=(n,d=2)=>n.toFixed(d).replace('.',',')
window.gerar=async(o)=>{
 const r=rng(o.seed),C=48,pool=[...NOMES],itens=[]
 for(let i=0;i<(o.n||12);i++){const nome=pool.splice(r()*pool.length|0,1)[0],kg=QUILO.has(nome);const un=Math.round(199+r()*3300)/100;const q=kg?Math.round(150+r()*1800)/1000:(r()<.65?1:2+(r()*5|0));itens.push({nome,un:kg?'KG':'UN',q,p:un,t:Math.round(q*un*100+1e-6)/100,cod:'789'+String(Math.floor(r()*1e10)).padStart(10,'0')})}
 const L=[],c=s=>L.push(' '.repeat(Math.max(0,(C-s.length)/2|0))+s),d=(a,b)=>L.push(a+' '.repeat(Math.max(1,C-a.length-b.length))+b)
 c('MERCADO EXEMPLO FICTICIO LTDA');c('CNPJ 00.000.000/0000-00');c('RUA DE TESTE, 100 - CIDADE MODELO');L.push('-'.repeat(C))
 c('DOCUMENTO AUXILIAR DA NOTA FISCAL');c('DE CONSUMIDOR ELETRONICA');L.push('-'.repeat(C))
 if(o.fmt===2)d('ITEM CODIGO DESCRICAO','');else if(o.fmt===1)d('DESCRICAO','QTD UN  VL UN  TOTAL');else d('CODIGO DESCRICAO','')
 itens.forEach((t,i)=>{const q=t.un==='KG'?br(t.q,3):String(t.q)
  if(o.fmt===1)d(t.nome.slice(0,23),`${q} ${t.un} ${br(t.p)} ${br(t.t)}`),t.nome=t.nome.slice(0,23).trim()
  else if(o.fmt===2){L.push(`${String(i+1).padStart(3,'0')} ${t.cod} ${t.nome}`);d(`     ${q} ${t.un} X ${br(t.p)}`,br(t.t))}
  else if(o.fmt===3){L.push(`${t.cod.slice(3,8)} ${t.nome}`,t.un);L.push([br(t.q,3),'R$ '+br(t.p),'R$ '+br(t.t)])}
  else {L.push(`${t.cod} ${t.nome}`);d(`  ${q} ${t.un} x ${br(t.p)}`,br(t.t))}})
 const tot=itens.reduce((a,t)=>a+t.t,0)
 L.push('-'.repeat(C));d('QTD. TOTAL DE ITENS',String(itens.length));d('VALOR TOTAL R$',br(tot));d('FORMA DE PAGAMENTO','VALOR PAGO');d('CARTAO DE DEBITO',br(tot));L.push('-'.repeat(C))
 c('NFC-e N 000000000 SERIE 000');c('Trib aprox R$ '+br(tot*.13)+' Federal')
 const fs=o.fs||30,lh=fs*1.25,cv=document.createElement('canvas'),x=cv.getContext('2d')
 const font=`${o.bold?'bold ':''}${fs}px "${o.font||'Liberation Mono'}"`;x.font=font;const w=o.fmt===3?fs*18:x.measureText('M').width*C,M=fs*1.5,W0=w
 cv.width=w+2*M;cv.height=L.length*lh+2*M+fs*2;x.fillStyle=o.papel||'#f4f2ee';x.fillRect(0,0,cv.width,cv.height);x.font=font;x.fillStyle=o.tinta||'#222';x.textBaseline='top'
 L.forEach((s,i)=>{if(Array.isArray(s)){[.32,.64,.98].forEach((f,j)=>{x.textAlign='right';x.fillText(s[j],M+(W0)*f,M+i*lh)});x.textAlign='left'}else if(o.fmt===3&&/ {4,}\S/.test(s.trim())){const[a,b]=s.trim().split(/ {4,}/);x.fillText(a,M,M+i*lh);x.textAlign='right';x.fillText(b,M+W0,M+i*lh);x.textAlign='left'}else x.fillText(s.trimEnd(),M,M+i*lh)})
 // foto: fundo, rotação, perspectiva, sombra, desfoque, ruído, jpeg
 const a=(o.ang||0)*Math.PI/180,W=cv.width,H=cv.height,p=o.mesa?120:0
 const f=document.createElement('canvas');f.width=Math.abs(W*Math.cos(a))+Math.abs(H*Math.sin(a))+2*p;f.height=Math.abs(W*Math.sin(a))+Math.abs(H*Math.cos(a))+2*p
 const y=f.getContext('2d');y.fillStyle=o.mesa||o.papel||'#f4f2ee';y.fillRect(0,0,f.width,f.height)
 if(o.mesa){for(let i=0;i<260;i++){y.fillStyle=`rgba(${r()*120|0},${r()*70|0},20,.35)`;y.fillRect(0,r()*f.height,f.width,1+r()*7)}}
 if(o.blur)y.filter=`blur(${o.blur}px)`
 y.translate(f.width/2,f.height/2);y.rotate(a)
 const onda=o.onda||0,persp=o.persp||0
 if(onda||persp){const st=3;for(let i=0;i<H;i+=st){const k=1-persp*(i/H);y.drawImage(cv,0,i,W,st+1,-W/2*k+onda*Math.sin(i/H*6),-H/2+i,W*k,st+1)}
 }else y.drawImage(cv,-W/2,-H/2)
 y.setTransform(1,0,0,1,0,0);y.filter='none'
 if(o.curva){ // linhas curvas: papel enrolado
  const g=document.createElement('canvas');g.width=f.width;g.height=f.height;const z=g.getContext('2d');z.fillStyle=o.mesa||'#f4f2ee';z.fillRect(0,0,g.width,g.height)
  for(let i=0;i<f.width;i+=2)z.drawImage(f,i,0,3,f.height,i,o.curva*Math.sin(i/f.width*Math.PI),3,f.height);y.clearRect(0,0,f.width,f.height);y.drawImage(g,0,0)}
 if(o.leque){const g=document.createElement('canvas');g.width=f.width;g.height=f.height;const z=g.getContext('2d'),X=f.width
  for(let i=0;i<X;i+=2){const k=1+o.leque*(2*i/X-1);z.drawImage(f,i,0,3,f.height,i,f.height/2*(1-k),3,f.height*k)}y.clearRect(0,0,X,f.height);y.drawImage(g,0,0)}
 if(o.sombra){const g=y.createLinearGradient(0,0,f.width,f.height*.6);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(.45,'rgba(0,0,0,.05)');g.addColorStop(.55,`rgba(0,0,0,${o.sombra})`);g.addColorStop(1,`rgba(0,0,0,${o.sombra*.7})`);y.fillStyle=g;y.fillRect(0,0,f.width,f.height)}
 let out=f
 if(o.cena){ // nota estreita sobre piso claro, mesa escura e objetos
  const [cw,ch]=o.cena,k=ch*.97/f.height;out=document.createElement('canvas');out.width=cw;out.height=ch;const q=out.getContext('2d');q.imageSmoothingQuality='high'
  q.fillStyle='#b9b2a6';q.fillRect(0,0,cw,ch);q.fillStyle='#6f675c';for(let i=0;i<4;i++){q.fillRect(0,ch*(.15+.25*i)+r()*30,cw,5);q.fillRect(cw*(.07+.3*i),0,5,ch)}
  q.fillStyle='#3a322c';q.fillRect(cw*.72,0,cw*.28,ch);q.fillStyle='#4b3a31';q.fillRect(0,0,cw*.3,ch*.4);q.fillStyle='#777';q.beginPath();q.arc(cw*.2,ch*.75,cw*.08,0,7);q.fill()
  for(let i=0;i<60;i++){q.fillStyle=`rgba(90,40,30,${r()})`;q.beginPath();q.arc(cw*.2+(r()-.5)*cw*.1,ch*.75+(r()-.5)*cw*.1,3+r()*6,0,7);q.fill()}
  q.drawImage(f,cw*.5-f.width*k/2,ch*.015,f.width*k,f.height*k)}
 if(o.larg){out=document.createElement('canvas');out.width=o.larg;out.height=f.height*o.larg/f.width;const q=out.getContext('2d');q.imageSmoothingQuality='high';q.drawImage(f,0,0,out.width,out.height)}
 if(o.ruido){const q=out.getContext('2d'),D=q.getImageData(0,0,out.width,out.height),e=D.data;for(let i=0;i<e.length;i+=4){const n=(r()+r()+r()-1.5)*o.ruido*1.15;e[i]+=n;e[i+1]+=n;e[i+2]+=n}q.putImageData(D,0,0)}
 const b=await new Promise(k=>out.toBlob(k,'image/jpeg',o.jpg||.85))
 window.foto=b;return{itens,w:out.width,h:out.height,bytes:b.size,tot}
}
