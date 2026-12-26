/* Estaduais 2027: monta cada torneio no formato do núcleo do simulador e calcula a classificação por
   grupo e as chances. Puro (navegador e Node). Testes: node tools/testar-estaduais.js */
(function (raiz, fabrica) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = fabrica(require('./simulador-core.js'));
  else raiz.TNGEstaduais = fabrica(raiz.TNGCore);
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';
  const REGRAS = { pontos: { vitoria: 3, empate: 1, derrota: 0 }, zonas: [{ id: 'lib', de: 1, ate: 8 }],
    desempate: ['pontos', 'vitorias', 'saldo', 'gols_pro', 'confronto_direto', 'sorteio'],
    // antes da bola rolar só há a força de partida; o peso é o mesmo cuidado da Série A 2027
    modelo: { wElo: 0.2 } };

  // reais: { 'casa-fora': { g: [2, 1], data } } (ESPN)
  function preparar(t, reais) {
    const times = Object.keys(t.clubes).map((s) => ({ id: s, nome: t.clubes[s].nome, abrev: t.clubes[s].sigla, escudo: null, elo: t.clubes[s].forca }));
    const jogos = t.jogos.map(([rodada, data, h, a], k) => {
      const r = (reais || {})[h + '-' + a] || {};
      const d = r.data || (data ? data + 'T18:00:00Z' : '2027-02-28T18:00:00Z');
      return { id: String(k), data: d, rodada, mandante: h, visitante: a, status: r.g ? 'STATUS_FULL_TIME' : 'STATUS_SCHEDULED',
        gols_mandante: r.g ? r.g[0] : null, gols_visitante: r.g ? r.g[1] : null, semData: !data && !r.data };
    });
    const L = C.preparar({ times, jogos }, REGRAS);
    L.M = C.modelo(L);
    return L;
  }

  // classificação de cada grupo, na ordem do regulamento
  function grupos(t, L, placares, sorteio) {
    const tab = C.tabela(L, placares, sorteio);
    return t.grupos.map((g) => ({ nome: g.nome, linhas: tab.filter((x) => g.times.indexOf(L.times[x.i].id) >= 0)
      .map((x, k) => Object.assign({}, x, { pos: k + 1, slug: L.times[x.i].id })) }));
  }

  const zona = (t, pos) => { const f = t.faixas.find((q) => pos >= q.de && pos <= q.ate); return f || null; };

  // chances de cada clube em cada faixa e de fechar em 1º do grupo
  function chances(t, L, placares, N, seed) {
    const r = C.rng(seed || 2027), livres = L.jogos.filter((j) => !j.feito && !C.placarDe(j, placares));
    const probs = livres.map((j) => L.M.prob(j.h, j.a)), out = {};
    L.times.forEach((x) => { out[x.id] = { primeiro: 0 }; t.faixas.forEach((f) => { out[x.id][f.id] = 0; }); });
    const sorteio = new Float64Array(L.n), sim = Object.assign({}, placares);
    for (let it = 0; it < N; it++) {
      for (let g = 0; g < livres.length; g++) sim[livres[g].chave] = C.amostrar(probs[g], r);
      for (let i = 0; i < L.n; i++) sorteio[i] = r();
      grupos(t, L, sim, sorteio).forEach((g) => g.linhas.forEach((x) => {
        const o = out[x.slug], f = zona(t, x.pos);
        if (x.pos === 1) o.primeiro += 1 / N;
        if (f) o[f.id] += 1 / N;
      }));
    }
    return out;
  }

  const normal = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  // nome da ESPN → clube do torneio
  function clubeDaEspn(t, nome) {
    const n = normal(nome);
    return Object.keys(t.clubes).find((s) => normal(t.clubes[s].nome) === n || (t.clubes[s].espn || []).indexOf(n) >= 0) || null;
  }
  // eventos do scoreboard → { 'casa-fora': { g, data } }. Só a fase de grupos: o par não se repete nela,
  // e jogo depois do fim dela (mata-mata) fica de fora.
  function daEspn(t, eventos) {
    const pares = {}, out = {};
    t.jogos.forEach((j) => { pares[j[2] + '-' + j[3]] = 1; });
    (eventos || []).forEach((ev) => {
      const c = ev.competitions && ev.competitions[0];
      if (!c || String(ev.date) > (t.fim || '2027-02-20')) return;
      const casa = c.competitors.find((x) => x.homeAway === 'home'), fora = c.competitors.find((x) => x.homeAway === 'away');
      const h = casa && clubeDaEspn(t, casa.team.displayName), a = fora && clubeDaEspn(t, fora.team.displayName);
      if (!h || !a || !pares[h + '-' + a]) return;
      const fim = c.status.type.name === 'STATUS_FULL_TIME';
      out[h + '-' + a] = { data: ev.date, g: fim ? [+casa.score, +fora.score] : null };
    });
    return out;
  }

  // ------------------------------------------------------------------ mata-mata
  // Formato de cada estadual em 2027. Em todo confronto, `a` é quem decide em casa (melhor campanha).
  // O torcedor toca em quem passa: não há placar aqui, então a "campanha geral" usada para recruzar
  // as semifinais é a da primeira fase. A final do Paulistão em ida e volta é uma aposta nossa até a FPF confirmar.
  const MATA = {
    paulista: { quartas: 1, semi: 1, final: 2, cruzaQuartas: 'geral', cruzaSemi: 'geral', aviso: 'Final em ida e volta, com a volta na casa de quem fez a melhor campanha. A FPF ainda não tinha confirmado esse formato.' },
    carioca: { quartas: 1, semi: 2, final: 1, cruzaQuartas: 'grupo', cruzaSemi: 'grupo', neutro: true, aviso: 'Final em jogo único no Maracanã.' },
    mineiro: { quartas: 2, semi: 2, final: 2, cruzaQuartas: 'grupo', cruzaSemi: 'grupo', aviso: 'Todo o mata-mata é em ida e volta.' },
    gaucho: { quartas: 1, semi: 2, final: 2, cruzaQuartas: 'grupo', cruzaSemi: 'geral', aviso: 'Quartas em jogo único; semifinais e final em ida e volta.' }
  };
  const FASES = { quartas: 'Quartas de final', semi: 'Semifinais', final: 'Final' };

  // um confronto; a escolha só vale se o clube escolhido ainda está nele
  function confronto(fase, a, b, escolhas, jogos) {
    const id = fase + ':' + [a, b].sort().join('-'), v = escolhas[id];
    return { id, a, b, jogos, venc: v === a || v === b ? v : null };
  }

  // classificacao: saída de grupos() com a primeira fase completa. escolhas: { idDoConfronto: slug }
  function mata(t, L, placares, escolhas) {
    const F = MATA[t.id], gs = grupos(t, L, placares), geral = C.tabela(L, placares).map((x) => L.times[x.i].id);
    const melhor = (x, y) => geral.indexOf(x) - geral.indexOf(y);
    const jogo = (fase, x, y) => { const [a, b] = [x, y].sort(melhor); return confronto(fase, a, b, escolhas, F[fase]); };
    const vivos = (lista) => (lista.every((c) => c.venc) ? lista.map((c) => c.venc) : null);
    let quartas, semi = null, final = null;
    if (F.cruzaQuartas === 'geral') quartas = [0, 3, 1, 2].map((k) => jogo('quartas', geral[k], geral[7 - k]));
    else quartas = [].concat(...gs.map((g) => [[0, 3], [1, 2]].map(([x, y]) => jogo('quartas', g.linhas[x].slug, g.linhas[y].slug))));
    if (F.cruzaSemi === 'geral') {
      const w = vivos(quartas);
      if (w) { w.sort(melhor); semi = [jogo('semi', w[0], w[3]), jogo('semi', w[1], w[2])]; }
    } else {
      // cada grupo resolve o seu finalista; o outro grupo pode ainda estar aberto
      semi = [0, 2].map((k) => { const w = vivos(quartas.slice(k, k + 2)); return w ? jogo('semi', w[0], w[1]) : null; }).filter(Boolean);
    }
    if (semi && semi.length === 2) { const w = vivos(semi); if (w) final = [jogo('final', w[0], w[1])]; }
    const fases = [['quartas', quartas, 4], ['semi', semi, 2], ['final', final, 1]]
      .map(([id, js, n]) => ({ id, nome: FASES[id], jogos: js || [], total: n, idaVolta: F[id] === 2 }));
    return { fases, campeao: final && final[0].venc, aviso: F.aviso, neutro: !!F.neutro };
  }

  // chance de `a` passar; casa: os índices de a e b no torneio
  function chancePassa(L, a, b, jogos, neutro) {
    const i = L.times.findIndex((x) => x.id === a), k = L.times.findIndex((x) => x.id === b);
    if (jogos === 1) {
      const p = L.M.prob(i, k), q = L.M.prob(k, i);
      return neutro ? (p.ph + p.pd / 2 + q.pa + q.pd / 2) / 2 : p.ph + p.pd / 2;
    }
    const r = C.rng(27), ida = L.M.prob(k, i), volta = L.M.prob(i, k);
    let v = 0;
    for (let n = 0; n < 4000; n++) {
      const x = C.amostrar(ida, r), y = C.amostrar(volta, r), d = x[1] + y[0] - x[0] - y[1];
      v += d > 0 ? 1 : d === 0 ? 0.5 : 0;
    }
    return v / 4000;
  }

  // Copinha: os grupos cruzam dois a dois (1-2, 3-4…) e a chave segue a ordem. classificados: { n: [i, j] }
  const COPINHA_FASES = [['f2', '2ª fase', 32], ['f3', '3ª fase', 16], ['oit', 'Oitavas', 8], ['qua', 'Quartas', 4], ['semi', 'Semifinais', 2], ['final', 'Final', 1]];
  function copinha(grupos32, classificados, escolhas) {
    const time = (g, k) => { const e = classificados[g.n]; return e && e.length === 2 ? g.n + ':' + e[k] : null; };
    let atual = [];
    for (let p = 0; p < 32; p += 2) {
      const x = grupos32[p], y = grupos32[p + 1];
      atual.push([time(x, 0), time(y, 1)], [time(y, 0), time(x, 1)]);
    }
    const fases = COPINHA_FASES.map(([id, nome, total]) => {
      const jogos = atual.map(([a, b], k) => (a && b ? Object.assign(confronto(id, a, b, escolhas, 1), { k }) : { k, a, b, venc: null, jogos: 1 }));
      atual = [];
      for (let k = 0; k + 1 < jogos.length; k += 2) atual.push([jogos[k].venc, jogos[k + 1].venc]);
      return { id, nome, total, jogos };
    });
    return { fases, campeao: fases[5].jogos[0].venc };
  }

  return { preparar, grupos, zona, chances, daEspn, clubeDaEspn, normal, mata, chancePassa, copinha };
});
