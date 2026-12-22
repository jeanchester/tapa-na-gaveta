/* Libertadores e Sul-Americana 2027 (#/libertadores e #/sulamericana).
   Três partes: a prévia em mata-mata (confrontos já sorteados pela Conmebol), os grupos (sorteio com as
   regras da Conmebol, que já monta os 96 jogos) e o mata-mata até a final. Tudo se preenche à mão ou se
   simula, e as duas copas dividem o mesmo estado porque se cruzam. Regras em shared/copas-core.js. */
(function () {
  'use strict';
  const T = window.TNG;
  const { esc, loadJson, saveJson, aviso } = T;
  const CHAVE = 'tng.copas2027';
  const ROTA = { L: 'libertadores', S: 'sulamericana' };
  const svg = (d) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  const ICON = {
    play: svg('<path d="M7 5l11 7-11 7z"/>'), partilha: svg('<path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>'),
    lixo: svg('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>'), escudo: svg('<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/>'),
    bola: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5l4.2 3-1.6 5H9.4l-1.6-5z"/>'), seta: svg('<path d="M5 12h13m-5-6 6 6-6 6"/>'), desce: svg('<path d="M6 9l6 6 6-6"/>'),
  };
  const st = { D: null, E: null, copa: 'L', aba: { L: 'previa', S: 'previa' }, view: null, alheio: false, meu: '', abertos: {}, parcial: {}, chances: {}, revelando: null };
  const K = () => window.TNGCopas;
  const parado = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let R = null;                                          // torneio resolvido para o estado de agora
  const resolver = () => (R = K().resolver(st.D, st.E));
  const sorte = () => window.TNGCore.rng((Date.now() ^ (Math.random() * 1e9)) >>> 0);

  const nome = (t) => st.D.times[t].nome;
  const time = (t) => st.D.times[t];
  const crest = (t, cls) => (!time(t).escudo ? '<span class="' + (cls || 'crest') + ' disco" aria-hidden="true">' + esc(time(t).sigla) + '</span>' : '<img class="' + (cls || 'crest') + '" data-n="' + esc(time(t).sigla) + '" src="midia/escudos/' + esc(time(t).escudo) + '.png" alt="" width="28" height="28" loading="lazy">');
  const np = (t) => '<span class="np"><b>' + esc(nome(t)) + '</b> <small>' + time(t).pais + '</small></span>';
  const pct = (x) => (x <= 0 ? '0%' : x >= 1 ? '100%' : x < 0.01 ? '<1%' : x > 0.99 ? '>99%' : Math.round(100 * x) + '%');
  const dia = (iso) => iso.slice(8, 10) + '/' + iso.slice(5, 7);
  const doc = () => st.D.doc;
  const copaDoc = (k) => doc()[ROTA[k || st.copa]];
  const daCopa = (k, etapa) => (c) => c.copa === k && c.etapa === etapa;

  function salvar() { if (!st.alheio) saveJson(CHAVE, { E: st.E, meu: st.meu }); }

  // ================================================================== situação
  const previas = (k) => [].concat.apply([], st.D.fases[k].filter((f) => f.previa).map((f) => f.confrontos)).map((c) => R.confronto(c.id));
  const matas = (k) => [].concat.apply([], st.D.fases[k].filter((f) => !f.previa).map((f) => f.confrontos)).map((c) => R.confronto(c.id));
  const gruposDe = (k) => (st.E.g[k] ? K().LETRAS.split('').map((l) => R.grupo(k, l)) : null);
  function situacao(k) {
    const p = previas(k), g = gruposDe(k), jogos = g ? g.reduce((s, x) => s + x.feitos, 0) : 0;
    return { faltaPrevia: p.filter((x) => !x.vencedor).length, previa: p.length, grupos: !!g, jogos, gruposFim: jogos === 96, sementes: !!R.sementes(k), oitavas: !!st.E.oit[k],
      campeao: st.E.oit[k] ? R.confronto(k + 'F1').vencedor : null };
  }

  // ================================================================== peças
  // quem pode ocupar uma vaga que ainda não se decidiu: "Coquimbo Unido ou América de Cali"
  function rotulo(ref) {
    const op = ref.slice(0, 2), id = ref.slice(2);
    if (op === 'V:' && st.D.defs[id]) {
      const x = R.confronto(id);
      if (x.h && x.a) return nome(x.h) + ' ou ' + nome(x.a);
      if (st.D.fases[st.D.defs[id].copa].some((f) => f.previa && f.id === st.D.defs[id].fase)) {
        const c = K().chegar(st.D, R, id), ts = Object.keys(c).sort((a, b) => c[b] - c[a]);
        return nome(ts[0]) + ', ' + nome(ts[1]) + ' ou mais ' + (ts.length - 2);
      }
      return 'Sai ' + ({ O: 'das oitavas', Q: 'das quartas', S: 'da semifinal' }[id[1]] || 'do playoff');
    }
    if (op === 'P:') return 'Eliminado na Fase 3 da Libertadores';
    if (/^[123]:/.test(ref)) return ref[0] + 'º do Grupo ' + ref[3];
    if (op === 'T:') return +id > 16 ? '3º de grupo da Libertadores' : '2º de grupo';
    return 'A sortear';
  }
  function nomeConf(id) {
    const f = st.D.fases[st.D.defs[id].copa].find((x) => x.id === st.D.defs[id].fase), n = id.replace(/^\D+/, '');
    return ({ Oitavas: 'oitavas ', Quartas: 'quartas ', Semifinais: 'semifinal ', Playoff: 'playoff ' }[f.nome] || f.nome + ' ') + n;
  }
  const campo = (ch, lado, v, quem, real) => '<input class="gol num' + (st.E.sim[ch] ? ' sim' : '') + '" type="text" inputmode="numeric" maxlength="2" autocomplete="off" data-c="' + ch + '" data-l="' + lado + '" aria-label="Gols: ' + esc(quem) + '" value="' + (v == null ? '' : v) + '"' + (real ? ' disabled' : '') + '>';
  // gols de um jogo como estão na tela: o placar completo ou o que já foi digitado de um lado só
  const gols = (ch) => R.placar(ch) || st.parcial[ch] || [null, null];

  // um confronto de ida e volta (ou a final, em jogo único): duas linhas, um time em cada
  function confrontoHtml(id, op) {
    op = op || {};
    const x = R.confronto(id), i = gols(id + 'i'), v = gols(id + 'v'), certo = x.h && x.a;
    const ph = certo && !x.vencedor ? K().passar(st.D, x.h, x.a, x) : null;
    const meu = st.meu && (x.h === st.meu || x.a === st.meu);
    const linha = (t, ref, ehH) => {
      const passa = x.vencedor && x.vencedor === t, sai = x.vencedor && !passa, q = t ? nome(t) : '';
      const fim = passa ? '<b class="mm-fim">' + (op.campeao ? 'campeão' : 'passa') + '</b>' : sai ? '' : ph == null ? '' : '<span class="num">' + pct(ehH ? ph : 1 - ph) + '</span>';
      return '<div class="mm-l' + (passa ? ' passa' : sai ? ' sai' : '') + (t && t === st.meu ? ' meu' : '') + '">' +
        (t ? crest(t) + '<span class="mm-n"><b>' + esc(q) + '</b> <small>' + time(t).pais + (x.penaltis && passa ? ', nos pênaltis' : '') + '</small></span>'
          : '<i class="mm-v" aria-hidden="true"></i><span class="mm-n vaga">' + esc(rotulo(ref)) + '</span>') +
        (certo ? campo(id + 'i', ehH ? 0 : 1, i[ehH ? 0 : 1], q + (x.unico ? '' : ', ida'), x.realIda) + (x.unico ? '' : campo(id + 'v', ehH ? 1 : 0, v[ehH ? 1 : 0], q + ', volta', x.realVolta)) : '') +
        '<span class="mm-c">' + fim + '</span></div>';
    };
    const pen = x.empatado && !(doc().penaltis || {})[id] ? '<div class="mm-pen"><span>Empatou: quem passa nos pênaltis?</span>' + [['h', x.h], ['a', x.a]].map(([l, t]) =>
      '<button type="button" data-a="pen" data-id="' + id + '" data-v="' + l + '"' + (st.E.sim[id] ? ' class="sim"' : '') + ' aria-pressed="' + (x.penaltis === l) + '">' + crest(t) + esc(time(t).sigla) + '</button>').join('') + '</div>' : '';
    return '<article class="mm' + (certo ? '' : ' espera') + (x.unico ? ' unico' : '') + (meu ? ' do-meu' : '') + (op.cls ? ' ' + op.cls : '') + '" data-k="' + id + '"' + (op.estilo ? ' style="' + op.estilo + '"' : '') + ' aria-label="' + esc(nomeConf(id)) + '">' +
      '<header><span class="num">' + (x.unico ? 'Jogo único, ' + dia(x.dIda) : dia(x.dIda) + ' e ' + dia(x.dVolta)) + '</span>' +
      (certo && !(x.realIda && (x.realVolta || x.unico)) ? '<button type="button" class="mm-dado" data-a="sortear-conf" data-id="' + id + '">Sortear</button>' : '') +
      (certo && !x.unico ? '<span class="mm-col" aria-hidden="true"><i>ida</i><i>volta</i></span>' : '') + '</header>' +
      linha(x.h, x.rh, true) + linha(x.a, x.ra, false) + pen + '</article>';
  }

  // uma chave: no celular, fase embaixo de fase; no computador, colunas alinhadas com quem enfrenta quem
  // cols: [{ nome, itens: [[id, linha inicial, linhas que ocupa]] }]
  function chaveHtml(cols, op) {
    return '<div class="mm-chave c' + cols.length + '">' + cols.map((c, k) =>
      '<h3 style="--c:' + (k + 1) + '">' + esc(c.nome) + '</h3>' +
      c.itens.map(([id, l, n]) => confrontoHtml(id, { estilo: '--c:' + (k + 1) + ';--l:' + (l + 1) + ';--n:' + n, cls: k && n > 1 ? 'junta' : '', campeao: op && op.final === id })).join('')).join('') + '</div>';
  }

  // ================================================================== prévia
  function previaHtml(k) {
    const s = situacao(k), btn = (a, i, t, cls) => '<button type="button" class="btn ' + (cls || '') + '" data-a="' + a + '">' + i + t + '</button>';
    let h = '<div class="cp-acoes">' + (s.faltaPrevia ? btn('simular-previa', ICON.play, 'Simular a prévia', 'primario') : btn('ir-grupos', ICON.bola, s.grupos ? 'Ver os grupos' : 'Sortear os grupos', 'primario')) +
      (s.campeao ? '' : btn('tudo', '', 'Simular até a final')) + '</div>';
    if (k === 'L') {
      h += chaveHtml([
        { nome: 'Fase 1', itens: [['E1', 3, 1], ['E2', 5, 1], ['E3', 8, 1]] },
        { nome: 'Fase 2', itens: [['C1', 1, 1], ['C8', 2, 1], ['C2', 3, 1], ['C7', 4, 1], ['C3', 5, 1], ['C6', 6, 1], ['C4', 7, 1], ['C5', 8, 1]] },
        { nome: 'Fase 3, vale vaga nos grupos', itens: [['G1', 1, 2], ['G2', 3, 2], ['G3', 5, 2], ['G4', 7, 2]] }]);
      // a chance de cada um chegar aos grupos, somando os caminhos
      const memo = {}, xs = [];
      ['G1', 'G2', 'G3', 'G4'].forEach((g) => { const c = K().chegar(st.D, R, g, memo); Object.keys(c).forEach((t) => xs.push([t, c[t]])); });
      xs.sort((a, b) => b[1] - a[1]);
      h += '<div class="sec-title"><h2>Quem chega aos grupos</h2><small>quem cai na Fase 3 vai para a Sul-Americana</small></div><ol class="cp-chega">' + xs.map(([t, p]) =>
        '<li class="' + (t === st.meu ? 'meu' : '') + (p <= 0 ? ' fora' : '') + '" data-k="ch-' + t + '">' + crest(t) + np(t) + '<span class="num">' + pct(p) + '</span></li>').join('') + '</ol>';
    } else {
      const ps = {};
      copaDoc('S').fases[0].confrontos.forEach((c) => { const p = time(c.h).pais; (ps[p] = ps[p] || []).push(c.id); });
      h += '<div class="cp-paises">' + Object.keys(ps).map((p) => '<section><h3>' + esc(doc().paises[p]) + '</h3>' + ps[p].map((id) => confrontoHtml(id)).join('') + '</section>').join('') + '</div>';
      h += '<div class="sec-title"><h2>Já estão nos grupos</h2><small>mais os quatro eliminados na Fase 3 da Libertadores</small></div><ul class="cp-direto">' +
        copaDoc('S').diretos.slice().sort((a, b) => (time(b).pais === 'BRA') - (time(a).pais === 'BRA')).map((t) => '<li' + (t === st.meu ? ' class="meu"' : '') + '>' + crest(t) + np(t) + '</li>').join('') + '</ul>';
    }
    return h + '<p class="nota cp-nota">Confrontos, datas e potes são os da Conmebol. A chance sai da força de cada clube no <a href="https://footballdatabase.com/ranking/south-america/1" target="_blank" rel="noopener">FootballDatabase</a> (CC BY-SA 4.0) e do mando de campo; altitude e desfalques não entram na conta.</p>';
  }

  // ================================================================== grupos
  function potesHtml(k) {
    const ps = K().potes(st.D, R, k);
    if (!ps) return '<p class="nota">Os potes da Sul-Americana dependem da prévia das duas copas: o sorteio preenche pelas chances o que você ainda não chutou, e dá para mudar depois.</p>';
    return '<div class="cp-potes">' + ps.map((p, n) => '<section><h3>Pote ' + (n + 1) + '</h3><ul>' + p.map((ref) => {
      const t = R.vaga(ref);
      return t ? '<li' + (t === st.meu ? ' class="meu"' : '') + '>' + crest(t) + np(t) + '</li>' : '<li class="vaga"><i class="mm-v"></i><span>' + esc(rotulo(ref)) + '</span></li>';
    }).join('') + '</ul></section>').join('') + '</div>';
  }
  const ZONA = { L: ['lib', 'lib', 'sula', ''], S: ['lib', 'pre', '', ''] };
  const chaveChance = (g) => g.copa + g.letra + g.times.join() + g.jogos.map((j) => (j.placar ? j.placar.join('-') : '_')).join('.');
  function grupoHtml(g) {
    const k = g.copa + g.letra, aberto = !!st.abertos[k], ch = st.chances[chaveChance(g)];
    const linhas = g.tab.map((x, p) => {
      const t = g.times[x.i], z = ZONA[g.copa][p], c = ch && ch[x.i][0] + ch[x.i][1];
      return '<tr class="' + (t && t === st.meu ? 'meu ' : '') + (p < 3 && ZONA[g.copa][p + 1] !== z ? 'corte' : '') + '" data-k="' + k + x.i + '"><td class="pos" style="--zc:' + (z ? 'var(--z-' + z + ')' : 'transparent') + '">' + (p + 1) + '</td>' +
        '<th scope="row" class="t"><div>' + (t ? crest(t) + np(t) : '<i class="mm-v"></i><span class="vaga">' + esc(rotulo(g.refs[x.i])) + '</span>') + '</div></th>' +
        '<td class="pts">' + x.pts + '</td><td>' + x.j + '</td><td class="sg">' + (x.sg > 0 ? '+' : x.sg < 0 ? '−' : '') + Math.abs(x.sg) + '</td><td class="gr-c">' + (g.completo ? (p < 2 ? 'passa' : '') : c == null ? '' : pct(c)) + '</td></tr>';
    }).join('');
    const jogos = K().RODADAS.map((_, n) => {
      const js = g.jogos.filter((j) => j.rodada === n + 1);
      return '<li data-k="' + k + 'r' + n + '"><span class="gr-r num">' + (n + 1) + 'ª, ' + dia(js[0].data) + '</span>' + js.map((j) => {
        const v = gols(j.chave), lado = (t, i, ref) => (t ? (i ? crest(t) : '') + '<abbr title="' + esc(nome(t)) + '">' + esc(time(t).sigla) + '</abbr>' + (i ? '' : crest(t)) : '<abbr title="' + esc(rotulo(ref)) + '">?</abbr>');
        const pr = j.th && j.ta && !j.placar ? st.D.prob(j.th, j.ta) : null;
        return '<div class="gr-j' + (j.placar ? ' set' : '') + '"><span class="gr-t' + (j.th && j.th === st.meu ? ' meu' : '') + '">' + lado(j.th, 0, g.refs[j.h]) + '</span>' +
          (j.th && j.ta ? campo(j.chave, 0, v[0], nome(j.th), j.real) + '<i aria-hidden="true">×</i>' + campo(j.chave, 1, v[1], nome(j.ta), j.real) : '<span></span><i>×</i><span></span>') +
          '<span class="gr-t v' + (j.ta && j.ta === st.meu ? ' meu' : '') + '">' + lado(j.ta, 1, g.refs[j.a]) + '</span>' +
          '<span class="gr-p" role="img" aria-label="' + (pr ? 'Vitória da casa ' + pct(pr.ph) + ', empate ' + pct(pr.pd) + ', visitante ' + pct(pr.pa) : '') + '" style="' + (pr ? '--ph:' + (100 * pr.ph).toFixed(1) + '%;--pd:' + (100 * (pr.ph + pr.pd)).toFixed(1) + '%' : 'visibility:hidden') + '"></span></div>';
      }).join('') + '</li>';
    }).join('');
    return '<section class="gr" data-k="' + k + '"><div class="tbl-box"><table class="tbl"><caption class="gr-cap">Grupo ' + g.letra + '</caption><thead><tr><th class="t" colspan="2" scope="col"><span class="sr">Time</span></th><th scope="col"><abbr title="Pontos">P</abbr></th><th scope="col"><abbr title="Jogos">J</abbr></th><th scope="col"><abbr title="Saldo de gols">SG</abbr></th><th scope="col" class="gr-c">' + (g.completo ? '' : 'passa') + '</th></tr></thead><tbody>' + linhas + '</tbody></table>' +
      '<button type="button" class="gr-abre" data-a="abrir" data-g="' + k + '" aria-expanded="' + aberto + '"><span>' + (aberto ? 'Esconder os jogos' : 'Ver os 12 jogos') + '</span><small class="num">' + (g.feitos ? g.feitos + ' com placar' : '') + '</small>' + ICON.desce + '</button>' +
      (aberto ? '<ul class="gr-jogos">' + jogos + '</ul>' : '') + '</div></section>';
  }
  function gruposHtml(k) {
    const s = situacao(k), btn = (a, i, t, cls) => '<button type="button" class="btn ' + (cls || '') + '" data-a="' + a + '">' + i + t + '</button>';
    if (!s.grupos) {
      const falta = s.faltaPrevia + (k === 'S' ? situacao('L').faltaPrevia : 0);
      return '<div class="cp-acoes">' + btn('sortear-g', ICON.bola, 'Sortear os grupos', 'primario') + '</div>' +
        '<p class="nota cp-nota">' + (k === 'L' ? 'Um time de cada pote por grupo, sem dois do mesmo país. Quem vem da prévia está livre dessa regra, e o Palmeiras, campeão, abre o Grupo A.'
          : 'Um time de cada pote por grupo, sem dois do mesmo país. Quem cai na Fase 3 da Libertadores entra no pote 4.') + (falta && K().potes(st.D, R, k) ? ' O que falta da prévia sai pelas chances, e dá para mudar depois.' : '') + '</p>' + potesHtml(k);
    }
    const zs = k === 'L' ? [['lib', 'Oitavas'], ['sula', 'Playoff da Sul-Americana']] : [['lib', 'Oitavas'], ['pre', 'Playoff contra um 3º da Libertadores']];
    return '<div class="cp-acoes">' + (s.gruposFim ? btn('ir-mata', ICON.seta, 'Ir para o mata-mata', 'primario') : btn('simular-g', ICON.play, s.jogos ? 'Simular o que falta' : 'Simular os jogos', 'primario')) +
      btn('sortear-g', ICON.bola, 'Sortear de novo') + '<span class="cp-conta num">' + s.jogos + ' de 96 jogos</span></div>' +
      '<div class="cp-grupos">' + gruposDe(k).map(grupoHtml).join('') + '</div>' +
      '<div class="legenda">' + zs.map(([z, n]) => '<span style="--zc:var(--z-' + z + ')"><i></i>' + n + '</span>').join('') + '</div>' +
      '<p class="nota">Desempate: confronto direto (pontos, saldo e gols), saldo geral e gols marcados. Depois viriam os cartões; aqui vale a ordem dos potes.</p>';
  }

  // ================================================================== mata-mata
  function mataHtml(k) {
    const s = situacao(k), btn = (a, i, t, cls) => '<button type="button" class="btn ' + (cls || '') + '" data-a="' + a + '">' + i + t + '</button>';
    if (!s.sementes) {
      return '<div class="capa"><div class="capa-in"><b>O mata-mata vem depois dos grupos</b><span>' + (k === 'L' ? 'Os dois primeiros de cada grupo vão às oitavas.' : 'O 1º de cada grupo vai às oitavas. O 2º joga um playoff contra um 3º colocado da Libertadores, então as duas copas precisam dos grupos completos.') +
        '</span>' + btn('ate-mata', ICON.play, 'Simular até aqui', 'primario') + '</div></div>';
    }
    let h = '<div class="cp-acoes">' + (!s.oitavas ? btn('sortear-o', ICON.bola, 'Sortear as oitavas', 'primario')
      : s.campeao ? btn('partilhar', ICON.partilha, 'Compartilhar', 'primario') : btn('simular-m', ICON.play, 'Simular até a final', 'primario')) + (s.oitavas ? btn('sortear-o', ICON.bola, 'Sortear as oitavas de novo') : '') + '</div>';
    if (s.campeao) h += '<div class="cp-campeao">' + (time(s.campeao).escudo ? '<img src="midia/escudos/hd/' + esc(time(s.campeao).escudo) + '.webp" class="crest" data-n="' + esc(time(s.campeao).sigla) + '" alt="" width="72" height="72">' : crest(s.campeao)) + '<div><b>' + esc(nome(s.campeao)) + '</b><span>campeão da ' + esc(copaDoc(k).curto) + ' na sua simulação</span></div></div>';
    if (k === 'S') h += '<div class="sec-title"><h2>Playoff</h2><small>2º de grupo contra 3º da Libertadores</small></div><div class="cp-lado">' + [1, 2, 3, 4, 5, 6, 7, 8].map((n) => confrontoHtml('SP' + n)).join('') + '</div><div class="sec-title"><h2>Das oitavas à final</h2></div>';
    h += chaveHtml([
      { nome: 'Oitavas', itens: [1, 8, 4, 5, 2, 7, 3, 6].map((n, i) => [k + 'O' + n, i + 1, 1]) },
      { nome: 'Quartas', itens: [1, 4, 2, 3].map((n, i) => [k + 'Q' + n, 2 * i + 1, 2]) },
      { nome: 'Semifinais', itens: [[k + 'S1', 1, 4], [k + 'S2', 5, 4]] },
      { nome: 'Final', itens: [[k + 'F1', 1, 8]] }], { final: k + 'F1' });
    return h + '<p class="nota">O 1º do grupo decide as oitavas em casa. Das quartas em diante, decide em casa quem fez a melhor campanha nos grupos. Sem gol fora: empate no agregado vai para os pênaltis.</p>';
  }

  // ================================================================== montar e redesenhar
  function topoHtml() {
    const k = st.copa, s = situacao(k);
    let frase;
    if (s.campeao) frase = 'Na sua simulação, <b>' + esc(nome(s.campeao)) + '</b> é o campeão.';
    else if (s.gruposFim) frase = 'Grupos completos. <b>Hora do mata-mata.</b>';
    else if (s.grupos) frase = 'Grupos sorteados. Faltam <b class="num">' + (96 - s.jogos) + '</b> jogos.';
    else if (!s.faltaPrevia) frase = 'Prévia completa. <b>Hora de sortear os grupos.</b>';
    else {
      const d = [].concat.apply([], copaDoc(k).fases.map((f) => f.confrontos.map((c) => c.ida))).sort()[0], hoje = new Date(Date.now() - 3 * 36e5).toISOString().slice(0, 10);
      frase = (d > hoje ? 'A prévia já tem confrontos: começa em ' + +d.slice(8) + ' de ' + ['janeiro', 'fevereiro', 'março'][+d.slice(5, 7) - 1] + '.' : 'A prévia já começou.') + ' Chute os placares e sorteie os grupos.';
    }
    const br = doc().times.filter((t) => t.pais === 'BRA').map((t) => t.id);
    let res;
    if (s.campeao) res = '<div class="rs-lider"><small>Campeão na sua simulação</small><div class="rs-time"><span class="rs-placa g">' + crest(s.campeao) + '</span><div><b>' + esc(nome(s.campeao)) + '</b></div></div></div>';
    else if (k === 'L') {
      const memo = {}, c = {};
      ['G1', 'G2', 'G3', 'G4'].forEach((g) => Object.assign(c, K().chegar(st.D, R, g, memo)));
      const naPrevia = br.filter((t) => c[t] > 0 && c[t] < 1);
      res = '<div class="rs-grupos"><div><small>Brasileiros nos grupos</small><div class="rs-crs">' + br.filter((t) => c[t] >= 1 || [].concat.apply([], copaDoc('L').potes).indexOf(t) >= 0).map((t) => '<span class="rs-placa" title="' + esc(nome(t)) + '">' + crest(t) + '</span>').join('') + '</div></div>' +
        (naPrevia.length ? '<div><small>Na prévia, a chance de chegar</small><div class="rs-crs">' + naPrevia.map((t) => '<span class="rs-fav"><span class="rs-placa" title="' + esc(nome(t)) + '">' + crest(t) + '</span><b class="num">' + pct(c[t]) + '</b></span>').join('') + '</div></div>' : '') + '</div>';
    } else res = '<div class="rs-grupos"><div><small>Brasileiros nos grupos</small><div class="rs-crs">' + copaDoc('S').diretos.filter((t) => time(t).pais === 'BRA').map((t) => '<span class="rs-placa" title="' + esc(nome(t)) + '">' + crest(t) + '</span>').join('') + '</div></div></div>';
    return '<div class="page-head"><h1>' + esc(copaDoc(k).nome) + '</h1><p>' + frase + '</p></div><div class="resumo">' + res + '</div>';
  }
  function timesDaCopa(k) {
    const c = copaDoc(k), out = {};
    (c.potes ? [].concat.apply([], c.potes) : c.diretos.concat(c.vindos)).concat([].concat.apply([], c.fases.map((f) => [].concat.apply([], f.confrontos.map((x) => [x.h, x.a]))))).forEach((r) => { if (st.D.times[r]) out[r] = 1; });
    ['G1', 'G2', 'G3', 'G4'].forEach((g) => { if (k === 'S') { const t = R.confronto(g).perdedor; if (t) out[t] = 1; } });
    return Object.keys(out).sort((a, b) => nome(a).localeCompare(nome(b), 'pt-BR'));
  }
  const PAINEL = { previa: previaHtml, grupos: gruposHtml, mata: mataHtml };
  function painelHtml() { return PAINEL[st.aba[st.copa]](st.copa); }
  function montar() {
    resolver();
    const k = st.copa, ts = timesDaCopa(k);
    st.view.innerHTML = '<div class="sim-topo">' + T.fileiraComps(ROTA[k]) + '<div id="cp-topo" class="cp-topo">' + topoHtml() + '</div></div>' +
      (st.alheio ? '<div class="faixa"><div><b>Você está vendo o torneio de outra pessoa.</b><span>O seu continua guardado.</span></div><div class="faixa-acoes"><button class="btn primario" data-a="usar">Usar e editar</button><button class="link-btn" data-a="voltar-meu">Voltar ao meu</button></div></div>' : '') +
      '<div class="sim-barra cp-barra"><label class="btn sel-time">' + (st.meu && ts.indexOf(st.meu) >= 0 ? crest(st.meu, 'crest sel-crest') : ICON.escudo) + '<select data-a="meu" aria-label="Destacar um time"><option value="">Destacar um time</option>' +
      ts.map((t) => '<option value="' + t + '"' + (t === st.meu ? ' selected' : '') + '>' + esc(nome(t)) + ' (' + time(t).pais + ')</option>').join('') + '</select></label>' +
      '<button type="button" class="btn" data-a="partilhar" aria-label="Compartilhar">' + ICON.partilha + '<span>Compartilhar</span></button>' +
      '<button type="button" class="btn" data-a="limpar" aria-label="Recomeçar">' + ICON.lixo + '<span>Recomeçar</span></button></div>' +
      '<div class="seg cp-seg" role="tablist" aria-label="Partes do torneio">' + [['previa', 'Prévia'], ['grupos', 'Grupos'], ['mata', 'Mata-mata']].map(([a, n]) =>
        '<button role="tab" data-aba="' + a + '" aria-selected="' + (st.aba[k] === a) + '">' + n + '</button>').join('') + '</div>' +
      '<div class="cp-painel" id="cp-painel">' + painelHtml() + '</div>';
    pedirChances();
  }

  // Redesenha mexendo só no que mudou: os campos continuam os mesmos elementos, então o teclado do
  // celular não fecha no meio da digitação. data-k identifica as peças que não podem trocar de lugar.
  function morfar(a, b) {
    if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName || (a.nodeType === 1 && ((a.dataset || {}).k !== (b.dataset || {}).k || (a.nodeName === 'INPUT' && a.dataset.c + a.dataset.l !== b.dataset.c + b.dataset.l)))) { a.replaceWith(b); return; }
    if (a.nodeType === 3) { if (a.data !== b.data) a.data = b.data; return; }
    if (a.nodeType !== 1) return;
    Array.from(a.attributes).forEach((x) => { if (!b.hasAttribute(x.name)) a.removeAttribute(x.name); });
    Array.from(b.attributes).forEach((x) => { if (a.getAttribute(x.name) !== x.value) a.setAttribute(x.name, x.value); });
    if (a.nodeName === 'INPUT') { if (a !== document.activeElement && a.value !== b.getAttribute('value')) a.value = b.getAttribute('value') || ''; return; }
    const A = Array.from(a.childNodes), B = Array.from(b.childNodes);
    B.forEach((n, i) => { if (A[i]) morfar(A[i], n); else a.appendChild(n); });
    A.slice(B.length).forEach((n) => n.remove());
  }
  function trocar(el, html) { const n = el.cloneNode(false); n.innerHTML = html; morfar(el, n); }
  function redesenhar() {
    if (!st.view) return;
    resolver();
    trocar(st.view.querySelector('#cp-topo'), topoHtml());
    trocar(st.view.querySelector('#cp-painel'), painelHtml());
    st.view.querySelectorAll('.cp-seg [data-aba]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.aba === st.aba[st.copa])));
    pedirChances();
  }

  // chances de cada grupo: 800 sorteios por grupo, um grupo de cada vez para não travar a tela
  let tChance = 0;
  function pedirChances() {
    clearTimeout(tChance);
    if (st.aba[st.copa] !== 'grupos' || !st.E.g[st.copa]) return;
    const passo = () => {
      if (!st.view || st.aba[st.copa] !== 'grupos') return;
      const g = (gruposDe(st.copa) || []).find((x) => !x.completo && x.times.every(Boolean) && !st.chances[chaveChance(x)]);
      if (!g) return;
      st.chances[chaveChance(g)] = K().chancesGrupo(st.D, g, 800, window.TNGCore.rng(20270317));
      const el = st.view.querySelector('.gr[data-k="' + g.copa + g.letra + '"]');
      if (el && !st.revelando) { const d = document.createElement('div'); d.innerHTML = grupoHtml(g); morfar(el, d.firstChild); }
      tChance = setTimeout(passo, 0);
    };
    if (Object.keys(st.chances).length > 400) st.chances = {};
    tChance = setTimeout(passo, 30);
  }

  // ================================================================== ações
  // toda ação grande guarda como estava: "Desfazer" no lugar de "tem certeza?"
  function agir(fn, msg) {
    const antes = K().clonar(st.E), aba = Object.assign({}, st.aba);
    fn();
    st.parcial = {};
    salvar(); redesenhar();
    const m = typeof msg === 'function' ? msg() : msg;
    const avisar = () => m && aviso(m, { rotulo: 'Desfazer', acao: () => { pararRevela(); st.E = antes; st.aba = aba; st.parcial = {}; salvar(); redesenhar(); } });
    if (st.revelando) st.revelando.avisar = avisar; else avisar();     // durante o sorteio nada cobre os grupos
  }
  function mudar(fn) {
    const caiu = K().mudar(st.D, st.E, fn);
    salvar(); redesenhar();
    if (caiu.grupos) aviso('Mudou quem vem da prévia: a Sul-Americana precisa de outro sorteio');
  }
  function completarPrevia(k, r) { K().preencher(st.D, st.E, r, (c) => c.etapa === 'previa' && (k === 'S' || c.copa === 'L')); }
  function sortearG(k, r) {
    completarPrevia(k, r);
    const g = K().sortearGrupos(st.D, K().resolver(st.D, st.E), k, r);
    if (!g) return false;
    K().mudar(st.D, st.E, (e) => {
      e.g[k] = g; e.oit[k] = null;
      Object.keys(e.p).forEach((ch) => { if (new RegExp('^' + k + '[A-H]\\d\\d$').test(ch)) delete e.p[ch]; });
    });
    return true;
  }
  function ateGrupos(k, r) {
    (k === 'S' ? ['L', 'S'] : ['L']).forEach((c) => { if (!st.E.g[c]) sortearG(c, r); K().preencher(st.D, st.E, r, daCopa(c, 'grupos')); });
  }
  function irPara(aba) { st.aba[st.copa] = aba; redesenhar(); const s = st.view.querySelector('.cp-seg'); if (s && s.getBoundingClientRect().top < 0) s.scrollIntoView({ block: 'start' }); }

  const ACOES = {
    'simular-previa': () => { let n = 0; agir(() => { n = K().preencher(st.D, st.E, sorte(), daCopa(st.copa, 'previa')); }, () => 'Prévia simulada pelas chances'); },
    'ir-grupos': () => { if (st.E.g[st.copa]) irPara('grupos'); else { st.aba[st.copa] = 'grupos'; ACOES['sortear-g'](); } },
    'ir-mata': () => irPara('mata'),
    'sortear-g': () => {
      pararRevela();
      const k = st.copa, falta = situacao(k).faltaPrevia + (k === 'S' ? situacao('L').faltaPrevia : 0);
      agir(() => { sortearG(k, sorte()); const m = st.meu && gruposDe2(k).find((g) => g.times.indexOf(st.meu) >= 0); abrirGrupos(m ? m.letra : 'A'); revelar(k); },
        () => (falta ? 'Prévia completada pelas chances e grupos sorteados' : 'Grupos sorteados'));
    },
    'simular-g': () => { agir(() => { K().preencher(st.D, st.E, sorte(), daCopa(st.copa, 'previa')); K().preencher(st.D, st.E, sorte(), daCopa(st.copa, 'grupos')); }, 'Jogos simulados pelas chances'); },
    'ate-mata': () => { const r = sorte(), k = st.copa; agir(() => { ateGrupos(k, r); st.E.oit[k] = K().sortearOitavas(k, r); }, 'Grupos simulados e oitavas sorteadas'); },
    'sortear-o': () => { const k = st.copa; agir(() => { K().mudar(st.D, st.E, (e) => { e.oit[k] = K().sortearOitavas(k, sorte()); }); }, 'Oitavas sorteadas'); },
    'simular-m': () => { const k = st.copa; agir(() => { K().preencher(st.D, st.E, sorte(), daCopa(k, 'mata')); }, null); const c = situacao(k).campeao; if (c) aviso(nome(c) + ' campeão!'); },
    tudo: () => {
      const r = sorte(), k = st.copa;
      agir(() => { ateGrupos(k, r); if (!st.E.oit[k]) st.E.oit[k] = K().sortearOitavas(k, r); K().preencher(st.D, st.E, r, daCopa(k, 'mata')); st.aba[k] = 'mata'; }, () => { const c = situacao(k).campeao; return c ? nome(c) + ' campeão na sua simulação' : 'Torneio simulado'; });
      window.scrollTo(0, 0);
    },
    'sortear-conf': (b) => {
      const id = b.dataset.id, x = R.confronto(id), r = sorte(), cheio = x.ida && (x.volta || x.unico);
      mudar((e) => {
        if (cheio) { if (!x.realIda) delete e.p[id + 'i']; if (!x.realVolta) delete e.p[id + 'v']; delete e.pen[id]; }
        K().preencher(st.D, e, r, (c) => c.conf === id);
      });
    },
    pen: (b) => mudar((e) => { delete e.sim[b.dataset.id]; if (e.pen[b.dataset.id] === b.dataset.v) delete e.pen[b.dataset.id]; else e.pen[b.dataset.id] = b.dataset.v; }),
    abrir: (b) => { const g = b.dataset.g; st.abertos[g] = !st.abertos[g]; redesenhar(); },
    limpar: () => { pararRevela(); agir(() => { st.E = K().vazio(); st.aba = { L: 'previa', S: 'previa' }; abrirGrupos('A'); }, 'Libertadores e Sul-Americana do zero'); },
    usar: () => { st.alheio = false; salvar(); montar(); aviso('Agora é seu: pode mudar à vontade'); },
    'voltar-meu': () => { location.hash = '#/' + ROTA[st.copa]; },
    partilhar: () => abrirPartilhar(),
  };
  // com duas ou três colunas, os jogos de todos os grupos já abertos; no celular, os de um só
  function abrirGrupos(l) {
    st.abertos = {};
    (window.matchMedia('(min-width: 700px)').matches ? K().LETRAS.split('') : [l]).forEach((x) => { st.abertos['L' + x] = st.abertos['S' + x] = true; });
  }
  const gruposDe2 = (k) => { const q = K().resolver(st.D, st.E); return K().LETRAS.split('').map((l) => q.grupo(k, l)); };

  // ================================================================== o sorteio na tela
  // as bolas saem pote a pote: cada escudo entra no seu grupo, na ordem A a H. Um toque acelera.
  function revelar(k) {
    if (parado()) return;
    st.revelando = { k, t: 0 };
    requestAnimationFrame(() => {
      const el = st.view && st.view.querySelector('.cp-grupos');
      if (!el || !st.revelando) return;
      const fila = [];
      for (let p = 0; p < 4; p++) K().LETRAS.split('').forEach((l) => { const tr = el.querySelector('tr[data-k="' + k + l + p + '"]'); if (tr) fila.push(tr); });
      el.classList.add('sorteando');
      if (el.getBoundingClientRect().bottom > window.innerHeight) el.scrollIntoView({ block: 'start' });   // no celular, os oito grupos na mesma tela
      fila.forEach((tr) => tr.classList.add('oculto'));
      let i = 0, passo = 95;
      const prox = () => {
        if (!st.revelando) return;
        if (i >= fila.length) { pararRevela(); return; }
        const tr = fila[i++];
        tr.classList.remove('oculto'); tr.classList.add('caiu');
        st.revelando.t = setTimeout(prox, i % 8 === 0 ? passo * 3 : passo);
      };
      st.revelando.acelerar = () => { passo = 12; };
      prox();
    });
  }
  function pararRevela() {
    if (!st.revelando) return;
    const { t, avisar } = st.revelando;
    clearTimeout(t); st.revelando = null;
    if (!st.view) return;
    st.view.querySelectorAll('.sorteando').forEach((e) => e.classList.remove('sorteando'));
    st.view.querySelectorAll('.oculto, .caiu').forEach((e) => e.classList.remove('oculto', 'caiu'));
    redesenhar();
    if (avisar) avisar();
  }

  // ================================================================== digitação
  function digitou(inp) {
    const v = inp.value.replace(/\D/g, '').slice(0, 2);
    if (inp.value !== v) inp.value = v;
    const ch = inp.dataset.c, l = +inp.dataset.l, p = (R.placar(ch) || st.parcial[ch] || [null, null]).slice();
    p[l] = v === '' ? null : Math.min(15, +v);
    const cheio = p[0] != null && p[1] != null;
    if (cheio) delete st.parcial[ch]; else st.parcial[ch] = p;
    mudar((e) => { delete e.sim[ch]; if (cheio) e.p[ch] = p; else delete e.p[ch]; });
    if (v === '') return;
    if (cheio && navigator.vibrate) { try { navigator.vibrate(8); } catch (e) { /* sem vibração */ } }
    proximoCampo(ch, l);
  }
  // o foco segue o jogo: o outro time, depois a volta, depois o próximo confronto sem placar
  function proximoCampo(ch, l) {
    const acha = (c, q) => st.view.querySelector('input.gol[data-c="' + c + '"][data-l="' + q + '"]');
    const vago = (c) => (/v$/.test(c) ? [1, 0] : [0, 1]).map((q) => acha(c, q)).find((x) => x && !x.disabled && x.value === '');
    let alvo = vago(ch);
    if (!alvo && /i$/.test(ch)) alvo = vago(ch.slice(0, -1) + 'v');
    if (!alvo) {
      const todos = Array.from(st.view.querySelectorAll('input.gol')), daqui = todos.indexOf(acha(ch, l));
      const seg = todos.slice(daqui + 1).find((x) => !x.disabled && x.value === '' && x.dataset.c !== ch);
      alvo = seg && vago(seg.dataset.c);
    }
    if (alvo) alvo.focus({ preventScroll: false });
  }

  // ================================================================== compartilhar
  function link() { return T.urlBase() + '#/' + ROTA[st.copa] + (T.ARTIFACT || !(Object.keys(st.E.p).length || st.E.g.L || st.E.g.S) ? '' : '?c=' + K().codificar(st.D, st.E)); }
  function textoPartilha() {
    const c = copaDoc(), s = situacao(st.copa);
    if (s.campeao) { const f = R.confronto(st.copa + 'F1'); return 'Na minha simulação da ' + c.nome + ', ' + nome(s.campeao) + ' é campeão em cima de ' + nome(f.perdedor) + '. Faça a sua:'; }
    if (s.grupos) return 'Sorteei os grupos da ' + c.nome + '. Veja como ficou e faça o seu sorteio:';
    return 'Simule a prévia e sorteie os grupos da ' + c.nome + ':';
  }
  function abrirPartilhar() {
    const s = situacao(st.copa), url = link(), txt = textoPartilha();
    const ims = [['previa', 'Imagem da prévia', true], ['grupos', 'Imagem dos grupos', s.grupos], ['mata', 'Imagem do mata-mata', s.oitavas]].filter((x) => x[2]).reverse();
    const corpo = T.janela('Compartilhar', '<p class="nota">O link leva os seus placares e o seu sorteio: quem abrir vê o mesmo torneio e pode continuar dali.</p>' +
      '<div class="link-linha"><input readonly value="' + esc(url) + '" aria-label="Link do torneio"><button class="btn" data-j="copiar">Copiar</button></div>' +
      '<div class="j-acoes"><a class="btn" href="https://wa.me/?text=' + encodeURIComponent(txt + '\n' + url) + '" target="_blank" rel="noopener">Enviar no WhatsApp</a></div>' +
      '<h3 class="j-sub">Imagem pronta</h3><div class="j-acoes">' + ims.map((x, i) => '<button class="btn' + (i ? '' : ' primario') + '" data-j="' + x[0] + '">' + x[1] + '</button>').join('') + '</div><div class="previa" id="previa"></div>');
    corpo.addEventListener('click', (e) => {
      const b = e.target.closest('[data-j]');
      if (!b) return;
      T.script('app/compartilhar.js').then(() => {
        const S = window.TNGCompartilhar;
        if (b.dataset.j === 'copiar') return S.copiar(url);
        if (b.dataset.j === 'enviar') return S.enviar(window.TNG_IMAGEM, ROTA[st.copa] + '-2027.png', txt, url);
        return IMAGEM[b.dataset.j](S).then((c) => {
          window.TNG_IMAGEM = c;
          const p = corpo.querySelector('#previa');
          p.innerHTML = '<img alt="Prévia da imagem" src="' + c.toDataURL('image/png') + '"><div class="j-acoes"><button class="btn primario" data-j="enviar">Compartilhar a imagem</button></div>';
          p.scrollIntoView({ block: 'nearest' });
        });
      }).catch((er) => { T.reportError(er, 'copa-imagem'); aviso('Não consegui gerar a imagem'); });
    });
  }

  const W = 1080, H = 1350;
  function base(S, titulo, ts) {
    return Promise.all([S.fontes()].concat(ts.map((t) => (time(t).escudo ? S.imagem('midia/escudos/hd/' + time(t).escudo + '.webp') : null)))).then((res) => {
      const im = {}; ts.forEach((t, i) => { im[t] = res[i + 1]; });
      const c = S.canvas(W, H), x = c.getContext('2d');
      S.moldura(x, W, H, titulo, copaDoc().nome, 'Simule a sua em');
      return { c, x, im, S };
    });
  }
  // escudo na placa branca; sem o arquivo, a sigla na placa
  function placa(b, t, px, py, l, apaga) {
    const x = b.x;
    x.save();
    if (apaga) x.globalAlpha = 0.32;
    if (t && b.im[t]) { x.fillStyle = '#fff'; x.beginPath(); if (x.roundRect) x.roundRect(px, py, l, l, l * 0.16); else x.rect(px, py, l, l); x.fill(); const m = l * 0.09; x.drawImage(b.im[t], px + m, py + m, l - 2 * m, l - 2 * m); }
    else {
      x.fillStyle = t ? '#fff' : 'rgba(255,255,255,.1)'; x.fillRect(px, py, l, l);
      if (t) { x.fillStyle = '#0b1640'; x.textAlign = 'center'; x.font = '800 ' + Math.round(l * 0.34) + 'px Archivo'; x.fillText(time(t).sigla, px + l / 2, py + l * 0.62); }
    }
    x.restore();
  }
  // Nacional do Uruguai e do Paraguai, Universidad Católica do Chile e do Equador: na imagem, o país desempata
  const nomeImg = (t) => nome(t) + (st.D.doc.times.some((o) => o.id !== t && o.nome === nome(t)) ? ' (' + time(t).pais + ')' : '');
  const IMAGEM = {
    previa(S) {
      const xs = previas(st.copa), ts = []; xs.forEach((c) => [c.h, c.a].forEach((t) => { if (t && ts.indexOf(t) < 0) ts.push(t); }));
      return base(S, 'Minha prévia', ts).then((b) => {
        const x = b.x, y0 = 326, lh = 106, cw = 462;
        xs.forEach((c, i) => {
          const px = 64 + (i % 2) * (cw + 28), py = y0 + Math.floor(i / 2) * lh;
          x.fillStyle = 'rgba(255,255,255,.05)'; x.fillRect(px, py, cw, lh - 12);
          [[c.h, 0], [c.a, 1]].forEach(([t, l]) => {
            const y = py + 6 + l * 43, sai = c.vencedor && c.vencedor !== t;
            placa(b, t, px + 12, y, 38, sai);
            x.textAlign = 'left'; x.fillStyle = sai ? 'rgba(244,246,251,.5)' : '#f4f6fb';
            S.textoCabe(x, t ? nomeImg(t) : rotulo(l ? c.ra : c.rh), px + 62, y + 28, 300, c.vencedor === t && t ? '800' : '600', 25);
            if (c.agregado) { x.textAlign = 'right'; x.font = '900 28px "Archivo Largo"'; x.fillStyle = sai ? 'rgba(244,246,251,.5)' : S.COR.giz; x.fillText(c.agregado[l] + (c.penaltis && !sai ? '*' : ''), px + cw - 16, y + 29); }
          });
        });
        x.textAlign = 'left'; x.fillStyle = 'rgba(244,246,251,.6)'; x.font = '600 22px Archivo'; x.fillText('Placar agregado. * nos pênaltis.', 64, H - 126);
        return b.c;
      });
    },
    grupos(S) {
      const gs = gruposDe(st.copa), ts = [].concat.apply([], gs.map((g) => g.times)).filter(Boolean);
      return base(S, 'Meus grupos', ts).then((b) => {
        const x = b.x, y0 = 322, cw = 462, ch = 224;
        gs.forEach((g, i) => {
          const px = 64 + (i % 2) * (cw + 28), py = y0 + Math.floor(i / 2) * (ch + 10), jogou = g.feitos > 0;
          x.fillStyle = 'rgba(255,255,255,.06)'; x.fillRect(px, py, cw, ch);
          x.textAlign = 'left'; x.fillStyle = S.COR.giz; x.font = '900 26px "Archivo Largo"'; x.fillText('Grupo ' + g.letra, px + 18, py + 35);
          g.tab.forEach((q, p) => {
            const t = g.times[q.i], y = py + 47 + p * 43, z = jogou ? ZONA[g.copa][p] : '';
            if (t && t === st.meu) { x.fillStyle = 'rgba(255,194,61,.28)'; x.fillRect(px, y - 2, cw, 43); }
            if (z) { x.fillStyle = S.COR.zonas[z]; x.fillRect(px, y - 2, 6, 43); }
            placa(b, t, px + 18, y + 2, 34);
            x.textAlign = 'left'; x.fillStyle = '#f4f6fb'; S.textoCabe(x, t ? nomeImg(t) : rotulo(g.refs[q.i]), px + 66, y + 29, jogou ? 310 : 370, '700', 26);
            if (jogou) { x.textAlign = 'right'; x.font = '900 26px "Archivo Largo"'; x.fillText(String(q.pts), px + cw - 18, y + 29); }
          });
        });
        return b.c;
      });
    },
    // a chave dos dois lados, com a final no meio
    mata(S) {
      const k = st.copa, ts = []; matas(k).forEach((c) => [c.h, c.a].forEach((t) => { if (t && ts.indexOf(t) < 0) ts.push(t); }));
      const camp = R.confronto(k + 'F1').vencedor;
      return base(S, camp ? nome(camp) + ' campeão' : 'Meu mata-mata', ts).then((b) => {
        const x = b.x, l = 74, y0 = 340, alt = 850;
        const no = (id, cx, cy) => {
          const c = R.confronto(id);
          [[c.h, -1], [c.a, 1]].forEach(([t, d], i) => {
            const y = cy + (d < 0 ? -l - 5 : 5), sai = c.vencedor && c.vencedor !== t;
            placa(b, t, cx - l / 2, y, l, sai);
            if (c.agregado) {
              x.textAlign = 'center'; x.fillStyle = '#0b1640'; x.fillRect(cx + l / 2 - 20, y + l - 26, 30, 30);
              x.fillStyle = sai ? 'rgba(244,246,251,.7)' : S.COR.giz; x.font = '900 22px "Archivo Largo"'; x.fillText(String(c.agregado[i]), cx + l / 2 - 5, y + l - 4);
            }
          });
        };
        const linha = (x1, y1, x2, y2) => { const m = (x1 + x2) / 2; x.strokeStyle = 'rgba(255,255,255,.28)'; x.lineWidth = 3; x.beginPath(); x.moveTo(x1, y1); x.lineTo(m, y1); x.lineTo(m, y2); x.lineTo(x2, y2); x.stroke(); };
        const col = [64 + l / 2, 214 + l / 2, 350 + l / 2];
        [[[1, 8, 4, 5], [1, 4], 1, 1], [[2, 7, 3, 6], [2, 3], 2, -1]].forEach(([o, q, s, d]) => {
          const X = (n) => (d > 0 ? col[n] : W - col[n]), Yo = (i) => y0 + alt * (i + 0.5) / 4, Yq = (i) => y0 + alt * (i + 0.5) / 2, Ys = y0 + alt / 2;
          o.forEach((n, i) => linha(X(0) + d * l / 2, Yo(i), X(1) - d * l / 2, Yq(i >> 1)));
          q.forEach((n, i) => linha(X(1) + d * l / 2, Yq(i), X(2) - d * l / 2, Ys));
          o.forEach((n, i) => no(k + 'O' + n, X(0), Yo(i)));
          q.forEach((n, i) => no(k + 'Q' + n, X(1), Yq(i)));
          no(k + 'S' + s, X(2), Ys);
        });
        const f = R.confronto(k + 'F1'), cx = W / 2, cy = y0 + 130;
        x.textAlign = 'center'; x.fillStyle = 'rgba(244,246,251,.75)'; x.font = '700 26px Archivo'; x.fillText(f.penaltis ? 'Final, nos pênaltis' : 'Final', cx, cy - 78);
        [[f.h, -1, 0], [f.a, 1, 1]].forEach(([t, d, i]) => { placa(b, t, cx + (d < 0 ? -104 : 16), cy - 50, 88, f.vencedor && f.vencedor !== t); if (f.agregado) { x.fillStyle = f.vencedor === t ? S.COR.giz : 'rgba(244,246,251,.7)'; x.textAlign = 'center'; x.font = '900 34px "Archivo Largo"'; x.fillText(String(f.agregado[i]), cx + d * 60, cy + 80); } });
        if (camp) { placa(b, camp, cx - 85, y0 + alt - 260, 170); x.fillStyle = S.COR.giz; x.textAlign = 'center'; x.font = '900 34px "Archivo Largo"'; S.textoCabe(x, nome(camp), cx, y0 + alt - 40, 330, '900', 34); }
        return b.c;
      });
    },
  };

  // ================================================================== aba
  T.aba('copa', {
    titulo: 'Libertadores 2027: simulador e sorteio dos grupos',
    descricao: 'Simule a prévia, sorteie os grupos e jogue a Libertadores e a Sul-Americana 2027 até a final.',
    render(view, parts, ctx) {
      const k = parts[0] === ROTA.S ? 'S' : 'L';
      return Promise.all([T.script('shared/simulador-core.js').then(() => T.script('shared/copas-core.js')), st.D ? null : fetch('dados/copas-2027.json').then((r) => r.json())]).then(([, d]) => {
        if (d) st.D = K().preparar(d);
        const g = loadJson(CHAVE, null), D = st.D;
        st.E = K().vazio(); st.meu = (g && D.times[g.meu] && g.meu) || ''; st.alheio = false; st.parcial = {}; st.revelando = null;
        if (g && g.E && g.E.p && g.E.g) {        // o que está guardado passa pelo mesmo filtro do link: o que não encaixa sai
          const lido = K().decodificar(D, K().codificar(D, Object.assign(K().vazio(), g.E)));
          if (lido) { st.E = lido; Object.keys(g.E.sim || {}).forEach((ch) => { if (lido.p[ch] || lido.pen[ch]) lido.sim[ch] = 1; }); }
        }
        if (ctx && ctx.c) { const e = K().decodificar(D, ctx.c); if (e) { st.E = e; st.alheio = true; } else aviso('Esse link está incompleto'); }
        st.copa = k; st.view = view;
        resolver();
        const s = situacao(k);
        if (ctx && ctx.c) st.aba[k] = s.oitavas ? 'mata' : s.grupos ? 'grupos' : 'previa';
        if (ctx && /^(previa|grupos|mata)$/.test(ctx.aba || '')) st.aba[k] = ctx.aba;
        if (!Object.keys(st.abertos).length) abrirGrupos('A');
        document.title = copaDoc(k).nome + ': simulador e sorteio dos grupos · Tapa na Gaveta';
        montar();
        view.onclick = (e) => {
          if (st.revelando && st.revelando.acelerar && e.target.closest('.cp-grupos')) { st.revelando.acelerar(); return; }
          const aba = e.target.closest('[data-aba]');
          if (aba) { pararRevela(); st.aba[st.copa] = aba.dataset.aba; redesenhar(); return; }
          const b = e.target.closest('button[data-a]');
          if (b && ACOES[b.dataset.a]) ACOES[b.dataset.a](b);
        };
        view.oninput = (e) => { if (e.target.matches('input.gol')) digitou(e.target); };
        view.onfocusin = (e) => { if (e.target.matches('input.gol')) e.target.select(); };
        view.addEventListener('focusin', view.onfocusin);
        view.onchange = (e) => {
          if (!e.target.matches('select[data-a="meu"]')) return;
          st.meu = e.target.value; salvar(); montar();
          const alvo = st.meu && Array.from(view.querySelectorAll('#cp-painel .meu')).find((x) => x.offsetParent);
          if (alvo) alvo.scrollIntoView({ block: 'center', behavior: parado() ? 'auto' : 'smooth' });
        };
        window.TNG_COPA = st;                             // para testes e capturas
        const foco = view.onfocusin;
        return () => { pararRevela(); clearTimeout(tChance); view.removeEventListener('focusin', foco); view.onclick = view.oninput = view.onchange = view.onfocusin = null; st.view = null; };
      });
    },
  });
})();
