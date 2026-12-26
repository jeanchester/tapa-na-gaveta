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

  return { preparar, grupos, zona, chances, daEspn, clubeDaEspn, normal };
});
