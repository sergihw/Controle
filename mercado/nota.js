/* Leitura da foto da nota fiscal no próprio aparelho (OCR local em ./ocr/).
   A foto nunca é enviada: só arquivos desta mesma pasta são baixados.
   Uso: NotaFoto.ler(arquivo, p => ..., textos => bastou) -> Promise<textos>;  NotaFoto.cancelar()
   Cada texto é uma leitura inteira da mesma foto, em outro tamanho; para quando `bastou` devolve true. */
(() => {
  'use strict';

  const BASE = new URL('ocr/', document.currentScript?.src || document.baseURI).href;
  const MAX_AREA = 5e6;        // pixels; bem abaixo do limite de canvas do iOS (16,7 milhões)
  const MAX_AREA_FINAL = 11e6; // recorte da nota já ampliado
  const MAX_LADO = 7000;
  const LARGURA_MIN = 1100;    // fotos pequenas são ampliadas até aqui (no máximo 2x)
  const ALTURAS = [28, 24, 32, 38];   // altura da maiúscula, em pixels: a melhor primeiro; as outras erram em lugares diferentes
  const TEMPO_EXTRA = 30000;   // ms de leitura depois dos quais não começa outra
  const SEM_SINAL = 90000;     // ms sem nenhum progresso => desiste

  let atual = null;            // leitura em andamento
  let scriptOcr = null;

  const erro = (codigo, mensagem) => Object.assign(new Error(mensagem), { codigo });
  const erroCancelado = () => Object.assign(erro('cancelado', 'Leitura cancelada.'), { name: 'AbortError' });
  const erroCarregar = () => erro('carregar', 'Não foi possível carregar o leitor de notas. Na primeira vez é preciso ter internet.');
  const respirar = () => new Promise(r => setTimeout(r, 0));
  const limitar = (v, a, b) => v < a ? a : v > b ? b : v;

  // SIMD existe no Safari desde o iOS 16.4; o Modo de Isolamento do iPhone desliga o WebAssembly.
  function suportado() {
    try {
      return typeof Worker === 'function' && WebAssembly.validate(new Uint8Array([
        0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0,
        10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]));
    } catch { return false; }
  }

  function carregarScript() {
    if (globalThis.Tesseract?.createWorker) return Promise.resolve();
    return scriptOcr ||= new Promise((ok, falha) => {
      const s = document.createElement('script');
      s.src = BASE + 'tesseract.min.js';
      s.onload = () => { s.remove(); ok(); };
      s.onerror = () => {
        s.remove(); scriptOcr = null;
        falha(erroCarregar());
      };
      document.head.append(s);
    });
  }

  // Se o núcleo faltar, o tesseract.js fica esperando para sempre; melhor descobrir antes.
  // O worker reaproveita esta cópia do cache do navegador ou do sw.js.
  async function conferirNucleo() {
    try {
      const r = await fetch(BASE + 'tesseract-core-simd-lstm.wasm');
      if (r.ok && new Uint8Array(await r.arrayBuffer())[1] === 0x61) return;   // começa com "\0asm"
    } catch { /* cai no erro abaixo */ }
    throw erroCarregar();
  }

  // O tesseract.js só entrega o worker depois de pronto. Aqui ele é guardado já na criação,
  // para cancelar na hora e não deixar nada na memória quando a carga falha.
  function criarOcr(tarefa, ...args) {
    const Original = globalThis.Worker;
    globalThis.Worker = function (...a) { return tarefa.worker = new Original(...a); };
    try { return Tesseract.createWorker(...args); } finally { globalThis.Worker = Original; }
  }

  /* ---------- imagem ---------- */

  // <img> aplica a orientação EXIF da câmera e, no Safari, também abre HEIC.
  async function abrirFoto(arquivo) {
    const img = new Image(), url = URL.createObjectURL(arquivo);
    img.soltar = () => { img.onload = img.onerror = null; img.removeAttribute('src'); URL.revokeObjectURL(url); };
    try {
      await new Promise((ok, falha) => {
        img.onload = ok;
        img.onerror = () => falha(erro('imagem', 'Não consegui abrir esta imagem. Tente tirar outra foto.'));
        img.src = url;
      });
      if (img.naturalWidth < 50 || img.naturalHeight < 50) throw erro('imagem', 'Esta imagem é pequena demais para ler.');
      return img;
    } catch (e) { img.soltar(); throw e; }
  }

  // Desenha num canvas w x h (posicionar ajusta o contexto) e devolve só os tons de cinza.
  function emCinza(img, w, h, posicionar) {
    const tela = document.createElement('canvas');
    try {
      tela.width = w; tela.height = h;
      const ctx = tela.getContext('2d', { willReadFrequently: true });
      if (!ctx) throw erro('memoria', 'Faltou memória para abrir a foto. Feche outras abas e tente de novo.');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, w, h);
      ctx.imageSmoothingQuality = 'high';
      posicionar(ctx);
      ctx.drawImage(img, 0, 0);
      const px = new Uint8Array(w * h);
      // Em faixas, para não duplicar a imagem inteira em RGBA na memória.
      for (let y = 0; y < h; y += 256) {
        const n = Math.min(256, h - y);
        const d = ctx.getImageData(0, y, w, n).data;
        for (let i = 0, o = y * w; i < d.length; i += 4) px[o++] = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
      }
      return { px, w, h };
    } finally { tela.width = tela.height = 0; }   // o Safari só devolve a memória do canvas assim
  }

  function fotoInteira(img) {
    const W = img.naturalWidth, H = img.naturalHeight, menor = Math.min(W, H);
    let k = menor < LARGURA_MIN ? Math.min(2, LARGURA_MIN / menor) : 1;
    k = Math.min(k, Math.sqrt(MAX_AREA / (W * H)), MAX_LADO / Math.max(W, H));
    return { ...emCinza(img, Math.max(1, Math.round(W * k)), Math.max(1, Math.round(H * k)), c => c.scale(k, k)), k };
  }

  // Valor (0..255) abaixo do qual está a fração f do histograma.
  function percentil(hist, total, f) {
    let soma = 0;
    for (let i = 0; i < 256; i++) { soma += hist[i]; if (soma >= total * f) return i; }
    return 255;
  }

  // Tom do papel em cada região, para tirar sombra e luz desigual.
  function fundoLocal({ px, w, h }) {
    const lado = Math.max(16, Math.round(Math.min(w, h) / 34));
    const gw = Math.ceil(w / lado), gh = Math.ceil(h / lado);
    const g = new Float32Array(gw * gh);
    const hist = new Uint32Array(256);
    for (let by = 0; by < gh; by++) for (let bx = 0; bx < gw; bx++) {
      hist.fill(0);
      let n = 0;
      const y1 = Math.min(h, (by + 1) * lado), x1 = Math.min(w, (bx + 1) * lado);
      for (let y = by * lado; y < y1; y += 2) for (let x = bx * lado; x < x1; x += 2) { hist[px[y * w + x]]++; n++; }
      g[by * gw + bx] = percentil(hist, n, 0.8);
    }
    return { g, gw, gh, lado };
  }

  // Separa o papel claro de um fundo escuro (mesa, mão). Devolve null quando não há separação nítida.
  function acharPapel({ g, gw, gh }) {
    const n = g.length;
    const hist = new Uint32Array(256);
    for (const v of g) hist[v | 0]++;
    let total = 0;
    for (let i = 0; i < 256; i++) total += i * hist[i];
    let nA = 0, sA = 0, melhor = -1, corte = 0, difer = 0;
    for (let i = 0; i < 255; i++) {
      nA += hist[i]; sA += i * hist[i];
      if (!nA || nA === n) continue;
      const mA = sA / nA, mB = (total - sA) / (n - nA), v = nA * (n - nA) * (mB - mA) ** 2;
      if (v > melhor) { melhor = v; corte = (mA + mB) / 2; difer = mB - mA; }
    }
    if (difer < 55) return null;
    const visto = new Uint8Array(n);
    let maior = [];
    for (let i = 0; i < n; i++) {
      if (visto[i] || g[i] < corte) continue;
      const comp = [i]; visto[i] = 1;
      for (let p = 0; p < comp.length; p++) {
        const c = comp[p], x = c % gw;
        for (const v of [x ? c - 1 : -1, x < gw - 1 ? c + 1 : -1, c - gw, c + gw])
          if (v >= 0 && v < n && !visto[v] && g[v] >= corte) { visto[v] = 1; comp.push(v); }
      }
      if (comp.length > maior.length) maior = comp;
    }
    if (maior.length < n * 0.08) return null;
    // Sombra escurece aos poucos e a beirada do papel, de repente: cresce só por mudanças suaves,
    // para não jogar fora a parte da nota que está na sombra.
    const dentro = new Uint8Array(n);
    for (const c of maior) dentro[c] = 1;
    for (let p = 0; p < maior.length; p++) {
      const c = maior[p], x = c % gw;
      for (const v of [x ? c - 1 : -1, x < gw - 1 ? c + 1 : -1, c - gw, c + gw])
        if (v >= 0 && v < n && !dentro[v] && g[v] > 45 && g[v] >= g[c] * 0.8) { dentro[v] = 1; maior.push(v); }
    }
    if (maior.length > n * 0.97) return null;
    // Preenche buracos (texto denso, logotipo) linha a linha, com um bloco de folga.
    const ini = new Int32Array(gh).fill(gw), fim = new Int32Array(gh).fill(-1);
    for (const c of maior) {
      const y = (c / gw) | 0, x = c % gw;
      if (x < ini[y]) ini[y] = x;
      if (x > fim[y]) fim[y] = x;
    }
    return { ini, fim };
  }

  // Apaga a mesa que sobra nos blocos da borda: em cada linha, de fora para dentro,
  // até encontrar uma sequência de pixels claros (o papel). Devolve onde o papel começa e acaba em cada linha.
  function apararBorda({ px, w, h }, { ini, fim }, { g, gw, lado }) {
    const CLAROS = 8, FOLGA = 3;
    const varrer = (o, passo, n, corte) => {
      let claros = 0, i = 0;
      for (; i < n && claros < CLAROS; i++) claros = px[o + i * passo] >= corte ? claros + 1 : 0;
      const ate = claros < CLAROS ? n : Math.min(n, i - CLAROS + FOLGA);
      for (let j = 0; j < ate; j++) px[o + j * passo] = 255;
      return ate;
    };
    const esq = new Int32Array(h).fill(w), dir = new Int32Array(h).fill(-1);
    for (let y = 0; y < h; y++) {
      const b = (y / lado) | 0, l = y * w;
      if (fim[b] < 0) { px.fill(255, l, l + w); continue; }
      const a = Math.max(0, ini[b] - 1) * lado, z = Math.min(w, (fim[b] + 2) * lado);
      px.fill(255, l, l + a); px.fill(255, l + z, l + w);
      esq[y] = a + varrer(l + a, 1, z - a, g[b * gw + ini[b]] * 0.78);
      dir[y] = z - 1 - varrer(l + z - 1, -1, z - a, g[b * gw + fim[b]] * 0.78);
    }
    return { esq, dir };
  }

  // Papel vira branco e a tinta, preta, mesmo em nota desbotada.
  async function limpar(im, semRecorte) {
    const { px, w, h } = im;
    tirarGranulado(im);
    const fundo = fundoLocal(im);
    const papel = acharPapel(fundo);
    const { g, gw, gh, lado } = fundo;
    const bordas = papel && !semRecorte ? apararBorda(im, papel, fundo) : null;
    if (papel) {
      // Fora do papel usa o tom da borda mais próxima dele, para a borda não virar um risco.
      for (let y = 0; y < gh; y++) {
        const a = papel.ini[y], b = papel.fim[y];
        if (b < 0) continue;
        for (let x = 0; x < a; x++) g[y * gw + x] = g[y * gw + a];
        for (let x = b + 1; x < gw; x++) g[y * gw + x] = g[y * gw + b];
      }
    }
    const hist = new Uint32Array(256);
    let n = 0;
    for (let y = 0; y < h; y++) {
      const fy = limitar((y + 0.5) / lado - 0.5, 0, gh - 1), y0 = fy | 0, y1 = Math.min(gh - 1, y0 + 1), ty = fy - y0;
      for (let x = 0; x < w; x++) {
        const o = y * w + x;
        if (px[o] === 255) continue;   // fora do papel (ou já branco)
        const fx = limitar((x + 0.5) / lado - 0.5, 0, gw - 1), x0 = fx | 0, x1 = Math.min(gw - 1, x0 + 1), tx = fx - x0;
        const f = (g[y0 * gw + x0] * (1 - tx) + g[y0 * gw + x1] * tx) * (1 - ty) + (g[y1 * gw + x0] * (1 - tx) + g[y1 * gw + x1] * tx) * ty;
        const v = Math.min(255, px[o] * 255 / Math.max(40, f)) | 0;
        px[o] = v; hist[v]++; n++;
      }
      if (y % 512 === 511) await respirar();
    }
    const preto = Math.min(190, percentil(hist, n, 0.005));
    const branco = Math.max(preto + 30, 240);
    const tab = new Uint8Array(256);
    for (let i = 0; i < 256; i++) tab[i] = limitar(Math.round((i - preto) * 255 / (branco - preto)), 0, 255);
    for (let i = 0; i < px.length; i++) px[i] = tab[px[i]];
    return semRecorte ? im : { ...recortar(im), bordas };
  }

  // Tira as margens brancas (menos área para ler) e deixa uma folga.
  function recortar({ px, w, h }) {
    const lin = new Uint32Array(h), col = new Uint32Array(w);
    for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o++) if (px[o] < 110) { lin[y]++; col[x]++; }
    const pontas = (v, min) => {
      let a = 0, b = v.length - 1;
      while (a < b && v[a] < min) a++;
      while (b > a && v[b] < min) b--;
      return [a, b];
    };
    const [y0, y1] = pontas(lin, 3), [x0, x1] = pontas(col, 3);
    if (y1 - y0 < 20 || x1 - x0 < 20) throw erro('vazio', 'Não encontrei texto na foto. Aproxime a câmera e use boa luz.');
    const m = 24, nw = x1 - x0 + 1 + 2 * m, nh = y1 - y0 + 1 + 2 * m;
    const s = new Uint8Array(nw * nh).fill(255);
    for (let y = y0; y <= y1; y++) s.set(px.subarray(y * w + x0, y * w + x1 + 1), (y - y0 + m) * nw + m);
    return { px: s, w: nw, h: nh, ox: x0 - m, oy: y0 - m };
  }

  // Pontos de tinta numa versão reduzida, para medir o alinhamento das linhas.
  function pontosDeTinta({ px, w, h }, maximo) {
    const passo = Math.max(1, Math.round(Math.max(w, h) / 1300));
    const xs = [], ys = [];
    for (let y = 0; y + passo <= h; y += passo) for (let x = 0; x + passo <= w; x += passo) {
      let min = 255;
      for (let j = 0; j < passo; j++) { const v = px[(y + j) * w + x + (j % passo)]; if (v < min) min = v; }
      if (min < 128) { xs.push(x / passo); ys.push(y / passo); }
    }
    return { xs, ys, passo, pula: Math.max(1, Math.ceil(xs.length / maximo)) };
  }

  // Quanto mais as linhas de texto caem todas na mesma altura, maior a nota.
  function nitidez(caixas) {
    let t = 0;
    for (let i = 1; i < caixas.length; i++) t += (caixas[i] - caixas[i - 1]) ** 2;
    return t;
  }

  // Ângulo em que as linhas de texto ficam mais nítidas; compara a foto em pé e deitada.
  async function medirInclinacao(im) {
    const { xs, ys, pula } = pontosDeTinta(im, 60000);
    const caixas = new Uint32Array(6000);
    const nota = (graus, deitada) => {
      const r = graus * Math.PI / 180, s = Math.sin(r), c = Math.cos(r);
      caixas.fill(0);
      for (let i = 0; i < xs.length; i += pula) {
        const v = deitada ? xs[i] * c + ys[i] * s : ys[i] * c - xs[i] * s;
        caixas[(v + 2500) | 0]++;
      }
      return nitidez(caixas);
    };
    const procurar = async deitada => {
      let ang = 0, max = -1;
      const testar = a => { const v = nota(a, deitada); if (v > max) { max = v; ang = a; } };
      for (let a = -25; a <= 25; a += 1) { testar(a); if (a % 10 === 0) await respirar(); }
      const c1 = ang;
      for (let a = c1 - 0.8; a <= c1 + 0.81; a += 0.2) testar(a);
      return { ang, max };
    };
    const emPe = await procurar(false), deitada = await procurar(true);
    return [emPe.ang, deitada.ang + 90];
  }

  // Gira `graus` (sentido que endireita o texto) com interpolação e fundo branco.
  async function girar({ px, w, h }, graus) {
    if (Math.abs(graus) < 0.15) return { px, w, h };
    const r = graus * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
    const nw = Math.ceil(Math.abs(w * c) + Math.abs(h * s)), nh = Math.ceil(Math.abs(w * s) + Math.abs(h * c));
    const d = new Uint8Array(nw * nh).fill(255);
    for (let y = 0; y < nh; y++) {
      const dy = y - nh / 2;
      for (let x = 0; x < nw; x++) {
        const dx = x - nw / 2;
        const fx = dx * c - dy * s + w / 2, fy = dx * s + dy * c + h / 2;
        const x0 = Math.floor(fx), y0 = Math.floor(fy);
        if (x0 < 0 || y0 < 0 || x0 >= w - 1 || y0 >= h - 1) continue;
        const tx = fx - x0, ty = fy - y0, o = y0 * w + x0;
        d[y * nw + x] = (px[o] * (1 - tx) + px[o + 1] * tx) * (1 - ty) + (px[o + w] * (1 - tx) + px[o + w + 1] * tx) * ty;
      }
      if (y % 512 === 511) await respirar();
    }
    return { px: d, w: nw, h: nh };
  }

  // Papel enrolado ou foto de lado deixam as linhas arqueadas ou em leque, e o preço acaba
  // lido na linha do vizinho. Mede arco (a), inclinação (t) e leque (q) e realinha cada coluna.
  async function desentortar(im) {
    const { px, w, h } = im;
    const { xs, ys, passo, pula } = pontosDeTinta(im, 40000);
    const W = w / passo, H = h / passo, caixas = new Uint32Array(Math.ceil(H * 1.6) + 200);
    const desvio = (u, v, [a, t, q]) => a * (1 - u * u) + t * u + q * u * v;
    const nota = c => {
      caixas.fill(0);
      for (let i = 0; i < xs.length; i += pula) {
        const y = ys[i], k = (y + desvio(2 * xs[i] / W - 1, 2 * y / H - 1, c) + H * 0.3 + 100) | 0;
        if (k >= 0 && k < caixas.length) caixas[k]++;
      }
      return nitidez(caixas);
    };
    const reto = nota([0, 0, 0]);
    let melhor = [0, 0, 0], max = reto;
    const testar = c => { const v = nota(c); if (v > max) { max = v; melhor = c; } };
    const L = W * 0.05;
    for (let a = -L; a <= L; a += 2) for (let t = -8; t <= 8; t += 2) testar([a, t, 0]);
    const arco = melhor[0];
    for (let q = -H * 0.035; q <= H * 0.035; q += 4) for (let t = -8; t <= 8; t += 2) testar([arco, t, q]);
    await respirar();
    for (const passoFino of [3, 1.5, 0.7]) for (let volta = 0; volta < 2; volta++) for (let i = 0; i < 3; i++) {
      const base = melhor;
      for (let d = -5; d <= 5; d++) testar(base.map((v, j) => j === i ? v + d * passoFino : v));
    }
    if (max < reto * 1.05) return im;
    await respirar();
    const d = new Uint8Array(w * h).fill(255);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const fy = y - passo * desvio(2 * x / w - 1, 2 * y / h - 1, melhor), y0 = Math.floor(fy);
        if (y0 < 0 || y0 >= h - 1) continue;
        const o = y0 * w + x;
        d[y * w + x] = px[o] + (px[o + w] - px[o]) * (fy - y0);
      }
      if (y % 512 === 511) await respirar();
    }
    return { px: d, w, h };
  }

  // Foto granulada (pouca luz): suaviza de leve antes de realçar o contraste.
  function tirarGranulado({ px, w, h }) {
    const hist = new Uint32Array(256);
    let n = 0;
    for (let i = 1; i < px.length; i += 7) { hist[Math.abs(px[i] - px[i - 1])]++; n++; }
    if (percentil(hist, n, 0.5) < 5) return;
    let ant = px.slice(0, w), linha = new Uint8Array(w);
    for (let y = 1; y < h - 1; y++) {
      const o = y * w;
      linha.set(px.subarray(o, o + w));
      for (let x = 1; x < w - 1; x++) px[o + x] = (
        ant[x - 1] + 2 * ant[x] + ant[x + 1] + 2 * linha[x - 1] + 4 * linha[x] + 2 * linha[x + 1]
        + px[o + w + x - 1] + 2 * px[o + w + x] + px[o + w + x + 1] + 8) >> 4;
      [ant, linha] = [linha, ant];
    }
  }

  // Inclinação, em graus, da linha em que as letras se apoiam, e o comprimento dela.
  function rumo(letras) {
    let mx = 0, my = 0, xy = 0, xx = 0;
    for (const l of letras) { mx += l.x0 / letras.length; my += l.y1 / letras.length; }
    for (const l of letras) { xy += (l.x0 - mx) * (l.y1 - my); xx += (l.x0 - mx) ** 2; }
    return { graus: Math.atan2(xy, xx || 1) * 180 / Math.PI, peso: letras[letras.length - 1].x1 - letras[0].x0 };
  }
  // O do meio, contando o comprimento: linhas curtas ou tortas não puxam o resultado.
  function rumoTipico(rumos) {
    rumos.sort((a, b) => a.graus - b.graus);
    let resto = rumos.reduce((t, x) => t + x.peso, 0) / 2;
    for (const x of rumos) if ((resto -= x.peso) <= 0) return x.graus;
    return 0;
  }

  // Acha onde está o texto: letras são manchas de tamanho parecido, enfileiradas. Azulejo, veio de
  // madeira e objetos na mesa não formam filas. Devolve a região e a altura típica da letra.
  function acharTexto({ px, w, h }) {
    const pai = [], cx0 = [], cx1 = [], cy0 = [], cy1 = [], tinta = [];
    const raiz = i => { while (pai[i] !== i) i = pai[i] = pai[pai[i]]; return i; };
    let antes = [];
    for (let y = 0; y < h; y++) {
      const agora = [];
      let p = 0;
      for (let x = 0, o = y * w; x < w; x++) {
        if (px[o + x] >= 128) continue;
        const a = x;
        while (x < w && px[o + x] < 128) x++;
        const b = x - 1;
        let id = -1;
        while (p < antes.length && antes[p + 1] < a - 1) p += 3;
        for (let q = p; q < antes.length && antes[q] <= b + 1; q += 3) {
          const k = raiz(antes[q + 2]);
          if (id < 0) id = k;
          else if (k !== id) {
            pai[k] = id;
            cx0[id] = Math.min(cx0[id], cx0[k]); cx1[id] = Math.max(cx1[id], cx1[k]);
            cy0[id] = Math.min(cy0[id], cy0[k]); tinta[id] += tinta[k];
          }
        }
        if (id < 0) { id = pai.length; pai.push(id); cx0.push(a); cx1.push(b); cy0.push(y); cy1.push(y); tinta.push(0); }
        cx0[id] = Math.min(cx0[id], a); cx1[id] = Math.max(cx1[id], b); cy1[id] = y; tinta[id] += b - a + 1;
        agora.push(a, b, id);
      }
      antes = agora;
    }
    const letras = [];
    for (let i = 0; i < pai.length; i++) {
      if (pai[i] !== i) continue;
      const lw = cx1[i] - cx0[i] + 1, lh = cy1[i] - cy0[i] + 1;
      if (lh < 6 || lh > 120 || lw > lh * 12 || lw < 2 || tinta[i] < lw * lh * 0.12) continue;
      letras.push({ x0: cx0[i], x1: cx1[i], y0: cy0[i], y1: cy1[i], h: lh });
    }
    // Enfileira cada letra com a vizinha da direita, de altura parecida e na mesma linha.
    // O vão aceita uma vírgula no meio: "57,12" tem de contar como uma palavra só.
    letras.sort((a, b) => a.x0 - b.x0);
    const faixas = new Map(), PASSO = 32;
    const filas = [];
    for (const l of letras) {
      const meio = (l.y0 + l.y1) / 2, fx = (meio / PASSO) | 0;
      let melhor = null;
      for (let f = fx - 1; f <= fx + 1; f++) for (const fila of faixas.get(f) || []) {
        const u = fila.ultima, vao = l.x0 - u.x1, alt = Math.max(l.h, u.h);
        if (vao < -2 || vao > alt * 1.5 || Math.min(l.h, u.h) < alt * 0.55) continue;
        if (Math.abs(meio - (u.y0 + u.y1) / 2) > alt * 0.35) continue;
        if (!melhor || vao < l.x0 - melhor.ultima.x1) melhor = fila;
      }
      if (!melhor) { melhor = { letras: [] }; filas.push(melhor); }
      else faixas.set(melhor.fx, faixas.get(melhor.fx).filter(f => f !== melhor));
      melhor.letras.push(l); melhor.ultima = l; melhor.fx = fx;
      if (!faixas.has(fx)) faixas.set(fx, []);
      faixas.get(fx).push(melhor);
    }
    const palavras = filas.filter(f => f.letras.length >= 3 || f.letras.some(l => l.x1 - l.x0 > l.h * 2 && l.h > 8));
    const alturas = palavras.flatMap(f => f.letras.map(l => l.h)).sort((a, b) => a - b);
    if (alturas.length < 30) return null;
    const letra = alturas[alturas.length >> 1];
    // Colunas cobertas por várias palavras; o maior trecho contínuo é a nota.
    const col = new Int32Array(w + 1), boas = [], rumos = [];
    for (const f of palavras) {
      const med = f.letras.map(l => l.h).sort((a, b) => a - b)[f.letras.length >> 1];
      if (med < letra * 0.6 || med > letra * 1.7) continue;
      const q = { x0: f.letras[0].x0, x1: f.ultima.x1, y0: Math.min(...f.letras.map(l => l.y0)), y1: Math.max(...f.letras.map(l => l.y1)), n: f.letras.length };
      boas.push(q); col[q.x0]++; col[q.x1 + 1]--;
      const pe = f.letras.filter(l => l.h > med * 0.8);
      if (pe.length >= 5) rumos.push(rumo(pe));
    }
    let ativo = 0, pico = 0;
    for (let x = 0; x < w; x++) { ativo += col[x]; col[x] = ativo; if (ativo > pico) pico = ativo; }
    const minimo = Math.max(2, pico * 0.08), folga = letra * 32;
    let trecho = null, maior = null;
    for (let x = 0; x < w; x++) {
      if (col[x] < minimo) continue;
      if (!trecho || x - trecho.x1 > folga) trecho = { x0: x, x1: x, n: 0 };
      trecho.x1 = x; trecho.n += col[x];
      if (!maior || trecho.n > maior.n) maior = trecho;
    }
    if (!maior) return null;
    // A nota pode afinar de uma ponta à outra: vai até a última palavra perto dela, não só até onde há muitas.
    const perto = letra * 6, dentro = boas.filter(b => b.x1 >= maior.x0 - perto && b.x0 <= maior.x1 + perto);
    const m = letra * 2;
    const x0 = Math.max(0, Math.min(...dentro.map(b => b.x0)) - m), x1 = Math.min(w, Math.max(...dentro.map(b => b.x1)) + m);
    const y0 = Math.max(0, Math.min(...dentro.map(b => b.y0)) - m), y1 = Math.min(h, Math.max(...dentro.map(b => b.y1)) + m);
    return { x: Math.floor(x0), y: Math.floor(y0), w: Math.ceil(x1 - x0), h: Math.ceil(y1 - y0), letra, torto: rumos.length < 5 ? 0 : rumoTipico(rumos), quantas: dentro.reduce((a, b) => a + b.n, 0) };
  }

  // Pedaço do meio da região, já na altura de letra boa, para descobrir se está de cabeça para baixo.
  function amostra({ px, w }, { x, y, w: rw, h: rh, letra }) {
    const s = limitar(ALTURAS[0] / letra, 0.4, 3.5), lado = 900 / s;
    const aw = Math.min(rw, lado), ah = Math.min(rh, lado), ax = x + (rw - aw) / 2, ay = y + (rh - ah) / 2;
    const nw = Math.floor(aw * s), nh = Math.floor(ah * s), d = new Uint8Array(nw * nh), fim = px.length - w - 2;
    for (let i = 0; i < nh; i++) for (let j = 0; j < nw; j++) {
      const fx = ax + j / s, fy = ay + i / s, x0 = fx | 0, y0 = fy | 0, tx = fx - x0, ty = fy - y0, o = Math.min(fim, y0 * w + x0);
      d[i * nw + j] = (px[o] * (1 - tx) + px[o + 1] * tx) * (1 - ty) + (px[o + w] * (1 - tx) + px[o + w + 1] * tx) * ty;
    }
    return { px: d, w: nw, h: nh };
  }

  // Volta à foto original e desenha só a nota, reta e ampliada, sem perder definição no caminho.
  async function recorteAmpliado(img, im, { reta, reg, graus, virada }, altura) {
    const s = Math.min(limitar(altura / reg.letra, 0.4, 5), Math.sqrt(MAX_AREA_FINAL / (reg.w * reg.h)), MAX_LADO / Math.max(reg.w, reg.h));
    const w = Math.round(reg.w * s), h = Math.round(reg.h * s), r = graus * Math.PI / 180;
    const cx = im.ox + im.w / 2, cy = im.oy + im.h / 2;   // centro do giro, na foto reduzida
    const nova = await limpar(emCinza(img, w, h, c => {
      if (virada) { c.translate(w, h); c.rotate(Math.PI); }
      c.scale(s, s);
      c.translate(reta.w / 2 - reg.x, reta.h / 2 - reg.y);
      c.rotate(-r);
      c.translate(-cx, -cy);
      c.scale(im.k, im.k);
    }), true);
    if (im.bordas) {   // apaga a mesa que entrou na folga do recorte
      const { esq, dir } = im.bordas, cos = Math.cos(r), sen = Math.sin(r);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const u = (virada ? w - x : x) / s + reg.x - reta.w / 2, v = (virada ? h - y : y) / s + reg.y - reta.h / 2;
        const fx = u * cos - v * sen + cx, fy = (u * sen + v * cos + cy) | 0;
        if (!(fx >= esq[fy] && fx <= dir[fy])) nova.px[y * w + x] = 255;
      }
    }
    return nova;
  }

  // PGM: cinza puro, sem gastar tempo e memória comprimindo PNG.
  const emPgm = ({ px, w, h }) => new Blob([`P5\n${w} ${h}\n255\n`, px], { type: 'image/x-portable-graymap' });

  /* ---------- leitura ---------- */

  async function executar(tarefa, arquivo, avisar, bastou) {
    // Corre junto com o cancelamento e, no OCR, com o vigia de travamento.
    const ate = p => { p.catch(() => {}); return Promise.race([p, tarefa.interrupcao]); };
    if (!(arquivo instanceof Blob) || (arquivo.type && !arquivo.type.startsWith('image/')))
      throw erro('imagem', 'Escolha uma foto da nota fiscal.');
    if (!suportado())
      throw erro('suporte', 'Este aparelho não consegue ler a foto. Atualize o iOS ou use a opção de colar o texto.');

    avisar(0.01);
    const img = await ate(abrirFoto(arquivo));
    tarefa.soltar = img.soltar;
    await ate(respirar());
    let im = fotoInteira(img);
    const { k } = im;
    avisar(0.05);
    im = { ...await ate(limpar(im)), k };
    avisar(0.09);
    const angulos = await ate(medirInclinacao(im));
    avisar(0.12);

    await ate(carregarScript());
    await ate(conferirNucleo());
    avisar(0.15);
    let faixa = [0.23, 0.25];
    tarefa.sinal();
    const criando = criarOcr(tarefa, 'por', 1, {
      workerPath: BASE + 'worker.min.js',
      corePath: BASE + 'tesseract-core-simd-lstm.js',
      langPath: BASE.slice(0, -1),
      workerBlobURL: false,        // nada de worker por blob: tudo vem desta pasta
      cacheMethod: 'none',         // não cria banco IndexedDB; quem guarda é o sw.js
      gzip: true,
      logger: m => {
        if (tarefa.fim) return;
        tarefa.sinal();
        if (m.status === 'recognizing text') avisar(faixa[0] + (faixa[1] - faixa[0]) * m.progress);
        else if (m.status === 'loading language traineddata') avisar(0.15 + 0.08 * m.progress);
      },
      errorHandler: e => tarefa.falhar(erro('ocr', 'O leitor de notas falhou. Verifique a internet e tente de novo.', e)),
    }, { load_system_dawg: '0', load_freq_dawg: '0' });
    let ocr;
    try { ocr = await ate(criando); }
    catch (e) { throw e?.codigo ? e : erroCarregar(); }
    await ate(ocr.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1', user_defined_dpi: '300' }));

    const reconhecer = async imagem => (await ate(ocr.recognize(emPgm(imagem), {}, { text: true }))).data;
    // Em pé ou deitada? Fica na frente a posição com mais palavras enfileiradas.
    const posicoes = [];
    for (const graus of angulos) {
      let p = null;
      // O piso e a beirada da mesa enganam a medida da foto inteira; as linhas da própria nota acertam o resto.
      for (let certo = graus, vez = 0; vez < 3; vez++) {
        const reta = await ate(girar(im, certo)), reg = acharTexto(reta);
        if (!reg || (p && reg.quantas < p.reg.quantas * 0.7)) break;
        p = { graus: certo, reta, reg };
        if (Math.abs(reg.torto) < 0.25) break;
        certo += reg.torto;
      }
      if (p) posicoes.push(p);
      await ate(respirar());
    }
    if (!posicoes.length) throw erro('vazio', 'Não encontrei texto na foto. Aproxime a câmera e use boa luz.');
    posicoes.sort((a, b) => b.reg.quantas - a.reg.quantas);
    // Lê um pedaço em cada sentido até um sair legível.
    let certo = null;
    faixa = [0.25, 0.25];
    busca: for (const p of posicoes) {
      const pedaco = amostra(p.reta, p.reg);
      for (const virada of [false, true]) {
        if (virada) pedaco.px.reverse();
        const d = await reconhecer(pedaco);
        const confianca = /[a-zà-ú]{3}|\d{3}/i.test(d.text) ? d.confidence : 0;
        if (!certo || confianca > certo.confianca) certo = { ...p, virada, confianca };
        if (confianca >= 70) break busca;
      }
    }
    posicoes.length = 0;
    avisar(0.3);
    // Daqui em diante só interessam as medidas; os pixels vêm da foto original.
    im.px = null;
    certo.reta = { w: certo.reta.w, h: certo.reta.h };
    const textos = [], inicio = performance.now();
    for (const altura of ALTURAS) {
      // A primeira leitura vai até 70%; as extras, se precisar, dividem o resto.
      const n = ALTURAS.indexOf(altura);
      faixa = n ? [0.6 + n * 0.1, 0.69 + n * 0.1] : [0.3, 0.69];
      let nota = await ate(recorteAmpliado(img, im, certo, altura));
      nota = await ate(desentortar(nota));
      const data = await reconhecer(nota);
      nota = null;
      const texto = data.text.replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim();
      if (data.confidence >= 25 && /[a-zà-ú]{3}/i.test(texto)) textos.push(texto);
      if (!textos.length || !bastou || bastou(textos) || performance.now() - inicio > TEMPO_EXTRA) break;
      await ate(respirar());
    }
    if (!textos.length) throw erro('vazio', 'Não consegui ler a nota. Deixe o papel esticado, com boa luz, e tente de novo.');
    avisar(1);
    return textos;
  }

  function ler(arquivo, aoProgredir, bastou) {
    cancelar();
    const tarefa = { fim: false, worker: null };
    tarefa.interrupcao = new Promise((_, falha) => { tarefa.falhar = falha; });
    tarefa.interrupcao.catch(() => {});
    tarefa.sinal = () => {
      clearTimeout(tarefa.vigia);
      if (!tarefa.fim) tarefa.vigia = setTimeout(() => tarefa.falhar(
        erro('travou', 'A leitura parou de responder. Feche outros apps e tente de novo, ou cole o texto da nota.')), SEM_SINAL);
    };
    atual = tarefa;
    let ultimo = 0;
    const avisar = p => {
      if (tarefa.fim || p <= ultimo) return;
      ultimo = p;
      try { aoProgredir?.(p); } catch (e) { console.error(e); }
    };
    return executar(tarefa, arquivo, avisar, bastou).finally(() => {
      tarefa.fim = true;
      clearTimeout(tarefa.vigia);
      tarefa.soltar?.();
      tarefa.worker?.terminate();      // encerra o worker e devolve toda a memória do OCR
      tarefa.worker = null;
      if (atual === tarefa) atual = null;
    });
  }

  function cancelar() { atual?.falhar(erroCancelado()); }

  globalThis.NotaFoto = { ler, cancelar };
})();
