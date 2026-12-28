// Regras da Lista de Mercado. Funções puras: sem DOM, sem localStorage.
(function (raiz) {
  'use strict';

  const CORREDORES = Object.freeze(['Hortifruti', 'Carnes', 'Frios e laticínios', 'Padaria', 'Mercearia', 'Bebidas', 'Congelados', 'Limpeza', 'Higiene', 'Pet', 'Outros']);
  const UNIDADES = Object.freeze(['un', 'kg', 'g', 'L', 'ml', 'pct', 'cx', 'dz']);
  const TEMAS = ['auto', 'claro', 'escuro'];
  const CORES = ['ameixa', 'azul', 'terracota'];
  const QTD_MAX = 99999;

  const PRODUTOS = {
    'Hortifruti': `abacate, abacaxi, abobora, abobrinha, acelga, acerola, agriao, aipim, aipo, alecrim, alface, alho, ameixa, amora, aspargo,
      banana, batata, berinjela, bergamota, beterraba, brocolis, broto, caju, caqui, cara, carambola, cebola, cebolinha, cenoura, cheiro verde, chicoria,
      chuchu, coco, coentro, cogumelo, couve, ervilha torta, espiga de milho, espinafre, figo, framboesa, fruta, gengibre, goiaba, graviola, hortela,
      inhame, jabuticaba, jaca, jilo, kiwi, laranja, legume, lichia, limao, maca, macaxeira, mamao, mandioca, mandioquinha, manga, manjericao, maracuja,
      maxixe, melancia, melao, mexerica, mirtilo, moranga, morango, nabo, nectarina, ovo, pepino, pera, pessego, pimentao, pimenta de cheiro,
      pimenta dedo de moca, pinha, pitaya, pokan, quiabo, rabanete, repolho, roma, rucula, salada, salsa, salsao, salsinha, shimeji, shitake,
      tamarindo, tangerina, tomate, tomilho, uva, vagem, verdura`,
    'Carnes': `acem, alcatra, asa de frango, atum fresco, bacalhau, bacon, bife, bisteca, bucho, camarao, carne, charque, chester, contrafile, contra file,
      coracao de frango, cordeiro, costela, costelinha, coxa, coxao, coxinha da asa, cupim, figado, file, fraldinha, frango, galinha, joelho de porco,
      lagarto, linguica, lombo, lula, maminha, merluza, moela, musculo, ossobuco, paio, paleta, patinho, peito de frango, peito bovino, peixe, pernil,
      peru, pescada, picanha, polvo, porco, salmao, sardinha fresca, sobrecoxa, suino, tilapia, toucinho`,
    'Frios e laticínios': `apresuntado, bebida lactea, blanquet, brie, burrata, catupiry, chantilly, coalhada, cottage, cream cheese, danone, danoninho,
      gorgonzola, iogurte, iogurt, kefir, leite, margarina, manteiga, massa de lasanha, massa de pastel, massa fresca, mortadela, mozarela, mucarela,
      mussarela, muzarela, nata, parmesao, pate, peito de peru, petit suisse, polenguinho, presunto, provolone, queijo, requeijao, ricota, rosbife,
      salame, salsicha, toddynho, yakult`,
    'Padaria': `baguete, bisnaga, bisnaguinha, bolo, brioche, broa, chocotone, ciabatta, coxinha, croissant, cuca, empada, focaccia, folhado, panetone,
      pao, rap 10, rosca, salgado, sonho, torta, tortilha, wrap`,
    'Mercearia': `acafrao, achocolatado, acucar, adocante, alcaparra, alfajor, alho em po, amendoa, amendoim, amido, ameixa seca, arroz, atum, aveia, azeite,
      azeitona, bala, barra de cereal, batata chips, batata palha, baunilha, bicarbonato, biscoito, bolacha, bombom, cacau, cafe, caldo, canela, canjica,
      canjiquinha, castanha, catchup, cebola em po, cereal, cha, champignon, chia, chiclete, chimichurri, chocolate, cobertura, coco ralado, coloral,
      colorau, cominho, confeito, conserva, cookie, cravo, creme de arroz, creme de avela, creme de cebola, creme de leite, curry, cuscuz, doce, ervilha,
      espaguete, extrato, farelo, farinha, farofa, feijao, fermento, flocao, floco, fruta seca, fuba, gelatina, geleia, gergelim, goiabada, granola,
      granulado, grao de bico, ketchup, lamen, leite condensado, leite de coco, leite em po, leite ninho, lentilha, linhaca, louro, macarrao, maionese,
      maisena, marshmallow, massa, mel, melado, milho, miojo, mistura para bolo, molho, mostarda, mucilon, nescafe, nescau, nhoque, noz, nutella, oleo,
      oregano, ovomaltine, pacoca, palmito, papinha, paprica, passata, pasta de amendoim, pe de moleque, penne, pimenta, pipoca, pirulito, polenta,
      polpa de tomate, polvilho, proteina de soja, pudim, quinoa, rapadura, sal, salgadinho, sardinha, sazon, shoyu, soja, sopa, tahine, talharim, tapioca,
      tempero, toddy, tomate pelado, tomate seco, torrada, trigo, uva passa, vinagre, wafer, whey`,
    'Bebidas': `7up, agua, aguardente, bebida, brahma, cachaca, cerveja, cha gelado, champagne, champanhe, chopp, coca, del valle, energetico, espumante, fanta,
      gatorade, gelo, gin, guarana, h2oh, heineken, isotonico, kombucha, leite de amendoa, leite de aveia, leite de soja, leite vegetal, licor, limonada, mate,
      nectar, pepsi, red bull, refresco, refri, refrigerante, rum, sake, sidra, skol, soda, sprite, suco, tang, tequila, tonica, uisque, vinho, vodca, vodka, whisky`,
    'Congelados': `acai, almondega, batata frita, comida pronta, empanado, escondidinho, hamburguer, kibe, lasanha, nugget, picole, pizza, polpa, quibe, sorvete, steak`,
    'Limpeza': `agua de passar, agua sanitaria, alcool, alvejante, amaciante, aromatizador, balde, bom ar, bombril, candida, cera, cloro, desengordurante, desentupidor,
      desinfetante, detergente, escova sanitaria, esponja, filme plastico, flanela, guardanapo, inseticida, la de aco, lava louca, lava roupa, limpa vidro,
      limpador, limpeza, lixo, lustra movel, luva, multiuso, multi uso, naftalina, odorizador, omo, pa de lixo, palha de aco, pano, papel aluminio, papel manteiga,
      papel toalha, pastilha sanitaria, pedra sanitaria, perfex, pinho sol, prendedor de roupa, removedor, rodo, sabao, saco de lixo, saco para lixo, saponaceo,
      secante, soda caustica, tira mancha, vanish, vassoura, veja, ype`,
    'Higiene': `absorvente, acetona, agua micelar, agua oxigenada, alcool em gel, algodao, antisseptico, aparelho de barbear, band aid, barbeador, camisinha, colgate,
      condicionador, cotonete, creme de barbear, creme de cabelo, creme de pentear, creme dental, creme hidratante, creme para, curativo, desodorante, enxaguante,
      escova de cabelo, escova de dente, esmalte, espuma de barbear, fio dental, fralda, gel de cabelo, gilete, gillette, haste flexivel, hidratante,
      lamina de barbear, lenco, listerine, locao, maquiagem, papel higienico, pasta de dente, pente, perfume, pomada, preservativo, prestobarba, protetor diario,
      protetor labial, protetor solar, removedor de esmalte, repelente, sabonete, shampoo, soro fisiologico, talco, tinta de cabelo, xampu`,
    'Pet': `alpiste, antipulga, areia, coleira, granulado higienico, granulado sanitario, pet, petisco, racao, tapete higienico, whiskas`,
    'Outros': `bateria, carvao, coador, copo descartavel, filtro de cafe, fosforo, isqueiro, lampada, palito, papel de presente, pilha, sacola, vela`,
  };

  const tem = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const ler = (mapa, k) => (mapa && tem(mapa, k) ? mapa[k] : null);
  // chave computada cria propriedade própria mesmo para "__proto__"
  const com = (mapa, k, valor) => ({ ...mapa, [k]: valor });
  const filtrarMapa = (mapa, fn) => Object.fromEntries(Object.entries(mapa || {}).filter(([k, v]) => fn(k, v)));
  const ehObjeto = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
  const espacos = (t) => t.replace(/\s+/g, ' ').trim();
  const limparNome = (x) => (typeof x === 'string' ? espacos(x.normalize('NFC')) : '');
  const arredondar = (n) => Math.round(n * 1000) / 1000;
  const qtdValida = (n) => typeof n === 'number' && Number.isFinite(n) && n > 0;
  const centavosValidos = (n) => Number.isSafeInteger(n) && n >= 0;

  function maiuscula(nome) {
    const [inicial = ''] = nome;
    return inicial.toUpperCase() + nome.slice(inicial.length);
  }

  function chave(nome) {
    if (nome === null || nome === undefined) return '';
    return espacos(String(nome).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase());
  }

  // ---------- corredor ----------

  function singular(p) {
    if (p.length < 4 || !p.endsWith('s')) return p;
    if (/(oes|aes)$/.test(p)) return p.slice(0, -3) + 'ao';
    if (/(ais|eis)$/.test(p)) return p.slice(0, -2) + 'l';
    if (/[aeiou][rz]es$/.test(p)) return p.slice(0, -2);
    if (p.endsWith('ns')) return p.slice(0, -2) + 'm';
    return p.slice(0, -1);
  }
  const palavras = (nome) => (chave(nome).match(/[a-z0-9]+/g) || []).map(singular);

  const DICIONARIO = new Map();
  let maiorTermo = 1;
  for (const corredor of CORREDORES) {
    for (const termo of PRODUTOS[corredor].split(',')) {
      const p = palavras(termo);
      DICIONARIO.set(p.join(' '), corredor);
      maiorTermo = Math.max(maiorTermo, p.length);
    }
  }

  // Em português o produto vem na frente ("suco de laranja"): vence o termo que
  // começa primeiro e, entre esses, o mais longo ("leite condensado").
  function adivinharCorredor(nome) {
    const p = palavras(nome);
    const frase = ' ' + p.join(' ') + ' ';
    if (/ (cachorro(?! quente)|cao|gato|filhote) /.test(frase)) return 'Pet';
    if (/ congelad[oa] /.test(frase)) return 'Congelados';
    for (let i = 0; i < p.length; i++) {
      for (let n = Math.min(maiorTermo, p.length - i); n > 0; n--) {
        const achado = DICIONARIO.get(p.slice(i, i + n).join(' '));
        if (achado) return achado;
      }
    }
    return 'Outros';
  }

  // ---------- texto digitado ----------

  const NOMES_UNIDADE = new Map();
  for (const [un, nomes] of [
    ['un', 'un und unid unidade unidades'], ['kg', 'kg kgs kilo kilos quilo quilos'], ['g', 'g gr grs grama gramas'],
    ['L', 'l lt lts litro litros'], ['ml', 'ml mls mililitro mililitros'], ['pct', 'pct pcts pacote pacotes'],
    ['cx', 'cx cxs caixa caixas'], ['dz', 'dz dzs duzia duzias'],
  ]) for (const n of nomes.split(' ')) NOMES_UNIDADE.set(n, un);

  // "1.500 g" é mil e quinhentos; "1.500 kg" é peso de balança (1,5).
  function lerQtd(texto, un) {
    const milhar = /^[1-9]\d{0,2}\.\d{3}$/.test(texto) && un !== 'kg' && un !== 'L';
    const n = arredondar(Number(milhar ? texto.replace('.', '') : texto.replace(',', '.')));
    return n > 0 && n <= QTD_MAX ? n : null;
  }

  function separarQtd(texto) {
    // quantidade na frente: "2 leite", "2x arroz", "1,5 kg de carne"
    let m = /^(\d+(?:[.,]\d+)?)(\s*)(.*)$/.exec(texto);
    if (m) {
      const p = /^(\p{L}+)\.?(?:\s+(.*))?$/u.exec(m[3]);
      const palavra = p ? chave(p[1]) : '';
      const un = NOMES_UNIDADE.get(palavra);
      const marcado = un || palavra === 'x';
      if (marcado || (m[2] && !/^em \d/i.test(m[3]))) {
        const qtd = lerQtd(m[1], un);
        const resto = marcado ? p[2] || '' : m[3];
        if (qtd) return { nome: resto.replace(/^d[eao]s?\s+/i, ''), qtd, un: un || 'un', explicito: true };
      }
    }
    // quantidade no fim: "leite 2", "arroz x2", "tomate 500g"
    m = /^(.*\S)\s+(x\s*)?(\d+(?:[.,]\d+)?)\s*(\p{L}*)\.?$/iu.exec(texto);
    if (m) {
      const palavra = chave(m[4]);
      const un = NOMES_UNIDADE.get(palavra);
      const solto = !palavra && !m[2];
      const parteDoNome = solto && /(^|\s)(em|tipo|n|no|nº|n°|n[úu]mero|fator|fps)$/i.test(m[1]);
      if ((un || !palavra || palavra === 'x') && !parteDoNome) {
        const qtd = lerQtd(m[3], un);
        if (qtd) return { nome: m[1].replace(/\s+(de|com)$/i, ''), qtd, un: un || 'un', explicito: true };
      }
    }
    return { nome: texto, qtd: 1, un: 'un', explicito: false };
  }

  function analisar(texto) {
    const limpo = limparNome(texto).replace(/^[-*•·–—\s]+/, '').replace(/[\s,;]+$/, '');
    const r = separarQtd(limpo);
    r.nome = maiuscula(r.nome.replace(/[\s,;:–—-]+$/, '').trim());
    return /[\p{L}\p{Extended_Pictographic}]/u.test(r.nome) ? r : null;
  }

  function interpretar(texto) {
    const r = analisar(texto);
    return r && { nome: r.nome, qtd: r.qtd, un: r.un };
  }

  // ---------- unidades e preços ----------

  // Preço por grama não cabe em centavos inteiros: o produto é guardado em kg ou L.
  const unBase = (un) => (un === 'g' ? 'kg' : un === 'ml' ? 'L' : un);

  function converter(qtd, de, para) {
    if (de === para) return qtd;
    if (unBase(de) !== unBase(para)) return null;
    return de === unBase(de) ? qtd * 1000 : qtd / 1000;
  }

  // Valor pago numa linha, por 1 unidade base (un, kg, L...).
  function precoPorBase(qtd, un, total, precoUn) {
    const base = unBase(un);
    const naBase = converter(qtd, un, base);
    const temUn = centavosValidos(precoUn);
    let preco = null;
    if (centavosValidos(total)) {
      const confere = temUn && un === base && Math.abs(precoUn * qtd - total) <= 1.01;
      preco = confere ? precoUn : Math.round(total / naBase);
    } else if (temUn) {
      preco = Math.round((precoUn * qtd) / naBase);
    }
    return centavosValidos(preco) ? { un: base, preco } : null;
  }

  // Guarda no produto o que foi pago. Uma compra mais antiga não troca preço mais
  // novo, nem o geral nem o do mercado. Unidade incompatível (era kg, veio por
  // unidade): unidade e preço mudam juntos, e os preços por mercado recomeçam.
  function comPreco(produto, pago, data, mercado) {
    if (!pago) return produto;
    let novo = produto;
    if (!produto.precoData || data >= produto.precoData) {
      novo = { ...produto, un: pago.un, ultimoPreco: pago.preco, precoData: data, precos: pago.un === produto.un ? produto.precos || {} : {} };
    }
    const antes = ler(novo.precos, mercado);
    if (mercado && pago.un === novo.un && (!antes || data >= antes.data)) {
      novo = { ...novo, precos: com(novo.precos, mercado, { preco: pago.preco, data }) };
    }
    return novo;
  }

  function novoProduto(nome, un, corredor) {
    return { nome, corredor: corredor || adivinharCorredor(nome), un: unBase(un), vezes: 0, ultimoPreco: null, precoData: null, precos: {} };
  }

  function estimar(estado, item) {
    if (centavosValidos(item.preco)) return item.preco;
    const p = ler(estado.catalogo, chave(item.nome));
    if (!p || p.ultimoPreco === null) return null;
    const qtd = converter(item.qtd, item.un, p.un);
    return qtd === null ? null : Math.round(arredondar(qtd * p.ultimoPreco));
  }

  // ---------- lista ----------

  // `itens` são os da lista aberta (`atual`); em `listas`, a entrada dela fica com
  // itens vazios até ser fechada. Assim cada item mora em um lugar só.
  const novoEstado = () => ({ v: 1, itens: [], listas: [], atual: null, historico: [], catalogo: {}, apelidos: {}, mercados: {}, cfg: { tema: 'auto' } });

  // Aceita função geradora ou valor pronto; garante que não repita um id em uso.
  function idLivre(id, usados) {
    const bruto = typeof id === 'function' ? id() : id;
    const base = typeof bruto === 'number' || (typeof bruto === 'string' && bruto) ? String(bruto) : 'id';
    let livre = base;
    for (let n = 2; usados.has(livre); n++) livre = base + '-' + n;
    usados.add(livre);
    return livre;
  }
  const idsDe = (lista) => new Set(lista.map((x) => x.id));

  function adicionar(estado, texto, id) {
    if (typeof texto !== 'string') return estado;
    const itens = estado.itens.slice();
    const usados = idsDe(itens);
    let catalogo = estado.catalogo;
    let mudou = false;
    for (const parte of texto.split(/,\s+|[;\r\n]+/)) {
      const novo = analisar(parte);
      if (!novo) continue;
      mudou = true;
      const k = chave(novo.nome);
      const conhecido = ler(catalogo, k);
      const produto = conhecido || novoProduto(novo.nome, novo.un);
      if (!conhecido) catalogo = com(catalogo, k, produto);
      const un = conhecido && !novo.explicito ? conhecido.un : novo.un;
      const i = itens.findIndex((x) => !x.pego && x.un === un && chave(x.nome) === k);
      if (i >= 0) {
        // o preço é o total da linha: com outra quantidade ele deixa de valer
        itens[i] = { ...itens[i], qtd: arredondar(itens[i].qtd + novo.qtd), preco: null };
      } else {
        itens.push({ id: idLivre(id, usados), nome: novo.nome, qtd: novo.qtd, un, corredor: produto.corredor, preco: null, pego: false });
      }
    }
    return mudou ? { ...estado, itens, catalogo } : estado;
  }

  function trocarItem(estado, id, fn) {
    if (!estado.itens.some((x) => x.id === id)) return estado;
    return { ...estado, itens: estado.itens.map((x) => (x.id === id ? fn(x) : x)) };
  }

  function editar(estado, id, mudancas) {
    const m = mudancas || {};
    const atual = estado.itens.find((x) => x.id === id);
    if (!atual) return estado;
    const item = { ...atual };
    if (limparNome(m.nome)) item.nome = limparNome(m.nome);
    if (qtdValida(m.qtd)) item.qtd = m.qtd;
    if (UNIDADES.includes(m.un)) item.un = m.un;
    if (m.preco === null || centavosValidos(m.preco)) item.preco = m.preco;
    if (typeof m.pego === 'boolean') item.pego = m.pego;
    if (CORREDORES.includes(m.corredor)) item.corredor = m.corredor;
    const k = chave(item.nome);
    const produto = ler(estado.catalogo, k) || novoProduto(item.nome, item.un, item.corredor);
    const catalogo = com(estado.catalogo, k, CORREDORES.includes(m.corredor) ? { ...produto, corredor: m.corredor } : produto);
    return { ...trocarItem(estado, id, () => item), catalogo };
  }

  const alternar = (estado, id) => trocarItem(estado, id, (x) => ({ ...x, pego: !x.pego }));

  function remover(estado, id) {
    const itens = estado.itens.filter((x) => x.id !== id);
    return itens.length === estado.itens.length ? estado : { ...estado, itens };
  }

  function porCorredor(estado) {
    return CORREDORES.map((corredor) => {
      const itens = estado.itens.filter((x) => x.corredor === corredor);
      return { corredor, itens: [...itens.filter((x) => !x.pego), ...itens.filter((x) => x.pego)] };
    }).filter((g) => g.itens.length);
  }

  const somar = (itens) => itens.reduce((s, x) => s + (x.preco || 0), 0);

  function resumo(estado, itens = estado.itens) {
    const pegos = itens.filter((x) => x.pego);
    const estimativas = itens.map((x) => estimar(estado, x));
    return {
      total: itens.length, pegos: pegos.length, valor: somar(pegos), semPreco: pegos.filter((x) => x.preco === null).length,
      estimado: estimativas.reduce((s, c) => s + (c || 0), 0), semEstimativa: estimativas.filter((c) => c === null).length,
    };
  }

  function dataValida(d) {
    if (typeof d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
    const t = new Date(d + 'T00:00:00Z');
    return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === d;
  }

  function novaCompra(estado, itens, { data, total, id, mercado, nome }) {
    if (!dataValida(data)) throw new Error('Data da compra inválida.');
    return {
      id: idLivre(id, idsDe(estado.historico)), nome: nome || null, data, total: centavosValidos(total) ? total : somar(itens), mercado: mercado || null,
      itens: itens.map(({ nome, qtd, un, corredor, preco }) => ({ nome, qtd, un, corredor, preco })),
    };
  }

  // ---------- listas ----------

  const listaAtual = (estado) => (estado.listas || []).find((l) => l.id === estado.atual) || null;

  function exigirData(data) {
    if (!dataValida(data)) throw new Error('Data da lista inválida.');
  }

  // Volta ao início. Itens sem lista (não deveria haver) ganham uma, para não sumirem.
  function fecharLista(estado) {
    const listas = estado.listas || [];
    const aberta = listaAtual(estado);
    if (!aberta) {
      if (!estado.itens.length) return estado.atual ? { ...estado, atual: null } : estado;
      const solta = { id: idLivre('lista', idsDe(listas)), nome: null, data: null, itens: estado.itens };
      return { ...estado, listas: [...listas, solta], atual: null, itens: [] };
    }
    const guardadas = !estado.itens.length && !aberta.nome
      ? listas.filter((l) => l !== aberta)
      : listas.map((l) => (l === aberta ? { ...l, itens: estado.itens } : l));
    return { ...estado, listas: guardadas, atual: null, itens: [] };
  }

  function abrirNova(estado, { id, data, nome }, itens) {
    exigirData(data);
    const usados = idsDe(estado.listas || []); // antes de fechar: não reaproveita o id da que sair
    const e = fecharLista(estado);
    e.listas.forEach((l) => usados.add(l.id));
    const lista = { id: idLivre(id, usados), nome: limparNome(nome) || null, data, itens: [] };
    return { ...e, listas: [...e.listas, lista], atual: lista.id, itens };
  }

  const novaLista = (estado, opcoes) => abrirNova(estado, opcoes || {}, []);

  function abrirLista(estado, id) {
    if (id === estado.atual || !(estado.listas || []).some((l) => l.id === id)) return estado;
    const e = fecharLista(estado);
    const { itens } = e.listas.find((l) => l.id === id);
    return { ...e, listas: e.listas.map((l) => (l.id === id ? { ...l, itens: [] } : l)), atual: id, itens };
  }

  function renomearLista(estado, id, nome) {
    if (!(estado.listas || []).some((l) => l.id === id)) return estado;
    return { ...estado, listas: estado.listas.map((l) => (l.id === id ? { ...l, nome: limparNome(nome) || null } : l)) };
  }

  function apagarLista(estado, id) {
    if (!(estado.listas || []).some((l) => l.id === id)) return estado;
    const e = { ...estado, listas: estado.listas.filter((l) => l.id !== id) };
    return id === estado.atual ? { ...e, atual: null, itens: [] } : e;
  }

  function apagarCompra(estado, id) {
    const historico = estado.historico.filter((c) => c.id !== id);
    return historico.length === estado.historico.length ? estado : { ...estado, historico };
  }

  const devolver = (lista, x) => (lista.some((y) => y.id === x.id) ? lista : [...lista, x]);
  function devolverCompra(estado, compra) {
    const historico = devolver(estado.historico, compra);
    return historico === estado.historico ? estado : { ...estado, historico };
  }
  function devolverLista(estado, lista) {
    const listas = devolver(estado.listas || [], lista);
    return listas === estado.listas ? estado : { ...estado, listas };
  }

  // Abre uma lista nova com os itens de uma compra feita, sem preço e sem marcar.
  function usarDeNovo(estado, idCompra, { id, data, novoId } = {}) {
    const compra = estado.historico.find((c) => c.id === idCompra);
    if (!compra) return estado;
    const usados = new Set();
    let { catalogo } = estado;
    const itens = compra.itens.map(({ nome, qtd, un, corredor }) => {
      const k = chave(nome);
      if (!ler(catalogo, k)) catalogo = com(catalogo, k, novoProduto(nome, un, corredor));
      return { id: idLivre(novoId, usados), nome, qtd, un, corredor, preco: null, pego: false };
    });
    return { ...abrirNova(estado, { id, data, nome: compra.nome }, itens), catalogo };
  }

  // Mais nova primeiro; na mesma data, a criada por último. Sem data vem antes.
  function recentes(lista) {
    const quando = (x) => x.data || '9999';
    return lista.map((x, i) => ({ x, i })).sort((a, b) => (quando(a.x) < quando(b.x) ? 1 : quando(a.x) > quando(b.x) ? -1 : b.i - a.i)).map(({ x }) => x);
  }

  function minhasListas(estado) {
    return {
      abertas: recentes(estado.listas || []).map((l) => {
        const { total, pegos, estimado } = resumo(estado, l.id === estado.atual ? estado.itens : l.itens);
        return { id: l.id, nome: l.nome, data: l.data, total, pegos, estimado };
      }),
      feitas: recentes(estado.historico).map((c) => ({ id: c.id, nome: c.nome || null, data: c.data, total: c.total, mercado: c.mercado || null, quantos: c.itens.length })),
    };
  }

  // ---------- fim da compra ----------

  // Mercado informado na compra; o já conhecido conserva o nome guardado.
  function anotarMercado(estado, nome) {
    const limpo = maiuscula(limparNome(nome));
    const k = chave(limpo);
    const mercados = estado.mercados || {};
    if (!k) return { k: '', nome: null, mercados };
    const guardado = ler(mercados, k) || limpo;
    return { k, nome: guardado, mercados: com(mercados, k, guardado) };
  }

  function finalizar(estado, opcoes) {
    const pegos = estado.itens.filter((x) => x.pego);
    if (!pegos.length) return estado;
    const mercado = anotarMercado(estado, opcoes && opcoes.mercado);
    const compra = novaCompra(estado, pegos, { ...opcoes, mercado: mercado.nome, nome: (listaAtual(estado) || {}).nome });
    let catalogo = estado.catalogo;
    const contados = new Set();
    for (const x of pegos) {
      const k = chave(x.nome);
      const p = ler(catalogo, k) || novoProduto(x.nome, x.un, x.corredor);
      catalogo = com(catalogo, k, { ...comPreco(p, precoPorBase(x.qtd, x.un, x.preco), compra.data, mercado.k), vezes: p.vezes + (contados.has(k) ? 0 : 1) });
      contados.add(k);
    }
    const itens = estado.itens.filter((x) => !x.pego);
    const novo = { ...estado, itens, historico: [...estado.historico, compra], catalogo, mercados: mercado.mercados };
    return itens.length ? novo : apagarLista(novo, estado.atual);
  }

  function sugestoes(estado, limite = 12) {
    const naLista = new Set(estado.itens.map((x) => chave(x.nome)));
    return Object.keys(estado.catalogo)
      .filter((k) => !naLista.has(k))
      .map((k) => estado.catalogo[k])
      .sort((a, b) => b.vezes - a.vezes || a.nome.localeCompare(b.nome, 'pt-BR'))
      .slice(0, Math.max(0, limite))
      .map(({ nome, corredor, un, ultimoPreco }) => ({ nome, corredor, un, ultimoPreco }));
  }

  // ---------- meus produtos ----------

  function mudarProduto(p, m) {
    const novo = { ...p };
    if (limparNome(m.nome)) novo.nome = maiuscula(limparNome(m.nome));
    if (CORREDORES.includes(m.corredor)) novo.corredor = m.corredor;
    if (UNIDADES.includes(m.un) && unBase(m.un) !== p.un) {
      novo.un = unBase(m.un);
      novo.ultimoPreco = novo.precoData = null; // os preços antigos eram de outra unidade
      novo.precos = {};
    }
    const preco = m.preco !== undefined ? m.preco : m.ultimoPreco; // aceita os dois nomes
    if (preco === null || centavosValidos(preco)) {
      if (preco === null) novo.precoData = null;
      else if (dataValida(m.data)) novo.precoData = m.data;
      else if (preco !== novo.ultimoPreco) novo.precoData = null;
      novo.ultimoPreco = preco;
    }
    return novo;
  }

  function criarProduto(estado, dados) {
    const nome = maiuscula(limparNome(dados && dados.nome));
    const k = chave(nome);
    if (!k) return estado;
    const antes = ler(estado.catalogo, k) || novoProduto(nome, 'un');
    return { ...estado, catalogo: com(estado.catalogo, k, mudarProduto(antes, dados)) };
  }

  function editarProduto(estado, k, mudancas) {
    const antes = ler(estado.catalogo, k);
    if (!antes) return estado;
    const novo = mudarProduto(antes, mudancas || {});
    const kn = chave(novo.nome);
    if (kn !== k && tem(estado.catalogo, kn)) throw new Error('Já existe um produto com esse nome.');
    const apelidos = Object.fromEntries(Object.entries(estado.apelidos || {}).map(([a, alvo]) => [a, alvo === k ? kn : alvo]));
    const acertar = (itens) => itens.map((x) => (chave(x.nome) === k ? { ...x, nome: novo.nome, corredor: novo.corredor } : x));
    return {
      ...estado,
      catalogo: com(filtrarMapa(estado.catalogo, (c) => c !== k), kn, novo),
      apelidos,
      itens: acertar(estado.itens),
      listas: (estado.listas || []).map((l) => ({ ...l, itens: acertar(l.itens) })),
    };
  }

  function removerProduto(estado, k) {
    if (!ler(estado.catalogo, k)) return estado;
    return { ...estado, catalogo: filtrarMapa(estado.catalogo, (c) => c !== k), apelidos: filtrarMapa(estado.apelidos, (_, alvo) => alvo !== k) };
  }

  // Só os produtos: listas, compras e mercados continuam.
  const apagarProdutos = (estado) => ({ ...estado, catalogo: {}, apelidos: {} });

  // Junta de novo os produtos de `antes`. O que já existe agora é mais novo e prevalece.
  function devolverProdutos(estado, antes) {
    let { catalogo } = estado;
    for (const [k, velho] of Object.entries(antes.catalogo)) {
      const p = ler(catalogo, k);
      if (!p) catalogo = com(catalogo, k, velho);
      else if (p.un === velho.un) catalogo = com(catalogo, k, { ...p, precos: { ...velho.precos, ...p.precos } });
    }
    return { ...estado, catalogo, apelidos: { ...antes.apelidos, ...estado.apelidos } };
  }

  function produtos(estado) {
    const naLista = new Set(estado.itens.map((x) => chave(x.nome)));
    return Object.entries(estado.catalogo)
      .map(([k, p]) => ({ chave: k, nome: p.nome, corredor: p.corredor, un: p.un, ultimoPreco: p.ultimoPreco, precoData: p.precoData || null, vezes: p.vezes, naLista: naLista.has(k) }))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  }

  function marcarProduto(estado, k, id) {
    const p = ler(estado.catalogo, k);
    if (!p) return estado;
    const linhas = estado.itens.filter((x) => chave(x.nome) === k);
    if (!linhas.length) {
      const item = { id: idLivre(id, idsDe(estado.itens)), nome: p.nome, qtd: 1, un: p.un, corredor: p.corredor, preco: null, pego: false };
      return { ...estado, itens: [...estado.itens, item] };
    }
    if (linhas.every((x) => x.pego)) return estado; // já está no carrinho
    return { ...estado, itens: estado.itens.filter((x) => x.pego || chave(x.nome) !== k) };
  }

  // ---------- mercados ----------

  const porNome = (a, b) => a.nome.localeCompare(b.nome, 'pt-BR');
  const mercados = (estado) => Object.entries(estado.mercados || {}).map(([k, nome]) => ({ chave: k, nome })).sort(porNome);

  function trocarPrecos(catalogo, fn) {
    return Object.fromEntries(Object.entries(catalogo).map(([k, p]) => [k, { ...p, precos: fn(p.precos || {}) }]));
  }

  function renomearMercado(estado, k, nome) {
    const novo = maiuscula(limparNome(nome));
    const kn = chave(novo);
    if (!kn || !ler(estado.mercados, k)) return estado;
    if (kn !== k && ler(estado.mercados, kn)) throw new Error('Já existe um mercado com esse nome.');
    const mudar = (mapa) => Object.fromEntries(Object.entries(mapa).map(([c, v]) => [c === k ? kn : c, v]));
    return {
      ...estado,
      mercados: com(mudar(estado.mercados), kn, novo),
      catalogo: trocarPrecos(estado.catalogo, mudar),
      historico: estado.historico.map((c) => (chave(c.mercado) === k ? { ...c, mercado: novo } : c)),
    };
  }

  function removerMercado(estado, k) {
    if (!ler(estado.mercados, k)) return estado;
    const tirar = (mapa) => filtrarMapa(mapa, (c) => c !== k);
    return { ...estado, mercados: tirar(estado.mercados), catalogo: trocarPrecos(estado.catalogo, tirar) };
  }

  function compararProduto(estado, k) {
    const p = ler(estado.catalogo, k);
    return mercados(estado)
      .map((m) => ({ mercado: m.chave, nome: m.nome, ...ler(p && p.precos, m.chave) }))
      .filter((m) => m.preco !== undefined)
      .sort((a, b) => a.preco - b.preco || porNome(a, b));
  }

  // Soma a lista só com os preços de cada mercado. `itens` diz quais entraram na
  // conta: dois mercados só são comparáveis pelos itens que têm em comum.
  function compararLista(estado) {
    return mercados(estado).map((m) => {
      const itens = [];
      for (const x of estado.itens) {
        const p = ler(estado.catalogo, chave(x.nome));
        const pago = ler(p && p.precos, m.chave);
        const qtd = pago ? converter(x.qtd, x.un, p.un) : null;
        if (qtd !== null) itens.push({ id: x.id, preco: Math.round(arredondar(qtd * pago.preco)) });
      }
      return { mercado: m.chave, nome: m.nome, estimado: somar(itens), comPreco: itens.length, total: estado.itens.length, itens };
    }).filter((m) => m.comPreco).sort((a, b) => b.comPreco - a.comPreco || a.estimado - b.estimado || porNome(a, b));
  }

  // Linhas antes do primeiro item, sem as de endereço.
  function linhasDoTopo(texto) {
    const topo = [];
    for (const bruta of texto.slice(0, 4000).split(/[\r\n]+/)) {
      const linha = arrumarLinha(espacos(bruta));
      const k = chave(linha);
      if (!k) continue;
      const detalhe = COM_X.exec(linha) || SEM_X.exec(linha);
      if (detalhe || /^qtde?\b/.test(k) || (topo.length && SIGLAS.has(k.toUpperCase()))) {
        if (!detalhe || !/\p{L}/u.test(detalhe[1])) topo.pop(); // era o nome do primeiro produto
        break;
      }
      if (topo.length >= 12 || /^(item|cod|codigo|#)(\W|$)|\(\s*cod|^(0\d\d )?\d{7,14} /.test(k)) break;
      topo.push(/^(r|rua|av|avenida|rod|rodovia|pc|pca|praca|travessa|estrada|endereco|bairro)\b/.test(k) ? '' : linha);
    }
    return topo.filter(Boolean);
  }

  // Procura um mercado conhecido só no cabeçalho: "Extra" ou "Dia" também aparecem
  // em nome de produto e de rua. Com dois candidatos diferentes, não escolhe.
  function acharMercado(estado, texto) {
    if (typeof texto !== 'string') return null;
    const topo = linhasDoTopo(texto).map((l) => ` ${palavras(l).join(' ')} `);
    const achados = mercados(estado).map((m) => ({ nome: m.nome, frase: ` ${palavras(m.nome).join(' ')} ` }))
      .filter((m) => m.frase.trim() && topo.some((l) => l.includes(m.frase)))
      .sort((a, b) => b.frase.length - a.frase.length);
    return achados.length && achados.every((m) => achados[0].frase.includes(m.frase)) ? achados[0].nome : null;
  }

  // ---------- nota fiscal ----------
  // Princípio: um preço só entra se estiver escrito com clareza ou se
  // quantidade x unitário = total confirmar a leitura. Na dúvida, a linha some.

  const D = '[0-9OoIl|SB]'; // dígitos e as letras que o OCR põe no lugar deles
  const DINHEIRO = `(?:${D}{1,3}(?:\\.${D}{3})+,${D}{2}|${D}{1,6}[.,]${D}{2}|\\d{3,6})`;
  const QTD = `${D}{1,5}(?:[.,]${D}{1,4})?`;
  const UN_NOTA = [
    ['kg', 'KG|KGS|KC|KQ|K6|KILO|QUILO'], ['g', 'GR|G'], ['ml', 'ML'], ['L', 'LITRO|L'], ['pct', 'PCT|PCTE|PACOTE|PT'], ['cx', 'CX|CAIXA'], ['dz', 'DZ|DUZIA'],
    // LT costuma ser lata; as demais embalagens também contam como unidade
    ['un', 'UN|UND|UNI|UNID|UNIDADE|UM|UH|VN|PC|PÇ|PECA|LT|LA|BD|BDJ|BJ|FD|FR|GF|GFA|SC|VD|TP|RL|KIT|CJ|MC|EMB|POTE|SH|TB|PR|CART'],
  ];
  const SIGLAS = new Map(UN_NOTA.flatMap(([un, s]) => s.split('|').map((x) => [x, un])));
  const semCaixa = (s) => s.replace(/\p{L}/gu, (c) => `[${c}${c.toLowerCase()}]`);
  const SIGLA = [...SIGLAS.keys()].sort((a, b) => b.length - a.length).map(semCaixa).join('|');

  // O primeiro grupo é guloso: vale a última quantidade da linha ("6X200 2 UN X 4,99").
  const COM_X = new RegExp(`^(.*\\s|)(${QTD})\\s*(${SIGLA})?\\.?\\s*[xX×*]\\s*(?:R\\$\\s*)?(${DINHEIRO})(?![\\d.,])(.*)$`);
  const SEM_X = new RegExp(`^(.*\\s|)(${QTD})(?:\\s*(${SIGLA})\\.?)?\\s+(?:R\\$\\s*)?(${DINHEIRO})\\s+(?=(?:R\\$\\s*)?${D})(.*)$`);
  const FICHA_DINHEIRO = new RegExp(`^(?:R\\$)?(${DINHEIRO})[A-Za-z*]{0,3}\\d{0,2}$`);
  const VALOR_FINAL = new RegExp(`\\s+(?:R\\$\\s*)?(${DINHEIRO})$`);
  const SEFAZ = /Qtde?\.?[ ]?:?\s{0,9}([\d.,]{1,12})\s{0,9}UN\.?[ ]?:\s{0,9}(\p{L}{1,8})\.?\s{0,9}V[l1I]\.?\s{0,3}Unit\.?[ ]?:?\s{0,9}(?:R\$\s{0,3})?(\d{1,6}(?:[.,]\d{1,4})?)(?![\d.,])(?:\s{0,9}V[l1I]\.?\s{0,3}Total[ ]?:?)?(?:\s{0,9}(?:R\$\s{0,3})?(\d{1,3}(?:\.\d{3})*,[^\s]{1,4}|\d{1,6}[.,][^\s]{1,4})(?=\s|$))?/giu;

  const IGNORAR = new RegExp('^[^a-z0-9]*(?:' + [
    'sub ?-?total', 'total', 'valor', 'vl', 'desc(?:onto)?s?\\b', 'acresc', 'troco', 'dinheiro', 'cartao', 'credito', 'debito', 'pix\\b', 'visa\\b', 'mastercard', 'elo\\b', 'parcel',
    'vale ', 'pag(?:amento|o|ar)', 'forma (?:de )?pag', 'icms', 'trib', 'lei ', 'fonte', 'nfc', 'nf-?e', 'nota fiscal', 'sat\\b', 'danfe', 'documento', 'cupom', 'extrato n', 'protocolo',
    'serie', 'emissao', 'data\\b', 'hora\\b', 'operador', 'caixa:? ?\\d', 'pdv', 'loja', 'endereco', 'rua ', 'av\\.? ', 'avenida', 'rodovia', 'cep\\b', 'tel\\b', 'telefone', 'fone', 'item\\b', 'itens',
    '#', 'cod(?:igo)?\\b', 'descricao', 'qtde?\\b', 'quantidade', 'consult', 'volte', 'obrigad', 'aliquota', 'ie\\b', 'im\\b', 'arredond', 'em cart', 'seu total', 'saldo', 'vencimento',
  ].join('|') + ')|cnpj|\\bcpf\\b|www\\.|http|tributos|chave de acesso|inscricao|consumidor|total de itens');

  const lerDigitos = (t) => t.replace(/[Oo]/g, '0').replace(/[Il|]/g, '1').replace(/S/g, '5').replace(/B/g, '8');

  // valor em centavos; "certo" quando não precisou de conserto algum
  function lerDinheiro(t) {
    const d = lerDigitos(t);
    return { valor: Number(d.replace(/\D/g, '')), certo: d === t && /[.,]/.test(t) };
  }

  function lerQtdNota(t, un) {
    const d = lerDigitos(t);
    const n = Number(d.replace(',', '.'));
    if (/[.,]/.test(d)) return [{ valor: n, certo: d === t }];
    const lista = d.length > 1 && d[0] === '0' ? [] : [{ valor: n, certo: d === t }];
    if (d.length >= 4) lista.push({ valor: n / 1000, certo: false }); // vírgula sumiu
    return lista;
  }

  // Um centavo de folga só para o arredondamento; uma unidade tem que bater exata.
  const fecha = (qtd, precoUn, total) => Math.abs(qtd * precoUn - total) <= (qtd === 1 ? 0.01 : 1.01);

  // A conta não fechou: a linha vai para o usuário conferir. Sem total legível, vai
  // sem preço algum, para um valor mal lido não ser guardado calado.
  function emDuvida(qtd, un, precoUn, total) {
    const temTotal = total !== null && total > 0;
    return { qtd, un, precoUn: temTotal ? precoUn : null, total: temTotal ? total : null, conferido: true, duvida: true };
  }

  const semDecimais = (qtdTxt) => !/[.,]/.test(qtdTxt) || /[.,]0+$/.test(lerDigitos(qtdTxt));

  // cauda: o que vem depois do unitário; o total é o valor que fecha a conta.
  // unLinha: unidade impressa sozinha na linha de cima, se houver.
  function montarDetalhe(qtdTxt, sigla, unitTxt, cauda, semX, unLinha) {
    const un = sigla ? SIGLAS.get(sigla.toUpperCase()) : unLinha || (semDecimais(qtdTxt) ? 'un' : 'kg');
    const unit = lerDinheiro(unitTxt);
    const qtds = lerQtdNota(qtdTxt, un).filter((q) => q.valor > 0 && q.valor <= QTD_MAX);
    const resto = cauda.replace(/\([^)]*\)/g, ' ').replace(/R\$\s*/g, '');
    const fichas = resto.split(/\s+/).filter(Boolean);
    const totais = fichas.map((f) => FICHA_DINHEIRO.exec(f)).filter(Boolean).map((m) => lerDinheiro(m[1]));
    if (/[-–]\s*\d/.test(resto) || !unit.valor) return null;
    for (const q of qtds) {
      for (const t of totais.slice().reverse()) {
        if ((unit.certo || t.certo) && fecha(q.valor, unit.valor, t.valor)) return { qtd: q.valor, un, precoUn: unit.valor, total: t.valor, conferido: true };
      }
    }
    const ilegivel = totais.length || fichas.some((f) => /\d[.,]|[.,]\d/.test(f));
    if (semX || ilegivel || !unit.certo || qtds.length !== 1 || !qtds[0].certo) {
      // sem "x" nem unidade, dois valores soltos podem ser qualquer coisa (tributos...)
      const pareceItem = !semX || sigla || unLinha || /[.,]\S{3}$/.test(qtdTxt);
      return qtds.length && pareceItem ? emDuvida(qtds[qtds.length - 1].valor, un, unit.valor, totais.length ? totais[totais.length - 1].valor : null) : null;
    }
    return { qtd: qtds[0].valor, un, precoUn: unit.valor, total: Math.round(arredondar(qtds[0].valor * unit.valor)), conferido: false };
  }

  function detalheSefaz([, qtdTxt, sigla, unitTxt, totalTxt]) {
    const qtd = Number(qtdTxt.replace(',', '.'));
    const unit = Number(unitTxt.replace(',', '.')) * 100;
    const un = SIGLAS.get(sigla.toUpperCase()) || 'un';
    if (!qtdValida(qtd) || qtd > QTD_MAX || !(unit > 0)) return null;
    if (totalTxt === undefined) {
      if (!/[.,]\d\d$/.test(unitTxt)) return null;
      return { qtd, un, precoUn: Math.round(unit), total: Math.round(arredondar(qtd * unit)), conferido: false };
    }
    const m = FICHA_DINHEIRO.exec(totalTxt);
    const total = m ? lerDinheiro(m[1]).valor : -1;
    return fecha(qtd, unit, total) ? { qtd, un, precoUn: Math.round(unit), total, conferido: true } : emDuvida(qtd, un, Math.round(unit), total);
  }

  // O OCR às vezes põe um risco no meio do código de barras ("7891478/62961")
  // ou erra o nº do item que vem antes dele ("OO5", "8011").
  const limparCodigo = (t) => t.replace(/^[\s—–\-:;.,|\][~_']+(?=[\d\p{L}])/u, '').replace(/^(\s*(?:\d{1,3}\s+)?)([\d/\][]{9,18})(?=\s)/, (tudo, antes, cod) => {
    const digitos = cod.replace(/\D/g, '');
    return digitos.length >= 8 ? antes + digitos.slice(0, 14) : tudo;
  }).replace(/^(?:[A-Z](?=\d{4,7}\s)|[A-Z]{1,2}(?=\d{8,14}\s))/, '').replace(/^\s*(?:\d{4}|[\dOoIlSB]{0,2}[OoIlSB][\dOoIlSB]{0,2})\s+(?=\d{12,14}\s+\p{L})/u, '');

  // Separa nº do item e código de barras do nome impresso.
  function lerNomeNota(texto) {
    let t = limparCodigo(texto).replace(/\(\s*c[óo]d[^)]*\)?/giu, ' ').replace(/\bV[l1I]\.?\s*Total\b.*$/i, ' ').trim();
    let numero = null;
    let codigo = false;
    const n = /^[#*]?\s*(\d{1,3})[\s.)-]+(?=\S)/.exec(t);
    const eCodigo = (x) => /^[0-9OoIl|SB]{4,14}(?=\s|$)/.test(x) && (x.split(/\s/)[0].match(/\d/g) || []).length >= 4;
    if (n && (/^0\d\d$/.test(n[1]) || eCodigo(t.slice(n[0].length)))) {
      numero = Number(n[1]);
      codigo = true;
      t = t.slice(n[0].length);
    }
    if (eCodigo(t)) {
      codigo = t.split(' ')[0];
      t = t.slice(codigo.length).trim();
    }
    let valor = null;
    const v = VALOR_FINAL.exec(t);
    if (v && /[.,]/.test(v[1])) {
      valor = lerDinheiro(v[1]).valor;
      t = t.slice(0, v.index);
    }
    t = espacos(t.replace(/\s\d{8,14}\s*$/, '')).replace(/^[\s.,;:*|_—–-]+|[\s.,;:*|_—–-]+$/g, '');
    const legivel = (t.match(/\p{L}{3,}/gu) || []).some((p) => !SIGLAS.has(p.toUpperCase()));
    return { nome: legivel ? t : '', numero, codigo, valor };
  }

  // "RS 8,64" é "R$ 8,64"; "4, 99" e "9 ,98" são números que o OCR partiu.
  function arrumarLinha(texto) {
    return texto.trim().slice(0, 300)
      // risco ou letra solta da beirada do papel, antes do que importa: "| 8880 SUCO", "À 29933 BALA"
      .replace(/^(?:[|'`‘’"“”.,:;~_=\[\]{}\\—–]+\s+)+(?=\S)/, '')
      .replace(/^[^\s\d#]\s+(?=\d{4,14}\s+\p{L}{2})/u, '')
      .replace(/(^|\s)[RAH][S5$]\s?(?=[0-9OoIl|SB.]+\s?[.,]\s?[0-9OoIl|SB]{2})/g, '$1R$ ')
      .replace(/(R\$ \d{1,3}) (\d\d)(?=\s|$)/g, '$1,$2') // vírgula sumiu: "R$ 31 50"
      .replace(/(\d)\s?([.,])\s(\d{2,3})(?![\d\p{L}.,])/gu, '$1$2$3')
      .replace(/(\d)\s([.,])(\d{2,3})(?![\d\p{L}.,])/gu, '$1$2$3');
  }

  // "12345 BISCOITO DOCE          XO AB": letras soltas, longe do nome, são sujeira.
  function tirarSobra(linha) {
    const m = /^(\s*\d{2,8}\s+\p{L}.*?\S)\s{5,}((?:\p{L}{1,3}\s*){1,2})$/u.exec(linha.slice(0, 300));
    return m && !m[2].trim().split(/\s+/).some((p) => SIGLAS.has(p.toUpperCase())) ? m[1] : linha;
  }

  // Unidade sozinha na linha, abaixo do nome. '' quando é curta mas ilegível.
  function lerUnidadeSolta(linha, comCodigo) {
    const t = linha.replace(/^\S{1,2}\s+(?=\p{L}{2,3}$)/u, '').replace(/[^\p{L}\d]/gu, '').toUpperCase();
    if (/^(KS|KE|KB|K5|K0|KO|XE|XG|RG)$/.test(t)) return 'kg';
    if (SIGLAS.has(t)) return SIGLAS.get(t);
    return comCodigo && /^\p{L}{1,3}$/u.test(t) ? '' : null;
  }

  // Item anunciado (nome e unidade) cujos números não formam uma linha legível.
  function detalheIlegivel(linha, un) {
    const fichas = linha.replace(/R\$\s*/g, '').split(/\s+/);
    const temQtd = new RegExp(`^${D}{1,5}[.,]${D}{3}$`).test(fichas[0]);
    const qtd = temQtd ? Number(lerDigitos(fichas[0]).replace(',', '.')) : 1;
    const m = FICHA_DINHEIRO.exec(fichas[fichas.length - 1]);
    const total = m && /[.,]/.test(m[1]) && fichas.length > 1 ? lerDinheiro(m[1]).valor : null;
    return emDuvida(qtd > 0 ? qtd : 1, un || 'un', total && qtd > 0 ? Math.round(total / qtd) : null, total);
  }

  // Linhas em dúvida se resolvem quando só uma leitura faz a soma dar o total da nota.
  function resolverPelaSoma(itens, total) {
    const duvidas = itens.filter((x) => x.duvida);
    if (!total || !duvidas.length || duvidas.length > 6 || duvidas.some((x) => x.total === null)) return;
    const certos = itens.reduce((s, x) => s + (x.duvida ? 0 : x.total), 0);
    const opcoes = duvidas.map((x) => [...new Set([x.total, Math.round(arredondar(x.qtd * x.precoUn))])]);
    let achadas = [[]];
    for (const o of opcoes) achadas = achadas.flatMap((a) => o.map((t) => [...a, t]));
    achadas = achadas.filter((a) => certos + a.reduce((s, t) => s + t, 0) === total);
    if (achadas.length !== 1) return;
    duvidas.forEach((x, i) => {
      const t = achadas[0][i];
      const unitario = Math.round(t / x.qtd);
      // com peso, a soma confirma o total mas não diz se o erro é do peso ou do preço
      if (t !== Math.round(arredondar(x.qtd * x.precoUn)) && !Number.isInteger(x.qtd)) return;
      if (t !== x.total) x.total = t;
      else x.precoUn = unitario;
      delete x.duvida;
    });
  }

  function juntarIguais(itens) {
    const saida = [];
    for (const x of itens) {
      const igual = !x.linha.duvida && saida.find((y) => !y.linha.duvida && y.linha.un === x.linha.un && y.linha.precoUn === x.linha.precoUn
        && (chave(y.linha.nome) === chave(x.linha.nome) || (x.codigo && x.codigo === y.codigo)));
      if (igual) {
        igual.linha.qtd = arredondar(igual.linha.qtd + x.linha.qtd);
        igual.linha.total += x.linha.total;
      } else saida.push(x);
    }
    return saida;
  }

  // Devolve também linhas com `duvida: true`: a conta não fechou e o usuário confere.
  function interpretarNota(texto) {
    const itens = itensDaNota(texto);
    resolverPelaSoma(itens.map((x) => x.linha), totalConfirmado([texto]));
    itens.forEach((x) => { if (x.unIncerta) x.linha.duvida = true; });
    return juntarIguais(itens).map((x) => x.linha);
  }

  // Total em que dá para confiar: as linhas "total" e "a pagar" dizem o mesmo, ou leituras diferentes concordam.
  // Uma leitura divergente já exige maioria folgada: "9" e "8" se confundem fácil.
  function votosDoTotal(textos) {
    const lidos = textos.map(dadosDaNota).filter((d) => d.total !== null);
    const votos = new Map();
    lidos.forEach((d) => votos.set(d.total, (votos.get(d.total) || 0) + 1));
    lidos.forEach((d) => votos.set(d.aPagar, (votos.get(d.aPagar) || 0) + 1));
    return [...votos].sort((x, y) => y[1] - x[1]);
  }
  function totalConfirmado(textos) {
    const [a, b] = votosDoTotal(textos);
    return a && a[1] > 1 && (!b || a[1] > 2 * b[1]) ? a[0] : null;
  }

  function distancia(a, b) {
    let p = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const c = [i];
      for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      p = c;
    }
    return p[b.length];
  }

  // Quanto dois itens de leituras diferentes parecem ser a mesma linha do papel; 0 = não são.
  function parecidos(x, y) {
    const a = chave(x.linha.nome);
    const b = chave(y.linha.nome);
    const nome = 1 - distancia(a, b) / Math.max(a.length, b.length, 1);
    const mesmoCodigo = x.codigo && x.codigo === y.codigo;
    if (!mesmoCodigo && nome < 0.7) return 0;
    return nome + (mesmoCodigo ? 1 : 0) + (x.linha.total !== null && x.linha.total === y.linha.total ? 0.5 : 0);
  }

  // Põe os itens de outra leitura ao lado dos que já existem, sempre na ordem do papel.
  function alinhar(colunas, itens) {
    const n = colunas.length;
    const m = itens.length;
    const par = (i, j) => Math.max(...colunas[i].map((x) => parecidos(x, itens[j])));
    const t = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    const pares = Array.from({ length: n }, () => new Array(m));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) {
      pares[i][j] = par(i, j);
      t[i][j] = Math.max(t[i + 1][j], t[i][j + 1], pares[i][j] ? pares[i][j] + t[i + 1][j + 1] : 0);
    }
    const saida = [];
    let i = 0;
    let j = 0;
    while (i < n || j < m) {
      if (i < n && j < m && pares[i][j] && t[i][j] === pares[i][j] + t[i + 1][j + 1]) saida.push([...colunas[i++], itens[j++]]);
      else if (j >= m || (i < n && t[i][j] === t[i + 1][j])) saida.push(colunas[i++]);
      else saida.push([itens[j++]]);
    }
    return saida;
  }

  function maisVotado(valores) {
    const votos = new Map();
    valores.forEach((v) => votos.set(v, (votos.get(v) || 0) + 1));
    return [...votos].sort((a, b) => b[1] - a[1]).map(([valor, n]) => ({ valor, n }));
  }

  // Valores possíveis de uma linha do papel, do mais ao menos votado. `null` = a linha não existe.
  function opcoesDaLinha(coluna, leituras) {
    const certas = maisVotado(coluna.filter((x) => !x.linha.duvida).map((x) => `${x.linha.qtd}|${x.linha.precoUn}|${x.linha.total}`));
    const opcoes = certas.map(({ valor, n }) => { const [qtd, precoUn, total] = valor.split('|').map(Number); return { qtd, precoUn, total, n }; });
    // Cruza o unitário de uma leitura com o total de outra; numa unidade só, os dois são o mesmo número.
    const incluir = (qtd, precoUn, total) => { if (!opcoes.some((o) => o.qtd === qtd && o.total === total)) opcoes.push({ qtd, precoUn, total, n: 0 }); };
    const unitarios = new Set(coluna.map((x) => x.linha.precoUn).filter(Boolean));
    const totais = new Set(coluna.map((x) => x.linha.total).filter(Boolean));
    for (const qtd of new Set(coluna.map((x) => x.linha.qtd))) {
      if (qtd === 1) new Set([...unitarios, ...totais]).forEach((v) => incluir(1, v, v));
      else unitarios.forEach((u) => totais.forEach((t) => { if (fecha(qtd, u, t)) incluir(qtd, u, t); }));
    }
    if (coluna.length * 2 <= leituras) opcoes.push({ total: 0, ausente: true, n: leituras - coluna.length });
    return opcoes.sort((a, b) => b.n - a.n);
  }

  // Única combinação cuja soma dá o total da nota; null se não há ou se há mais de uma.
  function combinarPelaSoma(opcoes, total) {
    if (opcoes.some((o) => !o.length) || opcoes.reduce((n, o) => n * o.length, 1) > 500) return null;
    const achadas = [];
    const andar = (i, soma, escolha) => {
      if (soma > total || achadas.length > 1) return;
      if (i === opcoes.length) { if (soma === total) achadas.push(escolha); return; }
      opcoes[i].forEach((o) => andar(i + 1, soma + o.total, [...escolha, o]));
    };
    andar(0, 0, []);
    return achadas.length === 1 ? achadas[0] : null;
  }

  // Junta várias leituras da MESMA foto. Cada uma erra em lugares diferentes: vale o que a maioria leu
  // e, no desempate, o que faz a soma dar o total impresso. O resto fica em dúvida.
  // fechou: tudo lido, sem dúvida, e a soma é a da nota.
  function interpretarLeituras(textos) {
    const leituras = textos.map(itensDaNota);
    const votos = votosDoTotal(textos);
    let total = totalConfirmado(textos);
    const somar = (linhas) => linhas.reduce((s, l) => s + (l.total || 0), 0);
    const datas = maisVotado(textos.map((t) => dadosDaNota(t).data).filter(Boolean));
    const data = datas.length ? datas[0].valor : null;
    const pronto = (linhas) => ({ linhas, data, total: total === null && votos.length ? votos[0][0] : total, fechou: total !== null && linhas.length > 0 && !linhas.some((l) => l.duvida) && somar(linhas) === total });
    if (textos.length < 2) return pronto(interpretarNota(textos[0]));

    const colunas = leituras.slice(1).reduce(alinhar, leituras[0].map((x) => [x]));
    const opcoes = colunas.map((c) => opcoesDaLinha(c, textos.length));
    const primeira = opcoes.map((o) => (o.length && o[0].n > (o[1] ? o[1].n : 0) ? o[0] : null));
    // Itens e total são lidos em lugares diferentes do papel: se combinam, um confirma o outro.
    const soma = primeira.every(Boolean) ? primeira.reduce((s, o) => s + o.total, 0) : null;
    const bate = soma !== null && votos.some(([v]) => v === soma);
    if (bate) total = soma;
    // Senão, a soma só decide as linhas sem leitura clara; nunca troca um valor que duas leituras viram.
    const pelaSoma = bate ? primeira : total === null ? null : combinarPelaSoma(opcoes.map((o, i) => (primeira[i] && !primeira[i].ausente && primeira[i].n > 1 ? [primeira[i]] : o)), total);

    const itens = [];
    colunas.forEach((coluna, i) => {
      let o = pelaSoma ? pelaSoma[i] : primeira[i];
      if (o && o.ausente) {
        if (pelaSoma) return;
        o = null; // sem a soma para confirmar que é sujeira, fica para o usuário decidir
      }
      const uns = maisVotado(coluna.filter((x) => !x.unIncerta).map((x) => x.linha.un));
      const codigos = maisVotado(coluna.map((x) => x.codigo).filter(Boolean));
      const linha = { nome: '', qtd: 1, un: uns.length ? uns[0].valor : coluna[0].linha.un, precoUn: null, total: null };
      if (o) Object.assign(linha, { qtd: o.qtd, precoUn: o.precoUn, total: o.total });
      else {
        const d = coluna.find((x) => x.linha.total !== null) || coluna[0];
        Object.assign(linha, { qtd: d.linha.qtd, precoUn: d.linha.precoUn, total: d.linha.total });
      }
      // sem a soma para confirmar, o que só uma leitura viu precisa de conferência
      const fraca = !pelaSoma && (!o || o.n < 2);
      if (fraca || !uns.length || (uns[1] && uns[1].n === uns[0].n)) linha.duvida = true;
      itens.push({ codigo: codigos.length ? codigos[0].valor : '', nomes: coluna.map((x) => x.linha.nome), linha });
    });
    // O mesmo código em várias linhas é o mesmo produto: o nome é votado com todas elas.
    for (const x of itens) {
      const nomes = itens.filter((y) => y === x || (x.codigo && y.codigo === x.codigo)).flatMap((y) => y.nomes);
      const longe = (a) => nomes.reduce((s, b) => s + distancia(a, b), 0);
      x.linha.nome = maisVotado(nomes).sort((a, b) => b.n - a.n || longe(a.valor) - longe(b.valor))[0].valor;
    }
    return pronto(juntarIguais(itens).map((x) => x.linha));
  }

  function itensDaNota(texto) {
    if (typeof texto !== 'string') return [];
    const fichasSefaz = [];
    const linhas = texto.normalize('NFC')
      .replace(/\u0001/g, ' ')
      .split(/[\r\n]+/).map(tirarSobra).join('\n')
      .replace(/[^\S\n]+/g, ' ')
      .replace(SEFAZ, (...m) => `\n\u0001${fichasSefaz.push(detalheSefaz(m)) - 1}\n`)
      .split(/\n+/);
    const itens = [];
    let pendente = null; // nome lido, à espera da linha de quantidade e valor
    let acabou = false; // já passou do total: dali em diante não há produtos
    // Código e nome lidos, mas nenhum valor: aparece em dúvida, em vez de sumir.
    const semValor = () => {
      if (acabou || !pendente || !pendente.codigo || !pendente.nome || pendente.valor !== null || !itens.length) return;
      itens.push({ numero: pendente.numero, codigo: pendente.codigo === true ? '' : pendente.codigo, unIncerta: false, linha: { nome: pendente.nome, ...{ qtd: 1, un: pendente.un || 'un', precoUn: null, total: null, duvida: true } } });
    };
    let aberto = null; // item sem total impresso: a linha seguinte pode trazê-lo

    const fechar = (detalhe, nome) => {
      pendente = null;
      aberto = null;
      if (!detalhe || !nome || !nome.nome) return;
      if (nome.valor !== null && (detalhe.duvida || !fecha(1, nome.valor, detalhe.total))) return;
      const { qtd, un, precoUn, total, conferido, duvida } = detalhe;
      const linha = { nome: nome.nome, qtd: arredondar(qtd), un, precoUn, total };
      if (duvida) linha.duvida = true;
      // unidade ilegível com quantidade inteira: pode ser kg ou un
      const item = { numero: nome.numero, codigo: nome.codigo === true ? '' : nome.codigo, unIncerta: nome.un === '' && Number.isInteger(qtd), linha };
      itens.push(item);
      if (!conferido) aberto = item;
    };

    for (const bruta of linhas) {
      const linha = arrumarLinha(bruta);
      if (!linha) continue;
      if (linha[0] === '\u0001') {
        fechar(fichasSefaz[Number(linha.slice(1))], pendente);
        continue;
      }
      const k = chave(linha);
      if (/\bcancel/.test(k)) {
        const n = /\b(\d{1,3})\b(?![.,]\d)/.exec(k);
        const alvo = n ? itens.findIndex((x) => x.numero === Number(n[1])) : itens.length - 1;
        if (alvo >= 0) itens.splice(alvo, 1);
        pendente = aberto = null;
        continue;
      }
      if (aberto) {
        const so = FICHA_DINHEIRO.exec(linha.replace(/^R\$\s*/, ''));
        const item = aberto;
        aberto = null;
        if (so && /[.,]/.test(so[1])) {
          const { valor } = lerDinheiro(so[1]);
          if (!fecha(1, valor, item.linha.total)) Object.assign(item.linha, { total: valor, duvida: true });
          continue;
        }
      }
      if (IGNORAR.test(k)) {
        semValor();
        if (/^\W*(?:sub ?-?total|valor total|total|valor a pagar)\b/.test(k) && itens.length) acabou = true;
        pendente = null;
        continue;
      }
      const solta = pendente && pendente.un === undefined ? lerUnidadeSolta(linha, pendente.comCodigo) : null;
      if (solta !== null) {
        // neste formato o nome sempre vem depois do código, mesmo curto
        pendente = { ...pendente, un: solta, nome: pendente.nome.replace(/^\d{2,8}\s+(?=\p{L})/u, (c) => { pendente.codigo = pendente.codigo || c.trim(); return ''; }), codigo: pendente.codigo };
        continue;
      }
      const comX = COM_X.exec(linha);
      const m = comX || SEM_X.exec(linha);
      if (m) {
        const antes = lerNomeNota(m[1]);
        const nome = antes.nome ? antes : /\p{L}{2}/u.test(m[1]) ? null : pendente;
        fechar(montarDetalhe(m[2], m[3], m[4], m[5], !comX, nome && nome.un), nome);
        continue;
      }
      const nome = lerNomeNota(linha);
      if (nome.nome) {
        const continua = pendente && pendente.comCodigo && !pendente.juntou && pendente.un === undefined && !nome.codigo && pendente.valor === null;
        if (!continua && nome.codigo) semValor();
        pendente = continua ? { ...pendente, nome: pendente.nome + ' ' + nome.nome, valor: nome.valor, juntou: true } : { ...nome, comCodigo: !!nome.codigo };
      } else if (pendente && pendente.un !== undefined && /\d/.test(linha) && !/-\s*\d/.test(linha)) {
        fechar(detalheIlegivel(linha, pendente.un), pendente);
      } else if (!/^[\d\s]+$/.test(linha)) {
        pendente = null; // linha ilegível: não emprestar o nome anterior ao próximo preço
      }
    }
    return itens;
  }

  // total: a soma dos itens, antes de descontos. aPagar: o que foi cobrado.
  function dadosDaNota(texto) {
    if (typeof texto !== 'string') return { data: null, total: null, aPagar: null, cabecalho: '' };
    const linhas = texto.normalize('NFC').split(/[\r\n]+/).map((l) => arrumarLinha(espacos(l))).filter(Boolean);
    const datas = [];
    const valores = {};
    linhas.forEach((linha, i) => {
      const k = chave(linha);
      if (/venc|vcto|cart|parcel|valid|nasc|saldo/.test(k)) return;
      const d = /(?:^|[^\d/.-])(\d{2})[/.-](\d{2})[/.-](20\d{2}|\d{2})(?![\d/.-])/.exec(linha);
      if (d) {
        const data = `${d[3].length === 2 ? '20' + d[3] : d[3]}-${d[2]}-${d[1]}`;
        if (dataValida(data)) datas.push({ data, forte: /\bdata\b|emiss|\d{2}:\d{2}/.test(k) });
      }
      if (/itens|tribut|imposto|unit|seu total/.test(k)) return;
      const tipo = /^\W*sub ?-?total/.test(k) ? 'sub' : /^\W*(valor|total) a pagar/.test(k) ? 'pagar' : /^\W*(valor )?total\b/.test(k) ? 'total' : null;
      if (!tipo || valores[tipo] !== undefined) return;
      const ler1 = (l) => { const m = FICHA_DINHEIRO.exec(l.replace(/^.*\s/, '').replace(/^R\$/, '')); return m && /[.,]/.test(m[1]) ? lerDinheiro(m[1]) : null; };
      const seguinte = linhas[i + 1] || '';
      const v = ler1(linha) || (!/\d/.test(linha) && !/\p{L}{2}/u.test(seguinte) ? ler1(seguinte) : null);
      if (v && v.certo && v.valor > 0) valores[tipo] = v.valor;
    });
    const primeiro = (...tipos) => { const t = tipos.find((x) => valores[x] !== undefined); return t ? valores[t] : null; };
    const cabecalho = linhasDoTopo(texto).filter((l) => !IGNORAR.test(chave(l)) && /\p{L}{3}/u.test(l)).join('\n');
    return {
      data: ((datas.find((d) => d.forte) || datas[0]) || { data: null }).data,
      total: primeiro('sub', 'total', 'pagar'), aPagar: primeiro('pagar', 'total', 'sub'), cabecalho,
    };
  }

  function produtoDaNota(estado, nome) {
    const k = chave(nome);
    const alvo = ler(estado.apelidos, k);
    if (alvo !== null && ler(estado.catalogo, alvo)) return alvo;
    return ler(estado.catalogo, k) ? k : null;
  }

  function casarNota(estado, linhas) {
    return linhas.map((l) => ({ ...l, chaveProduto: produtoDaNota(estado, l.nomeNota || l.nome) }));
  }

  function importarNota(estado, linhas, opcoes) {
    const { data, id, registrarCompra } = opcoes || {};
    if (!dataValida(data)) throw new Error('Data da compra inválida.');
    const mercado = anotarMercado(estado, opcoes.mercado);
    let { catalogo, apelidos = {} } = estado;
    const contados = new Set();
    const comprados = [];
    for (const l of linhas) {
      const nome = maiuscula(limparNome(l.nome));
      if (!nome || !qtdValida(l.qtd) || !UNIDADES.includes(l.un)) continue;
      const kNota = chave(limparNome(l.nomeNota));
      const k = chave(nome); // o nome revisado manda, mesmo contra um apelido antigo
      let p = ler(catalogo, k) || novoProduto(nome, l.un);
      if (CORREDORES.includes(l.corredor)) p = { ...p, corredor: l.corredor };
      p = comPreco(p, precoPorBase(l.qtd, l.un, l.total, l.precoUn), data, mercado.k);
      if (registrarCompra && !contados.has(k)) p = { ...p, vezes: p.vezes + 1 };
      contados.add(k);
      catalogo = com(catalogo, k, p);
      if (kNota && kNota !== k) apelidos = com(apelidos, kNota, k);
      else if (ler(apelidos, kNota) !== null) apelidos = filtrarMapa(apelidos, (a) => a !== kNota);
      const calculado = centavosValidos(l.precoUn) ? Math.round(arredondar(l.precoUn * l.qtd)) : null;
      comprados.push({ nome: p.nome, qtd: l.qtd, un: l.un, corredor: p.corredor, preco: centavosValidos(l.total) ? l.total : calculado });
    }
    if (!comprados.length) return estado;
    const historico = registrarCompra ? [...estado.historico, novaCompra(estado, comprados, { data, id, mercado: mercado.nome })] : estado.historico;
    return { ...estado, catalogo, apelidos, historico, mercados: mercado.mercados };
  }

  // ---------- backup ----------

  function normalizarLinha(x) {
    const nome = ehObjeto(x) ? limparNome(x.nome) : '';
    if (!nome) return null;
    return {
      nome,
      qtd: qtdValida(x.qtd) ? x.qtd : 1,
      un: UNIDADES.includes(x.un) ? x.un : 'un',
      corredor: CORREDORES.includes(x.corredor) ? x.corredor : adivinharCorredor(nome),
      preco: centavosValidos(x.preco) ? x.preco : null,
    };
  }

  function normalizarItens(lista) {
    const ids = new Set();
    const itens = [];
    for (const x of lista) {
      const linha = normalizarLinha(x);
      if (linha) itens.push({ id: idLivre(x.id, ids), ...linha, pego: x.pego === true });
    }
    return itens;
  }

  // Itens soltos (estado das versões 1 e 2, ou `atual` que não existe) viram uma
  // lista em aberto. `hoje` é a data dada a ela; sem isso, fica null.
  function normalizarListas(o, hoje) {
    const usados = new Set();
    const listas = [];
    let atual = null;
    let itens = [];
    for (const l of o.listas) {
      if (!ehObjeto(l)) continue;
      const lista = { id: idLivre(l.id, usados), nome: limparNome(l.nome) || null, data: dataValida(l.data) ? l.data : null, itens: [] };
      const dela = Array.isArray(l.itens) ? l.itens : [];
      if (atual === null && o.atual !== null && o.atual !== undefined && l.id === o.atual) {
        atual = lista.id;
        const ids = new Set(o.itens.filter(ehObjeto).map((x) => x.id));
        itens = normalizarItens([...o.itens, ...dela.filter((x) => ehObjeto(x) && !ids.has(x.id))]);
      } else {
        lista.itens = normalizarItens(dela);
      }
      listas.push(lista);
    }
    if (atual === null) {
      const soltos = normalizarItens(o.itens);
      if (soltos.length) listas.push({ id: idLivre('lista', usados), nome: null, data: dataValida(hoje) ? hoje : null, itens: soltos });
    }
    return { itens, listas, atual };
  }

  function normalizar(obj, hoje) {
    const o = ehObjeto(obj) ? { historico: [], catalogo: {}, apelidos: {}, mercados: {}, listas: [], ...obj } : {};
    if (o.v !== 1 || !Array.isArray(o.itens) || !Array.isArray(o.historico) || !Array.isArray(o.listas) || !ehObjeto(o.catalogo) || !ehObjeto(o.apelidos) || !ehObjeto(o.mercados)) {
      throw new Error('Isto não parece um backup da Lista de Mercado.');
    }
    const idsHistorico = new Set();
    const historico = [];
    for (const c of o.historico) {
      if (!ehObjeto(c) || !dataValida(c.data)) continue;
      const linhas = (Array.isArray(c.itens) ? c.itens : []).map(normalizarLinha).filter(Boolean);
      historico.push({ id: idLivre(c.id, idsHistorico), nome: limparNome(c.nome) || null, data: c.data, total: centavosValidos(c.total) ? c.total : somar(linhas), mercado: limparNome(c.mercado) || null, itens: linhas });
    }
    const nomesMercado = new Map();
    for (const nome of Object.values(o.mercados)) {
      const k = chave(limparNome(nome));
      if (k && !nomesMercado.has(k)) nomesMercado.set(k, limparNome(nome));
    }
    const mapa = new Map();
    for (const [k, c] of Object.entries(o.catalogo)) {
      const linha = ehObjeto(c) ? normalizarLinha({ ...c, nome: limparNome(c.nome) || k }) : null;
      if (!linha) continue;
      const un = unBase(linha.un);
      const novo = {
        nome: linha.nome, corredor: linha.corredor, un,
        vezes: Number.isSafeInteger(c.vezes) && c.vezes > 0 ? c.vezes : 0,
        ultimoPreco: un === c.un && centavosValidos(c.ultimoPreco) ? c.ultimoPreco : null,
        precoData: null,
        precos: un === c.un && ehObjeto(c.precos) ? Object.fromEntries(Object.entries(c.precos)
          .filter(([m, x]) => nomesMercado.has(m) && ehObjeto(x) && centavosValidos(x.preco) && dataValida(x.data))
          .map(([m, x]) => [m, { preco: x.preco, data: x.data }])) : {},
      };
      if (novo.ultimoPreco !== null && dataValida(c.precoData)) novo.precoData = c.precoData;
      const kn = chave(linha.nome);
      if (!mapa.has(kn) || mapa.get(kn).vezes < novo.vezes) mapa.set(kn, novo);
    }
    const apelidos = Object.fromEntries(Object.entries(o.apelidos)
      .filter(([a, alvo]) => chave(a) && typeof alvo === 'string' && mapa.has(alvo)).map(([a, alvo]) => [chave(a), alvo]));
    const cor = ehObjeto(o.cfg) && CORES.includes(o.cfg.cor) ? o.cfg.cor : null;
    const tema = ehObjeto(o.cfg) && TEMAS.includes(o.cfg.tema) ? o.cfg.tema : 'auto';
    return { v: 1, ...normalizarListas(o, hoje), historico, catalogo: Object.fromEntries(mapa), apelidos, mercados: Object.fromEntries(nomesMercado), cfg: { tema, ...(cor && { cor }) } };
  }

  // ---------- dinheiro ----------

  function lerPreco(texto) {
    if (texto === null || texto === undefined) return null;
    const t = String(texto).trim().replace(/^R\$\s*/i, '');
    const m = /^([1-9]\d{0,2}(?:\.\d{3})+)(?:,(\d{0,2}))?$/.exec(t) // 1.234 ou 1.234,56
      || /^([1-9]\d{0,2}(?:,\d{3})+)\.(\d{1,2})$/.exec(t) // 1,234.56
      || /^(\d*)(?:[.,](\d{0,2}))?$/.exec(t); // 7 | 4,50 | 4.50 | ,50
    if (!m || !(m[1] || m[2])) return null;
    const centavos = Number(m[1].replace(/[.,]/g, '') + (m[2] || '').padEnd(2, '0'));
    return Number.isSafeInteger(centavos) ? centavos : null;
  }

  function fmt(centavos) {
    if (typeof centavos !== 'number' || !Number.isFinite(centavos)) return '';
    const n = Math.round(centavos);
    const d = String(Math.abs(n)).padStart(3, '0');
    return (n < 0 ? '-' : '') + 'R$ ' + d.slice(0, -2).replace(/\B(?=(\d{3})+$)/g, '.') + ',' + d.slice(-2);
  }

  const Mercado = Object.freeze({
    CORREDORES, UNIDADES, novoEstado, normalizar, chave, adivinharCorredor, interpretar, adicionar, editar, alternar, remover,
    porCorredor, resumo, estimar, finalizar, sugestoes, criarProduto, editarProduto, removerProduto, apagarProdutos, devolverProdutos, produtos, marcarProduto,
    interpretarNota, interpretarLeituras, dadosDaNota, casarNota, importarNota, lerPreco, fmt,
    mercados, renomearMercado, removerMercado, compararProduto, compararLista, acharMercado,
    novaLista, abrirLista, fecharLista, renomearLista, apagarLista, apagarCompra, devolverLista, devolverCompra, usarDeNovo, minhasListas,
  });
  raiz.Mercado = Mercado;
  if (typeof module !== 'undefined' && module.exports) module.exports = Mercado;
})(globalThis);
