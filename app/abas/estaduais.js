/* Estaduais 2027 e Copinha (#/estaduais, #/estaduais/<torneio>, #/estaduais/copinha).
   Estadual: classificação por grupo, jogos da rodada com a barra 1-X-2 e o placar, chances e imagem.
   Copinha: em cada grupo o torcedor toca nos dois que passam. Dados em dados/estaduais-2027.json. */
(function () {
  'use strict';
  const T = window.TNG;
  const { esc, loadJson, saveJson, aviso } = T;
  const CHAVE = 'tng.estaduais2027', N = 4000;
  const st = { D: null, E: null, view: null, t: null, L: null, rodada: 1, reais: {} };
  const EST = () => window.TNGEstaduais;
  const pct = (x) => (x <= 0 ? '0%' : x >= 0.9995 ? '100%' : x < 0.01 ? '<1%' : x > 0.99 ? '>99%' : Math.round(100 * x) + '%');
  const dia = (iso) => iso.slice(8, 10) + '/' + iso.slice(5, 7);
  const sorte = () => window.TNGCore.rng((Date.now() ^ (Math.random() * 1e9)) >>> 0);
  const salvar = () => saveJson(CHAVE, st.E);
  const meus = () => (st.E.p[st.t.id] = st.E.p[st.t.id] || {});

  function crest(c, sigla) {
    return c.escudo ? '<img class="crest" data-n="' + esc(sigla) + '" src="midia/escudos/' + esc(c.escudo) + '.png" alt="" width="28" height="28" loading="lazy">'
      : '<span class="crest disco" aria-hidden="true"' + (c.cor ? ' style="background:' + c.cor + '"' : '') + '>' + esc(sigla) + '</span>';
  }
  const siglaDe = (nome) => nome.replace(/-[A-Z]{2}$/, '').normalize('NFD').replace(/[^A-Za-z0-9 ]/g, '').split(' ').pop().slice(0, 3).toUpperCase();

  // ================================================================== estadual
  const chaveDe = (j) => st.L.times[j.h].id + '-' + st.L.times[j.a].id;
  const placar = (j) => window.TNGCore.placarDe(j, meus());

  function jogoHtml(j) {
    const h = st.t.clubes[st.L.times[j.h].id], a = st.t.clubes[st.L.times[j.a].id], k = chaveDe(j), p = placar(j) || [];
    const pr = st.L.M.prob(j.h, j.a), tri = [pr.ph, pr.pd, pr.pa];
    const esc3 = p.length ? (p[0] > p[1] ? 0 : p[0] === p[1] ? 1 : 2) : -1;
    const campo = (l, quem) => '<input class="gol num" type="text" inputmode="numeric" maxlength="2" autocomplete="off" data-c="' + k + '" data-l="' + l + '" aria-label="Gols: ' + esc(quem) + '" value="' + (p[l] == null ? '' : p[l]) + '"' + (j.feito ? ' disabled' : '') + '>';
    const barra = j.feito ? '' : '<div class="prob">' + [h.sigla, 'empate', a.sigla].map((r, o) => '<button type="button" data-a="palpite" data-c="' + k + '" data-o="' + o + '" class="' + (o === esc3 ? 'pick' : '') + '" aria-pressed="' + (o === esc3) + '" style="width:' + (100 * tri[o]).toFixed(1) + '%;--c:' + (o === 0 ? h.cor : o === 2 ? a.cor : 'var(--line-2)') + '">' + (o === 1 ? '<span class="lbl">X </span>' : '<span class="lbl">' + esc(r) + ' </span>') + pct(tri[o]) + '</button>').join('') + '</div>';
    const semData = st.t.jogos[+j.id][1] === '' && !(st.reais[st.t.id] || {})[k];
    return '<li class="jogo' + (!j.feito && p.length ? ' set' : '') + '"><div class="j-meta"><span>' + (semData ? 'data a confirmar' : dia(j.data)) + '</span>' + (j.feito ? '<span class="tag sorteado">encerrado</span>' : '') + '</div>' +
      '<div class="j-linha"><div class="time">' + crest(h, h.sigla) + '<span>' + esc(h.nome) + '</span></div><div class="placar">' + campo(0, h.nome) + '<i>x</i>' + campo(1, a.nome) + '</div><div class="time">' + crest(a, a.sigla) + '<span>' + esc(a.nome) + '</span></div></div>' + barra + '</li>';
  }

  function tabelasHtml() {
    const gs = EST().grupos(st.t, st.L, meus()), ch = EST().chances(st.t, st.L, meus(), N);
    const rb = st.t.faixas.find((f) => f.id === 'rb');
    return gs.map((g) => '<div class="tbl-box"><table class="tbl es-tbl"><caption class="sr">' + esc(g.nome) + '</caption><thead><tr><th class="t" colspan="2" scope="col">' + esc(g.nome) + '</th><th scope="col">P</th><th scope="col">J</th><th scope="col">SG</th>' +
      '<th scope="col">Quartas</th>' + (rb ? '<th scope="col">Queda</th>' : '') + '</tr></thead><tbody>' + g.linhas.map((x) => {
        const c = st.t.clubes[x.slug], f = EST().zona(st.t, x.pos);
        return '<tr><td class="pos" style="--zc:' + (f ? 'var(--z-' + f.id + ')' : 'transparent') + '">' + x.pos + '</td><th scope="row" class="t"><div>' + crest(c, c.sigla) + '<span>' + esc(c.nome) + '</span></div></th><td class="pts">' + x.pts + '</td><td>' + x.j + '</td><td class="sg">' + (x.sg > 0 ? '+' : x.sg < 0 ? '−' : '') + Math.abs(x.sg) + '</td><td>' + pct(ch[x.slug].lib) + '</td>' + (rb ? '<td>' + pct(ch[x.slug].rb) + '</td>' : '') + '</tr>';
      }).join('') + '</tbody></table></div>').join('');
  }

  function rodadaHtml() {
    const rs = [...new Set(st.t.jogos.map((j) => j[0]))];
    const js = st.L.jogos.filter((j) => st.t.jogos[+j.id][0] === st.rodada).sort((a, b) => +a.id - +b.id);
    return '<div class="es-rodadas" role="group" aria-label="Rodada">' + rs.map((r) => '<button type="button" data-a="rodada" data-r="' + r + '" aria-pressed="' + (r === st.rodada) + '">' + r + 'ª</button>').join('') + '</div><ul class="jogos">' + js.map(jogoHtml).join('') + '</ul>';
  }

  function painelEstadual() {
    const faltam = st.L.jogos.filter((j) => !j.feito && !placar(j)).length;
    return '<div class="es-acoes">' + (faltam ? '<button type="button" class="btn primario" data-a="sortear">Simular o que falta</button>' : '') +
      '<button type="button" class="btn" data-a="imagem">Compartilhar a tabela</button>' + (Object.keys(meus()).length ? '<button type="button" class="btn" data-a="limpar">Apagar placares</button>' : '') + '</div>' +
      '<div class="es-cols"><div>' + rodadaHtml() + '</div><div>' + tabelasHtml() + '<p class="nota">' + esc(st.t.obs) + ' Desempate usado aqui: vitórias, saldo, gols pró e confronto direto. As chances partem de uma força estimada de cada clube e do mando de campo, porque a bola ainda não rolou: servem de referência, não de previsão fechada.</p></div></div>';
  }

  // ================================================================== Copinha
  const escolhas = (n) => (st.E.c[n] = st.E.c[n] || []);
  function grupoCopinha(g) {
    const e = st.E.c[g.n] || [];
    return '<section class="es-gr' + (e.length === 2 ? ' pronto' : '') + '" data-g="' + g.n + '"><h3>Grupo ' + g.n + ' <small>' + esc(g.sede) + '</small></h3>' + g.times.map((t, i) => {
      const k = e.indexOf(i);
      return '<button type="button" data-a="passa" data-g="' + g.n + '" data-i="' + i + '" aria-pressed="' + (k >= 0) + '">' + crest(t, siglaDe(t.nome)) + '<span>' + esc(t.nome) + '</span><b>' + (k >= 0 ? (k + 1) + 'º' : '') + '</b></button>';
    }).join('') + '</section>';
  }
  function painelCopinha() {
    const G = st.D.copinha.grupos, feitos = G.filter((g) => (st.E.c[g.n] || []).length === 2).length;
    return '<div class="es-acoes">' + (feitos < 32 ? '<button type="button" class="btn primario" data-a="sortear-copinha">Sortear o que falta</button>' : '') +
      '<button type="button" class="btn" data-a="imagem-copinha">Compartilhar os meus classificados</button>' + (feitos ? '<button type="button" class="btn" data-a="limpar-copinha">Apagar escolhas</button>' : '') + '</div>' +
      '<p class="es-conta" aria-live="polite"><b class="num">' + feitos + '</b> de 32 grupos prontos</p><div class="es-grupos">' + G.map(grupoCopinha).join('') + '</div>' +
      '<p class="nota">Grupos e sedes da Federação Paulista. De 2 a 25 de janeiro; passam os 2 primeiros de cada grupo.</p>';
  }

  // ================================================================== tela
  const abas = () => [['copinha', 'Copinha']].concat(st.D.torneios.map((t) => [t.id, t.nome]));
  function topoHtml() {
    const cop = !st.t;
    return '<div class="page-head"><div class="kicker">' + (cop ? 'Copa São Paulo de Futebol Júnior 2027' : 'Estadual 2027') + '</div><h1>' + (cop ? 'Quem passa na Copinha?' : 'Simulador do ' + esc(st.t.nome)) + '</h1><p>' +
      (cop ? 'Toque nos dois que passam em cada grupo: o primeiro toque é o 1º lugar.' : 'Chute os placares e veja quem vai às quartas.') + '</p></div>' +
      '<nav class="comp-sel es-sel" aria-label="Torneio">' + abas().map(([id, n]) => '<a href="#/estaduais/' + id + '"' + ((st.t ? st.t.id : 'copinha') === id ? ' aria-current="page"' : '') + '>' + esc(n) + '</a>').join('') + '</nav>';
  }
  function desenhar() {
    const foco = document.activeElement && document.activeElement.dataset && document.activeElement.matches('input.gol') ? [document.activeElement.dataset.c, document.activeElement.dataset.l] : null;
    st.view.querySelector('#es-painel').innerHTML = st.t ? painelEstadual() : painelCopinha();
    if (foco) { const el = st.view.querySelector('input[data-c="' + foco[0] + '"][data-l="' + foco[1] + '"]'); if (el) el.focus({ preventScroll: true }); }
  }
  function comDesfazer(fn, msg) {
    const antes = JSON.stringify(st.E);
    fn(); salvar(); desenhar();
    aviso(msg, { rotulo: 'Desfazer', acao: () => { st.E = JSON.parse(antes); salvar(); desenhar(); } });
  }

  // ================================================================== imagem
  function imagem() {
    const S = window.TNGCompartilhar;
    return S.fontes().then(() => {
      const W = 1080, H = 1350, c = S.canvas(W, H), ctx = c.getContext('2d');
      if (st.t) {
        const gs = EST().grupos(st.t, st.L, meus()), n = gs.reduce((s, g) => s + g.linhas.length + 1, 0);
        const lh = Math.min(54, Math.floor(900 / n));
        S.moldura(ctx, W, H, st.t.nome + ' 2027', 'A minha simulação');
        let y = 330;
        const slugs = [].concat(...gs.map((g) => g.linhas));
        return Promise.all(slugs.map((x) => { const e = st.t.clubes[x.slug].escudo; return e ? S.imagem('midia/escudos/' + e + '.png') : null; })).then((ims) => {
          let k = 0;
          gs.forEach((g) => {
            ctx.fillStyle = 'rgba(244,246,251,.65)'; ctx.font = '700 26px Archivo'; ctx.fillText(g.nome, 64, y + lh * 0.7); ctx.fillText('P', 960, y + lh * 0.7); y += lh;
            g.linhas.forEach((x) => {
              const club = st.t.clubes[x.slug], f = EST().zona(st.t, x.pos), im = ims[k++], s = lh - 10;
              if (f) { ctx.fillStyle = S.COR.zonas[f.id]; ctx.fillRect(48, y + 3, 7, lh - 6); }
              ctx.fillStyle = '#f4f6fb'; ctx.font = '800 ' + Math.round(lh * 0.55) + 'px Archivo'; ctx.fillText(String(x.pos), 70, y + lh * 0.68);
              if (im) S.escudoPlaca(ctx, im, 130, y + 5, s); else { ctx.fillStyle = club.cor; ctx.beginPath(); ctx.arc(130 + s / 2, y + 5 + s / 2, s / 2, 0, 7); ctx.fill(); }
              ctx.fillStyle = '#f4f6fb'; ctx.fillText(club.nome, 150 + s, y + lh * 0.68); ctx.fillText(String(x.pts), 960, y + lh * 0.68);
              y += lh;
            });
          });
          return S.enviar(c, st.t.id + '-2027.png', 'A minha simulação do ' + st.t.nome + ' 2027. Faça a sua:', T.urlBase().replace(/index\.html$/, '') + '#/estaduais/' + st.t.id);
        });
      }
      const G = st.D.copinha.grupos;
      S.moldura(ctx, W, H, 'Copinha 2027', 'Os meus classificados por grupo');
      G.forEach((g, k) => {
        const col = k < 16 ? 0 : 1, x = 64 + col * 500, y = 340 + (k % 16) * 54, e = st.E.c[g.n] || [];
        ctx.fillStyle = '#ffc23d'; ctx.font = '800 24px Archivo'; ctx.fillText(String(g.n), x, y + 24);
        ctx.fillStyle = '#f4f6fb';
        S.textoCabe(ctx, e.length ? e.map((i) => g.times[i].nome).join(', ') : 'a definir', x + 44, y + 24, 420, 700, 24, 16);
      });
      return S.enviar(c, 'copinha-2027.png', 'Os meus classificados na Copinha 2027. Escolha os seus:', T.urlBase().replace(/index\.html$/, '') + '#/estaduais/copinha');
    });
  }

  // ================================================================== ações
  function clique(ev) {
    const b = ev.target.closest('[data-a]');
    if (!b) return;
    const a = b.dataset.a;
    if (a === 'rodada') { st.rodada = +b.dataset.r; desenhar(); }
    else if (a === 'palpite') {
      const k = b.dataset.c, o = +b.dataset.o, p = meus()[k], atual = p && p[0] != null && p[1] != null ? (p[0] > p[1] ? 0 : p[0] === p[1] ? 1 : 2) : -1;
      if (atual === o) delete meus()[k]; else meus()[k] = [[1, 0], [1, 1], [0, 1]][o];
      salvar(); desenhar();
    } else if (a === 'sortear') comDesfazer(() => { const r = sorte(), p = meus(); st.L.jogos.forEach((j) => { if (!j.feito && !placar(j)) p[chaveDe(j)] = window.TNGCore.amostrar(st.L.M.prob(j.h, j.a), r); }); }, 'Jogos simulados pelas chances');
    else if (a === 'limpar') comDesfazer(() => { st.E.p[st.t.id] = {}; }, 'Placares apagados');
    else if (a === 'passa') {
      const e = escolhas(b.dataset.g), i = +b.dataset.i, k = e.indexOf(i);
      if (k >= 0) e.splice(k, 1); else { if (e.length === 2) e.pop(); e.push(i); }
      salvar();
      const g = st.D.copinha.grupos[+b.dataset.g - 1], caixa = document.createElement('div');
      caixa.innerHTML = grupoCopinha(g);
      st.view.querySelector('.es-gr[data-g="' + g.n + '"]').replaceWith(caixa.firstChild);
      st.view.querySelector('.es-conta b').textContent = st.D.copinha.grupos.filter((x) => (st.E.c[x.n] || []).length === 2).length;
      st.view.querySelector('.es-gr[data-g="' + g.n + '"] [data-i="' + i + '"]').focus({ preventScroll: true });
      if (navigator.vibrate) navigator.vibrate(8);
    } else if (a === 'sortear-copinha') comDesfazer(() => {
      const r = sorte();
      st.D.copinha.grupos.forEach((g) => {
        const e = escolhas(g.n);
        while (e.length < 2) {
          const resto = g.times.map((t, i) => i).filter((i) => e.indexOf(i) < 0), total = resto.reduce((s, i) => s + g.times[i].forca, 0);
          let x = r() * total, q = 0;
          while (q < resto.length - 1 && (x -= g.times[resto[q]].forca) > 0) q++;
          e.push(resto[q]);
        }
      });
    }, 'Grupos sorteados, com os grandes na frente');
    else if (a === 'limpar-copinha') comDesfazer(() => { st.E.c = {}; }, 'Escolhas apagadas');
    else if (a === 'imagem' || a === 'imagem-copinha') imagem().catch((e) => T.reportError(e, 'imagem-estaduais'));
  }
  function digitado(ev) {
    const el = ev.target.closest('input.gol');
    if (!el) return;
    const v = el.value.replace(/\D/g, ''); el.value = v;
    const k = el.dataset.c, p = meus()[k] || [null, null];
    p[+el.dataset.l] = v === '' ? null : +v;
    if (p[0] == null && p[1] == null) delete meus()[k]; else meus()[k] = p;
    salvar();
  }
  const mudou = (ev) => { if (ev.target.closest('input.gol')) setTimeout(desenhar, 0); };

  // placares de verdade: a ESPN, por mês, no navegador (sem resposta, fica a tabela publicada)
  function aoVivo(t) {
    if (T.ARTIFACT || /[?&]offline\b/.test(location.search) || Date.now() < Date.parse('2027-01-01')) return;
    Promise.all(['202701', '202702'].map((m) => fetch('https://site.api.espn.com/apis/site/v2/sports/soccer/' + t.espn + '/scoreboard?dates=' + m + '&limit=300').then((r) => (r.ok ? r.json() : { events: [] })))).then((rs) => {
      const reais = EST().daEspn(t, [].concat(...rs.map((r) => r.events || [])));
      if (st.t !== t || !st.view || !Object.keys(reais).length) return;
      st.reais[t.id] = reais;
      st.L = EST().preparar(t, reais);
      desenhar();
    }).catch((e) => T.reportError(e, 'espn-estaduais'));
  }

  function render(view, parts) {
    return Promise.all([st.D || fetch('dados/estaduais-2027.json').then((r) => r.json()), window.TNGEstaduais ? null : T.script('shared/simulador-core.js').then(() => T.script('shared/estaduais-core.js')), window.TNGCompartilhar ? null : T.script('app/compartilhar.js')]).then(([D]) => {
      st.D = D; st.view = view;
      const salvo = loadJson(CHAVE, null);
      st.E = { p: (salvo && salvo.p) || {}, c: (salvo && salvo.c) || {} };
      st.t = D.torneios.find((t) => t.id === parts[0]) || null;
      if (st.t) {
        st.L = EST().preparar(st.t, st.reais[st.t.id]);
        const aberto = st.L.jogos.filter((j) => !j.feito).map((j) => st.t.jogos[+j.id][0]);
        st.rodada = aberto.length ? Math.min(...aberto) : st.t.jogos[st.t.jogos.length - 1][0];
      }
      view.innerHTML = '<div class="sim-topo">' + T.fileiraComps(st.t ? 'estaduais' : 'estaduais/copinha') + topoHtml() + '</div><div id="es-painel"></div>';
      document.title = (st.t ? 'Simulador do ' + st.t.nome + ' 2027' : 'Copinha 2027') + ' · Tapa na Gaveta';
      desenhar();
      view.addEventListener('click', clique); view.addEventListener('input', digitado); view.addEventListener('change', mudou);
      if (st.t) aoVivo(st.t);
      return () => { view.removeEventListener('click', clique); view.removeEventListener('input', digitado); view.removeEventListener('change', mudou); st.view = null; };
    });
  }

  T.aba('estaduais', { titulo: 'Estaduais 2027 e Copinha', descricao: 'Simule o Paulistão, o Carioca, o Mineiro e o Gauchão 2027 e escolha quem passa na Copinha.', render });
})();
