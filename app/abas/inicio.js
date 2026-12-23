/* Tela inicial, na ordem do que o torcedor quer hoje: montar a próxima Série A, ver como o time dele
   ficou (o quadro 5 x 4 com os 20 na ordem da tabela, o mesmo desenho da Série A 2027), achar uma
   liga com jogo para simular e, no fim, o resto do site e quem faz. */
(function () {
  'use strict';
  const T = window.TNG;
  const { esc } = T;
  const SETA = '<svg class="seta" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13m-5-6 6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const NOME = {};
  T.TIMES_RODAPE.forEach(([slug, n]) => { NOME[slug] = n.replace(/^d[oa] /, ''); });
  const app = (id) => '<img src="midia/icones/' + id + '.png" alt="" width="40" height="40" loading="lazy">';
  const camisa = (cor, num) => '<svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true"><path d="M13.5 3.5 5 8.2 1.6 17.6 8.8 20.4V36.5H31.2V20.4L38.4 17.6 35 8.2 26.5 3.5C24.6 7.4 15.4 7.4 13.5 3.5Z" fill="' + cor + '"/><text x="20" y="27" text-anchor="middle">' + num + '</text></svg>';
  const SECOES = [
    { id: 'escalacao', t: 'Escalação', p: 'Escale o time do seu jeito e mande a imagem pro grupo.', v: camisa('#2b4bff', 7) + camisa('#0b1640', 10) + camisa('#2b4bff', 9) },
    { id: 'estatisticas', t: 'Estatísticas', p: 'Artilheiros, garçons, ataques, defesas e quem joga bem fora.', v: '<span class="ini-barras" aria-hidden="true"><i style="height:44%"></i><i style="height:62%"></i><i style="height:100%"></i><i style="height:78%"></i><i style="height:30%"></i></span>' },
    { id: 'jogos', t: 'Jogos', p: 'Jogo do Milhão, Football Draft e Fast Football.', v: app('milhao-do-futebol') + app('football-draft') + app('fast-football') },
  ];

  // ---------------------------------------------------------------- o quadro dos 20
  // antes de os dados chegarem (ou sem eles), os times em ordem alfabética, no mesmo lugar e tamanho
  const casa = (slug, pos, z) => '<li><a href="#/simulador/' + slug + '"' + (z ? ' class="com-zona" style="--zc:var(--z-' + z + ')"' : '') + ' aria-label="' + (pos ? pos + 'º, ' : '') + esc(NOME[slug]) + '">' +
    '<span class="iq-pos num">' + (pos ? pos + 'º' : '') + '</span><img class="crest" src="midia/escudos/' + slug + '.png" alt="" width="40" height="40"><b>' + esc(NOME[slug]) + '</b></a></li>';
  function quadro(view) {
    const pega = (u) => fetch(u).then((r) => r.json());
    return Promise.all([T.script('shared/simulador-core.js'), pega('dados/brasileirao-2026.json'), pega('shared/regras-brasileirao-2026.json')]).then(([, liga, regras]) => {
      const C = window.TNGCore, L = C.preparar(liga, regras), tab = C.tabela(L, {}), zs = C.zonasTab(L, tab);
      const el = view.querySelector('#ini-quadro');
      if (!el || tab.some((x) => !NOME[L.times[x.i].slug])) return;
      const fim = L.jogos.every((j) => j.feito);
      el.innerHTML = tab.map((x) => casa(L.times[x.i].slug, x.pos, zs[x.pos - 1])).join('');
      view.querySelector('#ini-quadro-t').textContent = fim ? 'Como terminou 2026' : 'A tabela de hoje';
      view.querySelector('#ini-legenda').innerHTML = regras.zonas.map((z) => '<span style="--zc:var(--z-' + z.id + ')"><i></i>' + esc(z.nome) + '</span>').join('');
    });
  }

  // ---------------------------------------------------------------- o próximo jogo de cada competição
  const BR = { timeZone: 'America/Sao_Paulo' };
  const diaDe = (d) => d.toLocaleDateString('en-CA', BR);
  function quando(j) {
    const d = new Date(j.data), hoje = diaDe(new Date()), amanha = diaDe(new Date(Date.now() + 864e5)), dia = diaDe(d);
    const txt = dia === hoje ? 'Hoje' : dia === amanha ? 'Amanhã' : d.toLocaleDateString('pt-BR', Object.assign({ weekday: 'short', day: '2-digit', month: '2-digit' }, BR)).replace('.', '').replace(/^./, (c) => c.toUpperCase());
    return txt + (j.horario_definido === false ? '' : ', ' + d.toLocaleTimeString('pt-BR', Object.assign({ hour: '2-digit', minute: '2-digit' }, BR)).replace(':', 'h'));
  }
  function proximos(view) {
    return fetch('shared/competicoes.json').then((r) => r.json()).then((c) => Promise.all(c.lista.map((comp) =>
      fetch(comp.dados).then((r) => (r.ok ? r.json() : null)).then((d) => {
        if (!d) return null;
        const abertos = d.jogos.filter((j) => j.gols_mandante == null && j.status !== 'STATUS_POSTPONED' && new Date(j.data) > Date.now() - 2 * 3600e3).sort((a, b) => (a.data < b.data ? -1 : 1));
        const t = {};
        d.times.forEach((x) => { t[x.id] = x; });
        const j = abertos[0];
        return j && t[j.mandante] && t[j.visitante] ? { comp, j, h: t[j.mandante], a: t[j.visitante], n: abertos.length } : null;
      }).catch(() => null)).concat(copas()))).then((xs) => {
      xs = [].concat.apply([], xs);
      const box = view.querySelector('#ini-ligas');
      xs = xs.filter(Boolean).sort((a, b) => !!b.href - !!a.href || (a.j.data < b.j.data ? -1 : 1));     // as copas dos brasileiros primeiro
      if (!box || !xs.length) return;
      const time = (t) => (t.escudo ? '<img class="crest" src="midia/escudos/' + esc(t.escudo) + '.png" alt="" width="28" height="28" loading="lazy">' : '');
      box.querySelector('ul').innerHTML = xs.map((x) =>
        '<li><a href="' + (x.href || '#/simulador' + (x.comp.id === 'seriea' ? '' : '/' + x.comp.id)) + '"><span class="il-topo">' + T.bandeira(x.comp.id) + '<b>' + esc(x.comp.curto) + '</b><small class="num">' + (x.txt || x.n + (x.n === 1 ? ' jogo' : ' jogos') + ' a fazer') + '</small></span>' +
        '<span class="il-jogo">' + time(x.h) + '<span>' + esc(x.h.nome) + ' <i>×</i> ' + esc(x.a.nome) + '</span>' + time(x.a) + '</span><span class="il-quando num">' + esc(quando(x.j)) + '</span></a></li>').join('');
      box.hidden = false;
    });
  }
  // Libertadores e Sul-Americana 2027: o próximo confronto da prévia com os dois times definidos
  function copas() {
    return fetch('dados/copas-2027.json').then((r) => (r.ok ? r.json() : null)).then((d) => {
      if (!d) return [];
      const t = {}, hoje = diaDe(new Date());
      d.times.forEach((x) => { t[x.id] = x; });
      return ['libertadores', 'sulamericana'].map((id) => {
        const js = [].concat.apply([], d[id].fases.map((f) => f.confrontos)).filter((c) => t[c.h] && t[c.a] && c.ida >= hoje).sort((a, b) => (a.ida < b.ida ? -1 : 1));
        return js.length ? { href: '#/' + id, comp: { id, curto: d[id].nome }, j: { data: js[0].ida + 'T15:00Z', horario_definido: false }, h: t[js[0].h], a: t[js[0].a], txt: 'prévia e grupos' } : null;
      }).filter(Boolean);
    }).catch(() => []);
  }
  // as ligas ficam abaixo da primeira tela: os dados só são pedidos quando a página chega perto delas
  function perto(el, faz) {
    if (!('IntersectionObserver' in window)) { faz(); return null; }
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); faz(); } }, { rootMargin: '240px 0px' });
    io.observe(el);
    return io;
  }

  T.aba('inicio', {
    titulo: 'Simulador do Brasileirão 2026',
    descricao: 'Simule os jogos que faltam do Brasileirão 2026, veja as chances de título, Libertadores e rebaixamento do seu time e compartilhe a tabela final.',
    render(view) {
      view.innerHTML =
        '<section class="sim-topo ini-topo"><div class="page-head">' +
        '<h1>A tabela do jeito que você acha que vai terminar</h1>' +
        '<div class="ini-cta"><a class="btn primario" href="#/simulador/seriea27">Simular a Série A 2027' + SETA + '</a><a class="link-btn claro" href="#/libertadores">Sortear a Libertadores</a></div></div></section>' +
        '<div class="ini-corpo"><section><div class="sec-title"><h2 id="ini-quadro-t">Escolha o seu time</h2><small>toque no seu time</small></div>' +
        '<ol class="ini-quadro" id="ini-quadro">' + T.TIMES_RODAPE.map(([slug]) => casa(slug, 0, '')).join('') + '</ol><div class="legenda" id="ini-legenda"></div></section>' +
        '<section class="ini-ligas" id="ini-ligas" hidden><div class="sec-title"><h2>Onde tem jogo para simular</h2></div><ul></ul></section></div>' +
        '<span id="ini-marco"></span>' +
        '<div class="sec-title"><h2>Também no site</h2></div>' +
        '<ul class="ini-secoes">' + SECOES.map((s) =>
          '<li><a href="#/' + s.id + '"><span class="is-v">' + s.v + '</span><span class="is-t"><b>' + s.t + '</b><span>' + s.p + '</span></span>' + SETA + '</a></li>').join('') + '</ul>' +
        ['noticia', 'analise'].map((t) => '<div class="ini-analises" data-tipo="' + t + '" hidden><div class="sec-title"><h2>' + (t === 'noticia' ? 'Notícias' : 'Análises') + '</h2></div><ul class="ini-lidas"></ul></div>').join('') +
        '<section class="ini-sobre"><div class="ini-sobre-in">' +
        '<h2>Seis amigos, uma calculadora e muita reta final</h2>' +
        '<p>Somos seis amigos, engenheiros civis formados na USP. A gente passava as últimas rodadas fazendo conta no guardanapo: quantos pontos faltam, quem pega quem, o que precisa acontecer. Montamos o simulador que queríamos usar, com dados atualizados todo dia e um modelo de probabilidades aberto.</p>' +
        '<p class="ini-links"><a href="#/sobre">Leia mais sobre o projeto</a><a href="#/modelo">Como as chances são calculadas</a></p></div></section>';
      quadro(view).catch((e) => T.reportError(e, 'quadro do início'));
      const io = perto(view.querySelector('#ini-marco'), () => proximos(view).catch((e) => T.reportError(e, 'ligas do início')));
      // as análises mais novas (analises/lista.json só existe no build publicado; no desenvolvimento
      // e no Artifact o bloco fica escondido, sem pedir um arquivo que não está lá)
      if (T.RELEASE && !T.ARTIFACT) fetch('analises/lista.json').then((r) => (r.ok ? r.json() : [])).then((lista) => {
        view.querySelectorAll('.ini-analises').forEach((box) => {
        const deste = lista.filter((a) => (a.tipo || 'analise') === box.dataset.tipo), not = box.dataset.tipo === 'noticia';
        if (!deste.length) return;
        box.querySelector('ul').innerHTML = deste.slice(0, 3).map((a) =>
          '<li><a href="' + esc(a.caminho) + '"><b>' + esc(a.titulo) + '</b><p>' + esc(a.descricao) + '</p></a></li>').join('') +
          '<li><a class="todas" href="analises/' + (not ? 'noticias/' : '') + '"><b>Todas as ' + (not ? 'notícias' : 'análises') + SETA + '</b></a></li>';
        box.hidden = false;
        });
      }).catch(() => { /* sem lista: a tela inicial segue sem o bloco */ });
      return () => { if (io) io.disconnect(); };
    },
  });
})();
