/* Tela da Lista de Mercado. As regras ficam em logica.js (Mercado) e a leitura da foto em nota.js (NotaFoto). */
(() => {
'use strict';
const M = globalThis.Mercado;
/* A v3 grava em chave própria. As da v1/v2 são só lidas: o código antigo, se abrir pelo cache, não conhece as listas. */
const CHAVE = 'mercado-v3', RECUPERAR = 'mercado-v3-recuperar', ANTIGA = 'mercado-v1', RECUPERAR_ANTIGA = 'mercado-v1-recuperar';
const $ = id => document.getElementById(id);

/* Monta elementos sem innerHTML: texto do usuário entra sempre como texto. */
function el(tag, props, ...filhos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? '' : v);
  }
  n.append(...filhos.filter(f => f != null && f !== '' && f !== false));
  return n;
}
function icone(nome) {
  const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), u = document.createElementNS(ns, 'use');
  s.setAttribute('aria-hidden', 'true');
  u.setAttribute('href', '#i-' + nome);
  s.append(u);
  return s;
}
/* "Frios e laticínios" -> img-frios.webp */
const figura = nome => el('img', { class: 'selo', src: 'img-' + nome + '.webp', width: '144', height: '144', alt: '' });
const selo = corredor => figura(corredor.split(' ')[0].toLowerCase());
const opcoes = lista => lista.map(x => el('option', { value: x }, x));

const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
const plural = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);
const arruma = t => t.trim().replace(/\s+/g, ' ');
const numero = n => String(+Number(n).toFixed(3)).replace('.', ',');
const quantidade = i => numero(i.qtd) + ' ' + i.un;
const mostraQtd = i => i.qtd !== 1 || i.un !== 'un';
const dinheiro = c => M.fmt(Math.round(c));
const so = c => dinheiro(c).replace(/^R\$\s*/, '');
/* Valor dos cartões: o R$ fica menor que o número. */
function valorGrande(n, c) {
  const t = so(c);
  n.classList.toggle('longo', t.length > 7);
  n.replaceChildren(el('small', null, 'R$ '), t);
  return n;
}
const campoPreco = c => c == null ? '' : dinheiro(c).replace(/[^\d,]/g, '');
const lerQtd = t => { t = t.trim(); return /^\d+([.,]\d+)?$/.test(t) ? +(+t.replace(',', '.')).toFixed(3) : 0; };
/* Vazio vale null; texto que não é preço vale undefined. */
const precoDe = t => t.trim() ? M.lerPreco(t) ?? undefined : null;
const POR = { un: 'a unidade', kg: 'o kg', g: 'o grama', L: 'o litro', ml: 'o ml', pct: 'o pacote', cx: 'a caixa', dz: 'a dúzia' };
const iso = d => { const dois = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + dois(d.getMonth() + 1) + '-' + dois(d.getDate()); };
const hoje = () => iso(new Date());
/* "27 de dezembro"; de outro ano, com o ano. */
function dataCurta(texto) {
  const [a, m, d] = String(texto).split('-').map(Number), data = new Date(a, m - 1, d);
  return isNaN(data) ? String(texto) : data.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: a === new Date().getFullYear() ? undefined : 'numeric' });
}
const nomeDe = l => l.nome || (l.data ? dataCurta(l.data) : 'Lista sem data');

/* Por um instante, ignora toques: o segundo de um toque duplo ou o fim de um puxão cairia no que acabou de aparecer.
   Botão de enviar passa: o Enter do teclado chega como toque nele. */
let surdoAte = 0;
const ignorarToques = () => { surdoAte = performance.now() + 450; };
addEventListener('click', e => {
  if (performance.now() < surdoAte && !e.target.closest('.engrenagem,[type=submit]')) { e.preventDefault(); e.stopPropagation(); }
}, true);

const calmo = matchMedia('(prefers-reduced-motion: reduce)');

/* Vibração curta. O iPhone não a oferece a páginas; uma chave do sistema, quando muda, vibra nas versões que permitem. */
const vibrar = (() => {
  const chave = document.createElement('label'), c = document.createElement('input');
  c.type = 'checkbox';
  c.setAttribute('switch', '');
  c.tabIndex = -1;
  chave.hidden = true;
  chave.append(c);
  document.body.append(chave);
  chave.addEventListener('click', e => e.stopPropagation());
  return () => { try { if (navigator.vibrate) navigator.vibrate(12); else chave.click(); } catch (e) { /* sem vibração */ } };
})();

/* ---------- movimento ---------- */
/* Só acompanha: o dado já foi gravado quando algo aqui começa.
   Mexe apenas em transform e opacity. A medida de partida é a posição que está na tela naquele instante,
   então um toque no meio do movimento continua de onde ele está. */
const Movimento = (() => {
const SAI = 'cubic-bezier(.16,1,.3,1)', MOLA = getComputedStyle(document.documentElement).getPropertyValue('--mola').trim() || SAI;
const naTela = r => r.bottom > 0 && r.top < innerHeight && r.height > 0;
const anima = (n, quadros, ms = 300, easing = SAI, delay = 0) => n.animate(quadros, { duration: ms, easing, delay, fill: 'backwards' });
const surge = (n, { x = 0, y = 0, vez = 0 } = {}) => calmo.matches ? anima(n, { opacity: [0, 1] }, 120)
  : anima(n, { opacity: [0, 1], transform: [`translate(${x}px,${y}px) scale(.97)`, 'none'] }, 480, SAI, Math.min(vez, 9) * 32);
const cartao = () => [...document.querySelectorAll('#carrinho')].find(n => !n.closest('.saindo') && n.getClientRects().length);

let chaveAtual = null, tocada = null;
/* De onde a lista vai se abrir. */
addEventListener('click', e => {
  const l = e.target.closest?.('.linha');
  tocada = l && { r: l.getBoundingClientRect(), t: performance.now() };
}, true);

function pecas() {
  const m = new Map();
  for (const n of document.querySelectorAll('#lista [data-id],#produtos [data-id],#minhas-listas [data-id],#historico [data-id],#lista h2')) {
    if (n.closest('.saindo')) continue;
    m.set(n.dataset.id ? 'i' + n.dataset.id : 'h' + n.textContent, n);
  }
  return m;
}
const marcada = n => n.querySelector('[role=checkbox]')?.getAttribute('aria-checked') === 'true';

/* Antes de redesenhar: onde está cada peça. */
function antes() {
  const m = new Map();
  for (const [k, n] of pecas()) m.set(k, { n, r: n.getBoundingClientRect(), marcada: marcada(n) });
  return { m, cartao: cartao()?.getBoundingClientRect() };
}
/* Depois de redesenhar. `chave` diz em que tela e em qual lista se está. */
function depois(foto, chave) {
  const anterior = chaveAtual;
  chaveAtual = chave;
  if (anterior === null) return;
  if (anterior !== chave) { trocarTela(); return; }
  const agora = pecas();
  if (calmo.matches) { for (const [k, n] of agora) if (!foto.m.has(k)) surge(n); return; }
  let fantasmas = 0, novas = 0;
  /* Mede tudo antes de animar, para não recalcular a página a cada linha. */
  const medidas = [...agora].map(([k, n]) => [k, n, n.getBoundingClientRect()]);
  for (const [k, n, r] of medidas) {
    const era = foto.m.get(k);
    if (!era) { if (naTela(r)) surge(n, { y: 34, vez: novas++ }); continue; }
    const dy = era.r.top - r.top, mudou = era.marcada !== marcada(n);
    if (Math.abs(dy) > 0.5 && (naTela(era.r) || naTela(r))) {
      if (mudou) n.classList.add('andando');
      const a = anima(n, { transform: [`translateY(${dy}px)`, 'none'] }, 520, MOLA);
      if (mudou) a.onfinish = () => n.classList.remove('andando');
    }
    if (mudou) marcar(n, !era.marcada);
  }
  for (const [k, { n, r }] of foto.m) if (k[0] === 'i' && !agora.has(k) && !n.dataset.fora && naTela(r) && fantasmas++ < 8) sumir(n, r);
}
/* O visto aparece da esquerda para a direita, como traçado, e o risco corre pelo nome. */
function marcar(n, pos) {
  const caixa = n.querySelector('.caixa'), visto = n.querySelector('.visto'), nome = n.querySelector('.nome');
  if (!pos) { anima(caixa, { opacity: [0.35, 1] }, 160); return; }
  anima(caixa, { transform: ['scale(.6)', 'none'] }, 520, MOLA);
  levar(caixa, n.closest('#lista') ? document.getElementById('carro') : document.querySelector('#aba-lista svg'));
  if (visto) {
    anima(visto, { transform: ['translateX(-100%)', 'none'] }, 340);
    anima(visto.firstChild, { transform: ['translateX(100%)', 'none'] }, 340);
  }
  if (n.classList.contains('pego') && nome.getClientRects().length === 1) {
    n.classList.add('riscando');
    nome.animate({ transform: ['scaleX(0)', 'none'] }, { duration: 380, easing: SAI, pseudoElement: '::after' }).onfinish = () => n.classList.remove('riscando');
  }
}
/* O que saiu da lista esmaece no lugar, enquanto os vizinhos se ajeitam. */
function sumir(n, r) {
  const f = n.cloneNode(true);
  for (const x of [f, ...f.querySelectorAll('*')]) for (const a of ['id', 'data-id', 'data-foco', 'role', 'aria-checked']) x.removeAttribute(a);
  f.classList.add('fantasma');
  f.setAttribute('aria-hidden', 'true');
  f.inert = true;
  Object.assign(f.style, { top: r.top + 'px', left: r.left + 'px', width: r.width + 'px', height: r.height + 'px' });
  document.body.append(f);
  const fim = () => f.remove();
  anima(f, { opacity: [1, 0], transform: ['none', 'translateX(-60px)'] }, 260).onfinish = fim;
  setTimeout(fim, 500);
}
/* A tela que sai continua à vista por um instante e escorrega para fora, enquanto a outra entra.
   `sentido`: 1 vai para a direita, -1 volta, 0 só aprofunda ou recua. */
let lado = 0;
function sair(sentido) {
  lado = sentido;
  document.querySelectorAll('.saindo').forEach(n => n.remove());
  if (calmo.matches) return;
  const folha = document.getElementById('folha'), r = folha.getBoundingClientRect(), c = cartao(), rc = c?.getBoundingClientRect();
  const f = folha.cloneNode(true), caixa = document.createElement('div');
  /* Fora da vista não precisa existir na cópia. */
  const originais = folha.querySelectorAll('.item,.compra'), copias = f.querySelectorAll('.item,.compra');
  originais.forEach((n, i) => { if (!naTela(n.getBoundingClientRect())) { copias[i].style.height = n.offsetHeight + 'px'; copias[i].replaceChildren(); } });
  for (const x of f.querySelectorAll('[data-id],[data-foco]')) { x.removeAttribute('data-id'); x.removeAttribute('data-foco'); }
  const cc = f.querySelector('#carrinho');
  if (rc && cc) {
    if (sentido) { cc.style.position = 'relative'; cc.style.top = rc.top - r.top - c.offsetTop + (c.offsetTop - (rc.top - r.top)) + 'px'; } else cc.style.visibility = 'hidden';
  }
  if (!sentido && tocada && performance.now() - tocada.t < 900) originaisTocada(f, folha);
  caixa.className = 'saindo';
  caixa.setAttribute('aria-hidden', 'true');
  caixa.inert = true;
  Object.assign(f.style, { position: 'absolute', margin: 0, top: r.top + 'px', left: r.left + 'px', width: r.width + 'px', transform: 'none' });
  caixa.append(f);
  document.body.append(caixa);
  const fim = () => caixa.remove();
  anima(caixa, { opacity: [1, 0], transform: ['none', sentido ? `translateX(${sentido * -56}px)` : 'scale(.96)'] }, 220, 'ease-out').onfinish = fim;
  setTimeout(fim, 450);
}
/* O cartão tocado já está voando: não aparece também na tela que sai. */
function originaisTocada(copia, folha) {
  const i = [...folha.querySelectorAll('.linha')].findIndex(n => Math.abs(n.getBoundingClientRect().top - tocada.r.top) < 2);
  const n = copia.querySelectorAll('.linha')[i];
  if (n) n.style.visibility = 'hidden';
}
/* Abre ou recolhe a compra no Histórico: `mudar` redesenha; as linhas de baixo já se ajeitam sozinhas. */
function expandir(mudar) {
  const velho = calmo.matches ? null : document.querySelector('#historico .dentro'), r = velho?.getBoundingClientRect(), id = velho?.parentNode.dataset.id;
  const f = velho?.cloneNode(true);
  mudar();
  const novo = document.querySelector('#historico .dentro');
  if (calmo.matches) return;
  if (f && novo?.parentNode.dataset.id !== id) {
    f.classList.add('fantasma');
    f.inert = true;
    f.setAttribute('aria-hidden', 'true');
    Object.assign(f.style, { top: r.top + 'px', left: r.left + 'px', width: r.width + 'px' });
    document.body.append(f);
    const fim = () => f.remove();
    anima(f, { opacity: [1, 0], clipPath: ['inset(0 0 0 0)', 'inset(0 0 100% 0)'] }, 260).onfinish = fim;
    setTimeout(fim, 500);
  }
  if (novo && novo.parentNode.dataset.id !== id) {
    anima(novo, { clipPath: ['inset(0 0 100% 0)', 'inset(0 0 0 0)'] }, 420);
    [...novo.querySelectorAll('li,.lado')].slice(0, 14).forEach((n, vez) => surge(n, { y: -10, vez }));
  }
}
function trocarTela() {
  const c = cartao(), novas = [];
  tocada = null;
  for (const n of document.querySelectorAll('#titulo,#sem-listas,#minhas-listas .linha,#lista h2,#lista .item,#lista-vazia,#abrir-comparar,#produtos .item,#sem-produtos,#historico .compra,#sem-historico')) {
    if (!n.closest('.saindo') && naTela(n.getBoundingClientRect())) novas.push(n);
  }
  novas.forEach((n, vez) => surge(n, lado ? { x: lado * 56, vez } : { y: 28, vez }));
  lado = 0;
  /* O topo desce como um toldo se abrindo. */
  if (c && !calmo.matches) anima(c, { transform: ['translateY(-46px)', 'none'] }, 560, MOLA);
}
/* Uma bolinha da cor do corredor sai do item e cai em `alvo`, que dá um pulo. */
function levar(n, alvo) {
  if (calmo.matches || !alvo?.getClientRects().length || document.querySelectorAll('.pingo').length > 5) return;
  const a = n.getBoundingClientRect(), b = alvo.getBoundingClientRect(), x = a.left + a.width / 2, y = a.top + a.height / 2;
  const p = document.createElement('div'), i = document.createElement('i');
  p.className = 'pingo';
  p.style.cssText = `left:${x}px;top:${y}px`;
  i.style.background = getComputedStyle(n).borderTopColor;
  p.append(i);
  document.body.append(p);
  const dx = b.left + b.width / 2 - x, dy = b.top + b.height / 2 - y;
  anima(p, { transform: ['none', `translateX(${dx}px)`] }, 520, 'linear');
  const fim = () => { if (!p.isConnected) return; p.remove(); anima(alvo, { transform: ['scale(1.35) rotate(-8deg)', 'none'] }, 600, MOLA); };
  i.animate([{ transform: 'none', easing: 'cubic-bezier(.2,.7,.5,1)' }, { transform: `translateY(${Math.min(0, dy) - 46}px) scale(1.1)`, offset: 0.55, easing: 'cubic-bezier(.5,0,.8,.4)' }, { transform: `translateY(${dy}px) scale(.5)` }], { duration: 520 }).onfinish = fim;
  setTimeout(fim, 800);
}

/* A estimativa anda do valor que está à vista até o novo. */
const contas = new WeakMap();
function parar(c) { cancelAnimationFrame(c.quadro); clearTimeout(c.fim); }
function contar(n, alvo, escreve) {
  const c = contas.get(n), de = c?.visto;
  if (c) parar(c);
  const novo = { visto: alvo, quadro: 0, fim: 0 };
  contas.set(n, novo);
  if (de == null || de === alvo || calmo.matches || document.hidden) { escreve(alvo); return; }
  const t0 = performance.now(), passo = t => {
    const p = Math.min(1, Math.max(0, (t - t0) / 600));
    novo.visto = p < 1 ? Math.round(de + (alvo - de) * (1 - (1 - p) ** 4)) : alvo;
    escreve(novo.visto);
    if (p < 1) novo.quadro = requestAnimationFrame(passo);
  };
  novo.visto = de;
  escreve(de);
  novo.quadro = requestAnimationFrame(passo);
  /* Garantia: mesmo sem quadros de animação, o valor certo aparece. */
  novo.fim = setTimeout(() => { parar(novo); novo.visto = alvo; escreve(alvo); }, 680);
}
const esquecer = n => { const c = contas.get(n); if (c) { parar(c); contas.delete(n); } };

/* Puxar o cabeçalho do painel para baixo fecha. Com algo digitado ele resiste e volta: nada se perde. */
for (const d of document.querySelectorAll('dialog')) {
  const p = d.querySelector('.painel'), h = p.querySelector('header');
  let y0 = null, y = 0, ultimo = 0, t = 0, vel = 0;
  h.addEventListener('touchstart', e => {
    if (e.touches.length !== 1 || e.target.closest('button')) return;
    y0 = ultimo = e.touches[0].clientY; y = vel = 0; t = e.timeStamp;
  }, { passive: true });
  h.addEventListener('touchmove', e => {
    if (y0 === null) return;
    e.preventDefault();
    const agora = e.touches[0].clientY, bruto = Math.max(0, agora - y0);
    vel = (agora - ultimo) / Math.max(1, e.timeStamp - t); ultimo = agora; t = e.timeStamp;
    y = d.dataset.mexeu ? bruto * 0.2 : bruto;
    p.style.transform = `translateY(${y}px)`;
  }, { passive: false });
  const solta = e => {
    if (y0 === null) return;
    y0 = null;
    const fecha = e.type === 'touchend' && !d.dataset.mexeu && (y > 90 || (y > 20 && vel > 0.5));
    p.style.transform = '';
    if (!fecha) { if (y) anima(p, { transform: [`translateY(${y}px)`, 'none'] }, 260); return; }
    const altura = p.offsetHeight;
    d.close();
    if (!calmo.matches) anima(p, { transform: [`translateY(${y}px)`, `translateY(${altura}px)`] }, 240);
  };
  h.addEventListener('touchend', solta);
  h.addEventListener('touchcancel', solta);
}
/* Compra finalizada: as moedas caem dentro de um baú, que depois vai para a aba Histórico. */
function moedas(alvo) {
  if (calmo.matches || !alvo?.getClientRects().length) return;
  const b = document.createElement('img');
  b.className = 'bau';
  b.src = 'img-bau.webp';
  b.alt = '';
  document.body.append(b);
  const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height * 0.45, h = alvo.getBoundingClientRect();
  anima(b, { transform: ['translateY(60px) scale(.2)', 'none'], opacity: [0, 1] }, 520, MOLA);
  for (let k = 0; k < 14; k++) {
    const m = document.createElement('div'), i = document.createElement('i'), espera = 180 + k * 60, dx = (Math.random() - 0.5) * innerWidth * 0.7;
    m.className = 'moeda';
    m.style.left = x + 'px';
    m.style.top = y + 'px';
    m.append(i);
    document.body.append(m);
    anima(m, { transform: [`translateX(${dx}px)`, `translateX(${dx * 0.15}px)`] }, 620, 'ease-in', espera);
    /* Gira como moeda enquanto cai. */
    i.animate([{ transform: `translateY(${-y - 40}px) scaleX(1)`, opacity: 1, easing: 'cubic-bezier(.5,0,.9,.6)' }, { transform: `translateY(${-y * 0.3}px) scaleX(.2)`, offset: 0.65 }, { transform: 'translateY(0) scaleX(1)', opacity: 1 }], { duration: 620, delay: espera, fill: 'backwards' });
    setTimeout(() => { m.remove(); if (k % 3 === 0) anima(b, { transform: ['scale(1.07,.93)', 'none'] }, 300, MOLA); }, espera + 610);
  }
  setTimeout(() => {
    b.animate([{ transform: 'none' }, { transform: `translate(${h.left + h.width / 2 - x}px,${h.top + h.height / 2 - r.top - r.height / 2}px) scale(.1)`, opacity: 0.6 }], { duration: 420, easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'forwards' });
    setTimeout(() => { b.remove(); anima(alvo, { transform: ['scale(1.4)', 'none'] }, 600, MOLA); }, 420);
  }, 1850);
}
return { antes, depois, contar, esquecer, sair, expandir, moedas };
})();

/* ---------- guardar e abrir ---------- */
/* O claro é o padrão. Até a v5 o app era preto por padrão: quem vem de lá começa no claro e muda em Ajustes. */
const estadoNovo = () => ({ ...M.novoEstado(), cfg: { tema: 'claro' } });
let estado = estadoNovo();
const campo = $('novo');
const instalado = !/iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

function alerta(texto) { $('alerta').textContent = texto; $('alerta').hidden = !texto; }

/* Devolve true quando os dados vieram da chave antiga e ainda precisam ser gravados na nova. */
function abrir() {
  let bruto = null, migra = false;
  try {
    bruto = localStorage.getItem(CHAVE);
    if (bruto === null) { bruto = localStorage.getItem(ANTIGA); migra = bruto !== null; }
  } catch (e) {
    alerta('Este navegador não deixa guardar a lista. O que você escrever some ao fechar.');
    return false;
  }
  estado = estadoNovo();
  if (bruto === null) return false;
  try {
    const lido = JSON.parse(bruto);
    estado = M.normalizar(lido, hoje());
    if (!(lido.visual >= 6)) estado.cfg.tema = 'claro';
    return migra;
  } catch (e) {
    try {
      localStorage.setItem(RECUPERAR, bruto);
      alerta('Não consegui abrir os dados salvos. Guardei uma cópia deles, que você pode copiar em Ajustes.');
    } catch (e2) { alerta('Não consegui abrir os dados salvos.'); }
    return false;
  }
}

let salvou = true;
function salvar() {
  try {
    localStorage.setItem(CHAVE, JSON.stringify({ ...estado, visual: 6 }));
    if (!salvou) alerta('');
    salvou = true;
  } catch (e) {
    salvou = false;
    alerta('Não consegui salvar. Copie o backup em Ajustes antes de fechar.');
  }
}

/* Toda mudança feita pelo usuário passa por aqui. */
function mudar(novo, destaque) {
  avisar('');
  estado = novo;
  salvar();
  desenhar(destaque);
}

/* Desfazer volta o estado inteiro e a tela. Toda mudança e toda troca de tela retira o aviso anterior,
   então ele só pode desfazer a última ação, nunca algo feito depois. */
let relogioAviso;
const agora = () => ({ estado, tela, compra });
const desfazer = antes => { ({ tela, compra } = antes); mudar(antes.estado); };
function avisar(texto, antes) {
  clearTimeout(relogioAviso);
  $('aviso').replaceChildren();
  mostrarDesfazer(null);
  if (!texto) return;
  $('aviso').append(el('div', null, el('span', null, texto), antes && el('button', { type: 'button', onclick: () => desfazer(antes) }, 'Desfazer')));
  relogioAviso = setTimeout(() => avisar(''), antes ? 8000 : 3500);
}
/* Ao marcar itens em sequência, o Desfazer entra só no lugar da aba em que já se está: nada se mexe na tela. */
let antesDaMarca = null;
function mostrarDesfazer(antes) {
  antesDaMarca = antes;
  $('desfazer').hidden = !antes;
  $('desfazer').style.setProperty('--lugar', LUGAR[tela] + 1);
  $('aba-lista').hidden = !!antes && LUGAR[tela] === 0;
  $('aba-produtos').hidden = !!antes && tela === 'produtos';
}
$('desfazer').addEventListener('click', () => desfazer(antesDaMarca));
function mudarItem(novo, destaque) {
  const antes = agora();
  mudar(novo, destaque);
  if (raiz.classList.contains('com-teclado')) document.activeElement?.blur(); /* o teclado esconde as abas, e com elas o Desfazer */
  mostrarDesfazer(antes);
  relogioAviso = setTimeout(() => avisar(''), 5000);
}

/* ---------- telas ---------- */
/* inicio | lista | produtos | historico; `compra` é a que está aberta no Histórico. Com lista aberta (estado.atual), produtos ganha as caixas de marcar. */
let tela = 'inicio', compra = null;
const aberta = () => estado.atual == null ? null : M.minhasListas(estado).abertas.find(l => l.id === estado.atual) || null;
const LUGAR = { inicio: 0, lista: 0, produtos: 1, historico: 2 };
function ir(qual, idCompra = null) {
  avisar('');
  if (qual !== tela) Movimento.sair(Math.sign(LUGAR[qual] - LUGAR[tela]));
  tela = qual;
  compra = idCompra;
  $('busca').value = campo.value = '';
  document.activeElement?.blur();
  if (qual === 'inicio' && estado.atual != null) { estado = M.fecharLista(estado); salvar(); }
  desenhar();
  scrollTo(0, 0);
}
function abrirNaTela(novo) {
  estado = novo;
  salvar();
  ir('lista');
  ignorarToques();
}
/* A sessão acaba quando o app é fechado, mas resiste ao iPhone descarregar a página em segundo plano:
   é o que separa abrir do zero (Início) de voltar para o meio da compra. */
const SESSAO = 'mercado-tela';
const lugarAtual = () => ({ tela, compra, lista: estado.atual });
function guardarLugar() {
  try { sessionStorage.setItem(SESSAO, JSON.stringify(lugarAtual())); } catch (e) { /* só perde o lugar */ }
}
function retomar(lugar) {
  const existe = lugar?.lista != null && M.minhasListas(estado).abertas.some(l => l.id === lugar.lista);
  estado = existe ? M.abrirLista(estado, lugar.lista) : M.fecharLista(estado);
  compra = null;
  if (lugar?.tela === 'historico') { tela = 'historico'; compra = lugar.compra; }
  else if (existe) tela = lugar.tela === 'produtos' ? 'produtos' : 'lista';
  else tela = lugar?.tela === 'produtos' && lugar.lista == null ? 'produtos' : 'inicio';
}

$('voltar').addEventListener('click', () => ir('inicio'));
$('aba-lista').addEventListener('click', () => ir(aberta() ? 'lista' : 'inicio'));
$('aba-produtos').addEventListener('click', () => ir('produtos'));
$('aba-historico').addEventListener('click', () => ir('historico'));
$('ir-produtos').addEventListener('click', () => ir('produtos'));
$('nova-compra').addEventListener('click', () => abrirNaTela(M.novaLista(estado, { id: novoId(), data: hoje() })));

/* A data só interessa quando a compra ficou aberta de outro dia. */
const nomeAberta = l => l.nome || (!l.data || l.data === hoje() ? 'Continuar compra' : 'Compra de ' + dataCurta(l.data));
function desenharInicio() {
  const { abertas } = M.minhasListas(estado);
  $('sem-listas').hidden = abertas.length > 0;
  $('dica-instalar').hidden = instalado || abertas.length > 0 || estado.historico.length > 0;
  $('minhas-listas').replaceChildren(...(abertas.length ? [el('section', { class: 'abertas' }, el('h2', null, 'Em aberto'), el('ul', { class: 'grupo' }, ...abertas.map(l =>
    el('li', { class: 'linha', 'data-id': l.id }, el('button', { type: 'button', class: 'linha-lista', onclick: () => abrirNaTela(M.abrirLista(estado, l.id)) },
      figura('carrinho'),
      el('div', null, el('b', null, nomeAberta(l)), l.total > 0 && el('small', null, l.pegos ? l.pegos + ' de ' + plural(l.total, 'item', 'itens') : plural(l.total, 'item', 'itens'))),
      el('strong', null, l.estimado ? dinheiro(l.estimado) : ''), icone('seta'))))))] : []));
}

/* ---------- histórico ---------- */
function desenharHistorico() {
  const { feitas } = M.minhasListas(estado);
  $('sem-historico').hidden = feitas.length > 0;
  $('historico').replaceChildren(...feitas.map(({ id, data, total }) => {
    const aberto = id === compra;
    return el('li', { class: 'compra', 'data-id': id },
      el('button', { type: 'button', class: 'dia', 'aria-expanded': String(aberto), 'data-foco': 'c' + id, onclick: () => Movimento.expandir(() => { compra = aberto ? null : id; desenhar(); }) },
        el('span', null, dataCurta(data)), total ? el('strong', null, dinheiro(total)) : null, icone('seta')),
      aberto && compraAberta(estado.historico.find(c => c.id === id)));
  }));
}
function compraAberta(c) {
  const onde = [c.nome, c.mercado].filter(Boolean).join(', ');
  return el('div', { class: 'dentro' }, onde && el('p', null, onde),
    el('ul', { class: 'feita' }, ...c.itens.map(i => el('li', null, el('span', null, i.nome, mostraQtd(i) && el('span', { class: 'qtd' }, quantidade(i))), el('span', null, i.preco != null ? so(i.preco) : '')))),
    el('div', { class: 'lado' }, el('button', { type: 'button', class: 'largo', onclick: () => repetirCompra(c.id) }, 'Comprar de novo'),
      el('button', { type: 'button', class: 'apagar', onclick: () => excluirCompra(c.id) }, 'Apagar')));
}
function excluirCompra(id) {
  const antes = agora(), c = estado.historico.find(h => h.id === id);
  if (!c) return;
  gravarLixeira([{ quando: Date.now(), compra: c }, ...lixeira()]);
  Movimento.expandir(() => { if (compra === id) compra = null; mudar(M.apagarCompra(estado, id)); });
  avisar('Compra apagada', antes);
}
function excluirLista(id) {
  const antes = agora(), lixo = lixeira(), guardada = M.fecharLista(estado).listas.find(l => l.id === id);
  if (guardada?.itens.length) gravarLixeira([{ quando: Date.now(), lista: guardada }, ...lixo]);
  mudar(M.apagarLista(estado, id));
  avisar('Compra apagada', antes);
}
function repetirCompra(id) {
  const antes = agora();
  abrirNaTela(M.usarDeNovo(estado, id, { id: novoId(), data: hoje(), novoId }));
  avisar('Compra nova com os mesmos itens', antes);
}

/* ---------- compras e listas apagadas ---------- */
/* Cada uma fica 30 dias no aparelho, para voltar pela Lixeira depois que o Desfazer some. */
const LIXEIRA = 'mercado-lixeira', VALIDADE = 30 * 864e5;
/* Passa pela mesma conferência dos dados do app; o que não servir é ignorado. */
function lixeira() {
  try {
    return JSON.parse(localStorage.getItem(LIXEIRA)).filter(x => Date.now() - x.quando < VALIDADE).flatMap(({ quando, compra, lista }) => {
      const e = M.normalizar({ ...M.novoEstado(), historico: compra ? [compra] : [], listas: lista ? [lista] : [] }, hoje());
      const c = e.historico[0], l = e.listas[0];
      if (c && !estado.historico.some(h => h.id === c.id)) return [{ quando, compra: c }];
      if (l && !estado.listas.some(a => a.id === l.id)) return [{ quando, lista: l }];
      return [];
    });
  } catch (e) { return []; }
}
function gravarLixeira(x) { try { localStorage.setItem(LIXEIRA, JSON.stringify(x)); } catch (e) { /* resta o Desfazer */ } }
function desenharLixeira() {
  const velhos = apagados(), produtos = velhos ? Object.keys(velhos.catalogo).filter(k => !Object.hasOwn(estado.catalogo, k)).reverse() : [], x = lixeira();
  const linha = (nome, detalhe, voltar) => el('li', null, el('span', null, nome, detalhe && el('small', null, detalhe)), el('button', { type: 'button', 'aria-label': 'Trazer de volta ' + nome, onclick: e => {
    const li = e.target.closest('li');
    voltar();
    if (calmo.matches) return desenharLixeira();
    li.inert = true;
    li.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateX(-60px)' }], { duration: 200, easing: 'ease-in', fill: 'forwards' });
    setTimeout(desenharLixeira, 200);
  } }, 'Trazer de volta'));
  const vazia = !x.length && !produtos.length;
  $('x-arte').hidden = !vazia;
  $('x-estado').textContent = vazia ? 'Nada por aqui. O que você excluir fica guardado por 30 dias.' : 'Tudo fica guardado por 30 dias.';
  $('x-lista').replaceChildren(
    ...produtos.map(k => { const p = velhos.catalogo[k]; return linha(p.nome, p.corredor, () => mudar(M.devolverProdutos(estado, { catalogo: { [k]: p }, apelidos: Object.fromEntries(Object.entries(velhos.apelidos).filter(([, alvo]) => alvo === k)) }))); }),
    ...x.map(({ compra: c, lista: l }) => linha(nomeDe(c || l), c ? 'Compra' + (c.total ? ', ' + dinheiro(c.total) : '') : 'Compra em aberto, ' + plural(l.itens.length, 'item', 'itens'), () => {
      mudar(c ? M.devolverCompra(estado, c) : M.devolverLista(estado, l));
      gravarLixeira(lixeira());
    })));
}
$('abrir-lixeira').addEventListener('click', () => { desenharLixeira(); abrirPainel($('p-lixeira')); });

/* ---------- nome da lista ---------- */
function abrirNome() {
  const l = aberta();
  $('l-nome').value = l.nome || '';
  $('l-nome').placeholder = 'Compra';
  abrirPainel($('p-lista'));
  focar('l-nome');
}
$('f-lista').addEventListener('submit', e => {
  e.preventDefault();
  $('p-lista').close();
  mudar(M.renomearLista(estado, estado.atual, arruma($('l-nome').value)));
});
$('l-apagar').addEventListener('click', () => {
  const antes = agora();
  $('p-lista').close();
  const id = estado.atual, lixo = lixeira(), guardada = M.fecharLista(estado).listas.find(l => l.id === id);
  estado = M.apagarLista(estado, id);
  if (guardada?.itens.length) gravarLixeira([{ quando: Date.now(), lista: guardada }, ...lixo]);
  salvar();
  ir('inicio');
  avisar('Compra apagada', antes);
});

function linhaItem(i) {
  const previsto = i.preco == null ? M.estimar(estado, i) : null;
  const falta = i.pego && i.preco == null && previsto == null;
  return el('li', { class: 'item' + (i.pego ? ' pego' : ''), 'data-id': i.id },
    el('button', { type: 'button', class: 'marca', role: 'checkbox', 'aria-checked': String(i.pego), 'data-foco': 'm' + i.id, onclick: () => { vibrar(); mudarItem(M.alternar(estado, i.id)); } },
      el('span', { class: 'caixa' }, el('span', { class: 'visto' }, icone('ok'))),
      el('span', null, el('span', { class: 'nome' }, i.nome), mostraQtd(i) && el('span', { class: 'qtd' }, quantidade(i)))),
    el('button', { type: 'button', class: 'preco' + (falta ? ' falta' : previsto != null ? ' previsto' : ''), 'data-foco': 'p' + i.id, onclick: () => abrirEdicao(i.id),
      'aria-label': (falta ? 'Pôr preço em ' : 'Editar ') + i.nome + (i.preco != null ? ', ' + dinheiro(i.preco) : previsto != null ? ', cerca de ' + dinheiro(previsto) : '') },
      i.preco != null ? so(i.preco) : previsto != null ? so(previsto) : falta ? 'Pôr preço' : icone('lapis')));
}

function marcar(p) {
  const novo = M.marcarProduto(estado, p.chave, novoId);
  if (novo === estado) avisar(p.nome + ' já está no carrinho'); else mudarItem(novo);
}
function linhaProduto(p) {
  return el('li', { class: 'item', 'data-id': p.chave, 'data-corredor': p.corredor },
    estado.atual == null ? el('button', { type: 'button', class: 'marca so-nome', tabindex: '-1', 'aria-hidden': 'true', onclick: () => abrirProduto(p.chave) }, selo(p.corredor), el('span', { class: 'nome' }, p.nome)) :
    el('button', { type: 'button', class: 'marca', role: 'checkbox', 'aria-checked': String(p.naLista), 'data-foco': 'm' + p.chave, onclick: () => { vibrar(); marcar(p); } },
      el('span', { class: 'caixa' }, el('span', { class: 'visto' }, icone('ok'))),
      el('span', { class: 'nome' }, p.nome)),
    el('button', { type: 'button', class: 'preco', 'data-foco': 'p' + p.chave, onclick: () => abrirProduto(p.chave),
      'aria-label': 'Editar ' + p.nome + (p.ultimoPreco != null ? ', ' + dinheiro(p.ultimoPreco) + ' ' + POR[p.un] : '') },
      ...(p.ultimoPreco != null ? [so(p.ultimoPreco), p.un !== 'un' && el('small', null, POR[p.un])] : [icone('lapis')])));
}

/* Valor dos itens já pegos: preço posto no item ou, sem ele, o da última compra. */
function carrinho() {
  const r = { soma: 0, previstos: 0, sem: 0 };
  for (const i of estado.itens) if (i.pego) {
    const v = M.estimar(estado, i);
    if (v == null) r.sem++; else { r.soma += v; if (i.preco == null) r.previstos++; }
  }
  return r;
}

function vestirTema() {
  const d = document.documentElement;
  d.dataset.tema = estado.cfg.tema;
  d.dataset.cor = estado.cfg.cor || 'ameixa';
  const barra = getComputedStyle(d).getPropertyValue('--c1').trim();
  document.querySelectorAll('meta[name=theme-color]').forEach(m => { m.content = barra; });
}
$('cor').addEventListener('change', e => mudar({ ...estado, cfg: { ...estado.cfg, cor: e.target.value } }));
$('tema').addEventListener('change', e => mudar({ ...estado, cfg: { ...estado.cfg, tema: e.target.value } }));

function desenhar(destaque) {
  const foto = Movimento.antes();
  vestirTema();
  const l = aberta(), noHistorico = tela === 'historico';
  if (tela === 'lista' && !l) tela = 'inicio';
  guardarLugar();
  const tem = Object.keys(estado.catalogo).length > 0, naLista = tela === 'lista', inicio = tela === 'inicio', emProdutos = tela === 'produtos', r = M.resumo(estado);
  const foco = document.activeElement?.dataset.foco;

  $('titulo').replaceChildren(naLista ? el('button', { type: 'button', class: 'titulo', 'aria-label': (l.nome || 'Compra') + ', mudar nome', onclick: abrirNome }, l.nome || 'Compra')
    : inicio ? 'Vamos às compras' : noHistorico ? 'Histórico' : 'Meus produtos');
  $('voltar').hidden = !naLista;
  $('nota-topo').hidden = !emProdutos || !tem;
  $('abrir-lixeira').hidden = !emProdutos && !noHistorico;
  $('tela-inicio').hidden = $('nova-compra').hidden = !inicio;
  $('tela-lista').hidden = !naLista;
  $('tela-historico').hidden = !noHistorico;
  $('tela-produtos').hidden = !emProdutos || !tem;
  $('sem-produtos').hidden = tem || !(emProdutos || (naLista && !r.total));
  $('adicionar').hidden = !naLista;
  $('buscar').hidden = !emProdutos || !tem;
  for (const [id, n] of [['lista', 0], ['produtos', 1], ['historico', 2]]) $('aba-' + id).setAttribute('aria-current', LUGAR[tela] === n ? 'page' : 'false');
  $('guia').style.setProperty('--aba', LUGAR[tela]);
  if (inicio) desenharInicio();
  if (noHistorico) desenharHistorico();

  $('lista').replaceChildren(...(naLista ? M.porCorredor(estado) : []).map(g => el('section', { class: 'corredor', 'data-corredor': g.corredor },
    el('h2', null, selo(g.corredor), g.corredor), el('ul', { class: 'grupo' }, ...g.itens.map(linhaItem)))));
  $('abrir-comparar').hidden = comPrecoNaLista().length < 2;
  $('lista-vazia').hidden = !tem || r.total > 0;
  $('carrinho').hidden = r.total === 0;
  $('folha').classList.toggle('com-total', naLista && r.total > 0);
  $('trilho').style.setProperty('--p', r.total ? r.pegos / r.total : 0);
  $('abrir-finalizar').hidden = r.pegos === 0;
  if (naLista && r.semEstimativa < r.total) Movimento.contar($('valor'), r.estimado, c => valorGrande($('valor'), c));
  else { Movimento.esquecer($('valor')); $('valor').className = 'longo'; $('valor').textContent = 'Sem valores'; }
  $('sem-preco').textContent = r.semEstimativa ? plural(r.semEstimativa, 'item', 'itens') + ' sem preço' : '';
  $('contagem').textContent = r.pegos + ' de ' + r.total;

  if (emProdutos || !tem) desenharApagados();
  if (emProdutos) desenharProdutos();
  desenharFichas();

  const nos = [...document.querySelectorAll('.item')];
  if (foco) nos.flatMap(n => [...n.children]).find(b => b.dataset.foco === foco)?.focus({ preventScroll: true });
  if (destaque?.size) {
    const alvos = nos.filter(n => destaque.has(n.dataset.id));
    alvos.forEach(n => n.classList.add('novo'));
    alvos[0]?.scrollIntoView({ block: 'nearest' });
  }
  Movimento.depois(foto, tela + '|' + (l?.id ?? ''));
}

function desenharProdutos() {
  const k = M.chave($('busca').value), achados = M.produtos(estado).filter(p => p.chave.includes(k));
  const texto = arruma($('busca').value);
  /* Durante a busca, "todos" poderia parecer só os encontrados. */
  $('dica-excluir').hidden = !!texto || !achados.length || aprendido();
  $('apagar-todos').hidden = !!texto || achados.length < 2;
  $('produtos').replaceChildren(...(achados.length ? [el('ul', { class: 'grupo' }, ...achados.map(linhaProduto))]
    : texto ? [el('p', { class: 'nada' }, 'Nenhum produto com “' + texto + '”.'),
      el('button', { type: 'button', class: 'principal largo', onclick: () => abrirProduto(null, texto) }, 'Criar esse produto')] : []));
}
$('busca').addEventListener('input', () => { desenharProdutos(); scrollTo(0, 0); });
$('buscar').addEventListener('submit', e => { e.preventDefault(); $('busca').blur(); });

/* ---------- pôr na lista escrevendo ---------- */
/* Separa o que já foi escrito do trecho que ainda está sendo digitado. */
function digitando() {
  const m = /^(.*(?:,\s|[;\n]))?(.*)$/s.exec(campo.value);
  return { antes: m[1] || '', atual: m[2].trim() };
}
function desenharFichas() {
  $('por').hidden = !campo.value.trim();
  const { atual } = digitando(), lido = atual ? M.interpretar(atual) : null, k = lido ? M.chave(lido.nome) : '';
  const s = tela === 'lista' && k
    ? M.sugestoes(estado, 500).filter(x => (' ' + M.chave(x.nome)).includes(' ' + k)).slice(0, 8) : [];
  $('fichas').hidden = !s.length;
  $('fichas').replaceChildren(...s.map(x => el('button', { type: 'button', 'aria-label': 'Pôr ' + x.nome + ' na lista', onclick: () => {
    /* Marca o produto em vez de reler o nome, que pode ter número. */
    const ids = new Set(estado.itens.map(i => i.id));
    let novo = M.marcarProduto(estado, M.chave(x.nome), novoId);
    const item = novo.itens.find(i => !ids.has(i.id));
    if (item && mostraQtd(lido)) novo = M.editar(novo, item.id, { qtd: lido.qtd, un: lido.un });
    campo.value = digitando().antes;
    mudar(novo, new Set([item?.id]));
  } }, x.nome)));
}
/* Tocar em sugestão ou em Pôr na lista não pode fechar o teclado. */
for (const id of ['fichas', 'adicionar']) $(id).addEventListener('mousedown', e => { if (e.target.closest('button')) e.preventDefault(); });
campo.addEventListener('input', () => { desenharFichas(); $('fichas').scrollLeft = 0; });
/* O campo de uma linha jogaria fora as quebras de uma lista colada. */
campo.addEventListener('paste', e => {
  const t = e.clipboardData?.getData('text') || '';
  if (!/[\r\n]/.test(t.trim())) return;
  e.preventDefault();
  campo.setRangeText(t.split(/[\r\n]+/).map(x => x.trim()).filter(Boolean).join('; '), campo.selectionStart, campo.selectionEnd, 'end');
  desenharFichas();
});
$('adicionar').addEventListener('submit', e => {
  e.preventDefault();
  campo.focus();
  if (!campo.value.trim()) return;
  const antes = new Map(estado.itens.map(i => [i.id, i.qtd])), novo = M.adicionar(estado, campo.value, novoId);
  const mudou = new Set(novo.itens.filter(i => antes.get(i.id) !== i.qtd).map(i => i.id));
  if (!mudou.size) { avisar('Não entendi. Escreva o nome do produto, como “leite 2”.'); return; }
  campo.value = '';
  mudar(novo, mudou);
});

/* ---------- painéis ---------- */
let rolagem = 0;
const focar = id => $(id).focus({ preventScroll: true });
function abrirPainel(d) { avisar(''); rolagem = scrollY; $('folha').style.setProperty('--meio', scrollY + innerHeight / 2 + 'px'); d.showModal(); d.querySelectorAll('.miolo').forEach(m => { m.scrollTop = 0; }); }
for (const d of document.querySelectorAll('dialog')) {
  d.querySelector('[data-fechar]').addEventListener('click', () => d.close());
  /* Tocar fora fecha, menos quando isso jogaria fora algo digitado. */
  d.addEventListener('click', e => { if (e.target === d && !d.dataset.mexeu) d.close(); });
  d.addEventListener('input', () => { d.dataset.mexeu = '1'; });
  d.addEventListener('close', () => { delete d.dataset.mexeu; });
}

/* ---------- criar e editar produto ---------- */
let produto = null, corredorEscolhido = false;
/* A lógica guarda produto em kg ou L, nunca em g ou ml: preço por grama não cabe em centavos. */
$('d-un').append(...opcoes(M.UNIDADES.filter(u => u !== 'g' && u !== 'ml')));
$('d-corredor').append(...opcoes(M.CORREDORES));
const rotuloValor = () => { $('d-rotulo').textContent = 'Valor d' + POR[$('d-un').value]; };
$('d-un').addEventListener('change', rotuloValor);
$('d-corredor').addEventListener('change', () => { corredorEscolhido = true; });
$('d-nome').addEventListener('input', () => {
  $('d-feito').textContent = $('d-erro').textContent = '';
  if (!produto && !corredorEscolhido) $('d-corredor').value = M.adivinharCorredor($('d-nome').value);
});

function abrirProduto(chave, nome = '') {
  produto = chave == null ? null : M.produtos(estado).find(p => p.chave === chave);
  $('t-produto').textContent = produto ? 'Editar produto' : 'Novo produto';
  $('d-lista').checked = true;
  $('d-outro').hidden = !!produto;
  $('d-linha-lista').hidden = !!produto || estado.atual == null;
  $('d-mais').open = false;
  $('d-apagar').hidden = !produto;
  $('d-feito').textContent = '';
  const precos = produto ? M.compararProduto(estado, chave) : [];
  $('d-mercados').hidden = !precos.length;
  $('d-mercados').querySelector('ul').replaceChildren(...precos.map(x => el('li', null, el('span', null, x.nome), el('strong', null, dinheiro(x.preco) + ' ' + POR[produto.un]), el('small', null, dataCurta(x.data)))));
  preencherProduto(produto || { nome, un: 'un', corredor: M.adivinharCorredor(nome), ultimoPreco: null });
  abrirPainel($('p-produto'));
  if (!produto) focar('d-nome'); else focar('d-preco');
}
function preencherProduto(p) {
  corredorEscolhido = false;
  $('d-nome').value = p.nome;
  $('d-preco').value = campoPreco(p.ultimoPreco);
  $('d-un').value = p.un;
  $('d-corredor').value = p.corredor;
  $('d-erro').textContent = '';
  rotuloValor();
}
/* Devolve true se salvou. */
function salvarProduto() {
  const erro = (texto, id) => { $('d-feito').textContent = ''; $('d-erro').textContent = texto; focar(id); return false; };
  const nome = arruma($('d-nome').value), k = M.chave(nome), texto = $('d-preco').value;
  const mesmoTexto = produto && texto === campoPreco(produto.ultimoPreco), preco = mesmoTexto ? produto.ultimoPreco : precoDe(texto);
  if (!k) return erro('Escreva o nome do produto.', 'd-nome');
  if (k !== produto?.chave && Object.hasOwn(estado.catalogo, k)) return erro('Você já tem “' + estado.catalogo[k].nome + '” nos seus produtos.', 'd-nome');
  if (preco === undefined) return erro('Não entendi o valor. Escreva como 4,50.', 'd-preco');
  const dados = { nome, corredor: $('d-corredor').value, un: $('d-un').value };
  if (produto) {
    /* Sem mexer no valor nem na unidade, a data do preço continua a antiga. */
    const valor = mesmoTexto && dados.un === produto.un ? {} : { preco, data: hoje() };
    mudar(M.editarProduto(estado, produto.chave, { ...dados, ...valor }), new Set([k]));
    return true;
  }
  let novo = M.criarProduto(estado, { ...dados, preco, data: hoje() });
  if (estado.atual != null && $('d-lista').checked && !M.produtos(novo).find(p => p.chave === k)?.naLista) novo = M.marcarProduto(novo, k, novoId);
  mudar(novo, new Set([k]));
  return true;
}
$('f-produto').addEventListener('submit', e => { e.preventDefault(); if (salvarProduto()) $('p-produto').close(); });
$('d-outro').addEventListener('mousedown', e => e.preventDefault());
$('d-outro').addEventListener('click', () => {
  const nome = arruma($('d-nome').value);
  if (!salvarProduto()) return;
  preencherProduto({ nome: '', un: 'un', corredor: 'Outros', ultimoPreco: null });
  $('d-feito').textContent = nome + ' foi guardado. Pode criar o próximo.';
  delete $('p-produto').dataset.mexeu;
  focar('d-nome');
});
$('d-apagar').addEventListener('click', () => {
  const { chave } = produto;
  $('p-produto').close();
  excluirProduto(chave);
});
function excluirProduto(k) {
  const antes = agora(), p = estado.catalogo[k];
  if (!p) return;
  if (!guardarApagados([k])) { avisar('Não consegui guardar a cópia na Lixeira. Nada foi excluído.'); return; }
  mudar(M.removerProduto(estado, k));
  avisar(p.nome + ' foi para a Lixeira', antes);
}
/* A dica some depois do primeiro produto excluído arrastando. */
const DICA = 'mercado-dica-excluir';
const aprendido = () => { try { return !!localStorage.getItem(DICA); } catch (e) { return false; } };
function aprendeu() { try { localStorage.setItem(DICA, '1'); } catch (e) { /* a dica continua */ } }
/* ---------- apagar todos os produtos ---------- */
/* Além do Desfazer, que some logo, uma cópia fica no aparelho por 30 dias. */
const APAGADOS = 'mercado-apagados';
function apagados() {
  try {
    const x = JSON.parse(localStorage.getItem(APAGADOS)), e = x && M.normalizar(x.estado, hoje());
    if (!e) return null;
    const catalogo = Object.fromEntries(Object.entries(e.catalogo).filter(([k]) => Date.now() - (x.vezes?.[k] ?? x.quando) < VALIDADE));
    return Object.keys(catalogo).length ? { ...e, catalogo, vezes: x.vezes || {}, quando: x.quando } : null;
  } catch (e) { return null; }
}
/* Soma estes produtos aos que já estavam lá, sem perder nenhum; o mais novo fica por último. */
function guardarApagados(chaves) {
  const velhos = apagados(), quando = Date.now(), vezes = {}, vao = new Set(chaves);
  const so = { ...M.novoEstado(), mercados: { ...velhos?.mercados, ...estado.mercados },
    catalogo: Object.fromEntries(chaves.map(k => [k, estado.catalogo[k]])), apelidos: Object.fromEntries(Object.entries(estado.apelidos).filter(([, alvo]) => vao.has(alvo))) };
  const junto = velhos ? M.devolverProdutos(so, velhos) : so;
  const catalogo = Object.fromEntries([...Object.keys(junto.catalogo).filter(k => !vao.has(k)), ...chaves].map(k => [k, junto.catalogo[k]]));
  for (const k of Object.keys(catalogo)) vezes[k] = vao.has(k) ? quando : velhos.vezes[k] ?? velhos.quando;
  try { localStorage.setItem(APAGADOS, JSON.stringify({ quando, vezes, estado: { ...junto, catalogo } })); return true; } catch (e) { return false; }
}
function esquecerApagados() { try { localStorage.removeItem(APAGADOS); } catch (e) { /* vence sozinha */ } }
function desenharApagados() {
  const antes = apagados(), n = antes ? Object.keys(antes.catalogo).filter(k => !Object.hasOwn(estado.catalogo, k)).length : 0;
  if (!n) esquecerApagados();
  for (const b of document.querySelectorAll('.devolver')) {
    b.hidden = b.closest('#p-lixeira') ? n < 2 : !n;
    b.textContent = n === 1 ? 'Trazer de volta o produto apagado' : 'Trazer de volta os ' + n + ' produtos';
  }
}
$('apagar-todos').addEventListener('click', () => {
  $('t-apagar').textContent = 'Apagar os ' + Object.keys(estado.catalogo).length + ' produtos?';
  $('a-erro').textContent = '';
  abrirPainel($('p-apagar'));
  ignorarToques();
});
$('a-nao').addEventListener('click', () => $('p-apagar').close());
$('a-sim').addEventListener('click', () => {
  const antes = agora(), n = Object.keys(estado.catalogo).length;
  if (!guardarApagados(Object.keys(estado.catalogo))) {
    $('a-erro').textContent = 'Não consegui guardar a cópia para trazer de volta. Nada foi apagado.';
    return;
  }
  $('p-apagar').close();
  mudar(M.apagarProdutos(estado));
  scrollTo(0, 0);
  avisar(plural(n, 'produto apagado', 'produtos apagados'), antes);
});
for (const b of document.querySelectorAll('.devolver')) b.addEventListener('click', () => {
  const velhos = apagados();
  if ($('p-lixeira').open) $('p-lixeira').close();
  if (!velhos) return desenhar();
  mudar(M.devolverProdutos(estado, velhos));
  scrollTo(0, 0);
  avisar('Produtos de volta');
});
for (const b of document.querySelectorAll('[data-criar]')) b.addEventListener('click', () => abrirProduto(null));

/* ---------- editar item da lista ---------- */
let editando = null;
$('e-un').append(...opcoes(M.UNIDADES));
$('e-corredor').append(...opcoes(M.CORREDORES));

function abrirEdicao(id) {
  const i = estado.itens.find(x => x.id === id);
  if (!i) return;
  editando = i;
  const previsto = M.estimar(estado, { ...i, preco: null });
  $('e-preco').value = campoPreco(i.preco);
  $('e-preco').placeholder = campoPreco(previsto) || '0,00';
  $('e-nome').value = i.nome;
  $('e-qtd').value = numero(i.qtd);
  $('e-un').value = i.un;
  $('e-corredor').value = i.corredor;
  $('e-erro').textContent = '';
  $('e-preco-dica').textContent = mostraQtd(i) ? 'O valor de tudo, não de cada um.' : '';
  abrirPainel($('p-editar'));
  focar('e-preco');
}
for (const b of document.querySelectorAll('[data-passo]')) b.addEventListener('click', () => {
  const un = $('e-un').value, passo = un === 'g' || un === 'ml' ? 100 : un === 'kg' || un === 'L' ? 0.5 : 1;
  const n = +(lerQtd($('e-qtd').value) + passo * b.dataset.passo).toFixed(3);
  if (n > 0) { $('e-qtd').value = numero(n); $('p-editar').dataset.mexeu = '1'; }
});
$('f-editar').addEventListener('submit', e => {
  e.preventDefault();
  const erro = (texto, id) => { $('e-erro').textContent = texto; focar(id); };
  const nome = arruma($('e-nome').value), qtd = lerQtd($('e-qtd').value), preco = precoDe($('e-preco').value);
  if (preco === undefined) return erro('Não entendi o preço. Escreva como 4,50.', 'e-preco');
  if (!M.chave(nome)) return erro('Escreva o nome do item.', 'e-nome');
  if (!(qtd > 0)) return erro('A quantidade precisa ser maior que zero.', 'e-qtd');
  const novo = { nome, qtd, un: $('e-un').value, corredor: $('e-corredor').value, preco };
  /* Só o que mudou: mexer no preço não deve fixar o corredor no produto. */
  const mudancas = Object.fromEntries(Object.entries(novo).filter(([k, v]) => v !== editando[k]));
  $('p-editar').close();
  if (Object.keys(mudancas).length) mudar(M.editar(estado, editando.id, mudancas), new Set([editando.id]));
});
$('e-apagar').addEventListener('click', () => {
  $('p-editar').close();
  mudarItem(M.remover(estado, editando.id));
});

/* ---------- mercados ---------- */
/* Os já usados entram com um toque, para o mesmo mercado não ganhar dois nomes. */
function prepararMercado(id, valor) {
  $(id).value = valor;
  $(id + '-usados').replaceChildren(...M.mercados(estado).map(m => el('button', { type: 'button', onclick: () => {
    $(id).value = m.nome;
    $(id).dispatchEvent(new Event('input', { bubbles: true }));
  } }, m.nome)));
}
const emLista = nomes => nomes.length < 2 ? nomes.join('') : nomes.slice(0, -1).join(', ') + ' e ' + nomes.at(-1);
const comPrecoNaLista = () => M.compararLista(estado).filter(m => m.comPreco);

/* Só vale dizer qual é mais barato somando os MESMOS itens. Entre os grupos de mercados possíveis,
   fica o que junta mais itens em comum com mais mercados. */
function mesmaCesta(lista) {
  const top = lista.slice(0, 8);
  let melhor = null;
  for (let g = 3; g < 1 << top.length; g++) {
    const grupo = top.filter((_, i) => g & 1 << i);
    if (grupo.length < 2) continue;
    const ids = grupo.map(m => new Set(m.itens.map(i => i.id))).reduce((a, b) => new Set([...a].filter(x => b.has(x))));
    const pontos = ids.size * (grupo.length - 1);
    if (pontos > (melhor?.pontos || 0)) melhor = { pontos, ids, grupo };
  }
  if (!melhor) return null;
  const somas = melhor.grupo.map(m => ({ nome: m.nome, soma: m.itens.reduce((s, i) => s + (melhor.ids.has(i.id) ? i.preco : 0), 0) })).sort((a, b) => a.soma - b.soma);
  return { n: melhor.ids.size, somas };
}
$('abrir-comparar').addEventListener('click', () => {
  const c = mesmaCesta(comPrecoNaLista()), partes = [];
  if (c) {
    const menor = c.somas[0].soma, baratos = c.somas.filter(m => m.soma === menor);
    partes.push(el('h3', null, baratos.length === c.somas.length ? 'Dá o mesmo valor' : 'Mais barato: ' + emLista(baratos.map(m => m.nome))),
      el('p', { class: 'ajuda' }, (c.n === 1 ? 'Comparando o único item' : 'Comparando os mesmos ' + c.n + ' itens') + ' com preço em ' + emLista(c.somas.map(m => m.nome)) + '.'),
      el('ul', { class: 'precos' }, ...c.somas.map(m => el('li', { class: m.soma === menor && baratos.length < c.somas.length && 'melhor' }, el('span', null, m.nome), el('strong', null, dinheiro(m.soma))))));
  } else partes.push(el('p', { class: 'ajuda' }, 'Ainda não dá para dizer qual é mais barato: nenhum item da lista tem preço em dois mercados.'));
  $('comparacao').replaceChildren(...partes);
  abrirPainel($('p-comparar'));
});

function desenharMercados(aviso = '') {
  const lista = M.mercados(estado);
  $('m-bloco').hidden = !lista.length && !aviso;
  $('m-estado').textContent = aviso;
  $('m-lista').replaceChildren(...lista.map(m => {
    const nome = el('input', { type: 'text', 'aria-label': 'Nome do mercado', autocomplete: 'off', onkeydown: e => { if (e.key === 'Enter') nome.blur(); } });
    nome.value = m.nome;
    nome.addEventListener('change', () => {
      const texto = arruma(nome.value);
      if (!M.chave(texto) || texto === m.nome) { nome.value = m.nome; return; }
      try { mudar(M.renomearMercado(estado, m.chave, texto)); } catch (e) {
        nome.value = m.nome;
        $('m-estado').textContent = 'Você já tem um mercado chamado ' + texto + '.';
        return;
      }
      if (M.chave(revisao?.mercado || '') === m.chave) revisao.mercado = texto;
      desenharMercados('Nome trocado.');
    });
    const apagar = el('button', { type: 'button', 'aria-label': 'Apagar ' + m.nome, onclick: () => {
      if (!apagar.dataset.certeza) {
        apagar.dataset.certeza = '1';
        apagar.textContent = 'Confirmar';
        apagar.setAttribute('aria-label', 'Confirmar: apagar ' + m.nome);
        $('m-estado').textContent = 'Os preços guardados de ' + m.nome + ' serão apagados. As compras continuam no histórico.';
        return;
      }
      mudar(M.removerMercado(estado, m.chave));
      desenharMercados(m.nome + ' foi apagado.');
    } }, 'Apagar');
    return el('div', { class: 'mercado-linha' }, nome, apagar);
  }));
}

/* ---------- finalizar ---------- */
$('abrir-finalizar').addEventListener('click', () => {
  const r = M.resumo(estado), c = carrinho(), sobra = r.total - r.pegos;
  $('f-total').value = c.soma ? campoPreco(c.soma) : '';
  $('f-erro').textContent = '';
  $('f-resumo').textContent = [(c.previstos || c.sem) && 'Confira o total na nota.',
    sobra && (sobra === 1 ? 'O que falta continua na lista.' : 'Os ' + sobra + ' que faltam continuam na lista.')].filter(Boolean).join(' ');
  prepararMercado('f-mercado', '');
  abrirPainel($('p-finalizar'));
});
$('f-finalizar').addEventListener('submit', e => {
  e.preventDefault();
  const total = precoDe($('f-total').value);
  if (total === undefined) { $('f-erro').textContent = 'Não entendi o total. Escreva como 123,45.'; focar('f-total'); return; }
  const antes = agora();
  $('p-finalizar').close();
  mudar(M.finalizar(estado, { data: hoje(), total: total ?? 0, mercado: arruma($('f-mercado').value), id: novoId() }));
  avisar(total ? 'Compra de ' + dinheiro(total) + ' guardada' : 'Compra guardada', antes);
  scrollTo(0, 0);
  Movimento.moedas(document.querySelector('#aba-historico svg'));
  vibrar();
});

/* ---------- nota fiscal ---------- */
/* Fechar o painel no meio da revisão não perde nada: ao abrir de novo ela continua ali. */
let revisao = null, leitura = 0;
function etapaNota(qual) {
  for (const x of ['escolher', 'lendo', 'revisar']) $('n-' + x).hidden = x !== qual;
  $('n-pe').hidden = qual !== 'revisar';
  $('t-nota').textContent = qual === 'revisar' ? 'Conferir a nota' : 'Nota fiscal';
}
for (const b of document.querySelectorAll('.abre-nota')) b.addEventListener('click', () => {
  $('n-erro').textContent = '';
  if (revisao) mostrarRevisao(); else etapaNota('escolher');
  abrirPainel($('p-nota'));
});
function pararLeitura() { leitura++; globalThis.NotaFoto?.cancelar(); }
$('p-nota').addEventListener('close', () => { if (!$('n-lendo').hidden) pararLeitura(); });
$('n-cancelar').addEventListener('click', () => { pararLeitura(); etapaNota('escolher'); });
$('n-foto').addEventListener('click', () => $('n-arquivo').click());
$('n-arquivo').addEventListener('change', async () => {
  const foto = $('n-arquivo').files[0];
  $('n-arquivo').value = '';
  if (!foto) return;
  const vez = ++leitura;
  $('n-erro').textContent = '';
  $('n-progresso').value = 0;
  $('n-etapa').textContent = 'Lendo a nota';
  etapaNota('lendo');
  try {
    if (!globalThis.NotaFoto) throw new Error('O leitor de fotos não carregou. Feche e abra o aplicativo, ou cole o texto.');
    /* Se a conta não fechar, a foto é lida de novo em outros tamanhos e as leituras se corrigem. */
    const textos = await NotaFoto.ler(foto, p => { if (vez === leitura) $('n-progresso').value = Math.round(p * 100); }, lidos => {
      if (M.interpretarLeituras(lidos).fechou) return true;
      if (vez === leitura) $('n-etapa').textContent = 'Conferindo os valores';
      return false;
    });
    if (vez !== leitura) return;
    $('n-texto').value = textos[0];
    lerNota(textos, 'Li a foto, mas não achei nenhum produto com valor. O texto lido está abaixo: corrija e toque em Ler o texto, ou tente outra foto.');
  } catch (e) {
    if (vez !== leitura) return;
    etapaNota('escolher');
    if (e?.name !== 'AbortError') $('n-erro').textContent = (e?.codigo || !globalThis.NotaFoto) ? e.message : 'Não consegui ler a foto. Tente outra ou cole o texto.';
  }
});
$('n-ler').addEventListener('click', () => {
  $('n-erro').textContent = '';
  if (!$('n-texto').value.trim()) { $('n-erro').textContent = 'Cole o texto da nota primeiro.'; $('n-escolher').scrollTop = 0; return; }
  lerNota([$('n-texto').value], 'Não achei nenhum produto com valor nesse texto. Confira se copiou a parte dos itens.');
});
function lerNota(textos, semNada) {
  const lido = M.interpretarLeituras(textos), linhas = M.casarNota(estado, lido.linhas);
  if (!linhas.length) { etapaNota('escolher'); $('n-erro').textContent = semNada; $('n-escolher').scrollTop = 0; return; }
  /* O cabeçalho não é usado nem guardado: pode ter nome de pessoa. */
  revisao = { data: lido.data && lido.data <= hoje() ? lido.data : hoje(), totalNota: lido.total, mercado: textos.map(t => M.acharMercado(estado, t)).find(Boolean) || '', linhas: linhas.map(l => {
    const p = l.chaveProduto != null && Object.hasOwn(estado.catalogo, l.chaveProduto) ? estado.catalogo[l.chaveProduto] : null;
    return { ...l, nomeNota: l.nomeNota ?? l.nome, nome: p ? p.nome : l.nome, dentro: true, incerta: !!l.duvida };
  }).sort((a, b) => !!b.duvida - !!a.duvida) };
  $('n-compra').checked = false;
  $('n-data').value = revisao.data;
  mostrarRevisao();
  $('n-revisar').scrollTop = 0;
}
function importar(linhas, registrarCompra) {
  return M.importarNota(estado, linhas.map(l => ({ nomeNota: l.nomeNota || l.nome, nome: l.nome, qtd: l.qtd, un: l.un, precoUn: l.precoUn, total: l.total })),
    { data: revisao.data, mercado: revisao.mercado, id: novoId(), registrarCompra });
}
/* Compara com o preço guardado, usando a própria lógica para saber como ele vai ficar.
   `mudou` diz se merece aparecer sem precisar abrir Ajustar. */
function comparaPreco(l) {
  const k = M.chave(l.nome), diz = p => dinheiro(p.ultimoPreco) + ' ' + POR[p.un];
  if (!k || !(l.qtd > 0) || l.total == null) return { texto: '' };
  const era = Object.hasOwn(estado.catalogo, k) ? estado.catalogo[k] : null, fica = importar([l], false).catalogo[k];
  if (fica?.ultimoPreco == null) return { texto: '' };
  if (era?.ultimoPreco == null) return { texto: 'Preço: ' + diz(fica) };
  if (era.precoData && revisao.data < era.precoData) return { mudou: true, texto: 'Nota mais antiga: continua ' + diz(era) };
  if (era.ultimoPreco === fica.ultimoPreco && era.un === fica.un) return { texto: 'Mesmo preço de antes: ' + diz(era) };
  return { mudou: true, texto: 'Era ' + (era.un === fica.un ? dinheiro(era.ultimoPreco) : diz(era)) + ', agora ' + diz(fica) };
}
function mostrarRevisao() {
  etapaNota('revisar');
  $('n-erro-revisao').textContent = '';
  $('n-data').max = hoje();
  prepararMercado('n-mercado', revisao.mercado);
  const prods = M.produtos(estado);
  $('n-linhas').replaceChildren(...revisao.linhas.map(l => cartaoNota(l, prods)));
  somarNota();
}
function cartaoNota(l, prods) {
  const nome = el('input', { type: 'text', autocapitalize: 'sentences', 'aria-label': 'Nome' });
  const qtd = el('input', { type: 'text', inputmode: 'decimal' }), rotuloQtd = el('span');
  const un = el('select', null, ...opcoes(M.UNIDADES));
  const total = el('input', { type: 'text', inputmode: 'decimal', placeholder: '0,00' });
  const junta = el('select', null, el('option', { value: '' }, 'Produto novo'), ...prods.map(p => el('option', { value: p.chave }, p.nome)));
  const dentro = el('input', { type: 'checkbox', 'aria-label': 'Incluir ' + (l.nomeNota || 'este item') });
  /* Leitura incerta: não é gravada antes de a pessoa corrigir ou dizer que está certa. */
  const duvida = l.duvida && el('div', { class: 'conferir' }, el('p', null, 'Confira na nota'),
    el('button', { type: 'button', onclick: () => {
      if (l.total == null) { total.focus(); return; }
      conferido(); conta();
    } }, 'Está certo'));
  const conferido = () => { if (duvida) { l.duvida = false; duvida.remove(); n.classList.remove('duvida'); } };
  const mudou = el('p', { class: 'mudou' }), preco = el('p', { class: 'na-nota' });
  const ajuste = el('div', { class: 'ajuste', hidden: true },
    l.nomeNota && el('p', { class: 'na-nota' }, 'Na nota: ' + l.nomeNota),
    el('label', { class: 'campo' }, 'Unidade', un),
    prods.length > 0 && el('label', { class: 'campo' }, 'Juntar com', junta), preco);
  const ajustar = el('button', { type: 'button', 'aria-expanded': 'false', onclick: () => {
    ajuste.hidden = !ajuste.hidden;
    ajustar.setAttribute('aria-expanded', String(!ajuste.hidden));
  } }, 'Ajustar');
  const n = el('section', { class: 'linha-nota' + (l.duvida ? ' duvida' : '') },
    el('div', { class: 'cabeca' }, el('label', { class: 'toque' }, dentro), nome),
    el('div', { class: 'corpo' },
      el('div', { class: 'lado' }, el('label', { class: 'campo q' }, rotuloQtd, qtd),
        el('label', { class: 'campo' }, 'Total', el('span', { class: 'com-prefixo' }, el('i', { 'aria-hidden': 'true' }, 'R$'), total)), ajustar),
      mudou, duvida, ajuste));
  const casar = () => { const k = M.chave(l.nome); junta.value = prods.some(p => p.chave === k) ? k : ''; };
  const comparar = () => {
    const c = comparaPreco(l);
    mudou.textContent = c.mudou ? c.texto : '';
    preco.textContent = c.mudou ? '' : c.texto;
    rotuloQtd.textContent = l.un === 'un' ? 'Qtd' : 'Qtd (' + l.un + ')';
  };
  const conta = () => { l.precoUn = l.total != null && l.qtd > 0 ? Math.round(l.total / l.qtd) : null; comparar(); somarNota(); };
  nome.value = l.nome; qtd.value = l.qtd ? numero(l.qtd) : ''; un.value = l.un; total.value = campoPreco(l.total); dentro.checked = l.dentro;
  n.classList.toggle('fora', !l.dentro);
  casar(); comparar();
  dentro.addEventListener('change', () => { l.dentro = dentro.checked; n.classList.toggle('fora', !l.dentro); somarNota(); });
  nome.addEventListener('input', () => { l.nome = arruma(nome.value); casar(); comparar(); });
  junta.addEventListener('change', () => {
    const p = prods.find(x => x.chave === junta.value);
    l.nome = nome.value = p ? p.nome : l.nomeNota;
    casar(); comparar();
  });
  qtd.addEventListener('input', () => { l.qtd = lerQtd(qtd.value); conferido(); conta(); });
  un.addEventListener('change', () => { l.un = un.value; conferido(); comparar(); });
  total.addEventListener('input', () => { l.total = precoDe(total.value); l.ruim = l.total === undefined; conferido(); conta(); });
  l.campos = { nome, qtd, total };
  l.comparar = comparar;
  return n;
}
function somarNota() {
  const d = revisao.linhas.filter(l => l.dentro);
  $('n-conta').textContent = plural(d.length, 'item', 'itens');
  $('n-soma').textContent = dinheiro(d.reduce((s, l) => s + (l.total || 0), 0));
  /* Compara tudo o que foi lido, mesmo o que ficou desmarcado: serve para achar erro de leitura. */
  const lido = revisao.linhas.reduce((s, l) => s + (l.total || 0), 0), nota = revisao.totalNota;
  $('n-difere').textContent = nota != null && nota !== lido ? 'A nota soma ' + dinheiro(nota) + '; aqui deu ' + dinheiro(lido) + '.' : '';
  $('n-salvar').disabled = !d.length;
}
$('n-mais').addEventListener('click', () => {
  const l = { nomeNota: '', nome: '', qtd: 1, un: 'un', precoUn: null, total: null, dentro: true };
  revisao.linhas.push(l);
  $('n-linhas').append(cartaoNota(l, M.produtos(estado)));
  somarNota();
  l.campos.nome.focus();
});
$('n-mercado').addEventListener('input', () => { revisao.mercado = arruma($('n-mercado').value); });
$('n-data').addEventListener('change', () => { 
  const d = $('n-data').value;
  /* Data no futuro travaria os preços das próximas notas. */
  revisao.data = d && d <= hoje() ? d : hoje();
  $('n-data').value = revisao.data;
  revisao.linhas.forEach(l => l.comparar());
});
$('n-recomecar').addEventListener('click', () => { revisao = null; $('n-texto').value = ''; $('n-erro').textContent = ''; etapaNota('escolher'); });
$('n-salvar').addEventListener('click', () => {
  const linhas = revisao.linhas.filter(l => l.dentro);
  for (const l of linhas) {
    const [texto, onde] = !M.chave(l.nome) ? ['Falta o nome de um item.', 'nome'] : !(l.qtd > 0) ? ['A quantidade de ' + l.nome + ' precisa ser maior que zero.', 'qtd']
      : l.incerta && l.total === null ? ['Falta o total de ' + l.nome + '. Preencha ou desmarque.', 'total']
      : l.duvida ? ['Confira ' + l.nome + ': corrija ou toque em Está certo.', 'total']
      : l.ruim ? ['Não entendi o valor de ' + l.nome + '. Escreva como 4,50.', 'total'] : [];
    if (texto) { $('n-erro-revisao').textContent = texto; l.campos[onde].focus(); return; }
  }
  const antes = agora(), registrar = $('n-compra').checked;
  const novo = importar(linhas, registrar);
  revisao = null;
  $('n-texto').value = '';
  etapaNota('escolher');
  $('p-nota').close();
  ir('produtos');
  mudar(novo);
  avisar(plural(linhas.length, 'produto guardado', 'produtos guardados') + (registrar ? ' e compra registrada' : ''), antes);
});

/* ---------- ajustes ---------- */
let paraRestaurar = null;
function limparRestauro() { paraRestaurar = null; $('r-confirmar').hidden = true; $('r-conferir').hidden = false; $('r-erro').textContent = ''; }
function dadosVelhos() { try { return localStorage.getItem(RECUPERAR) ?? localStorage.getItem(RECUPERAR_ANTIGA); } catch (e) { return null; } }
$('abrir-ajustes').addEventListener('click', () => {
  limparRestauro();
  $('r-texto').value = '';
  $('b-estado').textContent = '';
  $('b-texto').hidden = true;
  document.querySelector(`#tema [value=${estado.cfg.tema}]`).checked = true;
  document.querySelector(`#cor [value=${estado.cfg.cor || 'ameixa'}]`).checked = true;
  desenharMercados();
  $('b-recuperar').hidden = dadosVelhos() === null;
  abrirPainel($('p-ajustes'));
});
async function copiar(texto) {
  try {
    await navigator.clipboard.writeText(texto);
    $('b-texto').hidden = true;
    $('b-estado').textContent = 'Copiado. Agora cole nas Notas ou mande para você mesmo.';
  } catch (e) {
    $('b-texto').hidden = false;
    $('b-texto').value = texto;
    focar('b-texto');
    $('b-texto').setSelectionRange(0, texto.length);
    $('b-estado').textContent = 'Não consegui copiar sozinho. O texto abaixo está selecionado: toque nele e escolha Copiar.';
  }
}
$('b-copiar').addEventListener('click', () => copiar(JSON.stringify(estado)));
$('b-recuperar').addEventListener('click', () => copiar(dadosVelhos() || ''));
$('r-texto').addEventListener('input', limparRestauro);
$('r-conferir').addEventListener('click', () => {
  limparRestauro();
  const t = $('r-texto').value.trim();
  if (!t) { $('r-erro').textContent = 'Cole o texto do backup primeiro.'; return; }
  try { paraRestaurar = M.normalizar(JSON.parse(t), hoje()); } catch (e) {
    $('r-erro').textContent = 'Esse texto não é um backup do Mercado, ou veio cortado. Nada foi alterado.';
    return;
  }
  const conta = s => {
    const { abertas, feitas } = M.minhasListas(s);
    return plural(Object.keys(s.catalogo).length, 'produto', 'produtos') + ', ' + plural(abertas.length, 'lista em aberto', 'listas em aberto') + ' e ' + plural(feitas.length, 'compra feita', 'compras feitas');
  };
  $('r-pergunta').textContent = 'Trocar tudo? Hoje você tem ' + conta(estado) + '. O backup tem ' + conta(paraRestaurar) + '.';
  $('r-conferir').hidden = true;
  $('r-confirmar').hidden = false;
  $('r-confirmar').scrollIntoView({ block: 'nearest' });
  $('r-pergunta').focus({ preventScroll: true });
});
$('r-nao').addEventListener('click', limparRestauro);
$('r-sim').addEventListener('click', () => {
  if (!paraRestaurar) return;
  const antes = agora();
  estado = M.fecharLista(paraRestaurar);
  salvar();
  $('p-ajustes').close();
  ir('inicio');
  avisar('Backup restaurado', antes);
});

/* ---------- iPhone: teclado e doca ---------- */
/* Nem sempre o iPhone encolhe innerHeight junto com o teclado, então ele não entra na conta. Vale só a área visível
   (visualViewport): painéis e doca se prendem a ela pelo topo. Há teclado quando um campo está focado e a área
   ficou bem menor que a maior já vista nesta largura. */
const raiz = document.documentElement, vv = window.visualViewport, maiorAltura = {};
const ESCREVE = 'textarea,input:not([type=checkbox],[type=radio],[type=file],[type=date])';
function medir() {
  if (!vv || Math.abs(vv.scale - 1) > 0.05) return; /* com zoom de pinça não mexe */
  const largura = Math.round(vv.width), painel = document.querySelector('dialog[open]');
  maiorAltura[largura] = Math.max(maiorAltura[largura] || 0, vv.height);
  const aberto = !!document.activeElement?.matches(ESCREVE) && maiorAltura[largura] - vv.height > 100;
  /* O Safari rola a página de trás para "mostrar" o campo; o painel já faz isso. */
  if (painel && scrollY !== rolagem) scrollTo(0, rolagem);
  raiz.style.setProperty('--vtopo', Math.max(0, Math.round(vv.offsetTop)) + 'px');
  raiz.style.setProperty('--visivel', Math.round(vv.height) + 'px');
  /* Quanto da página fica atrás do teclado, para a rolagem não parar o item novo ali. */
  raiz.style.setProperty('--coberto', (aberto ? Math.max(0, Math.round(Math.max(innerHeight, raiz.clientHeight) - vv.offsetTop - vv.height)) : 0) + 'px');
  raiz.classList.toggle('com-teclado', aberto);
  if (aberto) mostrarCampo(document.activeElement);
}
/* Rola só o miolo do painel, o bastante para o campo (e o botão que vem logo depois de um texto longo) aparecer. */
function mostrarCampo(c) {
  const m = c.closest('.miolo');
  if (!m) return;
  const area = m.getBoundingClientRect(), a = c.getBoundingClientRect();
  const fim = c.matches('textarea') && c.nextElementSibling ? c.nextElementSibling.getBoundingClientRect().bottom : a.bottom;
  if (fim + 8 > area.bottom) m.scrollTop += Math.min(fim + 8 - area.bottom, a.top - area.top - 4);
  else if (a.top - 30 < area.top) m.scrollTop -= area.top - a.top + 30;
}
let depois;
const medirDepois = () => { clearTimeout(depois); depois = setTimeout(medir, 300); };
const medirJa = () => { medir(); medirDepois(); };
for (const x of ['resize', 'scroll']) vv?.addEventListener(x, medirJa);
addEventListener('resize', medirJa);
/* A troca de foco vem antes do clique que a causou: mexer na tela já tiraria o item de baixo do dedo. */
addEventListener('focusin', e => { if (e.target.matches(ESCREVE)) medirJa(); else medirDepois(); });
addEventListener('focusout', medirDepois);
medir();
new ResizeObserver(() => raiz.style.setProperty('--doca', $('doca').offsetHeight + 'px')).observe($('doca'));

/* ---------- puxar a tela mostra Ajustes, como no Controle ---------- */
{
  const g = $('abrir-ajustes'), folha = $('folha');
  let inicio = null, puxou = 0, puxando = false, presa = false, relogio;
  const borracha = d => (1 - 1 / (d * 0.55 / 320 + 1)) * 320;
  const por = (p, giro, desce) => {
    g.style.setProperty('--gy', (-60 + p * 60) + 'px');
    g.style.setProperty('--go', p);
    g.style.setProperty('--gr', giro + 'deg');
    folha.style.transform = desce ? `translateY(${desce}px)` : '';
  };
  const esconder = () => { clearTimeout(relogio); presa = false; g.classList.remove('visivel'); por(0, 0, 0); };
  const soltar = () => {
    if (inicio === null) return;
    inicio = null;
    g.classList.remove('puxando');
    if (!puxando) return;
    puxando = false;
    ignorarToques();
    if (presa || borracha(puxou) >= 48) {
      presa = true;
      g.classList.add('visivel');
      por(1, 360, 52);
      clearTimeout(relogio);
      relogio = setTimeout(esconder, 4000);
    } else esconder();
  };
  addEventListener('touchstart', e => {
    inicio = null;
    if (e.touches.length !== 1 || document.querySelector('dialog[open]') || e.target.closest('.engrenagem,.doca,input,textarea,select')) return;
    inicio = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    puxou = 0;
    puxando = false;
  }, { passive: true });
  addEventListener('touchmove', e => {
    if (inicio === null) return;
    const dx = e.touches[0].clientX - inicio.x, dy = e.touches[0].clientY - inicio.y;
    if (presa && dy < -10) { inicio = null; esconder(); return; }
    if (!puxando) {
      if (Math.hypot(dx, dy) < 8) return;
      if (dy <= Math.abs(dx) || scrollY > 1) { inicio = null; return; }
      puxando = true;
      g.classList.add('puxando');
    }
    puxou = Math.max(0, dy);
    const d = borracha(puxou);
    if (presa) por(1, 360, 52 + d); else por(Math.min(1, d / 52), puxou * 2.4, d);
  }, { passive: true });
  addEventListener('touchend', soltar);
  addEventListener('touchcancel', soltar);
  g.addEventListener('click', esconder);
}

/* ---------- arrastar para a esquerda exclui ---------- */
/* Um pouco: mostra Excluir, que fica à espera do toque. Muito, ou rápido: exclui direto. */
{
  const LINHAS = '#produtos .item,#lista .item,#historico .compra,#minhas-listas .linha', ABRE = 112;
  let aberta = null, de = null;
  const por = (n, x) => { n.style.transform = x ? `translateX(${x}px)` : ''; };
  const fechar = () => {
    const n = aberta;
    aberta = null;
    if (!n) return;
    n.classList.add('solta');
    por(n, 0);
    setTimeout(() => { if (n !== aberta && n !== de?.n) n.classList.remove('puxada', 'solta'); }, 430);
  };
  const excluir = n => {
    aberta = null;
    n.classList.remove('solta');
    n.classList.add('embora');
    por(n, -innerWidth);
    n.dataset.fora = '1';
    ignorarToques();
    setTimeout(() => {
      if (!n.isConnected) return;
      const { id } = n.dataset;
      if (n.closest('#produtos')) { aprendeu(); excluirProduto(id); } else if (n.closest('#lista')) mudarItem(M.remover(estado, id));
      else if (n.closest('#historico')) excluirCompra(id); else excluirLista(id);
      /* Não deu para guardar a cópia: a linha volta. */
      if (n.isConnected) { delete n.dataset.fora; n.classList.remove('embora'); aberta = n; fechar(); }
    }, calmo.matches ? 0 : 190);
  };
  addEventListener('touchstart', e => {
    de = null;
    const t = e.touches[0], n = e.target.closest?.(LINHAS);
    if (aberta && aberta !== n) { fechar(); ignorarToques(); return; }
    if (e.touches.length !== 1 || !n || n.dataset.fora || e.target.closest('.dentro')) return;
    de = { n, x: t.clientX, y: t.clientY, base: aberta === n ? -ABRE : 0, t: e.timeStamp, dx: 0, certo: false };
  }, { passive: true });
  addEventListener('touchmove', e => {
    if (!de) return;
    const x = e.touches[0].clientX - de.x, y = e.touches[0].clientY - de.y;
    if (!de.certo) {
      if (Math.hypot(x, y) < 10) return;
      if (Math.abs(x) < Math.abs(y) * 1.4 || (x > 0 && !de.base)) { de = null; return; }
      de.certo = true;
      de.n.classList.remove('solta');
      de.n.classList.add('puxada');
    }
    if (e.cancelable) e.preventDefault();
    de.dx = x;
    por(de.n, Math.min(0, de.base + x));
  }, { passive: false });
  const soltar = e => {
    const d = de;
    de = null;
    if (!d?.certo) return;
    const x = d.base + d.dx, rapido = d.dx < -80 && -d.dx / Math.max(1, e.timeStamp - d.t) > 0.9;
    aberta = d.n;
    if (e.type === 'touchend' && (x < -d.n.offsetWidth * 0.55 || rapido)) return excluir(d.n);
    if (e.type === 'touchend' && x < -ABRE / 2 && d.dx < 0) { d.n.classList.add('solta'); por(d.n, -ABRE); return; }
    fechar();
  };
  addEventListener('touchend', soltar);
  addEventListener('touchcancel', soltar);
  /* O vermelho faz parte da linha: tocar nele é tocar na própria linha, fora dos botões dela. */
  addEventListener('click', e => {
    if (!aberta) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.target === aberta) excluir(aberta); else fechar();
  }, true);
}
$('sacola').addEventListener('click', () => {
  if (calmo.matches) return;
  vibrar();
  $('sacola').animate([{ transform: 'none' }, { transform: 'scale(1.08,.9)' }, { transform: 'translateY(-26px) scale(.97,1.04) rotate(4deg)' }, { transform: 'scale(1.05,.95)' }, { transform: 'none' }], { duration: 620, easing: 'ease-in-out' });
});

/* Outra aba do Mercado salvou: acompanha, para uma não apagar a outra. */
addEventListener('storage', e => { if (e.key === CHAVE && e.newValue !== null) { const lugar = lugarAtual(); avisar(''); abrir(); retomar(lugar); desenhar(); } });

const migrou = abrir();
let lugar = null;
try { lugar = JSON.parse(sessionStorage.getItem(SESSAO)); } catch (e) { /* começa no Início */ }
retomar(lugar);
if (migrou) salvar();
desenhar();

if ('serviceWorker' in navigator && isSecureContext)
  navigator.serviceWorker.register('sw.js', { scope: './', updateViaCache: 'none' }).catch(() => { /* sem offline, mas a lista funciona */ });
})();
