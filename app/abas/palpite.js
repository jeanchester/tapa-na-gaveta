/* Série A 2027: palpite de posições (#/palpite). Sem calendário e com 380 jogos pela frente, o
   torcedor monta direto a ordem final dos 20 times: arrasta pelo puxador ou toca em dois times para
   trocar de lugar. As faixas (Libertadores, pré, Sul-Americana, rebaixamento) acompanham a posição,
   e a tabela vira imagem e link (?o=...) para o grupo. */
(function () {
  'use strict';
  const T = window.TNG;
  const { esc, loadJson, saveJson, aviso } = T;

  // os 20 clubes de 2027: os 16 que ficaram, na ordem final de 2026, e os 4 que subiram da Série B
  // (Novorizontino e Juventude direto; Vila Nova e Fortaleza pelo playoff). A ordem desta lista é
  // também a do código do link: cada time é uma letra de "a" a "t".
  const TIMES = [
    ['flamengo', 'Flamengo'], ['palmeiras', 'Palmeiras'], ['cruzeiro', 'Cruzeiro'], ['fluminense', 'Fluminense'],
    ['bahia', 'Bahia'], ['athletico', 'Athletico'], ['santos', 'Santos'], ['bragantino', 'Bragantino'],
    ['vasco', 'Vasco'], ['atleticomg', 'Atlético-MG'], ['sp', 'São Paulo'], ['corinthians', 'Corinthians'],
    ['coritiba', 'Coritiba'], ['vitoria', 'Vitória'], ['gremio', 'Grêmio'], ['mirassol', 'Mirassol'],
    ['novorizontino', 'Novorizontino'], ['juventude', 'Juventude'], ['vilanova', 'Vila Nova'], ['fortaleza', 'Fortaleza'],
  ].map(([slug, nome], k) => ({ slug, nome, k, subiu: k >= 16 }));
  // vagas de 2027 ainda não divulgadas: as de partida de 2026 (CBF, dez/2025)
  const ZONAS = [
    { id: 'lib', nome: 'Libertadores', de: 1, ate: 4 },
    { id: 'pre', nome: 'Pré-Libertadores', de: 5, ate: 5 },
    { id: 'sula', nome: 'Sul-Americana', de: 6, ate: 11 },
    { id: 'rb', nome: 'Rebaixamento', de: 17, ate: 20 },
  ];
  const zonaDe = (pos) => ZONAS.find((z) => pos >= z.de && pos <= z.ate) || null;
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

  const crest = (t) => '<img class="crest" src="midia/escudos/' + t.slug + '.png" alt="" width="28" height="28" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement(\'span\'),{className:\'crest disco\',textContent:\'' + esc(t.nome.slice(0, 3)) + '\'}))">';
  const PARTILHA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>';
  const PUXADOR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14M5 12h14M5 16h14" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" fill="none"/></svg>';

  function salvar() { saveJson(CHAVE, { ordem: st.ordem }); }

  // ---------------------------------------------------------------- tela
  function html() {
    return '<section class="sim-topo pp-topo"><div class="page-head">' +
      '<h1>Série A 2027</h1>' +
      '<p>Sem jogo marcado ainda, o palpite é direto na tabela: coloque cada time na posição em que você acha que ele termina.</p></div></section>' +
      (st.recebido ? '<p class="pp-recebido">Essa é a tabela de quem te mandou o link. Mexa à vontade para montar a sua.</p>' : '') +
      '<div class="pp-barra"><button type="button" class="btn primario" data-p="partilhar">' + PARTILHA + 'Compartilhar</button>' +
      '<button type="button" class="link-btn" data-p="recomecar">Recomeçar</button></div>' +
      '<p class="pp-dica" id="pp-dica">Arraste pelo ≡ ou toque em dois times para trocar um com o outro.</p>' +
      '<ol class="pp-lista" id="pp-lista" aria-describedby="pp-dica">' + st.ordem.map((k) => linha(TIMES[k])).join('') + '</ol>' +
      '<p class="nota">As vagas de 2027 ainda não foram divulgadas pela CBF; as faixas seguem as de partida de 2026 (quatro direto na Libertadores, o 5º na pré, Sul-Americana do 6º ao 11º) e podem crescer com os campeões das copas.</p>';
  }
  function linha(t) {
    return '<li class="pp-time" data-k="' + t.k + '" tabindex="-1">' +
      '<span class="pp-pos num"></span>' + crest(t) +
      '<span class="pp-nome"><b>' + esc(t.nome) + '</b>' + (t.subiu ? '<small>subiu da Série B</small>' : '') + '</span>' +
      '<button type="button" class="pp-puxar" aria-label="Mover ' + esc(t.nome) + ' (setas para cima e para baixo)">' + PUXADOR + '</button></li>';
  }
  // posição, faixa e rótulo da faixa (no primeiro time de cada uma) depois de cada mudança
  function marcar() {
    const lis = st.view.querySelectorAll('.pp-time');
    lis.forEach((li, k) => {
      const pos = k + 1, z = zonaDe(pos), t = TIMES[+li.dataset.k];
      li.querySelector('.pp-pos').textContent = pos;
      li.style.setProperty('--zc', z ? 'var(--z-' + z.id + ')' : 'transparent');
      if (z && z.de === pos) li.dataset.zona = z.nome; else delete li.dataset.zona;
      li.classList.toggle('sel', st.sel === +li.dataset.k);
      li.setAttribute('aria-label', pos + 'º, ' + t.nome + (z ? ', ' + z.nome : ''));
    });
  }
  function lerOrdem() { return Array.from(st.view.querySelectorAll('.pp-time'), (li) => +li.dataset.k); }

  // anima quem mudou de lugar (FLIP); "antes" são as posições na tela antes da mudança
  function posicoes() { const m = {}; st.view.querySelectorAll('.pp-time').forEach((li) => { m[li.dataset.k] = li.getBoundingClientRect().top; }); return m; }
  function deslizar(antes, exceto) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    st.view.querySelectorAll('.pp-time').forEach((li) => {
      if (li === exceto || antes[li.dataset.k] == null || !li.animate) return;
      const dy = antes[li.dataset.k] - li.getBoundingClientRect().top;
      if (Math.abs(dy) > 1) li.animate([{ transform: 'translateY(' + dy + 'px)' }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.23,1,.32,1)' });
    });
  }
  function mudou() {
    st.ordem = lerOrdem(); st.recebido = false; salvar(); marcar();
    const r = st.view.querySelector('.pp-recebido'); if (r) r.remove();
    try { if (navigator.vibrate) navigator.vibrate(8); } catch (e) { /* sem vibração */ }
  }

  // ---------------------------------------------------------------- toque: dois times trocam de lugar
  function tocar(li) {
    const k = +li.dataset.k;
    if (st.sel < 0) { st.sel = k; marcar(); return; }
    if (st.sel === k) { st.sel = -1; marcar(); return; }
    const lista = st.view.querySelector('#pp-lista'), a = lista.querySelector('.pp-time[data-k="' + st.sel + '"]');
    const antes = posicoes(), marcaA = document.createElement('li');
    lista.insertBefore(marcaA, a); lista.insertBefore(a, li); lista.insertBefore(li, marcaA); marcaA.remove();
    st.sel = -1;
    deslizar(antes);
    mudou();
  }

  // ---------------------------------------------------------------- arrastar pelo puxador
  let arr = null;
  function comecar(ev, li) {
    ev.preventDefault();
    const r = li.getBoundingClientRect();
    arr = { li, dy: ev.clientY - r.top, y: ev.clientY, id: ev.pointerId, moveu: false, raf: 0 };
    try { ev.target.setPointerCapture(ev.pointerId); } catch (e) { /* ok */ }
    li.classList.add('arrastando');
    st.sel = -1; marcar();
  }
  function mover(ev) {
    if (!arr || ev.pointerId !== arr.id) return;
    arr.y = ev.clientY; arr.moveu = true;
    posicionar();
    if (!arr.raf) arr.raf = requestAnimationFrame(rolar);
  }
  function posicionar() {
    const li = arr.li, lista = li.parentNode;
    // troca de lugar com o vizinho cujo meio o centro do time arrastado passou
    li.style.transform = 'none';
    let alvo = null, depois = false;
    const centro = arr.y - arr.dy + li.offsetHeight / 2;
    const prev = li.previousElementSibling, prox = li.nextElementSibling;
    if (prev && centro < prev.getBoundingClientRect().top + prev.offsetHeight / 2) alvo = prev;
    else if (prox && centro > prox.getBoundingClientRect().top + prox.offsetHeight / 2) { alvo = prox; depois = true; }
    if (alvo) {
      const antes = posicoes();
      lista.insertBefore(li, depois ? alvo.nextElementSibling : alvo);
      deslizar(antes, li);
      marcar();
    }
    li.style.transform = 'translateY(' + (arr.y - arr.dy - li.getBoundingClientRect().top) + 'px)';
  }
  // perto da borda da tela, a página rola sozinha enquanto se arrasta
  function rolar() {
    if (!arr) return;
    arr.raf = 0;
    const m = 70, h = window.innerHeight;
    const v = arr.y < m ? -Math.ceil((m - arr.y) / 6) : arr.y > h - m ? Math.ceil((arr.y - (h - m)) / 6) : 0;
    if (v) { window.scrollBy(0, v); posicionar(); arr.raf = requestAnimationFrame(rolar); }
  }
  function soltar(ev) {
    if (!arr || (ev && ev.pointerId !== arr.id)) return;
    const a = arr; arr = null;
    if (a.raf) cancelAnimationFrame(a.raf);
    a.li.classList.remove('arrastando');
    a.li.style.transform = '';
    if (a.moveu && lerOrdem().join() !== st.ordem.join()) mudou();
  }
  // teclado: com o puxador em foco, as setas sobem e descem o time
  function teclado(ev) {
    const b = ev.target.closest('.pp-puxar');
    if (!b || (ev.key !== 'ArrowUp' && ev.key !== 'ArrowDown')) return;
    ev.preventDefault();
    const li = b.closest('.pp-time'), lista = li.parentNode, antes = posicoes();
    if (ev.key === 'ArrowUp' && li.previousElementSibling) lista.insertBefore(li, li.previousElementSibling);
    else if (ev.key === 'ArrowDown' && li.nextElementSibling) lista.insertBefore(li.nextElementSibling, li);
    else return;
    deslizar(antes);
    mudou();
    b.focus();
  }

  // ---------------------------------------------------------------- imagem para o grupo (1080 x 1350)
  function imagem() {
    return T.script('app/compartilhar.js').then(() => {
      const S = window.TNGCompartilhar, times = st.ordem.map((k) => TIMES[k]);
      return Promise.all([S.fontes()].concat(times.map((t) => S.imagem('midia/escudos/hd/' + t.slug + '.webp')))).then((res) => {
        const escudos = res.slice(1), W = 1080, H = 1350, c = S.canvas(W, H), ctx = c.getContext('2d');
        S.moldura(ctx, W, H, 'Minha Série A 2027', 'Onde cada time termina, no meu palpite', 'Faça a sua em');
        const y0 = 330, lh = 43, x0 = 64, xr = W - 64;
        times.forEach((t, k) => {
          const pos = k + 1, z = zonaDe(pos), y = y0 + k * lh, ty = y + lh / 2 + 9;
          if (k % 2 === 0) { ctx.fillStyle = 'rgba(255,255,255,.045)'; ctx.fillRect(x0 - 16, y, xr - x0 + 32, lh); }
          if (z) { ctx.fillStyle = S.COR.zonas[z.id]; ctx.fillRect(x0 - 16, y + 7, 6, lh - 14); }
          ctx.textAlign = 'right'; ctx.fillStyle = '#f4f6fb'; ctx.font = '800 25px Archivo'; ctx.fillText(String(pos), x0 + 36, ty);
          S.escudoPlaca(ctx, escudos[k], x0 + 56, y + 8, 27);
          ctx.textAlign = 'left'; ctx.fillStyle = '#f4f6fb';
          S.textoCabe(ctx, t.nome, x0 + 104, ty, 420, '700', 27);
        });
        // a "arte" das vagas: um colchete colorido em cada faixa, com o nome dela
        ZONAS.forEach((z) => {
          const ya = y0 + (z.de - 1) * lh + 6, yb = y0 + z.ate * lh - 6, xc = xr - 8;
          ctx.strokeStyle = S.COR.zonas[z.id]; ctx.lineWidth = 5; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(xc - 18, ya); ctx.lineTo(xc, ya); ctx.lineTo(xc, yb); ctx.lineTo(xc - 18, yb); ctx.stroke();
          ctx.textAlign = 'right'; ctx.fillStyle = S.COR.zonas[z.id]; ctx.font = '800 26px Archivo';
          ctx.fillText(z.nome, xc - 30, (ya + yb) / 2 + 9);
        });
        ctx.textAlign = 'left';
        return c;
      });
    });
  }
  function partilhar() {
    const url = T.urlBase() + '#/palpite?o=' + codificar(st.ordem);
    const t = TIMES[st.ordem[0]], r = st.ordem.slice(16).map((k) => TIMES[k].nome);
    const texto = 'Meu palpite para a Série A 2027: ' + t.nome + ' campeão e ' + r.slice(0, 3).join(', ') + ' e ' + r[3] + ' caindo. Monte o seu:';
    imagem().then((c) => window.TNGCompartilhar.enviar(c, 'serie-a-2027.png', texto, url))
      .catch((e) => { T.reportError(e, 'palpite-imagem'); aviso('Não consegui gerar a imagem'); window.TNGCompartilhar && window.TNGCompartilhar.copiar(url); });
  }

  // ---------------------------------------------------------------- aba
  T.aba('palpite', {
    titulo: 'Série A 2027: monte a tabela',
    descricao: 'Coloque os 20 times da Série A 2027 na posição em que você acha que cada um termina e mande a imagem para o grupo.',
    render(view, params, ctx) {
      st.view = view; st.sel = -1;
      const doLink = decodificar(ctx && ctx.o);
      const salvo = loadJson(CHAVE, null);
      st.recebido = !!doLink;
      st.ordem = doLink || (salvo && valida(salvo.ordem) ? salvo.ordem : inicial());
      document.title = 'Série A 2027: monte a tabela · Tapa na Gaveta';
      view.innerHTML = html();
      marcar();
      const lista = view.querySelector('#pp-lista');
      lista.addEventListener('pointerdown', (ev) => {
        const b = ev.target.closest('.pp-puxar');
        if (b && (ev.button === 0 || ev.pointerType !== 'mouse')) comecar(ev, b.closest('.pp-time'));
      });
      lista.addEventListener('pointermove', mover);
      lista.addEventListener('pointerup', soltar);
      lista.addEventListener('pointercancel', soltar);
      lista.addEventListener('keydown', teclado);
      lista.addEventListener('click', (ev) => {
        if (ev.target.closest('.pp-puxar')) return;
        const li = ev.target.closest('.pp-time');
        if (li) tocar(li);
      });
      view.onclick = (ev) => {
        const b = ev.target.closest('[data-p]');
        if (!b) return;
        if (b.dataset.p === 'partilhar') partilhar();
        else if (b.dataset.p === 'recomecar') {
          const antes = posicoes();
          st.ordem = inicial(); st.recebido = false; st.sel = -1; salvar();
          lista.innerHTML = st.ordem.map((k) => linha(TIMES[k])).join('');
          const r = view.querySelector('.pp-recebido'); if (r) r.remove();
          marcar(); deslizar(antes);
          aviso('Voltou para a ordem final de 2026');
        }
      };
      return () => { arr = null; };
    },
  });
})();
