/* Efeitos de movimento do site (sem dependências).
   - fileira de competições que abre rolada até a competição da tela
   - topo que encolhe e ganha vidro ao rolar
   - blocos que sobem suavemente quando entram na tela
   - números de destaque que contam quando aparecem
   Tudo desliga com prefers-reduced-motion: a página fica igual, só parada. */
(function () {
  'use strict';
  const reduz = window.matchMedia('(prefers-reduced-motion: reduce)');
  const parado = () => reduz.matches;

  // ---------------------------------------------------------------- topo que encolhe ao rolar
  let rolou = null;
  function aoRolar() {
    const r = window.scrollY > 24;
    if (r === rolou) return;
    rolou = r;
    document.body.classList.toggle('rolou', r);
  }
  window.addEventListener('scroll', aoRolar, { passive: true });
  aoRolar();

  // quanto do topo fica grudado na tela (no celular só a linha das abas): o que for grudado
  // abaixo dele (as abas Jogos/Tabela do simulador) usa --topo-fixo para não ficar escondido
  function medirTopo() {
    const head = document.querySelector('.head');
    if (!head) return;
    const topo = parseFloat(getComputedStyle(head).top) || 0;
    document.documentElement.style.setProperty('--topo-fixo', Math.max(0, head.offsetHeight + topo) + 'px');
  }
  window.addEventListener('resize', medirTopo);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(medirTopo);
  medirTopo();

  // ---------------------------------------------------------------- fileira de competições
  // abre já rolada até a competição da tela (no celular, a Premier ficava escondida à direita)
  function mostrarAtual(nav) {
    nav.dataset.rolada = '1';
    const a = nav.querySelector('[aria-current="page"]');
    if (a && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = a.offsetLeft - nav.offsetLeft - 56;
  }

  // ---------------------------------------------------------------- entrada suave dos blocos
  const ALVOS = '.sim-cols .jogos, .rodadas, .sec-title, .painel-lado > *, .destaques .dq, .marcos li, .est-cols section, .jogo-card, .escala-grid > *, .foot-col, .foot-marca, .podio, .ranking-j li';
  let io = null;
  function preparar(raiz) {
    if (parado() || !('IntersectionObserver' in window)) return;
    if (!io) {
      io = new IntersectionObserver((es) => es.forEach((e) => {
        if (!e.isIntersecting) return;
        const el = e.target;
        // irmãos que entram juntos sobem em sequência curta
        const irmaos = el.parentElement ? [...el.parentElement.children].filter((x) => x.classList.contains('entra') && !x.classList.contains('visto')) : [];
        el.style.transitionDelay = Math.min(6, Math.max(0, irmaos.indexOf(el))) * 45 + 'ms';
        el.classList.add('visto');
        io.unobserve(el);
        contarSeNumero(el);
      }), { rootMargin: '0px 0px -6% 0px', threshold: 0.01 });
    }
    raiz.querySelectorAll(ALVOS).forEach((el) => {
      if (el.classList.contains('entra')) return;
      // o que já está na tela ao abrir não pisca: só anima o que vem depois, rolando
      const r = el.getBoundingClientRect();
      if (r.top < window.innerHeight * 0.92) return;
      el.classList.add('entra');
      io.observe(el);
    });
  }

  // ---------------------------------------------------------------- números que contam
  function contarSeNumero(el) {
    const b = el.matches && el.matches('.dq') ? el.querySelector('b.num') : null;
    if (!b || b.dataset.contou) return;
    b.dataset.contou = '1';
    const txt = b.textContent.trim(), m = /^(\d+)(?:,(\d+))?(%?)$/.exec(txt);
    if (!m) return;
    const casas = m[2] ? m[2].length : 0, alvo = parseFloat(m[1] + '.' + (m[2] || '0'));
    const t0 = performance.now(), dur = 900;
    const passo = (t) => {
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      b.textContent = (alvo * e).toFixed(casas).replace('.', ',') + m[3];
      if (k < 1) requestAnimationFrame(passo); else b.textContent = txt;
    };
    requestAnimationFrame(passo);
  }

  // ---------------------------------------------------------------- liga tudo a cada tela nova
  function aplicar() {
    document.querySelectorAll('.comp-sel:not([data-rolada])').forEach(mostrarAtual);
    preparar(document);
  }
  const conteudo = document.getElementById('conteudo');
  let agendado = 0;
  const agendar = () => { if (!agendado) agendado = requestAnimationFrame(() => { agendado = 0; aplicar(); }); };
  if (conteudo) new MutationObserver(agendar).observe(conteudo, { childList: true, subtree: true });
  const rodape = document.getElementById('rodape');
  if (rodape) new MutationObserver(agendar).observe(rodape, { childList: true });
  agendar();
  window.TNGEfeitos = { aplicar };
})();
