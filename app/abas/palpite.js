/* Séries A e B de 2027: palpite de posições (#/palpite e #/palpite/serieb). Para quem não quer chutar os
   380 jogos (#/simulador/seriea27), o torcedor monta direto a ordem final: o quadro de 5 x 4 começa vazio (1º a 5º na primeira linha,
   16º a 20º na última) e os 20 escudos ficam num banco embaixo. Arrasta o escudo até a casa (ou toca
   no escudo e depois na casa); numa casa ocupada, quem estava volta para o banco, ou troca de lugar
   se o escudo arrastado já estava no quadro. As faixas (Libertadores, pré, Sul-Americana,
   rebaixamento) pintam as casas, e o quadro completo vira imagem e link (?o=...) para o grupo. */
(function () {
  'use strict';
  const T = window.TNG;
  const { esc, loadJson, saveJson, aviso } = T;

  // As duas séries de 2027. A ordem de "times" é também a do código do link (cada time é uma letra de
  // "a" a "t") e a do "completar com 2026": não mudar depois de publicada.
  const SERIES = {
    seriea: {
      nome: 'Série A 2027', rota: '#/palpite', aba: 'palpite', chave: 'tng.palpite2027', arquivo: 'serie-a-2027.png',
      frase: 'Onde cada time termina? Monte direto a classificação ou <a href="#/simulador/seriea27">simule jogo a jogo</a>.',
      nota: 'As vagas de 2027 ainda não foram divulgadas pela CBF; as faixas seguem as de partida de 2026 e podem crescer com os campeões das copas. Novorizontino, Juventude, Vila Nova e Fortaleza subiram da Série B.',
      // os 16 que ficaram, na ordem final de 2026, e os 4 que subiram (Novorizontino e Juventude direto; Vila Nova e Fortaleza pelo playoff)
      times: [
        ['flamengo', 'Flamengo'], ['palmeiras', 'Palmeiras'], ['cruzeiro', 'Cruzeiro'], ['fluminense', 'Fluminense'],
        ['bahia', 'Bahia'], ['athletico', 'Athletico'], ['santos', 'Santos'], ['bragantino', 'Bragantino'],
        ['vasco', 'Vasco'], ['atleticomg', 'Atlético-MG'], ['sp', 'São Paulo'], ['corinthians', 'Corinthians'],
        ['coritiba', 'Coritiba'], ['vitoria', 'Vitória'], ['gremio', 'Grêmio'], ['mirassol', 'Mirassol'],
        ['novorizontino', 'Novorizontino'], ['juventude', 'Juventude'], ['vilanova', 'Vila Nova'], ['fortaleza', 'Fortaleza'],
      ],
      // vagas de 2027 ainda não divulgadas: as de partida de 2026 (CBF, dez/2025)
      zonas: [
        { id: 'lib', nome: 'Libertadores', de: 1, ate: 4 }, { id: 'pre', nome: 'Pré-Libertadores', de: 5, ate: 5 },
        { id: 'sula', nome: 'Sul-Americana', de: 6, ate: 11 }, { id: 'rb', nome: 'Rebaixamento', de: 17, ate: 20 },
      ],
    },
    // sem tabela de jogos da CBF até 23/12/2026: só o palpite de posições. Quando sair, vira simulador jogo a jogo como o da Série A
    serieb: {
      nome: 'Série B 2027', rota: '#/palpite/serieb', aba: 'palpite/serieb', chave: 'tng.palpite2027b', arquivo: 'serie-b-2027.png',
      frase: 'Quem sobe e quem cai? A CBF ainda não soltou os jogos, então o palpite é direto na classificação.',
      nota: 'A Série B começa em 20 de março. O regulamento de 2027 ainda não saiu; as faixas são as de 2026: 1º e 2º sobem direto, do 3º ao 6º vão ao playoff por mais duas vagas e os quatro últimos caem. Botafogo, Internacional, Remo e Chapecoense vieram da Série A; Maringá, Ferroviária, Santa Cruz e Inter de Limeira subiram da Série C.',
      // os 4 rebaixados e os 12 que ficaram, na ordem final de 2026, e os 4 que subiram da Série C
      times: [
        ['botafogo', 'Botafogo'], ['internacional', 'Internacional'], ['remo', 'Remo'], ['chapecoense', 'Chapecoense'],
        ['criciuma', 'Criciúma'], ['atleticogo', 'Atlético-GO'], ['crb', 'CRB'], ['goias', 'Goiás'],
        ['sport', 'Sport'], ['operario', 'Operário-PR'], ['saobernardo', 'São Bernardo'], ['botafogosp', 'Botafogo-SP'],
        ['athleticbr', 'Athletic'], ['cuiaba', 'Cuiabá'], ['nautico', 'Náutico'], ['ceara', 'Ceará'],
        ['maringa', 'Maringá'], ['ferroviaria', 'Ferroviária'], ['santacruz', 'Santa Cruz'], ['interlimeira', 'Inter de Limeira'],
      ],
      zonas: [
        { id: 'lib', nome: 'Acesso direto', de: 1, ate: 2 }, { id: 'pre', nome: 'Playoff do acesso', de: 3, ate: 6 },
        { id: 'rb', nome: 'Rebaixamento', de: 17, ate: 20 },
      ],
    },
  };
  const N = 20;
  let SERIE, TIMES, BANCO, ZONAS;
  function usar(id) {
    SERIE = SERIES[id] || SERIES.seriea;
    TIMES = SERIE.times.map(([slug, nome], k) => ({ slug, nome, k }));
    BANCO = TIMES.slice().sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')).map((t) => t.k);   // ordem alfabética: não sugere nada
    ZONAS = SERIE.zonas;
  }
  const COLS = 5;
  const zonaDe = (pos) => ZONAS.find((z) => pos >= z.de && pos <= z.ate) || null;
  const faixaTxt = (z) => (z.de === z.ate ? z.de + 'º' : z.de + 'º a ' + z.ate + 'º');
  const LETRAS = 'abcdefghijklmnopqrst';
  const vazio = () => new Array(N).fill(-1);
  const codificar = (v) => v.map((k) => LETRAS[k]).join('');
  function decodificar(s) {
    if (!/^[a-t]{20}$/.test(s || '')) return null;
    const o = s.split('').map((c) => LETRAS.indexOf(c));
    return new Set(o).size === N ? o : null;
  }
  // salvo: { vagas: [k ou -1] } (ou { ordem } da primeira versão, sempre completa)
  function lerSalvo() {
    const s = loadJson(SERIE.chave, null), v = s && (s.vagas || s.ordem);
    if (!Array.isArray(v) || v.length !== N) return null;
    const usados = v.filter((k) => k >= 0);
    return usados.every((k) => k < N) && new Set(usados).size === usados.length ? v.map((k) => (k >= 0 ? k : -1)) : null;
  }

  const st = { vagas: null, sel: null, recebido: false, view: null };
  const faltam = () => st.vagas.filter((k) => k < 0).length;
  const noBanco = () => BANCO.filter((k) => st.vagas.indexOf(k) < 0);

  // Tamanho igual para todos: o "corpo" do escudo (sem as estrelas e o nome em cima) foi medido em
  // cada midia/escudos/hd/<slug>.webp; [k, cy, base] = quanto ampliar a imagem, a altura do meio e a
  // do pé do corpo (frações da imagem). Referência (pedido do Jean): Flamengo, Corinthians e Atlético-MG. Regra: o
  // corpo ocupa a altura da caixa; os redondos (Palmeiras, Cruzeiro, Grêmio, Coritiba, Juventude,
  // Bahia, Mirassol) ganham 12% e os estreitos 6%, porque parecem menores com a mesma altura; os
  // largos podem passar até 28% da caixa para os lados; no máximo 1,4x. Estrelas sobram por cima.
  const CORPO = {
    flamengo: [1.066, 0.469, 0.938], palmeiras: [1.174, 0.5, 0.977], cruzeiro: [1.174, 0.5, 0.977], fluminense: [1.285, 0.506, 0.895],
    bahia: [1.225, 0.523, 0.98], athletico: [1.242, 0.528, 0.93], santos: [1.285, 0.537, 0.926], bragantino: [1.2, 0.484, 0.875],
    vasco: [1.085, 0.473, 0.934], atleticomg: [1.4, 0.606, 0.918], sp: [1.2, 0.406, 0.812], corinthians: [1.248, 0.522, 0.922],
    coritiba: [1.4, 0.604, 0.98], vitoria: [1.255, 0.524, 0.922], gremio: [1.253, 0.533, 0.98], mirassol: [1.206, 0.515, 0.98],
    novorizontino: [1.153, 0.485, 0.918], juventude: [1.373, 0.572, 0.98], vilanova: [1.211, 0.497, 0.934], fortaleza: [1.4, 0.523, 0.832],
    // Série B 2027
    botafogo: [1, 0.5, 1], internacional: [1.12, 0.5, 1], remo: [1, 0.5, 1], chapecoense: [1.219, 0.59, 1], criciuma: [1.1, 0.533, 0.758], atleticogo: [1.286, 0.584, 0.996],
    crb: [1.133, 0.498, 0.992], goias: [1.12, 0.5, 1], sport: [1, 0.5, 1], operario: [1.12, 0.5, 1], saobernardo: [1.133, 0.498, 0.992], botafogosp: [1, 0.5, 1],
    athleticbr: [1.12, 0.5, 1], cuiaba: [1.004, 0.498, 0.996], nautico: [1.12, 0.5, 1], ceara: [1, 0.5, 1], maringa: [1.12, 0.5, 1], ferroviaria: [1.28, 0.557, 0.91],
    santacruz: [1.185, 0.5, 0.973], interlimeira: [1, 0.5, 1],
  };
  // escudo em alta (os de 128 px perdem o nome no escudo de alguns clubes); sem ele, cai para o PNG
  const escudo = (t, cls) => {
    const c = CORPO[t.slug] || [1, 0.5];
    return '<span class="pp-esc" style="--k:' + c[0] + ';--cy:' + c[1] + '"><img class="' + cls + '" src="midia/escudos/hd/' + t.slug + '.webp" alt="" draggable="false" data-k="' + t.k + '"' +
      ' onerror="if(!this.dataset.png){this.dataset.png=1;this.src=\'midia/escudos/' + t.slug + '.png\'}"></span>';
  };
  const PARTILHA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>';

  function salvar() { saveJson(SERIE.chave, { vagas: st.vagas }); }

  // ---------------------------------------------------------------- tela
  function html() {
    return '<section class="sim-topo pp-topo">' + T.fileiraComps(SERIE.aba) + '<div class="page-head">' +
      '<h1>' + SERIE.nome + '</h1>' +
      '<p>' + SERIE.frase + '</p></div></section>' +
      (st.recebido ? '<p class="pp-recebido">Essa é a tabela de quem te mandou o link. Mexa à vontade para montar a sua.</p>' : '') +
      '<p class="pp-dica" id="pp-dica">Arraste cada escudo para a posição em que o time termina, ou toque no escudo e depois na casa.</p>' +
      '<div class="pp-area"><div class="pp-esq"><ol class="pp-quadro" id="pp-quadro" aria-describedby="pp-dica"></ol>' +
      '<ul class="pp-legenda">' + ZONAS.map((z) => '<li style="--zc:var(--z-' + z.id + ')"><i></i><b>' + esc(z.nome) + '</b><span>' + faixaTxt(z) + '</span></li>').join('') + '</ul>' +
      '<div class="pp-barra"><button type="button" class="btn primario" data-p="partilhar">' + PARTILHA + 'Compartilhar</button>' +
      '<button type="button" class="link-btn" data-p="recomecar">Recomeçar</button></div>' +
      '<p class="nota">' + SERIE.nota + '</p></div>' +
      // o banco: no celular, preso no rodapé enquanto faltar time (os escudos rolam de lado e sobem
      // arrastados); no computador, uma coluna ao lado do quadro
      '<div class="pp-bandeja" id="pp-bandeja"><div class="pp-banco-topo"><b id="pp-faltam"></b><button type="button" class="link-btn" data-p="completar">Completar com a de 2026</button></div>' +
      '<div class="pp-banco" id="pp-banco" aria-label="Times ainda sem posição"></div></div></div>';
  }
  function desenhar(origens) {
    const v = st.view, q = v.querySelector('#pp-quadro'), b = v.querySelector('#pp-banco');
    q.innerHTML = st.vagas.map((k, i) => {
      const pos = i + 1, z = zonaDe(pos), t = k >= 0 ? TIMES[k] : null;
      const sel = st.sel && st.sel.k === k && k >= 0;
      return '<li class="pp-vaga' + (t ? ' cheia' : '') + (sel ? ' sel' : '') + (z ? ' com-zona' : '') + '" data-pos="' + i + '" tabindex="0"' +
        ' style="--zc:' + (z ? 'var(--z-' + z.id + ')' : 'transparent') + '"' +
        ' aria-label="' + pos + 'º' + (z ? ', ' + z.nome : '') + ': ' + (t ? esc(t.nome) : 'vazio') + '">' +
        '<span class="pp-pos num">' + pos + 'º</span>' + (t ? escudo(t, 'pp-escudo') : '') + '</li>';
    }).join('');
    const resto = noBanco();
    b.innerHTML = resto.map((k) => '<button type="button" class="pp-ficha' + (st.sel && st.sel.k === k ? ' sel' : '') + '" data-k="' + k + '" aria-label="' + esc(TIMES[k].nome) + '">' + escudo(TIMES[k], 'pp-escudo') + '</button>').join('');
    v.querySelector('#pp-bandeja').classList.toggle('cheia', !resto.length);
    const f = faltam();
    v.querySelector('#pp-faltam').textContent = f ? (f === 1 ? 'Falta 1 time' : 'Faltam ' + f + ' times') : 'Os 20 no lugar';
    v.querySelector('[data-p="completar"]').hidden = !f;
    const p = v.querySelector('[data-p="partilhar"]');
    p.setAttribute('aria-disabled', f ? 'true' : 'false');
    if (origens) voar(origens);
  }
  // FLIP: cada escudo que mudou de lugar sai de onde estava (no banco, numa casa ou na mão) e voa até o novo
  function retratos() {
    const m = {};
    st.view.querySelectorAll('.pp-escudo[data-k]').forEach((im) => { m[im.dataset.k] = im.getBoundingClientRect(); });
    return m;
  }
  function voar(antes) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    st.view.querySelectorAll('.pp-escudo[data-k]').forEach((im) => {
      const a = antes[im.dataset.k];
      if (!a || !im.animate) return;
      const r = im.getBoundingClientRect();
      if (!r.width) return;
      const dx = a.left - r.left, dy = a.top - r.top, s = a.width / r.width;
      if (Math.abs(dx) + Math.abs(dy) < 1 && Math.abs(s - 1) < 0.01) return;
      im.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + s + ')', transformOrigin: '0 0' }, { transform: 'none', transformOrigin: '0 0' }],
        { duration: 280, easing: 'cubic-bezier(.23,1,.32,1)' });
    });
  }

  // leva o time k para a casa "para" (ou de volta ao banco, para = -1)
  function levar(k, para, antes) {
    const de = st.vagas.indexOf(k);
    if (para < 0) { if (de < 0) return false; st.vagas[de] = -1; }
    else {
      if (de === para) return false;
      const ocupante = st.vagas[para];
      st.vagas[para] = k;
      if (de >= 0) st.vagas[de] = ocupante;   // do quadro: troca (ou deixa a casa vazia)
      // do banco: quem estava na casa volta para o banco sozinho
    }
    st.sel = null; st.recebido = false;
    const r = st.view.querySelector('.pp-recebido'); if (r) r.remove();
    salvar();
    desenhar(antes || retratos());
    try { if (navigator.vibrate) navigator.vibrate(8); } catch (e) { /* sem vibração */ }
    return true;
  }

  // ---------------------------------------------------------------- toque
  function tocarFicha(k) {
    st.sel = st.sel && st.sel.k === k ? null : { k };
    desenhar();
  }
  function tocarVaga(i) {
    const k = st.vagas[i];
    if (st.sel) {
      if (st.sel.k === k) { st.sel = null; desenhar(); return; }
      levar(st.sel.k, i);
      return;
    }
    if (k >= 0) { st.sel = { k }; desenhar(); return; }
    aviso('Escolha um time no banco e toque aqui');
  }

  // ---------------------------------------------------------------- arrastar
  // pointerdown só arma; vira arrasto depois de 6 px (antes disso, é toque). Um "fantasma" do escudo
  // segue o dedo (transform num quadro de animação, sem mexer no layout); a casa embaixo acende.
  let arr = null;
  function armar(ev, el, k) {
    if (ev.pointerType === 'mouse' && ev.button !== 0) return;
    arr = { el, k, x: ev.clientX, y: ev.clientY, x0: ev.clientX, y0: ev.clientY, id: ev.pointerId, ativo: false, fant: null, alvo: null, raf: 0 };
  }
  function mover(ev) {
    if (!arr || ev.pointerId !== arr.id) return;
    arr.x = ev.clientX; arr.y = ev.clientY;
    if (!arr.ativo) {
      const dx = Math.abs(arr.x - arr.x0), dy = Math.abs(arr.y - arr.y0);
      if (dx + dy < 6) return;
      // no celular, deslizar de lado na faixa do banco é rolar a faixa, não arrastar
      const banco = st.view.querySelector('#pp-banco');
      if (ev.pointerType !== 'mouse' && arr.el.classList.contains('pp-ficha') && dx > dy && banco.scrollWidth > banco.clientWidth) { arr = null; return; }
      arr.ativo = true;
      try { arr.el.setPointerCapture(arr.id); } catch (e) { /* ok */ }
      const im = arr.el.querySelector('.pp-escudo'), r = im.getBoundingClientRect();
      const tam = Math.max(64, r.width * 1.1);
      arr.tam = tam;
      arr.fant = document.createElement('div');
      arr.fant.className = 'pp-fantasma';
      arr.fant.style.width = arr.fant.style.height = tam + 'px';
      arr.fant.innerHTML = '<img src="' + im.src + '" alt="">';
      document.body.appendChild(arr.fant);
      arr.el.classList.add('levantado');
      st.sel = null;
      st.view.querySelectorAll('.sel').forEach((x) => x.classList.remove('sel'));
    }
    ev.preventDefault();
    if (!arr.raf) arr.raf = requestAnimationFrame(quadro);
  }
  function quadro() {
    if (!arr) return;
    arr.raf = 0;
    arr.fant.style.transform = 'translate3d(' + (arr.x - arr.tam / 2) + 'px,' + (arr.y - arr.tam * 0.75) + 'px,0)';
    const sob = document.elementFromPoint(arr.x, arr.y);
    const vaga = sob && sob.closest && sob.closest('.pp-vaga'), banco = sob && sob.closest && sob.closest('#pp-bandeja');
    const alvo = vaga || (banco ? 'banco' : null);
    if (alvo !== arr.alvo) {
      if (arr.alvo && arr.alvo !== 'banco') arr.alvo.classList.remove('alvo');
      st.view.querySelector('#pp-bandeja').classList.toggle('alvo', alvo === 'banco' && st.vagas.indexOf(arr.k) >= 0);
      if (vaga) vaga.classList.add('alvo');
      arr.alvo = alvo;
    }
    // perto da borda de cima da tela, a página rola sozinha. Para baixo, só quando o escudo saiu de uma
    // casa: quem sobe do banco passa pela faixa logo acima dele, e a página não pode fugir do dedo
    const band = st.view.querySelector('#pp-bandeja'), fundo = band && !band.classList.contains('cheia') ? band.getBoundingClientRect().top : window.innerHeight;
    const doQuadro = !arr.el.classList.contains('pp-ficha'), m = 60;
    const vel = arr.y < m ? -(m - arr.y) / 5 : doQuadro && arr.y > fundo - m && arr.y < fundo ? (arr.y - (fundo - m)) / 5 : 0;
    if (vel) { window.scrollBy(0, Math.ceil(Math.abs(vel)) * Math.sign(vel)); arr.raf = requestAnimationFrame(quadro); }
  }
  function soltar(ev) {
    if (!arr || (ev && ev.pointerId !== arr.id)) return;
    const a = arr; arr = null;
    if (a.raf) cancelAnimationFrame(a.raf);
    if (!a.ativo) return;   // foi toque: o click cuida
    a.el.dataset.arrastou = '1';
    const antes = retratos();
    if (a.fant) antes[a.k] = a.fant.getBoundingClientRect();   // o escudo voa de onde o dedo soltou
    if (a.fant) a.fant.remove();
    a.el.classList.remove('levantado');
    st.view.querySelectorAll('.alvo').forEach((x) => x.classList.remove('alvo'));
    const para = a.alvo === 'banco' ? -1 : a.alvo ? +a.alvo.dataset.pos : null;
    if (para === null || ev.type === 'pointercancel' || !levar(a.k, para, antes)) desenhar(antes);   // fora de alvo: volta
  }

  // ---------------------------------------------------------------- imagem para o grupo (1080 x 1350)
  function imagem() {
    return T.script('app/compartilhar.js').then(() => {
      const S = window.TNGCompartilhar, times = st.vagas.map((k) => TIMES[k]);
      return Promise.all([S.fontes()].concat(times.map((t) => S.imagem('midia/escudos/hd/' + t.slug + '.webp')))).then((res) => {
        const escudos = res.slice(1), W = 1080, H = 1350, c = S.canvas(W, H), ctx = c.getContext('2d');
        S.moldura(ctx, W, H, 'Minha ' + SERIE.nome, 'Onde cada time termina, no meu palpite', 'Faça a sua em');
        const x0 = 64, gap = 14, cw = (W - 2 * x0 - (COLS - 1) * gap) / COLS, ch = 196, y0 = 316;
        const caixa = (x, y, w, h, r) => { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); };
        times.forEach((t, k) => {
          const pos = k + 1, z = zonaDe(pos), x = x0 + (k % COLS) * (cw + gap), y = y0 + Math.floor(k / COLS) * (ch + gap);
          caixa(x, y, cw, ch, 14);
          ctx.fillStyle = '#22336e'; ctx.fill();   // azul mais claro que o fundo: escudo escuro (Vasco, Santos, Galo) não some
          if (z) { ctx.save(); ctx.clip(); ctx.fillStyle = S.COR.zonas[z.id]; ctx.fillRect(x, y, cw, 10); ctx.globalAlpha = 0.12; ctx.fillRect(x, y, cw, ch); ctx.restore(); }
          ctx.textAlign = 'left'; ctx.fillStyle = z ? S.COR.zonas[z.id] : 'rgba(244,246,251,.7)'; ctx.font = '900 26px "Archivo Largo"';
          ctx.fillText(pos + 'º', x + 14, y + 40);
          // só o escudo, grande; um brilho claro bem suave em volta separa os escudos pretos do azul
          // o corpo de todos os escudos com o mesmo tamanho (CORPO); estrelas e nomes sobram por cima
          if (escudos[k]) {
            const c = CORPO[t.slug] || [1, 0.5], e = 108, tam = e * c[0], cx = x + cw / 2;
            // o topo da imagem (estrelas) não invade a faixa do número: desce o escudo o quanto precisar,
            // até no máximo 14 px
            let cyCaixa = y + 62 + e / 2;
            const folgaBaixo = (y + ch - 10) - (cyCaixa + ((c[2] || 1) - c[1]) * tam);   // o pé do escudo não encosta na borda
            cyCaixa += Math.max(0, Math.min(14, folgaBaixo, y + 50 - (cyCaixa - c[1] * tam)));
            ctx.save(); ctx.shadowColor = 'rgba(255,255,255,.35)'; ctx.shadowBlur = 16;
            ctx.drawImage(escudos[k], cx - tam / 2, cyCaixa - c[1] * tam, tam, tam);
            ctx.restore();
          }
        });
        // a legenda das vagas embaixo do quadro, em duas linhas, na cor de cada faixa
        const yl = y0 + 4 * ch + 3 * gap + 40;
        ctx.textAlign = 'left';
        ZONAS.forEach((z, k) => {
          const xl = x0 + (k % 2) * 476, y = yl + Math.floor(k / 2) * 40;
          ctx.fillStyle = S.COR.zonas[z.id]; caixa(xl, y - 22, 26, 26, 6); ctx.fill();
          ctx.font = '700 25px Archivo'; ctx.fillStyle = '#f4f6fb';
          ctx.fillText(z.nome, xl + 38, y);
          const w = ctx.measureText(z.nome + ' ').width;
          ctx.font = '600 25px Archivo'; ctx.fillStyle = 'rgba(244,246,251,.65)';
          ctx.fillText(faixaTxt(z), xl + 38 + w, y);
        });
        return c;
      });
    });
  }
  function partilhar() {
    const f = faltam();
    if (f) { aviso(f === 1 ? 'Falta 1 time no quadro' : 'Faltam ' + f + ' times no quadro'); return; }
    // no site publicado, o endereço curto traz a prévia certa no WhatsApp (e leva os parâmetros junto)
    const url = (T.RELEASE && !T.ARTIFACT ? T.urlBase().replace(/index\.html$/, '') + (SERIE.aba === 'palpite' ? 'palpite/' : 'serie-b-2027/') : T.urlBase() + SERIE.rota) + '?o=' + codificar(st.vagas);
    const t = TIMES[st.vagas[0]], r = st.vagas.slice(16).map((k) => TIMES[k].nome);
    const texto = 'Meu palpite para a ' + SERIE.nome + ': ' + t.nome + ' campeão e ' + r.slice(0, 3).join(', ') + ' e ' + r[3] + ' caindo. Monte o seu:';
    imagem().then((c) => window.TNGCompartilhar.enviar(c, SERIE.arquivo, texto, url))
      .catch((e) => { T.reportError(e, 'palpite-imagem'); aviso('Não consegui gerar a imagem'); });
  }

  // ---------------------------------------------------------------- aba
  T.aba('palpite', {
    titulo: 'Brasileirão 2027: monte a tabela',
    descricao: 'Coloque os 20 times da Série A 2027 na posição em que você acha que cada um termina e mande a imagem para o grupo.',
    render(view, params, ctx) {
      usar(params && params[0]);
      st.view = view; st.sel = null; arr = null;
      const doLink = decodificar(ctx && ctx.o);
      st.recebido = !!doLink;
      st.vagas = doLink || lerSalvo() || vazio();
      document.title = SERIE.nome + ': monte a tabela · Tapa na Gaveta';
      view.innerHTML = html();
      desenhar();
      const pegar = (ev) => {
        const f = ev.target.closest('.pp-ficha');
        if (f) { armar(ev, f, +f.dataset.k); return; }
        const v = ev.target.closest('.pp-vaga.cheia');
        if (v) armar(ev, v, st.vagas[+v.dataset.pos]);
      };
      // propriedades on... (e não addEventListener): o contêiner é o mesmo em todas as abas e cada
      // visita substitui os handlers em vez de somar
      view.onpointerdown = pegar;
      view.onpointermove = mover;
      view.onpointerup = soltar;
      view.onpointercancel = soltar;
      view.ondragstart = (ev) => { if (ev.target.closest('.pp-quadro, .pp-bandeja')) ev.preventDefault(); };
      view.onkeydown = (ev) => {
        if (ev.key !== 'Enter' && ev.key !== ' ') return;
        const v = ev.target.closest('.pp-vaga');
        if (v) { ev.preventDefault(); tocarVaga(+v.dataset.pos); const n = st.view.querySelector('.pp-vaga[data-pos="' + v.dataset.pos + '"]'); if (n) n.focus(); }
      };
      view.onclick = (ev) => {
        const el = ev.target.closest('.pp-ficha, .pp-vaga');
        if (el && el.dataset.arrastou) { delete el.dataset.arrastou; return; }   // o click que vem depois de um arrasto
        const f = ev.target.closest('.pp-ficha');
        if (f) { tocarFicha(+f.dataset.k); return; }
        const v = ev.target.closest('.pp-vaga');
        if (v) { tocarVaga(+v.dataset.pos); return; }
        if (ev.target.closest('#pp-bandeja') && st.sel && st.vagas.indexOf(st.sel.k) >= 0) { levar(st.sel.k, -1); return; }
        const b = ev.target.closest('[data-p]');
        if (!b) return;
        if (b.dataset.p === 'partilhar') partilhar();
        else if (b.dataset.p === 'completar') {
          const antes = retratos(), resto = TIMES.map((t) => t.k).filter((k) => st.vagas.indexOf(k) < 0);
          st.vagas = st.vagas.map((k) => (k >= 0 ? k : resto.shift()));
          st.sel = null; salvar(); desenhar(antes);
        } else if (b.dataset.p === 'recomecar') {
          const antes = retratos();
          st.vagas = vazio(); st.recebido = false; st.sel = null; salvar();
          const r = view.querySelector('.pp-recebido'); if (r) r.remove();
          desenhar(antes);
        }
      };
      return () => {
        if (arr && arr.fant) arr.fant.remove();
        arr = null;
        view.onpointerdown = view.onpointermove = view.onpointerup = view.onpointercancel = view.ondragstart = view.onkeydown = null;
      };
    },
  });
})();
