'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const M = require('../logica.js');

const gerador = () => { let n = 0; return () => 'i' + ++n; };
// Congela tudo: qualquer mutação do estado recebido lança TypeError.
const congelar = (o) => {
  if (o && typeof o === 'object') { Object.values(o).forEach(congelar); Object.freeze(o); }
  return o;
};
const lista = (texto, base = M.novoEstado()) => congelar(M.adicionar(congelar(base), texto, gerador()));
const encadear = (e, ...passos) => passos.reduce((s, f) => congelar(f(s)), congelar(e));
const DATA = '2026-01-02';

test('script clássico, sem vazar globais', () => {
  const ctx = vm.createContext({});
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../logica.js'), 'utf8'), ctx);
  assert.deepEqual(Object.keys(ctx), ['Mercado']);
  assert.deepEqual(M.novoEstado(), { v: 1, itens: [], listas: [], atual: null, historico: [], catalogo: {}, apelidos: {}, mercados: {}, cfg: { tema: 'auto' } });
});

test('chave', () => {
  assert.equal(M.chave('  Pão   de\tAÇÚCAR '), 'pao de acucar');
  assert.equal(M.chave('Pa\u0303o'), M.chave('Pão'));
  assert.equal(M.chave(null), '');
});

test('interpretar', () => {
  const casos = [
    ['leite 2', 'Leite', 2, 'un'], ['2 leite', 'Leite', 2, 'un'], ['tomate 500g', 'Tomate', 500, 'g'], ['1,5 kg de carne', 'Carne', 1.5, 'kg'],
    ['2x arroz', 'Arroz', 2, 'un'], ['arroz x2', 'Arroz', 2, 'un'], ['coca 2L', 'Coca', 2, 'L'], ['ovos 1 dz', 'Ovos', 1, 'dz'],
    ['2 dúzias de ovos', 'Ovos', 2, 'dz'], ['3 PACOTES de café', 'Café', 3, 'pct'], ['água', 'Água', 1, 'un'], ['2 gelatina', 'Gelatina', 2, 'un'],
    ['2 limões', 'Limões', 2, 'un'], ['2 coca 2L', 'Coca 2L', 2, 'un'], ['vitamina b12', 'Vitamina b12', 1, 'un'], ['7up', '7up', 1, 'un'],
    ['shampoo 2 em 1', 'Shampoo 2 em 1', 1, 'un'], ['feijão tipo 1', 'Feijão tipo 1', 1, 'un'], ['presunto 1.500 g', 'Presunto', 1500, 'g'],
    ['carne 1.500 kg', 'Carne', 1.5, 'kg'], ['leite 0', 'Leite 0', 1, 'un'], ['- leite 2', 'Leite', 2, 'un'], ['tomate: 3', 'Tomate', 3, 'un'],
    ['refrigerante de 2L', 'Refrigerante', 2, 'L'], ['__proto__', '__proto__', 1, 'un'],
  ];
  for (const [t, nome, qtd, un] of casos) assert.deepEqual(M.interpretar(t), { nome, qtd, un }, t);
  for (const t of ['', '   ', '2', '2 kg', ',', null, undefined, 3]) assert.equal(M.interpretar(t), null, String(t));
});

test('adivinharCorredor', () => {
  const casos = {
    Hortifruti: ['TOMATES', 'limões', 'maçã', 'Batata doce', 'cheiro-verde', 'ovos'], Carnes: ['carne moída', 'peito de frango', 'linguiça'],
    'Frios e laticínios': ['Leite', 'queijo mussarela', 'iogurtes'], Padaria: ['pães', 'pão francês', 'pão de cachorro quente'],
    Mercearia: ['arroz', 'leite condensado', 'creme de leite', 'molho de tomate', 'batata palha', 'caldo de carne', 'vinagres'],
    Bebidas: ['Coca-Cola', 'suco de laranja', 'água de coco', 'garrafa de água'], Congelados: ['pizza', 'pão de queijo congelado', 'batata frita'],
    Limpeza: ['água sanitária', 'sabão em pó', 'papel toalha', 'saco de lixo'], Higiene: ['papel higiênico', 'creme dental', 'absorventes'],
    Pet: ['ração', 'areia de gato', 'shampoo para cachorro'], Outros: ['xpto', '', 'constructor', '__proto__', null],
  };
  for (const [c, nomes] of Object.entries(casos)) for (const n of nomes) assert.equal(M.adivinharCorredor(n), c, String(n));
});

test('adicionar: separadores, vírgula decimal e criação do produto', () => {
  const e = lista('1,5 kg de carne, leite 2; pão\n\novos 1 dz\r\ntomate 500g,');
  assert.deepEqual(e.itens.map((i) => [i.nome, i.qtd, i.un]), [['Carne', 1.5, 'kg'], ['Leite', 2, 'un'], ['Pão', 1, 'un'], ['Ovos', 1, 'dz'], ['Tomate', 500, 'g']]);
  assert.deepEqual(e.itens[0], { id: 'i1', nome: 'Carne', qtd: 1.5, un: 'kg', corredor: 'Carnes', preco: null, pego: false });
  assert.deepEqual(e.catalogo.tomate, { nome: 'Tomate', corredor: 'Hortifruti', un: 'kg', vezes: 0, ultimoPreco: null, precoData: null, precos: {} });
  assert.deepEqual(lista(' , ;\n').itens, []);
  assert.equal(new Set(M.adicionar(e, 'uva, café', () => 'i1').itens.map((i) => i.id)).size, 7);
});

test('adicionar: repetidos somam só se não pegos e na mesma unidade', () => {
  let e = lista('Pão 0,1 kg, pao 0,2kg, pão 2');
  assert.deepEqual(e.itens.map((i) => [i.nome, i.qtd, i.un]), [['Pão', 0.3, 'kg'], ['Pão', 2, 'un']]);
  e = encadear(e, (s) => M.alternar(s, s.itens[1].id), (s) => M.adicionar(s, 'pão 3', () => 'novo'));
  assert.deepEqual(e.itens.map((i) => [i.qtd, i.pego]), [[0.3, false], [2, true], [3, false]]);
  e = encadear(lista('leite 2'), (s) => M.editar(s, 'i1', { preco: 900 }), (s) => M.adicionar(s, 'leite', gerador()));
  assert.deepEqual([e.itens[0].qtd, e.itens[0].preco], [3, null]);
});

test('adicionar: usa corredor e unidade do catálogo', () => {
  const base = M.criarProduto(M.novoEstado(), { nome: 'Tomate', corredor: 'Outros', un: 'kg' });
  const u = (t) => { const i = lista(t, base).itens[0]; return [i.qtd, i.un, i.corredor]; };
  assert.deepEqual(u('tomate'), [1, 'kg', 'Outros']);
  assert.deepEqual(u('1 TOMATE'), [1, 'un', 'Outros']);
  assert.deepEqual(u('tomate 500g'), [500, 'g', 'Outros']);
});

test('editar', () => {
  const e = lista('leite 2, pão');
  const f = congelar(M.editar(e, 'i1', { nome: '  leite  integral ', qtd: 3, un: 'L', corredor: 'Bebidas', preco: 1250, id: 'x', lixo: 1 }));
  assert.deepEqual(f.itens[0], { id: 'i1', nome: 'leite integral', qtd: 3, un: 'L', corredor: 'Bebidas', preco: 1250, pego: false });
  assert.equal(f.catalogo['leite integral'].corredor, 'Bebidas');
  assert.equal(M.editar(f, 'i1', { preco: null }).itens[0].preco, null);
  assert.deepEqual(M.editar(f, 'i1', { nome: ' ', qtd: NaN, un: 'xx', corredor: 'Lua', preco: 1.5 }).itens[0], f.itens[0]);
  assert.equal(M.editar(e, 'nada', { qtd: 9 }), e);
});

test('alternar, remover e porCorredor', () => {
  const e = lista('detergente, tomate, alface');
  const f = congelar(M.alternar(e, 'i2'));
  assert.deepEqual(M.alternar(f, 'i2'), e);
  assert.deepEqual(M.porCorredor(f).map((g) => [g.corredor, g.itens.map((i) => i.nome)]), [['Hortifruti', ['Alface', 'Tomate']], ['Limpeza', ['Detergente']]]);
  assert.deepEqual(M.remover(f, 'i1').itens.map((i) => i.id), ['i2', 'i3']);
  assert.equal(M.alternar(e, 'z'), e);
  assert.equal(M.remover(e, 'z'), e);
});

test('estimar e resumo, com conversão de unidades', () => {
  let e = M.criarProduto(M.novoEstado(), { nome: 'Tomate', un: 'kg', preco: 899 });
  e = M.criarProduto(e, { nome: 'Leite', un: 'L', preco: 500 });
  e = lista('tomate 500g, tomate 2kg, tomate 3, leite 300ml, pão 2', e);
  assert.deepEqual(e.itens.map((i) => M.estimar(e, i)), [450, 1798, null, 150, null]);
  e = encadear(e, (s) => M.editar(s, 'i5', { preco: 700 }), (s) => M.alternar(s, 'i5'), (s) => M.alternar(s, 'i1'));
  assert.deepEqual(M.resumo(e), { total: 5, pegos: 2, valor: 700, semPreco: 1, estimado: 3098, semEstimativa: 1 });
});

test('finalizar', () => {
  let e = lista('leite 2, pão, café');
  assert.equal(M.finalizar(e, { data: DATA, total: 5, id: 'h' }), e);
  e = encadear(e, (s) => M.editar(s, 'i1', { preco: 900 }), (s) => M.alternar(s, 'i1'), (s) => M.alternar(s, 'i2'));
  const f = congelar(M.finalizar(e, { data: DATA, total: 1000, id: () => 'h1' }));
  assert.deepEqual(f.itens.map((i) => i.nome), ['Café']);
  assert.deepEqual(f.historico, [{ id: 'h1', nome: null, data: DATA, total: 1000, mercado: null, itens: [
    { nome: 'Leite', qtd: 2, un: 'un', corredor: 'Frios e laticínios', preco: 900 }, { nome: 'Pão', qtd: 1, un: 'un', corredor: 'Padaria', preco: null }] }]);
  assert.deepEqual([f.catalogo.leite.vezes, f.catalogo.leite.ultimoPreco, f.catalogo.pao.ultimoPreco, f.catalogo.cafe.vezes], [1, 450, null, 0]);
  // compra sem preço, em outra unidade: conserva unidade e preço
  const h = encadear(f, (s) => M.adicionar(s, 'leite 1L', () => 'n'), (s) => M.alternar(s, 'n'), (s) => M.finalizar(s, { data: DATA, id: 'h2' }));
  assert.deepEqual([h.catalogo.leite.un, h.catalogo.leite.vezes, h.catalogo.leite.ultimoPreco], ['un', 2, 450]);
  assert.deepEqual(h.historico.map((c) => [c.id, c.total]), [['h1', 1000], ['h2', 0]]);
  assert.throws(() => M.finalizar(e, { data: '02/01/2026', id: 'h' }), Error);
});

test('finalizar: preço por unidade, unidade incompatível e linhas repetidas', () => {
  const kg = M.criarProduto(M.novoEstado(), { nome: 'Tomate', un: 'kg', preco: 100 });
  const compra = (texto, preco) => encadear(lista(texto, kg), (s) => M.editar(s, 'i1', { preco }), (s) => M.alternar(s, 'i1'), (s) => M.finalizar(s, { data: DATA, id: 'h' })).catalogo.tomate;
  assert.deepEqual([compra('tomate 500g', 450).un, compra('tomate 500g', 450).ultimoPreco], ['kg', 900]);
  // nunca "R$ 3 por kg" vindo de R$ 3 por unidade
  assert.deepEqual([compra('tomate 2', 600).un, compra('tomate 2', 600).ultimoPreco], ['un', 300]);
  const e = encadear(lista('tomate 1kg, tomate 2'), (s) => M.alternar(s, 'i1'), (s) => M.alternar(s, 'i2'), (s) => M.finalizar(s, { data: DATA, id: 'h' }));
  assert.equal(e.catalogo.tomate.vezes, 1);
});

test('sugestoes', () => {
  const p = (nome, vezes) => ({ nome, corredor: 'Outros', un: 'un', vezes, ultimoPreco: null });
  const base = { ...M.novoEstado(), catalogo: { a: p('A', 1), b: p('B', 5), c: p('C', 3), d: p('D', 3) } };
  assert.deepEqual(M.sugestoes(lista('B', base)).map((s) => s.nome), ['C', 'D', 'A']);
  assert.deepEqual(M.sugestoes(base, 1), [{ nome: 'B', corredor: 'Outros', un: 'un', ultimoPreco: null }]);
});

test('criarProduto', () => {
  const e = congelar(M.criarProduto(congelar(M.novoEstado()), { nome: '  pão   francês ', preco: 1290, un: 'kg' }));
  assert.deepEqual(e.catalogo, { 'pao frances': { nome: 'Pão francês', corredor: 'Padaria', un: 'kg', vezes: 0, ultimoPreco: 1290, precoData: null, precos: {} } });
  assert.equal(M.criarProduto(e, { nome: ' ' }), e);
  assert.deepEqual(M.criarProduto(e, { nome: 'Pao Frances', corredor: 'Outros' }).catalogo['pao frances'], { nome: 'Pao Frances', corredor: 'Outros', un: 'kg', vezes: 0, ultimoPreco: 1290, precoData: null, precos: {} });
  assert.equal(M.criarProduto(e, { nome: 'Coca 2L' }).catalogo['coca 2l'].nome, 'Coca 2L');
  const g = M.criarProduto(e, { nome: 'Presunto', un: 'g', preco: 4000 }).catalogo.presunto;
  assert.deepEqual([g.un, g.ultimoPreco], ['kg', 4000]);
});

const linhaNota = (o) => ({ nomeNota: 'LTE', nome: 'Leite', qtd: 2, un: 'un', precoUn: 500, total: 1000, ...o });

test('editarProduto e removerProduto', () => {
  const e = encadear(M.novoEstado(), (s) => M.criarProduto(s, { nome: 'Pão' }), (s) => M.importarNota(s, [linhaNota()], { registrarCompra: true, data: DATA, id: 'h' }), (s) => M.marcarProduto(s, 'leite', () => 'x'));
  const f = congelar(M.editarProduto(e, 'leite', { nome: 'Leite integral', corredor: 'Bebidas' }));
  assert.deepEqual(Object.keys(f.catalogo).sort(), ['leite integral', 'pao']);
  assert.deepEqual(f.apelidos, { lte: 'leite integral' });
  assert.deepEqual([f.itens[0].nome, f.itens[0].corredor, f.catalogo['leite integral'].ultimoPreco], ['Leite integral', 'Bebidas', 500]);
  assert.throws(() => M.editarProduto(e, 'leite', { nome: 'pao' }), /Já existe/);
  assert.equal(M.editarProduto(e, 'nada', { nome: 'x' }), e);
  assert.equal(M.editarProduto(e, 'leite', { un: 'L' }).catalogo.leite.ultimoPreco, null);
  assert.equal(M.editarProduto(e, 'leite', { un: 'L', preco: 499 }).catalogo.leite.ultimoPreco, 499);
  assert.equal(M.editarProduto(e, 'leite', { ultimoPreco: 620 }).catalogo.leite.ultimoPreco, 620);
  assert.equal(M.editarProduto(e, 'leite', { ultimoPreco: null }).catalogo.leite.ultimoPreco, null);
  const g = M.removerProduto(e, 'leite');
  assert.deepEqual([Object.keys(g.catalogo), g.apelidos, g.historico], [['pao'], {}, e.historico]);
  assert.equal(M.removerProduto(e, 'constructor'), e);
});

test('código de barras com barra ou colchete no meio não gruda no nome', () => {
  for (const cod of ['7891478/62961', '789717/7130416', '7893213026821]1', '78947//79264/6']) {
    const [x] = M.interpretarNota(`${cod} IOGURTE MORANGO 170G\n  2 UN x 3,00   6,00`);
    assert.deepEqual([x.nome, x.total], ['IOGURTE MORANGO 170G', 600], cod);
  }
  // o nº do item mal lido, antes do código de 13 números, também sai
  for (const n of ['8011', 'OO5']) assert.equal(M.interpretarNota(`${n} 7890970457729 ARROZ BRANCO\n  2 UN x 3,00   6,00`)[0].nome, 'ARROZ BRANCO');
  for (const cod of ['J4321', 'TB96444934457']) assert.equal(M.interpretarNota(`${cod} ARROZ BRANCO\n  2 UN x 3,00   6,00`)[0].nome, 'ARROZ BRANCO');
  assert.equal(M.interpretarNota('CREAM 1/2 SAL\n  2 UN x 3,00   6,00')[0].nome, 'CREAM 1/2 SAL');
});

// Leituras fictícias da mesma nota de três linhas por item; `troca` são os erros de cada uma.
const leitura = (...troca) => troca.reduce((t, [de, para]) => { assert.ok(t.includes(de), de); return t.replace(de, para); },
  `Data: 10/03/2026 09:00
11111 ARROZ BRANCO
UN
1,000   R$ 31,99   R$ 31,99
22222 LEITE BOM
UN
1,000   R$ 7,29   R$ 7,29
22222 LEITE BOM
UN
1,000   R$ 7,29   R$ 7,29
33333 UVA PASSA
KG
0,500   R$ 10,00   R$ 5,00
Valor Total R$ 51,57
Valor a Pagar R$ 51,57`);
const BOA = [['ARROZ BRANCO', 1, 3199], ['LEITE BOM', 2, 1458], ['UVA PASSA', 0.5, 500]];
const resumir = (r) => r.linhas.map((l) => [l.nome, l.qtd, l.total]);

test('interpretarLeituras: uma leitura boa basta', () => {
  const r = M.interpretarLeituras([leitura()]);
  assert.deepEqual([resumir(r), r.total, r.fechou, r.data], [BOA, 5157, true, '2026-03-10']);
  assert.deepEqual(M.interpretarLeituras(['nada aqui']), { linhas: [], data: null, total: null, fechou: false });
});

test('interpretarLeituras: uma leitura corrige a outra', () => {
  const a = leitura(['R$ 31,99   R$ 31,99', 'R$ 31,39   R$ 31,89']);
  const b = leitura(['0,500   R$ 10,00', 'O,5OO   R$ 1D,00'], ['LEITE BOM', 'LETTE BOM']);
  assert.equal(M.interpretarLeituras([a]).fechou, false);
  const r = M.interpretarLeituras([a, b]);
  assert.deepEqual([resumir(r), r.fechou], [BOA, true]);
});

test('interpretarLeituras: total mal lido não muda o valor de um item', () => {
  // o 9 lido como 8 no total e num item: a soma "fecharia" com 1 centavo a menos
  const ruim = leitura(['R$ 31,99   R$ 31,99', 'R$ 31,99   R$ 31,98'], ['Total R$ 51,57', 'Total R$ 51,56']);
  assert.equal(M.interpretarNota(ruim)[0].duvida, true);
  const r = M.interpretarLeituras([ruim, ruim]);
  assert.equal(r.fechou, false);
  assert.equal(r.linhas[0].duvida, true);
  const s = M.interpretarLeituras([ruim, leitura()]);
  assert.deepEqual([resumir(s), s.total, s.fechou], [BOA, 5157, true]);
});

test('interpretarLeituras: linha perdida volta e sujeira não entra calada', () => {
  const semUva = leitura(['33333 UVA PASSA\nKG\n0,500   R$ 10,00   R$ 5,00\n', '']);
  assert.deepEqual(resumir(M.interpretarLeituras([semUva, leitura()])), BOA);
  const sujeira = leitura(['Valor Total', '44444 COISA RUIM\nUN\n1,000   R$ 9,00   R$ 9,00\nValor Total']);
  assert.deepEqual(resumir(M.interpretarLeituras([sujeira, leitura()])), BOA);
  // sem total para tirar a prova, o que só uma leitura viu fica marcado
  const semTotal = (t) => t.replace(/Valor.*$/gm, '');
  const r = M.interpretarLeituras([sujeira, leitura(), leitura()].map(semTotal));
  assert.deepEqual([r.fechou, r.linhas.map((l) => !!l.duvida)], [false, [false, false, false, true]]);
});

test('sujeira na beirada e valor ilegível não fazem o produto sumir', () => {
  for (const [a, b, c] of [['| ', '| ', '| '], ['| ', '', ''], ['À ', "' ", 'h '], ['— ', 'b ', "' "]]) {
    const [x] = M.interpretarNota(`${a}7770 SUCO BOM 240G\n${b}UN\n${c}1,000   R$ 3.19   R$ 3,19`);
    assert.deepEqual([x.nome, x.un, x.total, x.duvida], ['SUCO BOM 240G', 'un', 319, undefined], a);
  }
  const l = M.interpretarNota(leitura(['33333 UVA PASSA\nKG\n0,500   R$ 10,00   R$ 5,00', '33333 UVA PASSA\nKG']));
  assert.deepEqual(l[2], { nome: 'UVA PASSA', qtd: 1, un: 'kg', precoUn: null, total: null, duvida: true });
});

test('apagarProdutos e devolverProdutos', () => {
  const e = encadear(M.novoEstado(), (s) => M.criarProduto(s, { nome: 'Pão', preco: 100, data: DATA }), (s) => M.importarNota(s, [linhaNota()], { registrarCompra: true, data: DATA, id: 'h', mercado: 'Alfa' }), (s) => M.marcarProduto(s, 'leite', () => 'x'));
  const vazio = congelar(M.apagarProdutos(e));
  assert.deepEqual([vazio.catalogo, vazio.apelidos], [{}, {}]);
  assert.deepEqual([vazio.itens, vazio.listas, vazio.historico, vazio.mercados], [e.itens, e.listas, e.historico, e.mercados]);
  assert.deepEqual(M.devolverProdutos(vazio, e), e);
  // o que foi criado depois vale mais que o antigo, sem perder os preços dos outros mercados
  const depois = encadear(vazio, (s) => M.importarNota(s, [linhaNota({ precoUn: 700, total: 700, qtd: 1 })], { data: DATA, mercado: 'Beta' }), (s) => M.criarProduto(s, { nome: 'Uva' }));
  const f = congelar(M.devolverProdutos(depois, e));
  assert.deepEqual(Object.keys(f.catalogo).sort(), ['leite', 'pao', 'uva']);
  assert.equal(f.catalogo.leite.ultimoPreco, 700);
  assert.deepEqual(Object.keys(f.catalogo.leite.precos).sort(), ['alfa', 'beta']);
  assert.equal(f.catalogo.pao.ultimoPreco, 100);
  assert.equal(f.apelidos.lte, 'leite');
  // em outra unidade, o preço antigo não se mistura
  const emKg = congelar(M.criarProduto(vazio, { nome: 'Leite', un: 'kg' }));
  assert.deepEqual(M.devolverProdutos(emKg, e).catalogo.leite, emKg.catalogo.leite);
});

test('devolverCompra e devolverLista', () => {
  const e = encadear(M.novoEstado(), (s) => M.importarNota(s, [linhaNota()], { registrarCompra: true, data: DATA, id: 'h' }), (s) => M.novaLista(s, { id: 'l', data: DATA }), (s) => M.marcarProduto(s, 'leite', () => 'x'), (s) => M.fecharLista(s));
  const semCompra = congelar(M.apagarCompra(e, 'h'));
  assert.deepEqual(M.devolverCompra(semCompra, e.historico[0]), e);
  assert.equal(M.devolverCompra(e, e.historico[0]), e);
  const semLista = congelar(M.apagarLista(e, 'l'));
  assert.deepEqual(M.devolverLista(semLista, e.listas[0]), e);
  assert.equal(M.devolverLista(e, e.listas[0]), e);
});

test('produtos e marcarProduto', () => {
  let e = ['Uva', 'Água', 'banana', 'Ácido'].reduce((s, nome) => congelar(M.criarProduto(s, { nome })), congelar(M.novoEstado()));
  assert.deepEqual(M.produtos(e).map((p) => p.nome), ['Ácido', 'Água', 'Banana', 'Uva']);
  e = congelar(M.marcarProduto(e, 'uva', () => 'x'));
  assert.deepEqual(e.itens, [{ id: 'x', nome: 'Uva', qtd: 1, un: 'un', corredor: 'Hortifruti', preco: null, pego: false }]);
  assert.deepEqual(M.produtos(e)[3], { chave: 'uva', nome: 'Uva', corredor: 'Hortifruti', un: 'un', ultimoPreco: null, precoData: null, vezes: 0, naLista: true });
  assert.deepEqual(M.marcarProduto(e, 'uva', () => 'y').itens, []);
  const pego = congelar(M.alternar(e, 'x'));
  assert.equal(M.marcarProduto(pego, 'uva', () => 'y'), pego);
  assert.equal(M.marcarProduto(e, 'toString', () => 'y'), e);
});

test('nomes perigosos percorrem o ciclo inteiro', () => {
  for (const n of ['__proto__', 'constructor', 'toString']) {
    const k = M.chave(n);
    const e = encadear(M.novoEstado(), (s) => M.criarProduto(s, { nome: n, corredor: 'Pet' }), (s) => M.marcarProduto(s, k, () => 'i1'),
      (s) => M.editar(s, 'i1', { preco: 100 }), (s) => M.alternar(s, 'i1'), (s) => M.finalizar(s, { data: DATA, total: 100, id: 'h' }),
      (s) => M.importarNota(s, [linhaNota({ nomeNota: '__proto__' })], { data: DATA }), (s) => M.normalizar(JSON.parse(JSON.stringify(s))));
    assert.deepEqual(Object.keys(e.catalogo).sort(), [k, 'leite'].sort());
    assert.equal(Object.getPrototypeOf(e.catalogo), Object.prototype);
    assert.equal(M.casarNota(e, [{ nome: '__proto__' }])[0].chaveProduto, 'leite');
    assert.equal(M.produtos(e).find((p) => p.chave === k).corredor, 'Pet');
    assert.deepEqual(Object.keys(M.editarProduto(e, k, { nome: 'Normal' }).catalogo).sort(), ['leite', 'normal']);
  }
  assert.equal(M.casarNota(M.novoEstado(), [{ nome: 'constructor' }])[0].chaveProduto, null);
  assert.equal({}.corredor, undefined);
});

test('normalizar: rejeita o que não é backup', () => {
  for (const x of [null, undefined, 1, 'x', [], {}, { v: 1 }, { itens: [] }, { v: 2, itens: [] }, { v: 1, itens: {} }, { v: 1, itens: [], historico: 'x' }, { v: 1, itens: [], catalogo: [] }, { v: 1, itens: [], apelidos: 3 }])
    assert.throws(() => M.normalizar(x), Error, JSON.stringify(x));
});

test('normalizar: ida e volta idêntica e conserto de campos', () => {
  const e = encadear(lista('leite 2, pão', M.novaLista(M.novoEstado(), { id: 'l', data: DATA })), (s) => M.alternar(s, 'i1'), (s) => M.finalizar(s, { data: DATA, total: 10, id: 'h' }), (s) => M.importarNota(s, [linhaNota()], { data: DATA }));
  assert.deepEqual(M.normalizar(e), e);
  assert.notEqual(M.normalizar(e).itens[0], e.itens[0]);
  assert.deepEqual(M.normalizar({ v: 1, itens: [] }), M.novoEstado());
  const n = M.normalizar(congelar({ v: 1, extra: 1, itens: [
    { id: 'a', nome: ' Leite ', qtd: -1, un: 'zz', corredor: 'Lua', preco: 1.5, pego: 'sim', lixo: 1 },
    { id: 'a', nome: 'Pão', qtd: 2, un: 'kg', corredor: 'Outros', preco: 0, pego: true }, null, 3, { nome: '' }, { nome: {} }],
  historico: [null, { id: 'h', data: '2026-02-30', total: 1, itens: [] }, { data: '2026-02-28', total: 'x', itens: [{ nome: 'A', preco: 7 }, null] }],
  catalogo: { 'PÃO': { nome: 'Pão', vezes: -3, corredor: 1, un: null, ultimoPreco: 'x' }, ruim: null },
  apelidos: { 'PÃO FR': 'pao', x: 'sumiu', y: 3, z: '__proto__' } }));
  assert.deepEqual(n.listas[0].itens[0], { id: 'a', nome: 'Leite', qtd: 1, un: 'un', corredor: 'Frios e laticínios', preco: null, pego: false });
  assert.equal(n.listas[0].itens.length, 2);
  assert.notEqual(n.listas[0].itens[1].id, 'a');
  assert.deepEqual([n.historico.length, n.historico[0].total], [1, 7]);
  assert.deepEqual(n.catalogo, { pao: { nome: 'Pão', corredor: 'Padaria', un: 'un', vezes: 0, ultimoPreco: null, precoData: null, precos: {} } });
  assert.deepEqual(n.apelidos, { 'pao fr': 'pao' });
});

test('lerPreco e fmt', () => {
  const casos = { '4,50': 450, '4.50': 450, 'R$ 1.234,56': 123456, 7: 700, 'R$\u00a04,5': 450, '1.234': 123400, '1234,56': 123456, 0: 0, ',50': 50, '4,': 400, '1.15': 115, '19,99': 1999, '1,234.56': 123456 };
  for (const [t, c] of Object.entries(casos)) assert.equal(M.lerPreco(t), c, t);
  for (const t of ['', ' ', 'abc', '-4', '4,567', '0.500', '1,2,3', '12.34,50', ',', 'R$', '4 50', '1e3', '9'.repeat(30), null, undefined]) assert.equal(M.lerPreco(t), null, String(t));
  for (const [c, t] of [[450, 'R$ 4,50'], [0, 'R$ 0,00'], [5, 'R$ 0,05'], [123456789, 'R$ 1.234.567,89'], [-450, '-R$ 4,50'], [null, '']]) assert.equal(M.fmt(c), t);
});

// ---------- data do preço ----------

test('nota mais nova troca o preço; mais antiga não; mesma data troca', () => {
  const importar = (s, precoUn, data, o) => congelar(M.importarNota(s, [linhaNota({ qtd: 1, precoUn, total: precoUn, ...o })], { data, id: 'h', registrarCompra: true }));
  const ver = (s) => { const { un, ultimoPreco, precoData, vezes } = s.catalogo.leite; return [un, ultimoPreco, precoData, vezes]; };
  const e = importar(congelar(M.novoEstado()), 579, '2026-12-20');
  assert.deepEqual(ver(e), ['un', 579, '2026-12-20', 1]);
  assert.deepEqual(ver(importar(e, 610, '2026-12-27')), ['un', 610, '2026-12-27', 2]);
  assert.deepEqual(ver(importar(e, 600, '2026-12-20')), ['un', 600, '2026-12-20', 2]);
  const velha = importar(e, 410, '2026-11-01');
  assert.deepEqual(ver(velha), ['un', 579, '2026-12-20', 2]);
  assert.deepEqual([velha.historico.length, velha.historico[1].total], [2, 410]);
  assert.equal(M.produtos(velha)[0].precoData, '2026-12-20');
  // a unidade segue a mesma regra
  assert.deepEqual(ver(importar(e, 410, '2026-11-01', { un: 'L' })), ['un', 579, '2026-12-20', 2]);
  assert.deepEqual(ver(importar(e, 410, '2026-12-21', { un: 'L' })), ['L', 410, '2026-12-21', 2]);
  // sem preço legível, nem preço nem data mudam
  assert.deepEqual(ver(importar(e, null, '2026-12-27')), ['un', 579, '2026-12-20', 2]);
  for (const o of [{}, undefined, { data: '2026-02-30' }]) assert.throws(() => M.importarNota(e, [linhaNota()], o), Error);
});

test('finalizar respeita a data do preço', () => {
  const comprar = (data) => encadear(M.criarProduto(M.novoEstado(), { nome: 'Leite', preco: 579, data: '2026-12-20' }), (s) => M.marcarProduto(s, 'leite', () => 'i'),
    (s) => M.editar(s, 'i', { preco: 410 }), (s) => M.alternar(s, 'i'), (s) => M.finalizar(s, { data, id: 'h' })).catalogo.leite;
  assert.deepEqual([comprar('2026-12-19').ultimoPreco, comprar('2026-12-19').precoData], [579, '2026-12-20']);
  assert.deepEqual([comprar('2026-12-20').ultimoPreco, comprar('2026-12-21').precoData], [410, '2026-12-21']);
});

test('preço manual sempre vale e carrega a data', () => {
  const e = congelar(M.criarProduto(M.novoEstado(), { nome: 'Leite', preco: 579, data: '2026-12-20' }));
  const ver = (m) => { const { ultimoPreco, precoData } = M.editarProduto(e, 'leite', m).catalogo.leite; return [ultimoPreco, precoData]; };
  assert.deepEqual(ver({ preco: 400, data: '2026-01-01' }), [400, '2026-01-01']);
  assert.deepEqual(ver({ ultimoPreco: 400, data: '2026-12-27' }), [400, '2026-12-27']);
  assert.deepEqual(ver({ preco: 400 }), [400, null]);
  assert.deepEqual(ver({ preco: null, data: '2026-12-27' }), [null, null]);
  assert.deepEqual(ver({ corredor: 'Outros', data: '2026-12-27' }), [579, '2026-12-20']);
  assert.deepEqual(ver({ un: 'L' }), [null, null]);
  assert.deepEqual(ver({ un: 'L', preco: 579, data: '2026-12-27' }), [579, '2026-12-27']);
});

test('backup sem precoData vira null e aceita qualquer nota', () => {
  const p = { nome: 'Leite', corredor: 'Outros', un: 'un', vezes: 1, ultimoPreco: 579 };
  const ler = (extra) => congelar(M.normalizar({ v: 1, itens: [], catalogo: { leite: { ...p, ...extra } } }));
  assert.equal(ler({}).catalogo.leite.precoData, null);
  assert.equal(ler({ precoData: '2026-02-30' }).catalogo.leite.precoData, null);
  assert.equal(ler({ precoData: DATA }).catalogo.leite.precoData, DATA);
  assert.equal(ler({ precoData: DATA, ultimoPreco: null }).catalogo.leite.precoData, null);
  assert.equal(M.importarNota(ler({}), [linhaNota({ precoUn: 410, total: 820 })], { data: '2020-01-01' }).catalogo.leite.ultimoPreco, 410);
});

// ---------- nota fiscal ----------

const nota = (t) => M.interpretarNota(t).map((l) => [l.nome, l.qtd, l.un, l.precoUn, l.total]);

test('interpretarNota: NFC-e em duas linhas, com cabeçalho e rodapé', () => {
  assert.deepEqual(nota(`SUPERMERCADO EXEMPLO LTDA
CNPJ: 12.345.678/0001-90  IE: 123.456.789
AV BRASIL, 1500 - CENTRO
ITEM CODIGO DESCRICAO QTD UN VL UNIT VL TOTAL
001 7891000100103 LEITE COND MOCA 395G
2 UN x 4,99 9,98
002 0000000001234 BANANA PRATA
0,532 KG X 12,90    6,86
003 7891234567895 AGUA 1,5L
   1 UN X 3,00 (0,45) 3,00 F1

QTD. TOTAL DE ITENS 3
SUBTOTAL R$ 19,84
DESCONTO R$ -1,00
VALOR TOTAL R$ 18,84
CARTAO DE CREDITO 2 X 9,42 18,84
TROCO 0,00
Tributos Totais Incidentes (Lei Federal 12.741/2012) R$ 3,21
CONSUMIDOR CPF 123.456.789-00`), [
    ['LEITE COND MOCA 395G', 2, 'un', 499, 998], ['BANANA PRATA', 0.532, 'kg', 1290, 686], ['AGUA 1,5L', 1, 'un', 300, 300]]);
});

test('interpretarNota: item em uma linha, com e sem x', () => {
  assert.deepEqual(nota(`001 7891000100103 ARROZ TIPO 1 5KG 1 UN X 24,90 (3,20) 24,90
7891000100110 FEIJAO PRETO 2 UN 8,49 16,98
OLEO SOJA 900ML 3UN x 7,99
PAPEL HIG 12X30M 1 PC X 15,90 15,90
SABONETE 6X200 2 UN X 1.234,50 2.469,00 T18
QUEIJO MUSS 0.250KG X 39.90 9.97
EXTRATO DE TOMATE 1 LT 3,50 3,50
12 OVOS 1,000 CX 14,00 14,00`), [
    ['ARROZ TIPO 1 5KG', 1, 'un', 2490, 2490], ['FEIJAO PRETO', 2, 'un', 849, 1698], ['OLEO SOJA 900ML', 3, 'un', 799, 2397],
    ['PAPEL HIG 12X30M', 1, 'un', 1590, 1590], ['SABONETE 6X200', 2, 'un', 123450, 246900], ['QUEIJO MUSS', 0.25, 'kg', 3990, 997],
    ['EXTRATO DE TOMATE', 1, 'un', 350, 350], ['12 OVOS', 1, 'cx', 1400, 1400]]);
});

test('interpretarNota: página da SEFAZ em vários arranjos', () => {
  const esperado = [['LEITE INTEGRAL', 2, 'un', 499, 998], ['BANANA PRATA', 0.532, 'kg', 1290, 686]];
  assert.deepEqual(nota(`LEITE INTEGRAL (Código: 12345 )
Qtde.:2 UN: UN Vl. Unit.: 4,99 Vl. Total 9,98
BANANA PRATA (Código: 77 )
Qtde.:0,532 UN: KG Vl. Unit.: 12,9 Vl. Total 6,86
Qtd. total de itens: 2
Valor a pagar R$: 16,84`), esperado);
  assert.deepEqual(nota(`LEITE INTEGRAL (Código: 12345 )\tVl. Total
Qtde.:2
UN: UN
Vl. Unit.:\u00a0\u00a04,99
9,98
BANANA PRATA (Código: 77 ) Vl. Total
Qtde.:0,532 UN: KG Vl. Unit.: 12,90 6,86`), esperado);
  assert.deepEqual(nota('LEITE INTEGRAL (Código: 1) Qtde.:2 UN: UN Vl. Unit.: 4,99 Vl. Total 9,98 BANANA PRATA (Código: 2) Qtde.:0,532 UN: KG Vl. Unit.: 12,90 Vl. Total 6,86'), esperado);
  assert.deepEqual(nota('LEITE\nQtde.:2 UN: UN Vl. Unit.: 4,99 Vl. Total 99,8'), [['LEITE', 2, 'un', null, null]]);
});

test('interpretarNota: corrige OCR só quando a conta confirma', () => {
  assert.deepEqual(nota('001 789l000100103 CAFE 500G\nl UN x 18,9O 18,90'), [['CAFE 500G', 1, 'un', 1890, 1890]]);
  assert.deepEqual(nota('CAFE 500G\n2 UN x 499 9,98'), [['CAFE 500G', 2, 'un', 499, 998]]);
  assert.deepEqual(nota('BANANA\n0532 KG x 12,90 6,86'), [['BANANA', 0.532, 'kg', 1290, 686]]);
  assert.deepEqual(nota('CAFE 500G\n2 UN x 4, 99 9 ,98'), [['CAFE 500G', 2, 'un', 499, 998]]);
  assert.deepEqual(nota('PAO FRANCES\nO,532 KC X 12,90 6,86'), [['PAO FRANCES', 0.532, 'kg', 1290, 686]]);
  // a conta não fecha: vai marcada; sem total legível, vai sem preço nenhum
  for (const [t, qtd, precoUn, total] of [['2 UN x 499', 2, null, null], ['l UN x 18,9O', 1, null, null], ['2 UN x 4,99 9,9?', 2, null, null], ['2 UN x 4,99 8,98', 2, 499, 898], ['1 UN x 3,98 3,99', 1, 398, 399]])
    assert.deepEqual(M.interpretarNota('CAFE 500G\n' + t), [{ nome: 'CAFE 500G', qtd, un: 'un', precoUn, total, duvida: true }], t);
  for (const t of ['2 UN x 4,9', '2 UN x 4,99 -9,98', '0 UN x 4,99 0,00', '2 UN x ?,99 9,98']) assert.deepEqual(nota('CAFE 500G\n' + t), [], t);
  // duas colunas de valores sem unidade não viram item
  assert.deepEqual(nota('Federal 2 10,00 30,00'), []);
});

test('interpretarNota: linha ilegível não troca preço entre produtos', () => {
  assert.deepEqual(nota('001 111111 LEITE\n2 UN ? 4,?9\n002 222222 PAO\n1 UN X 5,00 5,00'), [['PAO', 1, 'un', 500, 500]]);
  assert.deepEqual(nota('001 111111 LEITE\n2 UN ? 4,?9\n#$ %\n1 UN X 5,00 5,00'), []);
  assert.deepEqual(nota('LEITE\n1 UN X 5,00 5,00\n3 UN X 2,00 6,00'), [['LEITE', 1, 'un', 500, 500]]);
  // quantidade impressa ANTES do nome: o total ao lado do nome denuncia o desencontro
  assert.deepEqual(nota('2 UN X 4,99\nLEITE 9,98\n3 UN X 2,00\nPAO 6,00'), []);
  assert.deepEqual(nota('LEITE\n2 UN X 4,99\n9,98'), [['LEITE', 2, 'un', 499, 998]]);
  assert.deepEqual(M.interpretarNota('LEITE\n2 UN X 4,99\n8,98'), [{ nome: 'LEITE', qtd: 2, un: 'un', precoUn: 499, total: 898, duvida: true }]);
});

test('interpretarNota: nome quebrado, cancelamento, vazios e texto enorme', () => {
  assert.deepEqual(nota('001 7891000100103 LEITE CONDENSADO\nTRADICIONAL 395G\n1 UN X 5,00 5,00'), [['LEITE CONDENSADO TRADICIONAL 395G', 1, 'un', 500, 500]]);
  assert.deepEqual(nota('001 1111 LEITE 1 UN X 5,00 5,00\n002 2222 PAO 1 UN X 6,00 6,00\nCANCELAMENTO DE ITEM 001 -5,00'), [['PAO', 1, 'un', 600, 600]]);
  for (const t of ['', null, undefined, 5, 'TOTAL R$ 10,00', 'LEITE 4,99', 'oi\ntudo bem']) assert.deepEqual(M.interpretarNota(t), [], String(t));
  const t0 = Date.now();
  M.interpretarNota('1 '.repeat(20000) + '\n' + '9,9'.repeat(8000) + '\n' + 'Qtde.:2 '.repeat(5000) + '\n' + '1 UN '.repeat(9000));
  assert.ok(Date.now() - t0 < 2000);
});

test('casarNota', () => {
  const e = encadear(M.novoEstado(), (s) => M.criarProduto(s, { nome: 'Pão' }), (s) => M.importarNota(s, [linhaNota()], { data: DATA }));
  assert.deepEqual(M.casarNota(e, congelar([{ nome: 'PAO', total: 1 }, { nome: 'Lte' }, { nome: 'Novo' }, { nomeNota: 'LTE', nome: 'Outro' }])).map((l) => l.chaveProduto), ['pao', 'leite', null, 'leite']);
});

test('importarNota', () => {
  const base = congelar(M.criarProduto(M.novoEstado(), { nome: 'Banana', un: 'kg', preco: 100, corredor: 'Outros' }));
  const linhas = congelar([
    { nomeNota: 'BANANA PRATA', nome: 'banana', qtd: 0.532, un: 'kg', precoUn: 1290, total: 686 },
    { nomeNota: 'PRES COZ', nome: 'Presunto', qtd: 200, un: 'g', precoUn: null, total: 800 },
    { nomeNota: 'XX', nome: 'Doce', qtd: 1, un: 'un', precoUn: 300, total: 300, corredor: 'Padaria' },
    { nomeNota: 'vazia', nome: ' ', qtd: 1, un: 'un', precoUn: 1, total: 1 }]);
  const e = congelar(M.importarNota(base, linhas, { data: DATA, id: () => 'h', registrarCompra: true }));
  assert.deepEqual(e.catalogo.banana, { nome: 'Banana', corredor: 'Outros', un: 'kg', vezes: 1, ultimoPreco: 1290, precoData: DATA, precos: {} });
  assert.deepEqual([e.catalogo.presunto.un, e.catalogo.presunto.ultimoPreco, e.catalogo.doce.corredor], ['kg', 4000, 'Padaria']);
  assert.deepEqual(e.apelidos, { 'banana prata': 'banana', 'pres coz': 'presunto', xx: 'doce' });
  assert.deepEqual([e.historico[0].id, e.historico[0].total, e.historico[0].itens[0]], ['h', 1786, { nome: 'Banana', qtd: 0.532, un: 'kg', corredor: 'Outros', preco: 686 }]);
  assert.deepEqual(M.normalizar(e), e);
  // só preços: sem histórico e sem contar compra
  const f = M.importarNota(base, linhas, { registrarCompra: false, data: DATA });
  assert.deepEqual([f.historico.length, f.catalogo.banana.vezes, f.catalogo.banana.ultimoPreco], [0, 0, 1290]);
  assert.equal(M.importarNota(base, [], { registrarCompra: true, data: DATA }), base);
  assert.throws(() => M.importarNota(base, linhas, { registrarCompra: true, data: 'x' }), Error);
});

test('importarNota: valores editados, repetição e nome revisado contra apelido antigo', () => {
  const preco = (o) => M.importarNota(M.novoEstado(), [linhaNota(o)], { data: DATA }).catalogo.leite.ultimoPreco;
  assert.deepEqual([preco({ total: 1200 }), preco({ total: null }), preco({ total: null, precoUn: null })], [600, 500, null]);
  const e = congelar(M.importarNota(M.novoEstado(), [linhaNota(), linhaNota()], { registrarCompra: true, data: DATA, id: 'h' }));
  assert.deepEqual([e.catalogo.leite.vezes, e.historico[0].itens.length, e.historico[0].total], [1, 2, 2000]);
  // "Produto novo" na revisão: não toca no produto antigo e desfaz o apelido
  const f = congelar(M.importarNota(e, [linhaNota({ nome: 'LTE', precoUn: 600, total: 1200 })], { data: DATA }));
  assert.deepEqual([f.catalogo.leite, f.catalogo.lte.ultimoPreco, f.apelidos], [e.catalogo.leite, 600, {}]);
  assert.equal(M.casarNota(f, [{ nome: 'LTE' }])[0].chaveProduto, 'lte');
});

// ---------- ajustes e mercados ----------

test('cfg.tema', () => {
  const tema = (cfg) => M.normalizar({ v: 1, itens: [], cfg }).cfg;
  assert.deepEqual([undefined, null, 3, {}, { tema: 'roxo' }, { tema: 'claro' }, { tema: 'escuro', lixo: 1 }].map(tema),
    ['auto', 'auto', 'auto', 'auto', 'auto', 'claro', 'escuro'].map((t) => ({ tema: t })));
  const e = congelar({ ...M.novoEstado(), cfg: { tema: 'escuro' } });
  assert.equal(M.adicionar(e, 'leite', gerador()).cfg, e.cfg);
});

const pagar = (e, mercado, data, nome, precoUn, o) => congelar(M.importarNota(e, [{ nomeNota: nome, nome, qtd: 1, un: 'un', precoUn, total: precoUn, ...o }], { data, id: 'h', mercado, registrarCompra: true }));
const vazio = congelar(M.novoEstado());

test('preço por mercado: cada um com a sua data', () => {
  let e = pagar(vazio, ' assaí ', '2026-12-20', 'Leite', 500);
  e = pagar(e, 'Extra', '2026-12-10', 'Leite', 450); // antiga no geral, primeira neste mercado
  assert.deepEqual([e.catalogo.leite.ultimoPreco, e.catalogo.leite.precoData], [500, '2026-12-20']);
  assert.deepEqual(M.compararProduto(e, 'leite'), [
    { mercado: 'extra', nome: 'Extra', preco: 450, data: '2026-12-10' }, { mercado: 'assai', nome: 'Assaí', preco: 500, data: '2026-12-20' }]);
  e = pagar(e, 'EXTRA', '2026-12-01', 'Leite', 100); // mais antiga que a do próprio mercado
  assert.equal(e.catalogo.leite.precos.extra.preco, 450);
  e = pagar(e, 'extra', '2026-12-10', 'Leite', 460); // mesma data
  assert.equal(e.catalogo.leite.precos.extra.preco, 460);
  assert.deepEqual(M.mercados(e), [{ chave: 'assai', nome: 'Assaí' }, { chave: 'extra', nome: 'Extra' }]);
  assert.deepEqual(e.historico.map((c) => c.mercado), ['Assaí', 'Extra', 'Extra', 'Extra']);
  const semMercado = pagar(e, undefined, '2026-12-27', 'Leite', 999);
  assert.deepEqual([semMercado.catalogo.leite.precos, semMercado.historico[4].mercado], [e.catalogo.leite.precos, null]);
  assert.deepEqual(M.normalizar(JSON.parse(JSON.stringify(e))), e);
  assert.deepEqual(M.compararProduto(e, 'nada'), []);
});

test('finalizar com mercado', () => {
  const e = encadear(lista('tomate 500g, pão'), (s) => M.editar(s, 'i1', { preco: 450 }), (s) => M.alternar(s, 'i1'), (s) => M.alternar(s, 'i2'),
    (s) => M.finalizar(s, { data: DATA, id: 'h', mercado: 'Feira' }));
  assert.deepEqual([e.historico[0].mercado, e.catalogo.tomate.precos, e.catalogo.pao.precos], ['Feira', { feira: { preco: 900, data: DATA } }, {}]);
});

test('troca de unidade nos preços por mercado', () => {
  const e = pagar(vazio, 'A', '2026-12-10', 'Tomate', 900, { un: 'kg' });
  // g converte para kg
  assert.deepEqual(pagar(e, 'B', '2026-12-11', 'Tomate', null, { un: 'g', qtd: 500, total: 400 }).catalogo.tomate.precos, { a: { preco: 900, data: '2026-12-10' }, b: { preco: 800, data: '2026-12-11' } });
  // incompatível e mais nova: a unidade muda e só fica o preço novo
  assert.deepEqual(pagar(e, 'B', '2026-12-11', 'Tomate', 300).catalogo.tomate.precos, { b: { preco: 300, data: '2026-12-11' } });
  // incompatível e mais antiga: nada muda
  assert.deepEqual(pagar(e, 'B', '2026-12-01', 'Tomate', 300).catalogo.tomate.precos, e.catalogo.tomate.precos);
  assert.deepEqual(M.editarProduto(e, 'tomate', { un: 'un', preco: 300, data: DATA }).catalogo.tomate.precos, {});
  assert.deepEqual(M.editarProduto(e, 'tomate', { un: 'g', preco: 950, data: DATA }).catalogo.tomate.precos, e.catalogo.tomate.precos);
});

test('compararLista não completa com preço de outro mercado', () => {
  let e = [['Caro', 'Leite', 500], ['Caro', 'Pão', 200], ['Barato', 'Leite', 400], ['Barato', 'Pão', 150], ['Meio', 'Leite', 100], ['Longe', 'Vela', 1]]
    .reduce((s, [m, n, p]) => pagar(s, m, DATA, n, p), vazio);
  e = congelar(M.adicionar(e, 'leite 2, pão, café, leite 1L', gerador()));
  e = congelar(M.editar(e, 'i2', { preco: 9999 })); // preço da linha não entra na comparação
  assert.deepEqual(M.compararLista(e), [
    { mercado: 'barato', nome: 'Barato', estimado: 950, comPreco: 2, total: 4, itens: [{ id: 'i1', preco: 800 }, { id: 'i2', preco: 150 }] },
    { mercado: 'caro', nome: 'Caro', estimado: 1200, comPreco: 2, total: 4, itens: [{ id: 'i1', preco: 1000 }, { id: 'i2', preco: 200 }] },
    { mercado: 'meio', nome: 'Meio', estimado: 200, comPreco: 1, total: 4, itens: [{ id: 'i1', preco: 200 }] }]);
  assert.deepEqual(M.compararLista(vazio), []);
});

test('renomearMercado e removerMercado', () => {
  const e = pagar(pagar(vazio, 'Assai', DATA, 'Leite', 500), 'Extra', DATA, 'Leite', 400);
  const f = congelar(M.renomearMercado(e, 'assai', ' Assaí Centro '));
  assert.deepEqual(M.mercados(f).map((m) => m.chave), ['assai centro', 'extra']);
  assert.deepEqual(Object.keys(f.catalogo.leite.precos), ['assai centro', 'extra']);
  assert.deepEqual(f.historico.map((c) => c.mercado), ['Assaí Centro', 'Extra']);
  assert.equal(M.mercados(M.renomearMercado(e, 'assai', 'Assaí'))[0].nome, 'Assaí');
  assert.throws(() => M.renomearMercado(e, 'assai', 'EXTRA'), /Já existe/);
  assert.equal(M.renomearMercado(e, 'assai', ' '), e);
  assert.equal(M.renomearMercado(e, 'toString', 'x'), e);
  const g = M.removerMercado(e, 'assai');
  assert.deepEqual([Object.keys(g.mercados), Object.keys(g.catalogo.leite.precos), g.historico, g.catalogo.leite.ultimoPreco], [['extra'], ['extra'], e.historico, 400]);
  assert.equal(M.removerMercado(e, 'constructor'), e);
});

test('mercado chamado __proto__', () => {
  for (const n of ['__proto__', 'constructor']) {
    const e = congelar(M.normalizar(JSON.parse(JSON.stringify(pagar(vazio, n, DATA, 'Leite', 500)))));
    assert.deepEqual(M.mercados(e).map((m) => m.chave), [n]);
    assert.equal(M.compararProduto(e, 'leite')[0].preco, 500);
    assert.equal(M.compararLista(M.marcarProduto(e, 'leite', () => 'x'))[0].estimado, 500);
    assert.deepEqual(Object.keys(M.renomearMercado(e, n, 'Ok').catalogo.leite.precos), ['ok']);
    assert.deepEqual(Object.keys(M.removerMercado(e, n).mercados), []);
  }
  assert.equal({}.preco, undefined);
});

test('normalizar: mercados ausentes ou estragados', () => {
  const p = { nome: 'Leite', corredor: 'Outros', un: 'un', vezes: 1, ultimoPreco: 5 };
  const velho = M.normalizar({ v: 1, itens: [], historico: [{ id: 'h', data: DATA, total: 1, itens: [] }], catalogo: { leite: p } });
  assert.deepEqual([velho.mercados, velho.catalogo.leite.precos, velho.historico[0].mercado], [{}, {}, null]);
  const n = M.normalizar({ v: 1, itens: [], mercados: { a: 'A', b: 3, c: ' ' }, catalogo: { leite: { ...p, precos: {
    a: { preco: 5, data: DATA, lixo: 1 }, b: { preco: 5, data: DATA }, sumiu: { preco: 5, data: DATA } } } } });
  assert.deepEqual([n.mercados, n.catalogo.leite.precos], [{ a: 'A' }, { a: { preco: 5, data: DATA } }]);
  assert.deepEqual(M.normalizar({ v: 1, itens: [], mercados: { a: 'A' }, catalogo: { leite: { ...p, precos: { a: { preco: 1.5, data: DATA } } } } }).catalogo.leite.precos, {});
  assert.throws(() => M.normalizar({ v: 1, itens: [], mercados: [] }), Error);
});

test('acharMercado', () => {
  const e = ['Extra', 'Extra Hiper', 'Dia', 'Assaí'].reduce((s, m) => pagar(s, m, DATA, 'Leite', 5), vazio);
  const casos = [
    ['ASSAI ATACADISTA LTDA\nCNPJ: 1\n001 7891000100103 LEITE EXTRA\n1 UN X 5,00 5,00', 'Assaí'],
    ['DANFE NFC-e\nEXTRA HIPER S/A CNPJ 1', 'Extra Hiper'],
    ['MERCADO NOVO\nAV EXTRA, 10\nLEITE EXTRA\n1 UN X 5,00 5,00', null],
    ['MERCADO NOVO\nITEM CODIGO DESCRICAO\nCAFE BOM DIA 1 UN X 5,00 5,00', null],
    ['MERCADO NOVO\nCAFE EXTRA (Código: 1)\nQtde.:1 UN: UN Vl. Unit.: 5,00', null],
    ['EXTRA\nCAFE 1 UN X 5,00 5,00', 'Extra'],
    ['ASSAI\nDIA', null], ['EXTRAORDINARIO', null], ['', null], [null, null]];
  for (const [t, nome] of casos) assert.equal(M.acharMercado(e, t), nome, String(t));
  assert.equal(M.acharMercado(vazio, 'ASSAI'), null);
});

// ---------- várias listas ----------

// Estado gravado pelo código publicado: v1 (f466b3a) e v2 (482ccc5) produzem exatamente este JSON.
const PUBLICADO = '{"v":1,"itens":[{"id":"x3","nome":"Pão","qtd":1,"un":"un","corredor":"Padaria","preco":null,"pego":false},{"id":"x4","nome":"Tomate","qtd":500,"un":"g","corredor":"Hortifruti","preco":null,"pego":false},{"id":"x6","nome":"Café","qtd":1,"un":"un","corredor":"Mercearia","preco":1899,"pego":true},{"id":"x7","nome":"Ovos","qtd":3,"un":"un","corredor":"Hortifruti","preco":null,"pego":false}],"historico":[{"id":"x1","data":"2026-12-10","total":686,"mercado":"Assaí","itens":[{"nome":"Banana","qtd":0.532,"un":"kg","corredor":"Hortifruti","preco":686}]},{"id":"x5","data":"2026-12-20","total":1150,"mercado":"Extra","itens":[{"nome":"Leite","qtd":2,"un":"L","corredor":"Frios e laticínios","preco":1100}]}],"catalogo":{"leite":{"nome":"Leite","corredor":"Frios e laticínios","un":"L","vezes":1,"ultimoPreco":550,"precoData":"2026-12-20","precos":{"extra":{"preco":550,"data":"2026-12-20"}}},"banana":{"nome":"Banana","corredor":"Hortifruti","un":"kg","vezes":1,"ultimoPreco":1290,"precoData":"2026-12-10","precos":{"assai":{"preco":1290,"data":"2026-12-10"}}},"pao":{"nome":"Pão","corredor":"Padaria","un":"un","vezes":0,"ultimoPreco":null,"precoData":null,"precos":{}},"tomate":{"nome":"Tomate","corredor":"Hortifruti","un":"kg","vezes":0,"ultimoPreco":null,"precoData":null,"precos":{}},"cafe":{"nome":"Café","corredor":"Mercearia","un":"un","vezes":0,"ultimoPreco":null,"precoData":null,"precos":{}},"ovos":{"nome":"Ovos","corredor":"Hortifruti","un":"un","vezes":0,"ultimoPreco":null,"precoData":null,"precos":{}}},"apelidos":{"banana prata":"banana"},"mercados":{"assai":"Assaí","extra":"Extra"},"cfg":{"tema":"escuro"}}';
const D1 = '2026-12-01', D2 = '2026-12-15';

test('migração da v1/v2: nada se perde e repetir não muda nada', () => {
  const velho = congelar(JSON.parse(PUBLICADO));
  const e = congelar(M.normalizar(velho, '2026-12-27'));
  assert.deepEqual([e.itens, e.atual, e.listas.length], [[], null, 1]);
  assert.deepEqual(e.listas[0], { id: 'lista', nome: null, data: '2026-12-27', itens: velho.itens });
  assert.equal(velho.itens.length, 4);
  for (const campo of ['catalogo', 'apelidos', 'mercados', 'cfg']) assert.deepEqual(e[campo], velho[campo], campo);
  assert.deepEqual(e.historico, velho.historico.map((c) => ({ nome: null, ...c })));
  assert.deepEqual(M.normalizar(JSON.parse(JSON.stringify(e)), '2027-01-01'), e);
  assert.deepEqual(M.abrirLista(e, 'lista').itens, velho.itens);
  assert.deepEqual(M.resumo(M.abrirLista(e, 'lista')), M.resumo(velho));
  assert.equal(M.normalizar(velho).listas[0].data, null);
  assert.equal(M.normalizar(velho, 'ontem').listas[0].data, null);
});

test('migração: sem itens não cria lista', () => {
  const e = M.normalizar({ ...JSON.parse(PUBLICADO), itens: [] }, DATA);
  assert.deepEqual([e.listas, e.atual, e.historico.length], [[], null, 2]);
});

const duas = () => encadear(M.novoEstado(), (s) => M.novaLista(s, { id: 'a', data: D1, nome: ' Mês ' }), (s) => M.adicionar(s, 'leite, pão', gerador()),
  (s) => M.novaLista(s, { id: 'b', data: D2 }), (s) => M.adicionar(s, 'uva 3', gerador()));

test('novaLista, abrirLista e fecharLista', () => {
  const e = duas();
  assert.deepEqual([e.atual, e.itens.map((i) => i.nome), e.listas.map((l) => [l.id, l.nome, l.itens.length])], ['b', ['Uva'], [['a', 'Mês', 2], ['b', null, 0]]]);
  const a = congelar(M.abrirLista(e, 'a'));
  assert.deepEqual([a.atual, a.itens.length, a.listas.map((l) => l.itens.length)], ['a', 2, [0, 1]]);
  assert.deepEqual(M.abrirLista(a, 'b'), e);
  assert.equal(M.abrirLista(e, 'b'), e);
  assert.equal(M.abrirLista(e, 'nada'), e);
  const f = congelar(M.fecharLista(e));
  assert.deepEqual([f.atual, f.itens, f.listas.map((l) => l.itens.length)], [null, [], [2, 1]]);
  assert.equal(M.fecharLista(f), f);
  for (const s of [e, a, f]) assert.deepEqual(M.normalizar(JSON.parse(JSON.stringify(s))), s);
  assert.throws(() => M.novaLista(e, { id: 'c' }), Error);
  assert.equal(M.novaLista(e, { id: () => 'a', data: D1 }).atual, 'a-2');
});

test('lista vazia e sem nome é descartada ao sair; com nome, fica', () => {
  const v = congelar(M.novaLista(M.novoEstado(), { id: 'v', data: D1 }));
  assert.deepEqual(M.fecharLista(v).listas, []);
  assert.deepEqual(M.novaLista(v, { id: 'w', data: D1 }).listas.map((l) => l.id), ['w']);
  assert.deepEqual(M.normalizar(v), v);
  assert.equal(M.fecharLista(M.renomearLista(v, 'v', 'Festa')).listas[0].nome, 'Festa');
});

test('itens sem lista não somem ao abrir outra', () => {
  const e = lista('leite', M.fecharLista(duas()));
  for (const f of [M.abrirLista(e, 'a'), M.novaLista(e, { id: 'n', data: D1 }), M.fecharLista(e)])
    assert.deepEqual(f.listas.find((l) => l.id === 'lista').itens, e.itens);
});

test('renomearLista, apagarLista e apagarCompra', () => {
  const e = duas();
  assert.deepEqual([M.renomearLista(e, 'b', ' x  y ').listas[1].nome, M.renomearLista(e, 'a', ' ').listas[0].nome], ['x y', null]);
  assert.equal(M.renomearLista(e, 'z', 'q'), e);
  const semB = M.apagarLista(e, 'b');
  assert.deepEqual([semB.atual, semB.itens, semB.listas.map((l) => l.id)], [null, [], ['a']]);
  const semA = M.apagarLista(e, 'a');
  assert.deepEqual([semA.atual, semA.itens], ['b', e.itens]);
  assert.equal(M.apagarLista(e, null), e);
  const p = congelar(JSON.parse(PUBLICADO));
  const q = M.apagarCompra(p, p.historico[0].id);
  assert.deepEqual([q.historico, q.catalogo], [[p.historico[1]], p.catalogo]);
  assert.equal(M.apagarCompra(p, 'z'), p);
});

test('finalizar com listas: o que falta fica; sem sobra, a lista sai', () => {
  const e = encadear(duas(), (s) => M.abrirLista(s, 'a'), (s) => M.alternar(s, 'i1'), (s) => M.finalizar(s, { data: D2, id: 'h1' }));
  assert.deepEqual([e.atual, e.itens.map((i) => i.nome), e.listas.length, e.historico[0].nome], ['a', ['Pão'], 2, 'Mês']);
  const f = encadear(e, (s) => M.alternar(s, 'i2'), (s) => M.finalizar(s, { data: D2, id: 'h2' }));
  assert.deepEqual([f.atual, f.itens, f.listas.map((l) => [l.id, l.itens.length]), f.historico.length], [null, [], [['b', 1]], 2]);
  assert.deepEqual(M.normalizar(JSON.parse(JSON.stringify(f))), f);
});

test('usarDeNovo', () => {
  const p = congelar(M.normalizar(JSON.parse(PUBLICADO), DATA));
  const compra = p.historico[1];
  const semLeite = congelar(M.removerProduto(p, 'leite'));
  const e = congelar(M.usarDeNovo(semLeite, compra.id, { id: 'n', data: D2, novoId: gerador() }));
  assert.deepEqual([e.atual, e.listas.length, e.historico], ['n', 2, p.historico]);
  assert.deepEqual(e.itens, [{ id: 'i1', nome: 'Leite', qtd: 2, un: 'L', corredor: compra.itens[0].corredor, preco: null, pego: false }]);
  assert.ok(e.catalogo.leite);
  assert.equal(M.usarDeNovo(p, 'z', { id: 'n', data: D2, novoId: gerador() }), p);
  assert.throws(() => M.usarDeNovo(p, compra.id, { id: 'n', novoId: gerador() }), Error);
});

test('minhasListas', () => {
  const e = encadear(duas(), (s) => M.criarProduto(s, { nome: 'Uva', preco: 500 }), (s) => M.alternar(s, 'i1'), (s) => M.novaLista(s, { id: 'c', data: D2 }));
  assert.deepEqual(M.minhasListas(e).abertas, [
    { id: 'c', nome: null, data: D2, total: 0, pegos: 0, estimado: 0 }, { id: 'b', nome: null, data: D2, total: 1, pegos: 1, estimado: 1500 },
    { id: 'a', nome: 'Mês', data: D1, total: 2, pegos: 0, estimado: 0 }]);
  assert.equal(M.minhasListas(duas()).abertas[0].total, 1); // a aberta conta os itens dela
  assert.deepEqual(M.minhasListas(JSON.parse(PUBLICADO)).feitas.map((c) => [c.data, c.nome, c.total, c.mercado, c.quantos]),
    [['2026-12-20', null, 1150, 'Extra', 1], ['2026-12-10', null, 686, 'Assaí', 1]]);
  assert.deepEqual(M.minhasListas(M.novoEstado()), { abertas: [], feitas: [] });
});

test('editarProduto alcança todas as listas', () => {
  const e = M.editarProduto(duas(), 'leite', { nome: 'Leite integral' });
  assert.equal(e.listas[0].itens[0].nome, 'Leite integral');
});

test('normalizar: atual inexistente, listas estragadas e ids perigosos', () => {
  const e = duas();
  const perdida = M.normalizar({ ...e, atual: 'sumiu' }, DATA);
  assert.deepEqual([perdida.atual, perdida.itens, perdida.listas.map((l) => l.itens.length)], [null, [], [2, 0, 1]]);
  assert.deepEqual(M.normalizar(perdida), perdida);
  assert.equal(M.normalizar({ v: 1, itens: [], atual: 'x' }).atual, null);
  assert.throws(() => M.normalizar({ v: 1, itens: [], listas: {} }), Error);
  const item = { id: 'k', nome: 'Pão', qtd: 1, un: 'un', corredor: 'Padaria', preco: null, pego: false };
  const n = M.normalizar({ v: 1, itens: [], atual: 'a', listas: [null, { id: 'a', nome: 3, data: 'x', itens: [item] }, { id: 'a', itens: [item, null] }, {}] });
  assert.deepEqual([n.atual, n.itens], ['a', [item]]);
  assert.deepEqual(n.listas.map((l) => [l.nome, l.data, l.itens.length]), [[null, null, 0], [null, null, 1], [null, null, 0]]);
  assert.equal(new Set(n.listas.map((l) => l.id)).size, 3);
  for (const id of ['__proto__', 'constructor']) {
    const p = encadear(M.novoEstado(), (s) => M.novaLista(s, { id, data: D1, nome: id }), (s) => M.adicionar(s, '__proto__', () => id), (s) => M.normalizar(JSON.parse(JSON.stringify(s))));
    assert.deepEqual([p.atual, p.itens[0].id, M.minhasListas(p).abertas[0].nome], [id, id, id]);
    assert.deepEqual(M.abrirLista(M.fecharLista(p), id), p);
    assert.deepEqual(M.apagarLista(p, id).listas, []);
  }
});

// ---------- nota em 3 linhas por item (dados fictícios) ----------

const TOPO3 = `MERCADINHO MODELO
CNPJ: 00.000.000/0001-00
RUA DAS FLORES, 10
DOCUMENTO AUXILIAR DE VENDA
Data: 05/03/2026 09:10:11 Nº 123
Operador: 9- FULANO
CODIGO         DESCRICAO
UN       LOCALIZACAO            CODIGO SIMILAR
QUANTIDADE      VALOR UNITARIO     TOTAL UNITARIO
`;
const rodape3 = (total) => `Valor Total R$          ${total}
Descontos/Acrescimos R$       o
Valor a Pagar R$        ${total}
Em Carteira: 05/04/2026: R$ ${total}
Seu total em carteira. R$ 9.999,99`;
const ler3 = (itens, total) => M.interpretarNota(TOPO3 + itens + '\n' + rodape3(total));

test('interpretarNota: 3 linhas por item, com erros de OCR', () => {
  assert.deepEqual(ler3(`10101 BOLO DE FUBA
KG
0,450                 R$ 20.00                 RS 9,O0
332 GOIABADA (CASCAO)                XO AB
xe
1.250                 R$ 8,00               R$ 10,00
4040 RICOTA
KS
2,000                 RS 5,50               HS 11.00
55555 SABAO AZUL 5 EM 1
UN
1000                 R$ 3,25               R$ 3,25`, '33,25'), [
    { nome: 'BOLO DE FUBA', qtd: 0.45, un: 'kg', precoUn: 2000, total: 900 }, { nome: 'GOIABADA (CASCAO)', qtd: 1.25, un: 'kg', precoUn: 800, total: 1000 },
    { nome: 'RICOTA', qtd: 2, un: 'kg', precoUn: 550, total: 1100 }, { nome: 'SABAO AZUL 5 EM 1', qtd: 1, un: 'un', precoUn: 325, total: 325 }]);
});

test('interpretarNota: linhas iguais viram uma só', () => {
  const chiclete = '20202 CHICLETE UVA\nUN\n1,000  R$ 2,00  R$ 2,00\n';
  assert.deepEqual(ler3(chiclete + chiclete + '20202 CHICLETE UVR\nUN\n1,000  R$ 2,00  R$ 2,00\n20202 CHICLETE UVA\nUN\n1,000  R$ 2,50  R$ 2,50', '8,50'), [
    { nome: 'CHICLETE UVA', qtd: 3, un: 'un', precoUn: 200, total: 600 }, { nome: 'CHICLETE UVA', qtd: 1, un: 'un', precoUn: 250, total: 250 }]);
});

test('interpretarNota: a soma da nota resolve a dúvida, só se houver uma única leitura', () => {
  const itens = '1111 VELA BRANCA\nUN\n1,000  R$ 4,98  R$ 4,99\n2222 PILHA GRANDE\nUN\n1,000  R$ 9,00  R$ 9,00';
  assert.deepEqual(ler3(itens, '13,99')[0], { nome: 'VELA BRANCA', qtd: 1, un: 'un', precoUn: 499, total: 499 });
  assert.deepEqual(ler3(itens, '13,98')[0], { nome: 'VELA BRANCA', qtd: 1, un: 'un', precoUn: 498, total: 498 });
  assert.deepEqual(ler3(itens, '20,00')[0], { nome: 'VELA BRANCA', qtd: 1, un: 'un', precoUn: 498, total: 499, duvida: true });
  // duas dúvidas que se compensam: não escolhe
  const troca = ler3('1111 VELA BRANCA\nUN\n1,000  R$ 4,98  R$ 4,99\n2222 PILHA GRANDE\nUN\n1,000  R$ 9,00  R$ 9,01', '13,99');
  assert.deepEqual(troca.map((l) => l.duvida), [true, true]);
  // com peso, a soma não diz se o erro é do peso ou do preço
  assert.equal(ler3('3333 UVA ROXA\nKG\n0,500  R$ 10,00  R$ 6,00', '6,00')[0].duvida, true);
});

test('interpretarNota: números ilegíveis ficam marcados e sem preço', () => {
  assert.deepEqual(ler3('1111 VELA BRANCA\nUN\n1,000  R$ 4,?8  R$ ?\n2222 PILHA GRANDE\nUN\n1,000  R$ 9,00  R$ 9,00', '13,98'), [
    { nome: 'VELA BRANCA', qtd: 1, un: 'un', precoUn: null, total: null, duvida: true }, { nome: 'PILHA GRANDE', qtd: 1, un: 'un', precoUn: 900, total: 900 }]);
  // unidade ilegível e quantidade inteira: pode ser kg ou un
  assert.equal(ler3('1111 VELA BRANCA\nQZ\n1,000  R$ 4,98  R$ 4,98', '4,98')[0].duvida, true);
  // dúvida salva sem correção não grava preço inventado
  const l = ler3('1111 VELA BRANCA\nUN\n1,000  R$ 4,?8  R$ ?', '9,00');
  assert.equal(M.importarNota(vazio, l, { data: DATA }).catalogo['vela branca'].ultimoPreco, null);
});

test('dadosDaNota', () => {
  const d = M.dadosDaNota(TOPO3 + '1111 VELA BRANCA\nUN\n1,000  R$ 4,98  R$ 4,98\n' + rodape3('4,98'));
  assert.deepEqual(d, { data: '2026-03-05', total: 498, aPagar: 498, cabecalho: 'MERCADINHO MODELO' });
  const ver = (t) => { const x = M.dadosDaNota(t); return [x.data, x.total, x.aPagar]; };
  assert.deepEqual(ver('SUBTOTAL R$ 20,00\nDESCONTO R$ -1,00\nVALOR TOTAL R$ 19,00\nEmissao: 02/01/26 10:00'), ['2026-01-02', 2000, 1900]);
  assert.deepEqual(ver('Qtd. total de itens: 2\nValor total R$: 1.234,50\nValor a pagar R$:\n1.200,00'), [null, 123450, 120000]);
  assert.deepEqual(ver('Vencimento: 05/04/2026\nEm Carteira: 05/04/2026: R$ 9,00\nSeu total em carteira R$ 9,00\nSaldo R$ 1,00'), [null, null, null]);
  assert.deepEqual(ver('Data: 31/02/2026\nCNPJ 12.345.678/0001-90\nTOTAL R$ 1?,00'), [null, null, null]);
  assert.deepEqual(M.dadosDaNota(null), { data: null, total: null, aPagar: null, cabecalho: '' });
  const e = pagar(vazio, 'Mercadinho Modelo', DATA, 'Leite', 5);
  assert.equal(M.acharMercado(e, TOPO3), 'Mercadinho Modelo');
});
