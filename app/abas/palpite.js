/* Série A 2027: palpite de posições (#/palpite). Sem calendário e com 380 jogos pela frente, o
   torcedor monta direto a ordem final dos 20 times num quadro de 5 colunas por 4 linhas (1º a 5º na
   primeira, 16º a 20º na última): arrasta um time para outra casa (os outros se ajeitam) ou toca em
   dois times para trocar um com o outro. As faixas (Libertadores, pré, Sul-Americana, rebaixamento)
   pintam as casas, e o quadro vira imagem e link (?o=...) para o grupo. */
(function () {
  'use strict';
  const T = window.TNG;
  const { esc, loadJson, saveJson, aviso } = T;

  // os 20 clubes de 2027: os 16 que ficaram, na ordem final de 2026, e os 4 que subiram da Série B
  // (Novorizontino e Juventude direto; Vila Nova e Fortaleza pelo playoff). A ordem desta lista é
  // também a do código do link: cada time é uma letra de "a" a "t".
  const TIMES = [
    ['flamengo', 'Flamengo', 'FLA'], ['palmeiras', 'Palmeiras', 'PAL'], ['cruzeiro', 'Cruzeiro', 'CRU'], ['fluminense', 'Fluminense', 'FLU'],
    ['bahia', 'Bahia', 'BAH'], ['athletico', 'Athletico', 'CAP'], ['santos', 'Santos', 'SAN'], ['bragantino', 'Bragantino', 'RBB'],
    ['vasco', 'Vasco', 'VAS'], ['atleticomg', 'Atlético-MG', 'CAM'], ['sp', 'São Paulo', 'SAO'], ['corinthians', 'Corinthians', 'COR'],
    ['coritiba', 'Coritiba', 'CFC'], ['vitoria', 'Vitória', 'VIT'], ['gremio', 'Grêmio', 'GRE'], ['mirassol', 'Mirassol', 'MIR'],
    ['novorizontino', 'Novorizontino', 'NOV'], ['juventude', 'Juventude', 'JUV'], ['vilanova', 'Vila Nova', 'VIL'], ['fortaleza', 'Fortaleza', 'FOR'],
  ].map(([slug, nome, sigla], k) => ({ slug, nome, sigla, k, subiu: k >= 16 }));
  // vagas de 2027 ainda não divulgadas: as de partida de 2026 (CBF, dez/2025)
  const ZONAS = [
    { id: 'lib', nome: 'Libertadores', de: 1, ate: 4 },
    { id: 'pre', nome: 'Pré-Libertadores', de: 5, ate: 5 },
    { id: 'sula', nome: 'Sul-Americana', de: 6, ate: 11 },
    { id: 'rb', nome: 'Rebaixamento', de: 17, ate: 20 },
  ];
  const COLS = 5;
  const zonaDe = (pos) => ZONAS.find((z) => pos >= z.de && pos <= z.ate) || null;
  const faixaTxt = (z) => (z.de === z.ate ? z.de + 'º' : z.de + 'º a ' + z.ate + 'º');
  const CHAVE = 'tng.palpite2027';
  const LETRAS = 'abcdefghijklmnopqrst';
  const inicial = () => TIMES.map((t) => t.k);
  const codificar = (ordem) => ordem.map((k) => LETRAS[k]).join('');
  function decodificar(s) {
    if (!/^[a-t]{20}$/.test(s || '')) return null;
    const o = s.split('').map((c) => LETRAS.indexOf(c));
    return new Set(o).size === 20 ? o : null;
  }
  const valida = (o) => Array.isArray(o) && o.length === 20 && new Set(o).size === 20 && o.every((k) => k >= 0 && k < 20);

  const st = { ordem: null, sel: -1, recebido: false, view: null };

  const crest = (t) => '<img class="pp-escudo" src="midia/escudos/' + t.slug + '.png" alt="" width="40" height="40" draggable="false" onerror="this.replaceWith(Object.assign(document.createElement(\'span\'),{className:\'pp-escudo crest disco\',textContent:\'' + esc(t.sigla) + '\'}))">';
  const PARTILHA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>';

  function salvar() { saveJson(CHAVE, { ordem: st.ordem }); }

  // ---------------------------------------------------------------- tela
  function html() {
    return '<section class="sim-topo pp-topo"><div class="page-head">' +
      '<h1>Série A 2027</h1>' +
      '<p>Sem jogo marcado ainda, o palpite é direto na tabela: onde cada time termina?</p></div></section>' +
      (st.recebido ? '<p class="pp-recebido">Essa é a tabela de quem te mandou o link. Mexa à vontade para montar a sua.</p>' : '') +
      '<p class="pp-dica" id="pp-dica">Arraste um time para outra casa ou toque em dois para trocar.</p>' +
      '<ol class="pp-quadro" id="pp-quadro" aria-describedby="pp-dica">' + st.ordem.map((k) => casa(TIMES[k])).join('') + '</ol>' +
      '<ul class="pp-legenda">' + ZONAS.map((z) => '<li style="--zc:var(--z-' + z.id + ')"><i></i><b>' + esc(z.nome) + '</b><span>' + faixaTxt(z) + '</span></li>').join('') + '</ul>' +
      '<div class="pp-barra"><button type="button" class="btn primario" data-p="partilhar">' + PARTILHA + 'Compartilhar</button>' +
      '<button type="button" class="link-btn" data-p="recomecar">Recomeçar</button></div>' +
      '<p class="nota">As vagas de 2027 ainda não foram divulgadas pela CBF; as faixas seguem as de partida de 2026 e podem crescer com os campeões das copas. Novorizontino, Juventude, Vila Nova e Fortaleza subiram da Série B.</p>';
  }
  function casa(t) {
    return '<li class="pp-casa" data-k="' + t.k + '" tabindex="0" title="' + esc(t.nome) + '">' +
      '<span class="pp-pos num"></span>' + crest(t) + '<b class="pp-sigla">' + esc(t.sigla) + '</b></li>';
  }
  // posição e faixa de cada casa depois de cada mudança
  function marcar() {
    st.view.querySelectorAll('.pp-casa').forEach((li, k) => {
      const pos = k + 1, z = zonaDe(pos), t = TIMES[+li.dataset.k];
      li.querySelector('.pp-pos').textContent = pos + 'º';
      li.style.setProperty('--zc', z ? 'var(--z-' + z.id + ')' : 'transparent');
      li.classList.toggle('com-zona', !!z);
      li.classList.toggle('sel', st.sel === +li.dataset.k);
      li.setAttribute('aria-label', pos + 'º, ' + t.nome + (z ? ', ' + z.nome : '') + (st.sel === +li.dataset.k ? ', escolhido para trocar' : ''));
    });
  }
  const casas = () => Array.from(st.view.querySelectorAll('.pp-casa'));
  const lerOrdem = () => casas().map((li) => +li.dataset.k);

  // anima quem mudou de lugar (FLIP): "antes" são as posições na tela antes da mudança
  function posicoes() { const m = {}; casas().forEach((li) => { const r = li.getBoundingClientRect(); m[li.dataset.k] = [r.left, r.top]; }); return m; }
  function deslizar(antes, exceto) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    casas().forEach((li) => {
      const a = antes[li.dataset.k];
      if (li === exceto || !a || !li.animate) return;
      const r = li.getBoundingClientRect(), dx = a[0] - r.left, dy = a[1] - r.top;
      if (Math.abs(dx) + Math.abs(dy) > 1) li.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.23,1,.32,1)' });
    });
  }
  function mudou() {
    st.ordem = lerOrdem(); st.recebido = false; salvar(); marcar();
    const r = st.view.querySelector('.pp-recebido'); if (r) r.remove();
    try { if (navigator.vibrate) navigator.vibrate(8); } catch (e) { /* sem vibração */ }
  }
  // leva a casa "li" para o índice "para" (as do meio andam uma casa)
  function levar(li, para) {
    const q = st.view.querySelector('#pp-quadro'), lista = casas(), de = lista.indexOf(li);
    if (de === para || para < 0 || para >= lista.length) return false;
    q.insertBefore(li, de < para ? lista[para].nextElementSibling : lista[para]);
    return true;
  }

  // ---------------------------------------------------------------- toque: dois times trocam de lugar
  function tocar(li) {
    const k = +li.dataset.k;
    if (st.sel < 0) { st.sel = k; marcar(); return; }
    if (st.sel === k) { st.sel = -1; marcar(); return; }
    const q = st.view.querySelector('#pp-quadro'), a = q.querySelector('.pp-casa[data-k="' + st.sel + '"]');
    const antes = posicoes(), marca = document.createElement('li');
    q.insertBefore(marca, a); q.insertBefore(a, li); q.insertBefore(li, marca); marca.remove();
    st.sel = -1;
    deslizar(antes);
    mudou();
  }

  // ---------------------------------------------------------------- arrastar a casa
  // pointerdown só arma; vira arrasto depois de 6 px (antes disso, é toque). A casa segue o dedo e,
  // quando passa por cima de outra, toma o lugar dela e as do meio andam uma casa.
  let arr = null;
  function armar(ev, li) {
    if (ev.pointerType === 'mouse' && ev.button !== 0) return;
    arr = { li, x: ev.clientX, y: ev.clientY, x0: ev.clientX, y0: ev.clientY, id: ev.pointerId, ativo: false, ox: 0, oy: 0 };
  }
  function mover(ev) {
    if (!arr || ev.pointerId !== arr.id) return;
    arr.x = ev.clientX; arr.y = ev.clientY;
    if (!arr.ativo) {
      if (Math.abs(arr.x - arr.x0) + Math.abs(arr.y - arr.y0) < 6) return;
      const r = arr.li.getBoundingClientRect();
      arr.ativo = true; arr.ox = arr.x0 - r.left; arr.oy = arr.y0 - r.top;
      try { arr.li.setPointerCapture(arr.id); } catch (e) { /* ok */ }
      arr.li.classList.add('arrastando');
      st.sel = -1; marcar();
    }
    ev.preventDefault();
    const li = arr.li;
    li.style.transform = 'none';
    // a casa embaixo do dedo (a arrastada não conta)
    li.style.visibility = 'hidden';
    const sob = document.elementFromPoint(arr.x, arr.y);
    li.style.visibility = '';
    const alvo = sob && sob.closest && sob.closest('.pp-casa');
    if (alvo && alvo !== li) {
      const antes = posicoes();
      if (levar(li, casas().indexOf(alvo))) { deslizar(antes, li); marcar(); }
    }
    const r = li.getBoundingClientRect();
    li.style.transform = 'translate(' + (arr.x - arr.ox - r.left) + 'px,' + (arr.y - arr.oy - r.top) + 'px)';
  }
  function soltar(ev) {
    if (!arr || (ev && ev.pointerId !== arr.id)) return;
    const a = arr; arr = null;
    if (!a.ativo) return;   // foi toque: o click cuida
    a.li.classList.remove('arrastando');
    const r0 = a.li.getBoundingClientRect();
    a.li.style.transform = '';
    // pousa na casa nova sem pular
    const r1 = a.li.getBoundingClientRect();
    if (a.li.animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      a.li.animate([{ transform: 'translate(' + (r0.left - r1.left) + 'px,' + (r0.top - r1.top) + 'px)' }, { transform: 'none' }], { duration: 180, easing: 'cubic-bezier(.23,1,.32,1)' });
    }
    a.li.dataset.arrastou = '1';
    if (lerOrdem().join() !== st.ordem.join()) mudou(); else marcar();
  }
  // teclado: na casa em foco, as setas andam uma casa para os lados e uma linha para cima ou para baixo
  function teclado(ev) {
    const li = ev.target.closest('.pp-casa');
    if (!li) return;
    if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); tocar(li); li.focus(); return; }
    const passo = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLS, ArrowDown: COLS }[ev.key];
    if (!passo) return;
    ev.preventDefault();
    const antes = posicoes();
    if (levar(li, casas().indexOf(li) + passo)) { deslizar(antes); mudou(); }
    li.focus();
  }

  // ---------------------------------------------------------------- imagem para o grupo (1080 x 1350)
  function imagem() {
    return T.script('app/compartilhar.js').then(() => {
      const S = window.TNGCompartilhar, times = st.ordem.map((k) => TIMES[k]);
      return Promise.all([S.fontes()].concat(times.map((t) => S.imagem('midia/escudos/hd/' + t.slug + '.webp')))).then((res) => {
        const escudos = res.slice(1), W = 1080, H = 1350, c = S.canvas(W, H), ctx = c.getContext('2d');
        S.moldura(ctx, W, H, 'Minha Série A 2027', 'Onde cada time termina, no meu palpite', 'Faça a sua em');
        const x0 = 64, gap = 14, cw = (W - 2 * x0 - (COLS - 1) * gap) / COLS, ch = 196, y0 = 316;
        const caixa = (x, y, w, h, r) => { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); };
        times.forEach((t, k) => {
          const pos = k + 1, z = zonaDe(pos), x = x0 + (k % COLS) * (cw + gap), y = y0 + Math.floor(k / COLS) * (ch + gap);
          caixa(x, y, cw, ch, 14);
          ctx.fillStyle = '#22336e'; ctx.fill();   // azul mais claro que o fundo: escudo escuro (Vasco, Santos, Galo) não some
          if (z) { ctx.save(); ctx.clip(); ctx.fillStyle = S.COR.zonas[z.id]; ctx.fillRect(x, y, cw, 10); ctx.globalAlpha = 0.12; ctx.fillRect(x, y, cw, ch); ctx.restore(); }
          ctx.textAlign = 'left'; ctx.fillStyle = z ? S.COR.zonas[z.id] : 'rgba(244,246,251,.7)'; ctx.font = '900 30px "Archivo Largo"';
          ctx.fillText(pos + 'º', x + 16, y + 46);
          // escudo grande, sem placa branca; um brilho claro bem suave em volta separa os escudos pretos do azul
          if (escudos[k]) {
            const e = 100, im = escudos[k], r = Math.min(e / im.width, e / im.height), w = im.width * r, h = im.height * r;
            ctx.save(); ctx.shadowColor = 'rgba(255,255,255,.35)'; ctx.shadowBlur = 16;
            ctx.drawImage(im, x + (cw - w) / 2, y + 50 + (e - h) / 2, w, h);
            ctx.restore();
          }
          ctx.textAlign = 'center'; ctx.fillStyle = '#f4f6fb';
          S.textoCabe(ctx, t.nome, x + cw / 2, y + ch - 14, cw - 20, '700', 24, 17);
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
    const url = T.urlBase() + '#/palpite?o=' + codificar(st.ordem);
    const t = TIMES[st.ordem[0]], r = st.ordem.slice(16).map((k) => TIMES[k].nome);
    const texto = 'Meu palpite para a Série A 2027: ' + t.nome + ' campeão e ' + r.slice(0, 3).join(', ') + ' e ' + r[3] + ' caindo. Monte o seu:';
    imagem().then((c) => window.TNGCompartilhar.enviar(c, 'serie-a-2027.png', texto, url))
      .catch((e) => { T.reportError(e, 'palpite-imagem'); aviso('Não consegui gerar a imagem'); });
  }

  // ---------------------------------------------------------------- aba
  T.aba('palpite', {
    titulo: 'Série A 2027: monte a tabela',
    descricao: 'Coloque os 20 times da Série A 2027 na posição em que você acha que cada um termina e mande a imagem para o grupo.',
    render(view, params, ctx) {
      st.view = view; st.sel = -1; arr = null;
      const doLink = decodificar(ctx && ctx.o);
      const salvo = loadJson(CHAVE, null);
      st.recebido = !!doLink;
      st.ordem = doLink || (salvo && valida(salvo.ordem) ? salvo.ordem : inicial());
      document.title = 'Série A 2027: monte a tabela · Tapa na Gaveta';
      view.innerHTML = html();
      marcar();
      const q = view.querySelector('#pp-quadro');
      q.addEventListener('pointerdown', (ev) => { const li = ev.target.closest('.pp-casa'); if (li) armar(ev, li); });
      q.addEventListener('pointermove', mover);
      q.addEventListener('pointerup', soltar);
      q.addEventListener('pointercancel', soltar);
      q.addEventListener('keydown', teclado);
      q.addEventListener('dragstart', (ev) => ev.preventDefault());
      q.addEventListener('click', (ev) => {
        const li = ev.target.closest('.pp-casa');
        if (!li) return;
        if (li.dataset.arrastou) { delete li.dataset.arrastou; return; }   // o click que vem depois de um arrasto
        tocar(li);
      });
      view.onclick = (ev) => {
        const b = ev.target.closest('[data-p]');
        if (!b) return;
        if (b.dataset.p === 'partilhar') partilhar();
        else if (b.dataset.p === 'recomecar') {
          const antes = posicoes();
          st.ordem = inicial(); st.recebido = false; st.sel = -1; salvar();
          q.innerHTML = st.ordem.map((k) => casa(TIMES[k])).join('');
          const r = view.querySelector('.pp-recebido'); if (r) r.remove();
          marcar(); deslizar(antes);
          aviso('Voltou para a ordem final de 2026');
        }
      };
      return () => { arr = null; };
    },
  });
})();
