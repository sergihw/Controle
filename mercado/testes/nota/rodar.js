const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const casos=require('./casos.js').filter(c=>!process.env.SO||process.env.SO.split(',').some(x=>c[0].includes(x)));process.stdout.on('error',()=>{});const MER=require('path').join(__dirname,'../../');
const reps=+(process.argv[2]||3), filtro=process.argv[3];
let ME;try{ME=require(MER+'logica.js')}catch{}
const mime={'.js':'text/javascript','.wasm':'application/wasm','.html':'text/html','.gz':'application/gzip'};
const srv=http.createServer((q,s)=>{const u=q.url.split('?')[0];let f=process.env.NOTA&&u.endsWith('/nota.js')?process.env.NOTA:u.startsWith('/sub/mercado/')?MER+u.slice(13):__dirname+'/'+u.slice(1);
 fs.readFile(f,(e,b)=>{s.writeHead(e?404:200,{'content-type':mime[path.extname(f)]||'application/octet-stream','cache-control':'max-age=999'});s.end(e?'':b)})});
const N=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]/g,'');
function lev(a,b){let p=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){let c=[i];for(let j=1;j<=b.length;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]!==b[j-1]));p=c}return p[b.length]}
// melhor semelhança do nome dentro da linha
function sub(a,l){let p=Array(l.length+1).fill(0);for(let i=1;i<=a.length;i++){let c=[i];for(let j=1;j<=l.length;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]!==l[j-1]));p=c}return 1-Math.min(...p)/a.length}
(async()=>{await new Promise(r=>srv.listen(0,'127.0.0.1',r));const U=`http://127.0.0.1:${srv.address().port}`;
 const b=await chromium.launch();const cx=await b.newContext();const p=await cx.newPage();const fora=[],reqs=new Set();
 cx.on('request',r=>{reqs.add(r.url());if(!r.url().startsWith(U)&&!r.url().startsWith('blob:'+U))fora.push(r.url())});p.on('pageerror',e=>console.log('PAGEERR',e.message));
 await p.goto(U+'/pagina.html');await p.addScriptTag({path:__dirname+'/gerar.js'});if(!process.env.NOTA){await p.addScriptTag({url:U+'/sub/mercado/logica.js'});await p.evaluate(()=>{window.bastou=t=>Mercado.interpretarLeituras(t).fechou})}
 const T={n:0,ap:0,ex:0,pr:0,am:0,li:0,lc:0,inv:0,duv:0,mudo:0,tot:0};let ms=[];fs.mkdirSync((process.env.SAIDA||'/tmp/nota-saida'),{recursive:true});
 for(const[nome,o]of casos){if(filtro&&!nome.includes(filtro))continue;const R={n:0,ap:0,ex:0,pr:0,am:0,li:0,lc:0,inv:0,duv:0,mudo:0,tot:0};let tm=0,er='';
  for(let k=0;k<reps;k++){const op={...o,seed:(+process.env.BASE||101)+k*7919+nome.length*31,fmt:o.fmt??k%3,font:o.font||['Liberation Mono','DejaVu Sans Mono','FreeMono'][(k/3|0)%3],bold:(k/3|0)%3==2};
   const g=await p.evaluate(o=>gerar(o),op);
   if(k<3&&process.env.IMG)fs.writeFileSync(`${process.env.SAIDA||'/tmp/nota-saida'}/${nome.replace(/\W/g,'_')}-${k}.jpg`,Buffer.from(await p.evaluate(async()=>[...new Uint8Array(await foto.arrayBuffer())])));
   const r=await p.evaluate(async()=>{const t=performance.now();const P=[];try{const xs=[await NotaFoto.ler(foto,v=>P.push(v),window.bastou)].flat();return{x:xs[0],xs,ms:performance.now()-t,P}}catch(e){return{x:'',e:e.codigo+' '+e.message,ms:performance.now()-t,P}}});
   if(r.e)er+=' ERRO:'+r.e; tm+=r.ms;ms.push(r.ms);if(r.P.some((v,i)=>i&&v<r.P[i-1])||(!r.e&&r.P.at(-1)!==1))console.log('PROGRESSO RUIM');
   fs.writeFileSync(`${process.env.SAIDA||'/tmp/nota-saida'}/${nome.replace(/\W/g,'_')}-${k}.txt`,r.x+'\n=====\n'+JSON.stringify(g.itens)+'\n'+(r.xs||[]).length);
   const Ls=r.x.split('\n').filter(l=>l.trim()),LN=Ls.map(N);
   const lidos=ME?.interpretarNota?(ME.interpretarLeituras&&r.xs?ME.interpretarLeituras(r.xs).linhas:ME.interpretarNota(r.x)):null,usados=new Set();
   for(const t of g.itens){R.n++;const a=N(t.nome);let bi=-1,bs=0;LN.forEach((l,i)=>{const s=sub(a,l);if(s>bs){bs=s;bi=i}});
    const nm=bs>=.85,preco=t.t.toFixed(2).replace('.',',');const lp=Ls[bi+(op.fmt===1?0:op.fmt===3?2:1)]||'';const pr=bs>=.6&&new RegExp(`(^|[^\\d])${preco}\\s*\\W?$`).test(lp.trim());
    if(nm)R.ap++;if(bs===1)R.ex++;if(pr)R.pr++;if(nm&&pr)R.am++;
    if(lidos){const c=Math.round(t.t*100);let i=lidos.findIndex((l,i)=>!usados.has(i)&&1-lev(N(l.nome),a)/Math.max(a.length,1)>=.8);if(i>=0){usados.add(i);R.li++;if(lidos[i].total===c)R.lc++;if(lidos[i].duvida)R.duv++;else if(lidos[i].total!==c)R.mudo++;}}}
   if(lidos){R.inv+=lidos.length-usados.size;R.mudo+=lidos.filter((l,i)=>!usados.has(i)&&!l.duvida&&!g.itens.some(t=>Math.round(t.t*100)===l.total)).length;R.tot+=ME.dadosDaNota(r.x).total===Math.round(g.tot*100)}}
  for(const k in R)T[k]+=R[k];const pc=v=>(100*v/R.n).toFixed(0)+'%';
  console.log(nome.padEnd(26),`itens ${R.n} nome>=85% ${pc(R.ap)} exato ${pc(R.ex)} preço ${pc(R.pr)} ambos ${pc(R.am)}`,ME?.interpretarNota&&!process.env.CURTO?`| interpretarNota: item ${pc(R.li)} item+total ${pc(R.lc)} sobras ${R.inv} dúvida ${R.duv} ERRO MUDO ${R.mudo} total lido ${R.tot}/${reps}`:'',`${(tm/reps/1000).toFixed(1)}s`,er)}
 console.log('TOTAL',JSON.stringify(T),'nome',(T.ap/T.n*100).toFixed(1),'preço',(T.pr/T.n*100).toFixed(1),'ambos',(T.am/T.n*100).toFixed(1),'| lógica item+total',(T.lc/T.n*100).toFixed(1),'errado',T.li-T.lc,'sobras',T.inv,'dúvida',T.duv,'ERRO MUDO',T.mudo);
 console.log('fora da origem:',fora.length,fora,'| pedidos:',[...reqs].map(u=>u.replace(U,'')));
 console.log('IndexedDB:',JSON.stringify(await p.evaluate(()=>indexedDB.databases())),'localStorage:',await p.evaluate(()=>localStorage.length));
 await b.close();srv.close()})().catch(e=>{console.error(e);process.exit(1)});
