/* Tela da Lista de Mercado. As regras ficam em logica.js (Mercado) e a leitura da foto em nota.js (NotaFoto). */
(() => {
'use strict';
const M = globalThis.Mercado;
const CHAVE = 'mercado-v1', RECUPERAR = 'mercado-v1-recuperar';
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
const opcoes = lista => lista.map(x => el('option', { value: x }, x));

const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
const plural = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);
const arruma = t => t.trim().replace(/\s+/g, ' ');
const numero = n => String(+Number(n).toFixed(3)).replace('.', ',');
const quantidade = i => numero(i.qtd) + ' ' + i.un;
const mostraQtd = i => i.qtd !== 1 || i.un !== 'un';
const dinheiro = c => M.fmt(Math.round(c));
const campoPreco = c => c == null ? '' : dinheiro(c).replace(/[^\d,]/g, '');
const lerQtd = t => { t = t.trim(); return /^\d+([.,]\d+)?$/.test(t) ? +(+t.replace(',', '.')).toFixed(3) : 0; };
/* Vazio vale null; texto que não é preço vale undefined. */
const precoDe = t => t.trim() ? M.lerPreco(t) ?? undefined : null;
const POR = { un: 'a unidade', kg: 'o kg', g: 'o grama', L: 'o litro', ml: 'o ml', pct: 'o pacote', cx: 'a caixa', dz: 'a dúzia' };
const iso = d => { const dois = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + dois(d.getMonth() + 1) + '-' + dois(d.getDate()); };
const hoje = () => iso(new Date());
function dataPorExtenso(texto) {
  const [a, m, d] = String(texto).split('-').map(Number), data = new Date(a, m - 1, d);
  if (isNaN(data)) return String(texto);
  const t = data.toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'long', year: a === new Date().getFullYear() ? undefined : 'numeric' });
  return t[0].toUpperCase() + t.slice(1);
}

/* ---------- guardar e abrir ---------- */
let estado = M.novoEstado();

function alerta(texto) { $('alerta').textContent = texto; $('alerta').hidden = !texto; }

function abrir() {
  let bruto = null;
  try { bruto = localStorage.getItem(CHAVE); } catch (e) {
    alerta('Este navegador não deixa guardar a lista. O que você escrever some ao fechar.');
    return;
  }
  estado = M.novoEstado();
  if (bruto === null) return;
  try { estado = M.normalizar(JSON.parse(bruto)); } catch (e) {
    try {
      localStorage.setItem(RECUPERAR, bruto);
      alerta('Não consegui abrir os dados salvos. Guardei uma cópia deles, que você pode copiar em Ajustes.');
    } catch (e2) { alerta('Não consegui abrir os dados salvos.'); }
  }
}

let salvou = true;
function salvar() {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(estado));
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

/* Aviso com desfazer: volta o estado inteiro, então some na próxima mudança. */
let relogioAviso;
function avisar(texto, antes) {
  clearTimeout(relogioAviso);
  $('aviso').replaceChildren();
  if (!texto) return;
  $('aviso').append(el('div', null, el('span', null, texto),
    antes && el('button', { type: 'button', onclick: () => mudar(antes) }, 'Desfazer')));
  relogioAviso = setTimeout(() => avisar(''), antes ? 8000 : 3500);
}

/* ---------- telas ---------- */
let aba = 'lista';
function irPara(qual) {
  aba = qual;
  avisar('');
  $('busca').value = '';
  document.activeElement?.blur();
  desenhar();
  scrollTo(0, 0);
}
$('aba-lista').addEventListener('click', () => irPara('lista'));
$('aba-produtos').addEventListener('click', () => irPara('produtos'));
$('ir-produtos').addEventListener('click', () => irPara('produtos'));

function linhaItem(i) {
  const previsto = i.preco == null ? M.estimar(estado, i) : null;
  const falta = i.pego && i.preco == null && previsto == null;
  return el('li', { class: 'item' + (i.pego ? ' pego' : ''), 'data-id': i.id },
    el('button', { type: 'button', class: 'marca', role: 'checkbox', 'aria-checked': String(i.pego), 'data-foco': 'm' + i.id, onclick: () => mudar(M.alternar(estado, i.id)) },
      el('span', { class: 'caixa' }, icone('ok')),
      el('span', null, el('span', { class: 'nome' }, i.nome), mostraQtd(i) && el('span', { class: 'qtd' }, quantidade(i)))),
    el('button', { type: 'button', class: 'preco' + (falta ? ' falta' : previsto != null ? ' previsto' : ''), 'data-foco': 'p' + i.id, onclick: () => abrirEdicao(i.id),
      'aria-label': (falta ? 'Pôr preço em ' : 'Editar ') + i.nome + (i.preco != null ? ', ' + dinheiro(i.preco) : previsto != null ? ', cerca de ' + dinheiro(previsto) : '') },
      i.preco != null ? dinheiro(i.preco) : previsto != null ? dinheiro(previsto) : falta ? 'Pôr preço' : icone('lapis')));
}

function marcar(p) {
  const novo = M.marcarProduto(estado, p.chave, novoId);
  if (novo === estado) avisar(p.nome + ' já está no carrinho'); else mudar(novo);
}
function linhaProduto(p) {
  return el('li', { class: 'item', 'data-id': p.chave },
    el('button', { type: 'button', class: 'marca', role: 'checkbox', 'aria-checked': String(p.naLista), 'data-foco': 'm' + p.chave, onclick: () => marcar(p) },
      el('span', { class: 'caixa' }, icone('ok')),
      el('span', { class: 'nome' }, p.nome)),
    el('button', { type: 'button', class: 'preco', 'data-foco': 'p' + p.chave, onclick: () => abrirProduto(p.chave),
      'aria-label': 'Editar ' + p.nome + (p.ultimoPreco != null ? ', ' + dinheiro(p.ultimoPreco) + ' ' + POR[p.un] : '') },
      ...(p.ultimoPreco != null ? [dinheiro(p.ultimoPreco), p.un !== 'un' && el('small', null, POR[p.un])] : [icone('lapis')])));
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

const CORES = { claro: '#f2f6f2', escuro: '#0b130f' }, barras = [...document.querySelectorAll('meta[name=theme-color]')];
function vestirTema() {
  const { tema } = estado.cfg;
  document.documentElement.dataset.tema = tema;
  barras[0].content = CORES[tema] || CORES.claro;
  barras[1].content = CORES[tema] || CORES.escuro;
}
$('tema').addEventListener('change', e => mudar({ ...estado, cfg: { ...estado.cfg, tema: e.target.value } }));

function desenhar(destaque) {
  vestirTema();
  const tem = Object.keys(estado.catalogo).length > 0, naLista = aba === 'lista', r = M.resumo(estado);
  const foco = document.activeElement?.dataset.foco;

  $('titulo').textContent = naLista ? 'Lista de Mercado' : 'Meus produtos';
  $('folha').classList.toggle('na-lista', naLista);
  $('nota-topo').hidden = $('abrir-historico').hidden = naLista || !tem;
  $('tela-lista').hidden = !naLista;
  $('tela-produtos').hidden = naLista || !tem;
  $('sem-produtos').hidden = tem || (naLista && r.total > 0);
  $('adicionar').hidden = !naLista;
  $('buscar').hidden = naLista || !tem;
  $('aba-lista').setAttribute('aria-current', naLista ? 'page' : 'false');
  $('aba-produtos').setAttribute('aria-current', naLista ? 'false' : 'page');

  $('lista').replaceChildren(...(naLista ? M.porCorredor(estado) : []).map(g => el('section', { class: 'corredor' },
    el('h2', null, g.corredor), el('ul', { class: 'grupo' }, ...g.itens.map(linhaItem)))));
  $('abrir-comparar').hidden = comPrecoNaLista().length < 2;
  $('lista-vazia').hidden = !tem || r.total > 0;
  $('carrinho').hidden = r.total === 0;
  $('abrir-finalizar').hidden = r.pegos === 0;
  $('valor').textContent = r.semEstimativa === r.total ? 'Sem valores' : dinheiro(r.estimado);
  $('sem-preco').textContent = r.semEstimativa ? plural(r.semEstimativa, 'item', 'itens') + ' sem preço' : '';
  $('contagem').textContent = r.pegos + ' de ' + r.total;

  if (!naLista) desenharProdutos();
  desenharFichas();

  const nos = [...document.querySelectorAll('.item')];
  if (foco) nos.flatMap(n => [...n.children]).find(b => b.dataset.foco === foco)?.focus({ preventScroll: true });
  if (destaque?.size) {
    const alvos = nos.filter(n => destaque.has(n.dataset.id));
    alvos.forEach(n => n.classList.add('novo'));
    alvos[0]?.scrollIntoView({ block: 'nearest' });
  }
}

function desenharProdutos() {
  const k = M.chave($('busca').value), achados = M.produtos(estado).filter(p => p.chave.includes(k));
  const texto = arruma($('busca').value);
  $('produtos').replaceChildren(...(achados.length ? [el('ul', { class: 'grupo' }, ...achados.map(linhaProduto))]
    : texto ? [el('p', { class: 'nada' }, 'Nenhum produto com “' + texto + '”.'),
      el('button', { type: 'button', class: 'verde largo', onclick: () => abrirProduto(null, texto) }, 'Criar esse produto')] : []));
}
$('busca').addEventListener('input', () => { desenharProdutos(); scrollTo(0, 0); });
$('buscar').addEventListener('submit', e => { e.preventDefault(); $('busca').blur(); });

/* ---------- pôr na lista escrevendo ---------- */
/* Entra direto, sem interpretar o nome (que pode ter número). Repetido ainda não pego soma. */
function incluir(base, novo) {
  const k = M.chave(novo.nome);
  const igual = base.itens.find(i => !i.pego && i.un === novo.un && M.chave(i.nome) === k);
  if (igual) return { estado: M.editar(base, igual.id, { qtd: +(igual.qtd + novo.qtd).toFixed(3), preco: null }), id: igual.id };
  const id = novoId(), { nome, qtd, un, corredor } = novo;
  if (!Object.hasOwn(base.catalogo, k)) base = M.criarProduto(base, { nome, corredor, un });
  return { estado: { ...base, itens: [...base.itens, { id, nome, qtd, un, corredor, preco: null, pego: false }] }, id };
}

const campo = $('novo');
/* Separa o que já foi escrito do trecho que ainda está sendo digitado. */
function digitando() {
  const m = /^(.*(?:,\s|[;\n]))?(.*)$/s.exec(campo.value);
  return { antes: m[1] || '', atual: m[2].trim() };
}
function desenharFichas() {
  $('por').hidden = !campo.value.trim();
  const { atual } = digitando(), lido = atual ? M.interpretar(atual) : null, k = lido ? M.chave(lido.nome) : '';
  const s = aba === 'lista' && k
    ? M.sugestoes(estado, 500).filter(x => (' ' + M.chave(x.nome)).includes(' ' + k)).slice(0, 8) : [];
  $('fichas').hidden = !s.length;
  $('fichas').replaceChildren(...s.map(x => el('button', { type: 'button', 'aria-label': 'Pôr ' + x.nome + ' na lista', onclick: () => {
    const disse = mostraQtd(lido);
    const r = incluir(estado, { nome: x.nome, corredor: x.corredor, qtd: disse ? lido.qtd : 1, un: disse ? lido.un : x.un });
    campo.value = digitando().antes;
    mudar(r.estado, new Set([r.id]));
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
function abrirPainel(d) { avisar(''); d.showModal(); d.querySelectorAll('.miolo').forEach(m => { m.scrollTop = 0; }); }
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
  $('d-linha-lista').hidden = $('d-outro').hidden = !!produto;
  $('d-apagar').hidden = !produto;
  $('d-feito').textContent = '';
  const precos = produto ? M.compararProduto(estado, chave) : [];
  $('d-mercados').hidden = !precos.length;
  $('d-mercados').querySelector('ul').replaceChildren(...precos.map(x => el('li', null, el('span', null, x.nome), el('strong', null, dinheiro(x.preco) + ' ' + POR[produto.un]), el('small', null, dataPorExtenso(x.data)))));
  preencherProduto(produto || { nome, un: 'un', corredor: M.adivinharCorredor(nome), ultimoPreco: null });
  abrirPainel($('p-produto'));
  if (!produto) $('d-nome').focus(); else $('d-preco').focus();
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
  const erro = (texto, id) => { $('d-feito').textContent = ''; $('d-erro').textContent = texto; $(id).focus(); return false; };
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
  if ($('d-lista').checked && !M.produtos(novo).find(p => p.chave === k)?.naLista) novo = M.marcarProduto(novo, k, novoId);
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
  $('d-nome').focus();
});
$('d-apagar').addEventListener('click', () => {
  const antes = estado, p = produto;
  $('p-produto').close();
  mudar(M.removerProduto(estado, p.chave));
  avisar(p.nome + ' foi apagado', antes);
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
  const previsto = M.estimar(estado, { ...i, preco: null }), k = M.chave(i.nome);
  const p = Object.hasOwn(estado.catalogo, k) ? estado.catalogo[k] : null;
  $('e-preco').value = campoPreco(i.preco);
  $('e-preco').placeholder = campoPreco(previsto) || '0,00';
  $('e-nome').value = i.nome;
  $('e-qtd').value = numero(i.qtd);
  $('e-un').value = i.un;
  $('e-corredor').value = i.corredor;
  $('e-erro').textContent = '';
  $('e-preco-dica').textContent = 'O valor de tudo, não de cada um.' + (p?.ultimoPreco != null ? ' Último valor: ' + dinheiro(p.ultimoPreco) + ' ' + POR[p.un] + '.' : '');
  abrirPainel($('p-editar'));
  $('e-preco').focus();
}
for (const b of document.querySelectorAll('[data-passo]')) b.addEventListener('click', () => {
  const un = $('e-un').value, passo = un === 'g' || un === 'ml' ? 100 : un === 'kg' || un === 'L' ? 0.5 : 1;
  const n = +(lerQtd($('e-qtd').value) + passo * b.dataset.passo).toFixed(3);
  if (n > 0) { $('e-qtd').value = numero(n); $('p-editar').dataset.mexeu = '1'; }
});
$('f-editar').addEventListener('submit', e => {
  e.preventDefault();
  const erro = (texto, id) => { $('e-erro').textContent = texto; $(id).focus(); };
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
  const antes = estado;
  $('p-editar').close();
  mudar(M.remover(estado, editando.id));
  avisar(editando.nome + ' saiu da lista', antes);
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
  const lista = comPrecoNaLista(), c = mesmaCesta(lista), partes = [];
  if (c) {
    const menor = c.somas[0].soma, baratos = c.somas.filter(m => m.soma === menor);
    partes.push(el('h3', null, baratos.length === c.somas.length ? 'Dá o mesmo valor' : 'Mais barato: ' + emLista(baratos.map(m => m.nome))),
      el('p', { class: 'ajuda' }, (c.n === 1 ? 'Comparando o único item' : 'Comparando os mesmos ' + c.n + ' itens') + ' com preço em ' + emLista(c.somas.map(m => m.nome)) + '.'),
      el('ul', { class: 'precos' }, ...c.somas.map(m => el('li', { class: m.soma === menor && baratos.length < c.somas.length && 'melhor' }, el('span', null, m.nome), el('strong', null, dinheiro(m.soma))))));
  } else partes.push(el('p', { class: 'ajuda' }, 'Ainda não dá para dizer qual é mais barato: nenhum item da lista tem preço em dois mercados.'));
  /* Se todos já entraram acima com tudo o que têm, repetir os números não ajuda. */
  if (!c || c.somas.length < lista.length || lista.some(m => m.comPreco > c.n || m.comPreco < m.total)) partes.push(
    el('h3', null, 'O que tem preço em cada um'),
    el('ul', { class: 'precos' }, ...lista.map(m => el('li', null, el('span', null, m.nome), el('strong', null, dinheiro(m.estimado)), el('small', null, 'preço de ' + m.comPreco + ' de ' + plural(m.total, 'item', 'itens'))))));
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
  $('f-resumo').textContent = [plural(r.pegos, 'item', 'itens') + ' no carrinho.',
    c.previstos && (c.previstos === 1 ? '1 está' : c.previstos + ' estão') + ' com o último valor, que pode ter mudado.',
    c.sem && c.sem + ' sem valor.',
    (c.previstos || c.sem) && 'Confira o total na nota.',
    sobra && (sobra === 1 ? 'O que falta continua na lista.' : 'Os ' + sobra + ' que faltam continuam na lista.')].filter(Boolean).join(' ');
  prepararMercado('f-mercado', '');
  abrirPainel($('p-finalizar'));
});
$('f-finalizar').addEventListener('submit', e => {
  e.preventDefault();
  const total = precoDe($('f-total').value);
  if (total === undefined) { $('f-erro').textContent = 'Não entendi o total. Escreva como 123,45.'; $('f-total').focus(); return; }
  const antes = estado;
  $('p-finalizar').close();
  mudar(M.finalizar(estado, { data: hoje(), total: total ?? 0, mercado: arruma($('f-mercado').value), id: novoId() }));
  avisar(total ? 'Compra de ' + dinheiro(total) + ' guardada' : 'Compra guardada', antes);
  scrollTo(0, 0);
});

/* ---------- histórico ---------- */
$('abrir-historico').addEventListener('click', () => {
  const compras = estado.historico.map((c, n) => ({ c, n })).sort((a, b) => a.c.data < b.c.data ? 1 : a.c.data > b.c.data ? -1 : b.n - a.n);
  $('compras').replaceChildren(...(compras.length ? compras.map(({ c }) => el('details', { class: 'compra' },
    el('summary', null, el('span', null, dataPorExtenso(c.data)), el('strong', null, c.total ? dinheiro(c.total) : 'Sem valor'), el('small', null, plural(c.itens.length, 'item', 'itens') + (c.mercado ? ', ' + c.mercado : ''))),
    el('ul', null, ...c.itens.map(i => el('li', null, el('span', null, i.nome + (mostraQtd(i) ? ', ' + quantidade(i) : '')), el('span', null, i.preco != null ? dinheiro(i.preco) : '')))),
    el('button', { type: 'button', class: 'verde', onclick: () => repetir(c) }, 'Repetir lista')))
    : [el('p', { class: 'nada' }, 'Quando você finalizar uma compra, ela aparece aqui com a data, o total e os itens.')]));
  abrirPainel($('p-historico'));
});
function repetir(compra) {
  const antes = estado, naLista = new Set(estado.itens.filter(i => !i.pego).map(i => M.chave(i.nome))), ids = new Set();
  let novo = estado, ja = 0;
  for (const i of compra.itens) {
    if (naLista.has(M.chave(i.nome))) { ja++; continue; }
    const r = incluir(novo, i);
    novo = r.estado;
    ids.add(r.id);
  }
  $('p-historico').close();
  irPara('lista');
  if (!ids.size) { avisar('Esses itens já estão na lista'); return; }
  mudar(novo, ids);
  avisar(plural(ids.size, 'item entrou', 'itens entraram') + ' na lista' + (ja ? '. ' + plural(ja, 'já estava', 'já estavam') : ''), antes);
}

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
    const texto = await NotaFoto.ler(foto, p => { if (vez === leitura) $('n-progresso').value = Math.round(p * 100); });
    if (vez !== leitura) return;
    $('n-texto').value = texto;
    lerNota(texto, 'Li a foto, mas não achei nenhum produto com valor. O texto lido está abaixo: corrija e toque em Ler o texto, ou tente outra foto.');
  } catch (e) {
    if (vez !== leitura) return;
    etapaNota('escolher');
    if (e?.name !== 'AbortError') $('n-erro').textContent = (e?.codigo || !globalThis.NotaFoto) ? e.message : 'Não consegui ler a foto. Tente outra ou cole o texto.';
  }
});
$('n-ler').addEventListener('click', () => {
  $('n-erro').textContent = '';
  if (!$('n-texto').value.trim()) { $('n-erro').textContent = 'Cole o texto da nota primeiro.'; $('n-escolher').scrollTop = 0; return; }
  lerNota($('n-texto').value, 'Não achei nenhum produto com valor nesse texto. Confira se copiou a parte dos itens.');
});
function dataDaNota(texto) {
  const m = /\b(\d{2})\/(\d{2})\/(20\d{2})\b/.exec(texto);
  if (!m) return hoje();
  const d = new Date(+m[3], m[2] - 1, +m[1]);
  return d.getMonth() === m[2] - 1 && d.getDate() === +m[1] && iso(d) <= hoje() ? iso(d) : hoje();
}
function lerNota(texto, semNada) {
  const linhas = M.casarNota(estado, M.interpretarNota(texto));
  if (!linhas.length) { etapaNota('escolher'); $('n-erro').textContent = semNada; $('n-escolher').scrollTop = 0; return; }
  revisao = { data: dataDaNota(texto), mercado: M.acharMercado(estado, texto) || '', linhas: linhas.map(l => {
    const p = l.chaveProduto != null && Object.hasOwn(estado.catalogo, l.chaveProduto) ? estado.catalogo[l.chaveProduto] : null;
    return { ...l, nomeNota: l.nomeNota ?? l.nome, nome: p ? p.nome : l.nome, dentro: true };
  }) };
  $('n-compra').checked = false;
  $('n-data').value = revisao.data;
  mostrarRevisao();
  $('n-revisar').scrollTop = 0;
}
function importar(linhas, registrarCompra) {
  return M.importarNota(estado, linhas.map(l => ({ nomeNota: l.nomeNota || l.nome, nome: l.nome, qtd: l.qtd, un: l.un, precoUn: l.precoUn, total: l.total })),
    { data: revisao.data, mercado: revisao.mercado, id: novoId(), registrarCompra });
}
/* Compara com o preço guardado, usando a própria lógica para saber como ele vai ficar. */
function textoPreco(l) {
  const k = M.chave(l.nome), diz = p => dinheiro(p.ultimoPreco) + ' ' + POR[p.un];
  if (!k || !(l.qtd > 0) || l.total == null) return '';
  const era = Object.hasOwn(estado.catalogo, k) ? estado.catalogo[k] : null, fica = importar([l], false).catalogo[k];
  if (fica?.ultimoPreco == null) return '';
  if (era?.ultimoPreco == null) return 'Preço: ' + diz(fica);
  if (era.precoData && revisao.data < era.precoData) return 'Esta nota é mais antiga: o preço continua ' + diz(era) + '.';
  if (era.ultimoPreco === fica.ultimoPreco && era.un === fica.un) return 'Mesmo preço de antes: ' + diz(era);
  return 'Era ' + (era.un === fica.un ? dinheiro(era.ultimoPreco) : diz(era)) + ', agora ' + diz(fica);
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
  const nome = el('input', { type: 'text', autocapitalize: 'sentences' });
  const qtd = el('input', { type: 'text', inputmode: 'decimal' });
  const un = el('select', null, ...opcoes(M.UNIDADES));
  const total = el('input', { type: 'text', inputmode: 'decimal', placeholder: '0,00' });
  const junta = el('select', null, el('option', { value: '' }, 'Produto novo'), ...prods.map(p => el('option', { value: p.chave }, p.nome)));
  const dentro = el('input', { type: 'checkbox' });
  const cada = el('p', { class: 'cada' });
  const corpo = el('div', { class: 'corpo' },
    el('label', { class: 'campo' }, 'Nome', nome),
    el('div', { class: 'lado' }, el('label', { class: 'campo q' }, 'Qtd', qtd), el('label', { class: 'campo u' }, 'Un.', un),
      el('label', { class: 'campo' }, 'Total', el('span', { class: 'com-prefixo' }, el('i', { 'aria-hidden': 'true' }, 'R$'), total))),
    cada,
    prods.length > 0 && el('label', { class: 'campo' }, 'Juntar com', junta));
  const n = el('section', { class: 'linha-nota' }, el('label', { class: 'chave' }, dentro, el('span', null, l.nomeNota || 'Item incluído por você')), corpo);
  const casar = () => { const k = M.chave(l.nome); junta.value = prods.some(p => p.chave === k) ? k : ''; };
  const valorCada = () => { cada.textContent = textoPreco(l); };
  const conta = () => { l.precoUn = l.total != null && l.qtd > 0 ? Math.round(l.total / l.qtd) : null; valorCada(); somarNota(); };
  nome.value = l.nome; qtd.value = l.qtd ? numero(l.qtd) : ''; un.value = l.un; total.value = campoPreco(l.total); dentro.checked = l.dentro;
  n.classList.toggle('fora', !l.dentro);
  casar(); valorCada();
  dentro.addEventListener('change', () => { l.dentro = dentro.checked; n.classList.toggle('fora', !l.dentro); somarNota(); });
  nome.addEventListener('input', () => { l.nome = arruma(nome.value); casar(); valorCada(); });
  junta.addEventListener('change', () => {
    const p = prods.find(x => x.chave === junta.value);
    l.nome = nome.value = p ? p.nome : l.nomeNota;
    casar(); valorCada();
  });
  qtd.addEventListener('input', () => { l.qtd = lerQtd(qtd.value); conta(); });
  un.addEventListener('change', () => { l.un = un.value; valorCada(); });
  total.addEventListener('input', () => { l.total = precoDe(total.value); l.ruim = l.total === undefined; conta(); });
  l.campos = { nome, qtd, total };
  l.comparar = valorCada;
  return n;
}
function somarNota() {
  const d = revisao.linhas.filter(l => l.dentro);
  $('n-conta').textContent = plural(d.length, 'item', 'itens');
  $('n-soma').textContent = dinheiro(d.reduce((s, l) => s + (l.total || 0), 0));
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
      : l.ruim ? ['Não entendi o valor de ' + l.nome + '. Escreva como 4,50.', 'total'] : [];
    if (texto) { $('n-erro-revisao').textContent = texto; l.campos[onde].focus(); return; }
  }
  const antes = estado, registrar = $('n-compra').checked;
  const novo = importar(linhas, registrar);
  revisao = null;
  $('n-texto').value = '';
  etapaNota('escolher');
  $('p-nota').close();
  irPara('produtos');
  mudar(novo);
  avisar(plural(linhas.length, 'produto guardado', 'produtos guardados') + (registrar ? ' e compra registrada' : ''), antes);
});

/* ---------- ajustes ---------- */
let paraRestaurar = null;
function limparRestauro() { paraRestaurar = null; $('r-confirmar').hidden = true; $('r-conferir').hidden = false; $('r-erro').textContent = ''; }
function dadosVelhos() { try { return localStorage.getItem(RECUPERAR); } catch (e) { return null; } }
$('abrir-ajustes').addEventListener('click', () => {
  limparRestauro();
  $('r-texto').value = '';
  $('b-estado').textContent = '';
  $('b-texto').hidden = true;
  document.querySelector(`#tema [value=${estado.cfg.tema}]`).checked = true;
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
    $('b-texto').focus();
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
  try { paraRestaurar = M.normalizar(JSON.parse(t)); } catch (e) {
    $('r-erro').textContent = 'Esse texto não é um backup do Mercado, ou veio cortado. Nada foi alterado.';
    return;
  }
  const conta = s => plural(Object.keys(s.catalogo).length, 'produto', 'produtos') + ', ' + plural(s.itens.length, 'item', 'itens') + ' na lista e ' + plural(s.historico.length, 'compra', 'compras');
  $('r-pergunta').textContent = 'Trocar tudo? Hoje você tem ' + conta(estado) + '. O backup tem ' + conta(paraRestaurar) + '.';
  $('r-conferir').hidden = true;
  $('r-confirmar').hidden = false;
  $('r-confirmar').scrollIntoView({ block: 'nearest' });
  $('r-pergunta').focus({ preventScroll: true });
});
$('r-nao').addEventListener('click', limparRestauro);
$('r-sim').addEventListener('click', () => {
  if (!paraRestaurar) return;
  const antes = estado, novo = paraRestaurar;
  $('p-ajustes').close();
  mudar(novo);
  avisar('Backup restaurado', antes);
});

/* ---------- iPhone: teclado e doca ---------- */
const raiz = document.documentElement, vv = window.visualViewport;
function medir() {
  if (!vv || Math.abs(vv.scale - 1) > 0.05) return; /* com zoom de pinça não mexe */
  const aberto = innerHeight - vv.height > 100;
  raiz.style.setProperty('--teclado', (aberto ? Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop)) : 0) + 'px');
  raiz.style.setProperty('--visivel', Math.round(vv.height) + 'px');
  raiz.classList.toggle('com-teclado', aberto);
}
vv?.addEventListener('resize', medir);
vv?.addEventListener('scroll', medir);
medir();
new ResizeObserver(() => raiz.style.setProperty('--doca', $('doca').offsetHeight + 'px')).observe($('doca'));

/* ---------- puxar a tela mostra Ajustes, como no Controle ---------- */
{
  const g = $('abrir-ajustes'), folha = $('folha');
  let inicio = null, puxou = 0, puxando = false, presa = false, relogio, semClique = 0;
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
    semClique = performance.now() + 400;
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
  /* O fim do puxão não pode contar como toque no item que estava debaixo do dedo. */
  addEventListener('click', e => {
    if (performance.now() < semClique && !e.target.closest('.engrenagem')) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  g.addEventListener('click', esconder);
}

/* Outra aba do Mercado salvou: acompanha, para uma não apagar a outra. */
addEventListener('storage', e => { if (e.key === CHAVE && e.newValue !== null) { avisar(''); abrir(); desenhar(); } });

$('dica-instalar').hidden = !/iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.standalone === true;

abrir();
desenhar();

if ('serviceWorker' in navigator && isSecureContext)
  navigator.serviceWorker.register('sw.js', { scope: './', updateViaCache: 'none' }).catch(() => { /* sem offline, mas a lista funciona */ });
})();
