/* Leitura da foto da nota fiscal no próprio aparelho (OCR local em ./ocr/).
   A foto nunca é enviada: só arquivos desta mesma pasta são baixados.
   Uso: NotaFoto.ler(arquivo, p => ...) -> Promise<texto>;  NotaFoto.cancelar() */
(() => {
  'use strict';

  const BASE = new URL('ocr/', document.currentScript?.src || document.baseURI).href;
  const MAX_AREA = 5e6;        // pixels; bem abaixo do limite de canvas do iOS (16,7 milhões)
  const MAX_LADO = 4000;
  const LARGURA_MIN = 1100;    // fotos pequenas são ampliadas até aqui (no máximo 2x)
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
  async function abrirCinza(arquivo) {
    const url = URL.createObjectURL(arquivo);
    const img = new Image();
    const tela = document.createElement('canvas');
    try {
      await new Promise((ok, falha) => {
        img.onload = ok;
        img.onerror = () => falha(erro('imagem', 'Não consegui abrir esta imagem. Tente tirar outra foto.'));
        img.src = url;
      });
      const W = img.naturalWidth, H = img.naturalHeight;
      if (W < 50 || H < 50) throw erro('imagem', 'Esta imagem é pequena demais para ler.');
      const menor = Math.min(W, H);
      let k = menor < LARGURA_MIN ? Math.min(2, LARGURA_MIN / menor) : 1;
      k = Math.min(k, Math.sqrt(MAX_AREA / (W * H)), MAX_LADO / Math.max(W, H));
      const w = Math.max(1, Math.round(W * k)), h = Math.max(1, Math.round(H * k));
      tela.width = w; tela.height = h;
      const ctx = tela.getContext('2d', { willReadFrequently: true });
      if (!ctx) throw erro('memoria', 'Faltou memória para abrir a foto. Feche outras abas e tente de novo.');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, w, h);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, w, h);
      const px = new Uint8Array(w * h);
      // Em faixas, para não duplicar a imagem inteira em RGBA na memória.
      for (let y = 0; y < h; y += 256) {
        const n = Math.min(256, h - y);
        const d = ctx.getImageData(0, y, w, n).data;
        for (let i = 0, o = y * w; i < d.length; i += 4) px[o++] = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
      }
      return { px, w, h };
    } finally {
      tela.width = tela.height = 0;   // o Safari só devolve a memória do canvas assim
      img.onload = img.onerror = null;
      img.removeAttribute('src');
      URL.revokeObjectURL(url);
    }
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
  // até encontrar uma sequência de pixels claros (o papel).
  function apararBorda({ px, w, h }, { ini, fim }, { g, gw, lado }) {
    const CLAROS = 8, FOLGA = 3;
    const varrer = (o, passo, n, corte) => {
      let claros = 0, i = 0;
      for (; i < n && claros < CLAROS; i++) claros = px[o + i * passo] >= corte ? claros + 1 : 0;
      const ate = claros < CLAROS ? n : Math.min(n, i - CLAROS + FOLGA);
      for (let j = 0; j < ate; j++) px[o + j * passo] = 255;
    };
    for (let y = 0; y < h; y++) {
      const b = (y / lado) | 0, l = y * w;
      if (fim[b] < 0) { px.fill(255, l, l + w); continue; }
      const a = Math.max(0, ini[b] - 1) * lado, z = Math.min(w, (fim[b] + 2) * lado);
      px.fill(255, l, l + a); px.fill(255, l + z, l + w);
      varrer(l + a, 1, z - a, g[b * gw + ini[b]] * 0.78);
      varrer(l + z - 1, -1, z - a, g[b * gw + fim[b]] * 0.78);
    }
  }

  // Papel vira branco e a tinta, preta, mesmo em nota desbotada.
  async function limpar(im) {
    const { px, w, h } = im;
    tirarGranulado(im);
    const fundo = fundoLocal(im);
    const papel = acharPapel(fundo);
    const { g, gw, gh, lado } = fundo;
    if (papel) apararBorda(im, papel, fundo);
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
    const preto = Math.min(190, percentil(hist, n, 0.02));
    const branco = Math.max(preto + 30, 240);
    const tab = new Uint8Array(256);
    for (let i = 0; i < 256; i++) tab[i] = limitar(Math.round((i - preto) * 255 / (branco - preto)), 0, 255);
    for (let i = 0; i < px.length; i++) px[i] = tab[px[i]];
    return recortar(im);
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
    return { px: s, w: nw, h: nh };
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
    // Só ordena as tentativas: quem decide é uma leitura de amostra.
    const pe = [emPe.ang, emPe.ang + 180], lado = [deitada.ang + 90, deitada.ang + 270];
    return deitada.max > emPe.max ? [lado[0], lado[1], ...pe] : [pe[0], ...lado, pe[1]];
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

  // Quadrado do meio da imagem, com no máximo 800 px de lado.
  function amostra({ px, w, h }) {
    const nw = Math.min(800, w), nh = Math.min(800, h), x = (w - nw) >> 1, y = (h - nh) >> 1;
    const d = new Uint8Array(nw * nh);
    for (let i = 0; i < nh; i++) d.set(px.subarray((y + i) * w + x, (y + i) * w + x + nw), i * nw);
    return { px: d, w: nw, h: nh };
  }

  // PGM: cinza puro, sem gastar tempo e memória comprimindo PNG.
  const emPgm = ({ px, w, h }) => new Blob([`P5\n${w} ${h}\n255\n`, px], { type: 'image/x-portable-graymap' });

  /* ---------- leitura ---------- */

  async function executar(tarefa, arquivo, avisar) {
    // Corre junto com o cancelamento e, no OCR, com o vigia de travamento.
    const ate = p => { p.catch(() => {}); return Promise.race([p, tarefa.interrupcao]); };
    if (!(arquivo instanceof Blob) || (arquivo.type && !arquivo.type.startsWith('image/')))
      throw erro('imagem', 'Escolha uma foto da nota fiscal.');
    if (!suportado())
      throw erro('suporte', 'Este aparelho não consegue ler a foto. Atualize o iOS ou use a opção de colar o texto.');

    avisar(0.01);
    let im = await ate(abrirCinza(arquivo));
    avisar(0.05);
    im = await ate(limpar(im));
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
    // Descobre para que lado está o texto lendo só um pedaço do meio da nota.
    const miolo = amostra(im);
    let certo = { graus: angulos[0], confianca: -1 };
    faixa = [0.25, 0.25];
    for (const graus of angulos) {
      const d = await reconhecer(await ate(girar(miolo, graus)));
      const confianca = /[a-zà-ú]{3}|\d{3}/i.test(d.text) ? d.confidence : 0;
      if (confianca > certo.confianca) certo = { graus, confianca };
      if (confianca >= 70) break;
    }
    avisar(0.3);
    faixa = [0.3, 0.99];
    im = await ate(girar(im, certo.graus));
    im = await ate(desentortar(im));
    const data = await reconhecer(im);
    im = null;
    const texto = data.text.replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim();
    if (data.confidence < 25 || !/[a-zà-ú]{3}/i.test(texto))
      throw erro('vazio', 'Não consegui ler a nota. Deixe o papel esticado, com boa luz, e tente de novo.');
    avisar(1);
    return texto;
  }

  function ler(arquivo, aoProgredir) {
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
    return executar(tarefa, arquivo, avisar).finally(() => {
      tarefa.fim = true;
      clearTimeout(tarefa.vigia);
      tarefa.worker?.terminate();      // encerra o worker e devolve toda a memória do OCR
      tarefa.worker = null;
      if (atual === tarefa) atual = null;
    });
  }

  function cancelar() { atual?.falhar(erroCancelado()); }

  globalThis.NotaFoto = { ler, cancelar };
})();
