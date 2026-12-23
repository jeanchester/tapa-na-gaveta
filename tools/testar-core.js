// Testes do núcleo do simulador: node tools/testar-core.js
const fs = require('fs');
const path = require('path');
const C = require('../shared/simulador-core.js');

const raiz = path.resolve(__dirname, '..');
// Os testes que conferem números de um momento da temporada (quem enfrenta quem, chances, links e
// cenários antigos) rodam sobre um retrato congelado em tools/retratos/ (o de 18/11/2026, o último em
// que todos passaram). Os de dados/ mudam duas vezes por dia com o robô; para eles há o grupo
// "dados atuais", no fim, que só confere o que vale em qualquer retrato. Assim a publicação não trava porque uma rodada aconteceu.
const retrato = (arq) => JSON.parse(fs.readFileSync(path.join(__dirname, 'retratos', arq), 'utf8'));
const atual = (arq) => JSON.parse(fs.readFileSync(path.join(raiz, 'dados', arq), 'utf8'));
const liga = retrato('brasileirao-2026.json');
const regras = JSON.parse(fs.readFileSync(path.join(raiz, 'shared/regras-brasileirao-2026.json'), 'utf8'));

let falhas = 0, total = 0;
function ok(cond, msg) { total++; if (!cond) { falhas++; console.log('  FALHOU: ' + msg); } }
function perto(a, b, tol, msg) { ok(Math.abs(a - b) <= tol, msg + ` (${a} ≈ ${b})`); }
function grupo(nome, fn) { console.log(nome); fn(); }

const L = C.preparar(liga, regras);

grupo('classificação bate com a da ESPN', () => {
  const tab = C.tabela(L, {});
  const porId = {}; tab.forEach((x) => { porId[L.times[x.i].id] = x; });
  liga.classificacao.forEach((c) => {
    const x = porId[c.time], nome = L.times[x.i].nome;
    ok(x.pts === c.pts && x.j === c.j && x.v === c.v && x.e === c.e && x.d === c.d && x.gp === c.gp && x.gc === c.gc, nome + ': números');
    ok(x.pos === c.pos, `${nome}: posição ${x.pos} (ESPN ${c.pos})`);
  });
});

grupo('rodadas deduzidas', () => {
  const rest = L.jogos.filter((j) => !j.feito);
  // vale para qualquer retrato: o robô atualiza os dados duas vezes por dia
  const aJogar = liga.jogos.filter((j) => !(/FULL_TIME|FINAL/.test(j.status) && j.gols_mandante != null && j.gols_visitante != null)).length;
  ok(rest.length === aJogar, aJogar + ' jogos restantes, como no retrato');
  ok(L.rodadasConfiaveis, 'nenhum time duas vezes na mesma rodada');
  const porR = {};
  rest.forEach((j) => { const k = j.atrasado ? 'atr' : j.rodada; porR[k] = (porR[k] || 0) + 1; });
  ok(Object.keys(porR).every((k) => k === 'atr' || porR[k] <= L.n / 2), 'nenhuma rodada com mais de ' + L.n / 2 + ' jogos: ' + JSON.stringify(porR));
  ok((porR.atr || 0) < L.n / 2, 'nenhuma rodada inteira marcada como atrasada: ' + JSON.stringify(porR));
  // retrato de 07/11 (34 rodadas para quase todos, Chapecoense x Vasco adiado) e meio de rodada
  // (dois times já jogaram a 35ª): só o adiado é atrasado
  // (cada jogo feito é do time contra ele mesmo e conta em dobro: só a ordem entre os times importa)
  const fx = (feitosPorTime, jogos) => { const M = { n: feitosPorTime.length, jogos: [] };
    feitosPorTime.forEach((f, i) => { for (let k = 0; k < f; k++) M.jogos.push({ feito: true, h: i, a: i }); });
    jogos.forEach(([h, a]) => M.jogos.push({ feito: false, h, a })); C.deduzirRodadas(M); return M.jogos.filter((j) => !j.feito); };
  const base = new Array(20).fill(34); base[0] = base[1] = 33;
  let r = fx(base, [[0, 1], [2, 3], [4, 5]]);
  ok(r[0].atrasado && !r[1].atrasado && !r[2].atrasado, 'retrato de 07/11: só o adiado é atrasado');
  const meio = base.slice(); meio[18] = meio[19] = 35;
  r = fx(meio, [[0, 1], [2, 3], [4, 5]]);
  ok(r[0].atrasado && !r[1].atrasado && !r[2].atrasado, 'meio de rodada: o resto da rodada não vira atrasado');
  // fim de semana quase completo (16 times com 15 jogos, quatro com 14): o jogo de segunda é da
  // rodada 15; o outro, marcado para três semanas depois, é atrasado
  const M = { n: 20, jogos: [] };
  for (let rod = 1; rod <= 15; rod++) {
    for (let h = rod < 15 ? 0 : 4; h < 20; h += 2) M.jogos.push({ feito: true, h, a: h + 1, data: '2026-12-13T19:45Z' });
  }
  [[0, 1, '2026-12-14T17:30Z'], [2, 3, '2027-01-06T17:30Z'], [4, 5, '2026-12-18T17:30Z']].forEach(([h, a, data]) => M.jogos.push({ feito: false, h, a, data }));
  C.deduzirRodadas(M);
  r = M.jogos.filter((j) => !j.feito);
  ok(!r[0].atrasado && r[0].rodada === 15, 'jogo de segunda da rodada em andamento não é atrasado');
  ok(r[1].atrasado, 'jogo da mesma rodada remarcado para semanas depois é atrasado');
  ok(!r[2].atrasado && r[2].rodada === 16, 'a rodada seguinte segue como rodada seguinte');
});

// mini liga para os critérios de desempate
function mini(jogos, extra) {
  const times = ['A', 'B', 'C', 'D'].map((n) => ({ id: n, nome: n, escudo: n.toLowerCase() }));
  const js = jogos.map((j, k) => ({ id: String(k), data: '2026-01-' + String(10 + k).padStart(2, '0') + 'T20:00Z', status: j[2] == null ? 'STATUS_SCHEDULED' : 'STATUS_FULL_TIME', mandante: j[0], visitante: j[1], gols_mandante: j[2], gols_visitante: j[3] }));
  return C.preparar(Object.assign({ times, jogos: js }, extra || {}), regras);
}
const ordem = (M, plac) => C.tabela(M, plac || {}).map((x) => M.times[x.i].nome).join('');

grupo('critérios de desempate', () => {
  // A e B com 4 pontos; A tem mais vitórias? A: V,D,E...  montamos casos isolados
  let M = mini([['A', 'C', 1, 0], ['B', 'D', 0, 0], ['B', 'C', 0, 0], ['A', 'D', 0, 1], ['B', 'D', 0, 0], ['B', 'C', 1, 1]]);
  // A: 3 pts (1V); B: 4 pts. Só pontos.
  ok(ordem(M).indexOf('B') < ordem(M).indexOf('A'), 'pontos: B (4) à frente de A (3)');
  // vitórias: A 1V+1E+... = 4 pts com 1 vitória; B 4 empates = 4 pts, 0 vitória
  M = mini([['A', 'C', 1, 0], ['A', 'D', 1, 1], ['B', 'C', 0, 0], ['B', 'D', 0, 0], ['B', 'C', 2, 2], ['B', 'D', 3, 3], ['A', 'C', 0, 1]]);
  ok(ordem(M).indexOf('A') < ordem(M).indexOf('B'), 'vitórias: A (1V, 4 pts) à frente de B (0V, 4 pts): ' + ordem(M));
  // saldo: A e B 3 pts, 1V cada; A ganhou de 3x0, B de 1x0
  M = mini([['A', 'C', 3, 0], ['B', 'D', 1, 0]]);
  ok(ordem(M).startsWith('AB'), 'saldo: A (+3) à frente de B (+1): ' + ordem(M));
  // gols pró: A 3x1 (+2), B 2x0 (+2)
  M = mini([['A', 'C', 3, 1], ['B', 'D', 2, 0]]);
  ok(ordem(M).startsWith('AB'), 'gols pró: A (3) à frente de B (2): ' + ordem(M));
  // confronto direto entre dois: A e B iguais em tudo, B venceu o confronto
  M = mini([['A', 'B', 0, 1], ['A', 'C', 1, 0], ['B', 'D', 0, 1], ['C', 'D', 0, 0]]);
  const t = C.tabela(M, {});
  const nomes = t.map((x) => M.times[x.i].nome).join('');
  ok(nomes.indexOf('B') < nomes.indexOf('A'), 'confronto direto: B venceu A e fica à frente: ' + nomes + ' ' + t.map((x) => x.pts + '/' + x.v + '/' + x.sg + '/' + x.gp).join(' '));
  // três empatados em tudo: confronto direto não vale, cai no sorteio
  M = mini([['A', 'B', 1, 0], ['B', 'C', 1, 0], ['C', 'A', 1, 0]]);
  const t3 = C.tabela(M, {});
  ok(t3.slice(0, 3).every((x) => x.criterio === 'sorteio'), 'três empatados: critério vira sorteio');
  const s1 = C.tabela(M, {}, [2, 1, 0, 3]).map((x) => M.times[x.i].nome).join('');
  ok(s1.startsWith('CBA'), 'sorteio respeita as chaves: ' + s1);
});

grupo('placares do usuário entram na tabela', () => {
  const j = L.jogos.find((x) => !x.feito);
  const antes = C.tabela(L, {}).find((x) => x.i === j.h).pts;
  const depois = C.tabela(L, { [j.chave]: [2, 0] }).find((x) => x.i === j.h).pts;
  ok(depois === antes + 3, 'vitória do mandante soma 3 pontos');
});

grupo('modelo de probabilidade', () => {
  const M = C.modelo(L, {});
  let somaH = 0, somaA = 0, k = 0;
  L.jogos.filter((x) => !x.feito).forEach((j) => {
    const p = M.prob(j.h, j.a);
    perto(p.ph + p.pd + p.pa, 1, 1e-9, 'probabilidades somam 1');
    ok(p.tipico.h[0] > p.tipico.h[1] && p.tipico.d[0] === p.tipico.d[1] && p.tipico.a[0] < p.tipico.a[1], 'placar típico coerente com o resultado');
    somaH += p.ph; somaA += p.pa; k++;
  });
  ok(somaH / k > somaA / k, 'mando de campo: vitória do mandante mais provável em média');
  const pr = M.prob(0, 1), r = C.rng(7);
  let g = 0; const N = 20000;
  for (let i = 0; i < N; i++) g += C.amostrar(pr, r)[0];
  perto(g / N, pr.lh, 0.05, 'média de gols sorteados ≈ gols esperados');
});

grupo('Monte Carlo', () => {
  const M = C.modelo(L, {});
  const mc = C.monteCarlo(L, {}, M, 2000, 1);
  ok(mc.N === 2000, '2000 temporadas');
  mc.pos.forEach((c) => ok(c.reduce((a, b) => a + b, 0) === 2000, 'cada time termina numa posição em toda simulação'));
  const ch = C.chances(L, mc);
  perto(ch.reduce((a, x) => a + x.titulo, 0), 1, 1e-9, 'um campeão por temporada');
  perto(ch.reduce((a, x) => a + x.rb, 0), 4, 1e-9, 'quatro rebaixados por temporada');
  const fla = ch.find((x) => L.times[x.i].slug === 'flamengo'), cha = ch.find((x) => L.times[x.i].slug === 'chapecoense');
  ok(fla.titulo > 0.5, 'Flamengo favorito ao título: ' + (fla.titulo * 100).toFixed(1) + '%');
  ok(cha.rb > 0.99, 'Chapecoense praticamente rebaixada: ' + (cha.rb * 100).toFixed(1) + '%');
  // com todos os jogos fixados, o resultado é sempre o mesmo
  const tudo = C.simularRestantes(L, {}, M, C.rng(3));
  const mc2 = C.monteCarlo(L, tudo, M, 50, 2);
  const tab = C.tabela(L, tudo);
  ok(mc2.pos[tab[0].i][0] === 50 || tab[0].criterio === 'sorteio', 'tudo fixado: o campeão é sempre o mesmo');
  // a mesma semente dá o mesmo resultado
  const a = C.monteCarlo(L, {}, M, 300, 99), b = C.monteCarlo(L, {}, M, 300, 99);
  ok(a.pos.every((c, i) => c.every((v, p) => v === b.pos[i][p])), 'mesma semente, mesmo resultado');
});

grupo('cenário no link', () => {
  const M = C.modelo(L, {});
  const plac = C.simularRestantes(L, {}, M, C.rng(5));
  const cod = C.codificar(L, plac);
  ok(cod.length <= 130, 'link curto: ' + cod.length + ' caracteres');
  const volta = C.decodificar(L, cod);
  ok(Object.keys(plac).every((k) => volta[k] && volta[k][0] === plac[k][0] && volta[k][1] === plac[k][1]), 'ida e volta sem perda');
  const parcial = { [L.jogos.find((j) => !j.feito).chave]: [3, 2] };
  ok(JSON.stringify(C.decodificar(L, C.codificar(L, parcial))) === JSON.stringify(parcial), 'cenário com um jogo só');
  ok(C.decodificar(L, '!!lixo') === null && C.decodificar(L, '') === null, 'link quebrado não quebra o site');
});

grupo('o que o meu time precisa', () => {
  const t = (slug) => L.times.find((x) => x.slug === slug).i;
  const obj = C.objetivos(regras);
  const titulo = obj.find((o) => o.id === 'titulo'), escapar = obj.find((o) => o.id === 'escapar');
  ok(C.situacao(L, {}, t('chapecoense'), titulo) === 'impossivel', 'Chapecoense não pode mais ser campeã');
  ok(C.situacao(L, {}, t('flamengo'), escapar) === 'garantido', 'Flamengo já escapou do rebaixamento');
  ok(C.situacao(L, {}, t('flamengo'), titulo) === 'aberto', 'título do Flamengo ainda aberto');
  // título: só jogos de Flamengo e Palmeiras importam (7 jogos: o confronto é um só)
  const rel = C.jogosRelevantes(L, {}, t('flamengo')).filter((j) => [j.h, j.a].some((i) => L.times[i].slug === 'flamengo' || L.times[i].slug === 'palmeiras'));
  ok(rel.length === 7, 'Flamengo x Palmeiras: 7 jogos decidem o título: ' + rel.length);
  const en = C.enumerar(L, {}, t('flamengo'), titulo, rel);
  ok(en.total === 2187, '3^7 combinações');
  const arv = C.resumir(L, t('flamengo'), en, 3);
  ok(arv.tipo === 'jogo', 'há condições a descrever');
  // fixando 4 vitórias do Flamengo, ele é campeão
  const plac = {};
  L.jogos.filter((j) => !j.feito && (L.times[j.h].slug === 'flamengo' || L.times[j.a].slug === 'flamengo')).forEach((j) => { plac[j.chave] = L.times[j.h].slug === 'flamengo' ? [2, 0] : [0, 2]; });
  ok(C.situacao(L, plac, t('flamengo'), titulo) === 'garantido', 'vencendo os 4 jogos, o Flamengo é campeão');
  const pp = C.porPontos(en);
  ok(pp.max === 12 && pp.garante != null && pp.garante <= 12, 'há uma pontuação que garante o título: ' + JSON.stringify(pp));
  const suf = C.condicoes(L, t('flamengo'), en, 1, 3, 4);
  ok(suf.length > 0 && suf.every((c) => c.length <= 3), 'condições suficientes curtas: ' + suf.length);
  // cada condição suficiente garante mesmo o título: fixa os jogos dela e confere que nenhum cenário falha
  suf.forEach((cond) => {
    const falha = Array.from(en.resultados).some((r, c) => r !== 1 && cond.every((l) => l.conj.indexOf(Math.floor(c / Math.pow(3, en.relevantes.indexOf(l.jogo))) % 3) >= 0));
    ok(!falha, 'condição suficiente sem contraexemplo');
  });
});

grupo('dados da ESPN: conversão e mescla', () => {
  const E = require('../shared/espn.js');
  const ev = (id, st, h, a, gh, ga, data) => ({ id, date: data || '2026-11-14T21:30Z', competitions: [{ timeValid: true, status: { type: { name: st } }, competitors: [{ homeAway: 'home', team: { id: h }, score: String(gh) }, { homeAway: 'away', team: { id: a }, score: String(ga) }] }] });
  const rest = liga.jogos.filter((j) => j.status !== 'STATUS_FULL_TIME');
  const j1 = rest[0], j2 = rest[1];
  const novos = E.converter({ events: [
    ev('999', 'STATUS_FULL_TIME', j1.mandante, j1.visitante, 3, 1),         // jogo terminou
    ev('998', 'STATUS_POSTPONED', j2.mandante, j2.visitante, 0, 0),         // adiado: não apaga o marcado
    ev('997', 'STATUS_FULL_TIME', '1', '2', 1, 0),                          // times fora da liga
    { id: 'x' },                                                            // evento quebrado
  ] });
  ok(novos.length === 3, 'converter ignora evento quebrado');
  const m = E.mesclar(liga, novos);
  const a1 = m.jogos.find((j) => j.mandante === j1.mandante && j.visitante === j1.visitante);
  ok(a1.status === 'STATUS_FULL_TIME' && a1.gols_mandante === 3, 'jogo terminado entra com o placar');
  const a2 = m.jogos.find((j) => j.mandante === j2.mandante && j.visitante === j2.visitante);
  ok(a2.status === 'STATUS_SCHEDULED', 'adiado não substitui o jogo marcado');
  ok(m.jogos.length === 380, 'continua com 380 jogos');
  ok(JSON.stringify(E.mesesAbertos(liga)) === '["202611","202612"]', 'meses abertos: nov e dez');
  const L2 = C.preparar(m, regras);
  ok(L2.jogos.filter((j) => !j.feito).length === L.jogos.filter((j) => !j.feito).length - 1, 'um jogo a menos para simular');
});

grupo('dados das versões antigas (arquivo único)', () => {
  const chave = (h, a) => { const j = L.jogos.find((x) => !x.feito && L.times[x.h].abrev === h && L.times[x.a].abrev === a); return j && j.chave; };
  ok(chave('FLA', 'CAP') === 'flamengo-athletico', 'FLA-CAP vira flamengo-athletico');
  // v4: chaves por siglas; jogo já disputado, sigla desconhecida e lixo ficam de fora; gols até 15
  // (CHA-VAS já foi disputado: entra como "jogo encerrado" e fica de fora; o clamp de 15 gols usa um jogo ainda em aberto)
  const aberto = L.jogos.find((x) => !x.feito && x.chave !== 'flamengo-athletico');
  const sA = L.times[aberto.h].abrev + '-' + L.times[aberto.a].abrev;
  const v4 = C.placaresAntigos(L, { 'FLA-CAP': [2, 1], 'CHA-VAS': [1, 0], [sA]: [20, 0], 'FLA-GRE': [1, 0], 'XXX-FLA': [1, 1], 'PAL-FLA': ['a', 1], 'CRU-PAL': [0, 0, 1] }, { [sA]: true, 'CHA-VAS': true });
  ok(JSON.stringify(v4.p) === JSON.stringify({ 'flamengo-athletico': [2, 1], [aberto.chave]: [15, 0] }), 'v4: só jogos em aberto e placares válidos: ' + JSON.stringify(v4.p));
  ok(JSON.stringify(v4.sim) === JSON.stringify({ [aberto.chave]: 1 }), 'v4: sorteados continuam marcados');
  // v3: chave é o índice na lista fixa (0 = Vitória x Fluminense, já disputado; 6 = Flamengo x Athletico)
  ok(C.LEGADO_V3.length === 42 && C.LEGADO_V3[6] === 'FLA-CAP', 'lista da v3 com 42 jogos');
  const v3 = C.placaresAntigos(L, { 0: [1, 1], 6: [3, 0], 41: [2, 2] }, {});
  ok(JSON.stringify(v3.p) === JSON.stringify({ 'flamengo-athletico': [3, 0], 'vasco-vitoria': [2, 2] }), 'v3: índices viram chaves novas: ' + JSON.stringify(v3.p));
  // migração completa: o rascunho da v4 vale mais que o da v3; cenários das duas, sem repetir
  const mig = C.migrarAntigos(L, {
    agora: '2026-11-09T12:00:00Z',
    rascunhos: [{ picks: { 'FLA-CAP': [1, 0] }, auto: {}, prefs: { formaN: 3, ordem: 'cima', n: 50000, modoRev: 'manual' } }, { picks: { 6: [0, 3] } }],
    cenarios: [
      [{ nome: 'Fla tropeça', quando: Date.UTC(2026, 10, 9), picks: { 'FLA-CAP': [0, 1] } }, { nome: 'Fla tropeça', quando: Date.UTC(2026, 10, 9), picks: {} }],
      [{ nome: 'Velho', quando: Date.UTC(2026, 10, 6), picks: { 6: [2, 2] } }, null, { nome: 'sem placares' }],
    ],
  });
  ok(JSON.stringify(mig.placares.p) === JSON.stringify({ 'flamengo-athletico': [1, 0] }), 'rascunho da v4 tem prioridade');
  ok(JSON.stringify(mig.prefs) === JSON.stringify({ forma: 3, ordem: 'cima', N: 50000, revelacao: 'manual' }), 'preferências convertidas: ' + JSON.stringify(mig.prefs));
  ok(mig.cenarios.length === 2 && mig.cenarios[0].nome === 'Fla tropeça' && mig.cenarios[1].p['flamengo-athletico'][0] === 2, 'cenários da v4 e da v3, sem repetir: ' + mig.cenarios.map((c) => c.nome).join(', '));
  ok(mig.cenarios.every((c) => c.criado && c.temporada === L.temporada && c.migrado), 'cenários no formato novo');
  const vazio = C.migrarAntigos(L, { rascunhos: [null, 'lixo'], cenarios: [{}, 'x'] });
  ok(vazio.placares === null && vazio.prefs === null && vazio.cenarios.length === 0, 'nada salvo, nada migrado');
  // link da v4: mesmo formato de bytes, pares em ordem alfabética das siglas (codificador copiado da v4)
  const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const IDS_ALFA = L.times.map((x) => x.abrev).sort();
  const FIX = L.jogos.filter((j) => !j.feito).map((j) => ({ k: L.times[j.h].abrev + '-' + L.times[j.a].abrev, h: L.times[j.h].abrev, a: L.times[j.a].abrev, chave: j.chave }));
  function codificarV4(picks) {
    const n = IDS_ALFA.length, bits = new Uint8Array(Math.ceil(n * n / 8)), pares = [];
    for (const f of FIX) { const p = picks[f.k]; if (!p) continue; pares.push([IDS_ALFA.indexOf(f.h) * n + IDS_ALFA.indexOf(f.a), p]); }
    pares.sort((a, b) => a[0] - b[0]);
    const bytes = [1, ...bits]; for (const [i, p] of pares) { bytes[1 + (i >> 3)] |= 1 << (i & 7); bytes.push(Math.min(15, p[0]) * 16 + Math.min(15, p[1])); }
    let s = ''; for (let i = 0; i < bytes.length; i += 3) { const a = bytes[i], b = bytes[i + 1], c = bytes[i + 2]; s += B64[a >> 2] + B64[((a & 3) << 4) | ((b || 0) >> 4)]; if (i + 1 < bytes.length) s += B64[((b & 15) << 2) | ((c || 0) >> 6)]; if (i + 2 < bytes.length) s += B64[c & 63]; }
    return s;
  }
  const M = C.modelo(L, {});
  const novo = C.simularRestantes(L, {}, M, C.rng(9));
  const picksV4 = {}; FIX.forEach((f) => { picksV4[f.k] = novo[f.chave]; });
  const lido = C.decodificarAntigo(L, codificarV4(picksV4));
  ok(lido && Object.keys(novo).every((k) => lido[k] && lido[k][0] === novo[k][0] && lido[k][1] === novo[k][1]), 'link da v4 abre com os mesmos placares');
  ok(C.decodificarAntigo(L, '!!') === null, 'link antigo quebrado não quebra o site');
});

grupo('vagas: Copa do Brasil e campeões continentais', () => {
  const base = JSON.parse(fs.readFileSync(path.join(raiz, 'shared/regras-brasileirao-2026.json'), 'utf8'));
  const zonas = (camp, mover) => {
    const r = JSON.parse(JSON.stringify(base)); r.campeoes = camp || {};
    const L = C.preparar(liga, r); const tab = C.tabela(L, {}).slice();
    if (mover) { const i = L.times.findIndex((t) => t.abrev === mover[0]), k = tab.findIndex((x) => x.i === i); const x = tab.splice(k, 1)[0]; tab.splice(mover[1] - 1, 0, x); }
    const zs = C.zonasTab(L, tab); const m = {}; tab.forEach((x, k) => { m[L.times[x.i].abrev] = zs[k]; });
    return { zs, m, n: zs.filter((z) => z === 'lib' || z === 'pre').length };
  };
  ok(zonas().n === 7, 'Grêmio no Z4: 7 vagas (5 grupos + 2 pré)');
  ok(zonas(null, ['GRE', 10]).n === 7 && zonas(null, ['GRE', 10]).m.GRE === 'lib', 'Grêmio 10º: leva a vaga da Copa e a tabela fica com 6');
  const pal = zonas({ libertadores: 'PAL' });
  ok(pal.n === 8 && pal.m.BAH === 'lib', 'Palmeiras campeão da Libertadores: mais uma vaga na tabela');
  ok(zonas({ libertadores: 'PAL', sula: 'CAM' }).n === 9, 'G9: Palmeiras e Atlético-MG campeões, Grêmio rebaixado');
  const cam12 = zonas({ sula: 'CAM' }, ['CAM', 12]);
  ok(cam12.n === 8 && cam12.m.CAM === 'lib', 'Galo campeão da Sul-Americana fora da zona: entra, mas não abre vaga para os outros');
});

grupo('elencos: cruzamento com a ESPN', () => {
  const EL = require('../shared/elencos.js');
  ok(EL.parecenca('E. Pulgar', { n: 'Erick Pulgar', curto: 'E. Pulgar' }) === 3, 'nome abreviado igual ao curto da ESPN');
  ok(EL.parecenca('Matheuzinho', { n: 'Mateuzinho' }) > 0, 'grafia parecida casa');
  ok(EL.parecenca('Allan', { n: 'Vitor Roque' }) === 0, 'nomes diferentes não casam');
  const espn = { atualizado: '2026-11-12T00:00:00', times: { tst: [] } };
  const E = espn.times.tst;
  for (let k = 1; k <= 18; k++) E.push({ n: 'Titular ' + 'abcdefghijklmnopqr'[k - 1] + 'son', num: k, pos: k === 1 ? 'G' : k < 8 ? 'D' : k < 14 ? 'M' : 'A', jogos: 10 });
  E.push({ n: 'Goleiro Reserva', num: 12, pos: 'G', jogos: 0 }, { n: 'Terceiro Goleiro', num: 40, pos: 'G', jogos: 0 }, { n: 'Quarto Goleiro', num: 90, pos: 'G', jogos: 0 });
  E.push({ n: 'Menino Da Base', num: 88, pos: 'M', jogos: 0 }, { n: 'Contratado Novo', num: 20, pos: 'A', jogos: 2 });
  const dados = { atualizado: '2026-11-01', times: [{ id: 'c1', grupo: 'Série A', escudo: 'tst', jogadores: [
    ['Titular Ason', 'G', 1], ['Ex Jogador Que Saiu', 'M', 5], ['Menino Da Base', 'M', 88], ['Goleiro Reserva', 'G', 12]] }] };
  EL.cruzarEspn(dados, espn);
  const nomes = dados.times[0].jogadores.map((j) => j[0]);
  ok(nomes.indexOf('Ex Jogador Que Saiu') < 0, 'quem não está na ESPN sai');
  ok(nomes.indexOf('Menino Da Base') < 0, 'base sem jogos e camisa alta sai');
  ok(nomes.indexOf('Contratado Novo') >= 0, 'quem jogou e faltava entra');
  ok(nomes.indexOf('Goleiro Reserva') >= 0 && nomes.indexOf('Terceiro Goleiro') >= 0 && nomes.indexOf('Quarto Goleiro') < 0, 'fica com 3 goleiros');
  ok(dados.atualizado === espn.atualizado, 'data da reserva passa a ser a da ESPN');
  const curto = { times: [{ id: 'c2', grupo: 'Série A', escudo: 'tst', jogadores: [['X', 'M', 1]] }] };
  EL.cruzarEspn(curto, { times: { tst: E.slice(0, 10) } });
  ok(curto.times[0].jogadores.length === 1, 'elenco da ESPN incompleto: não mexe');
});

grupo('playoff da Série B: ida e volta, sem pênalti', () => {
  const ligaB = retrato('serie-b-2026.json');
  const regFim = JSON.parse(fs.readFileSync(path.join(raiz, 'shared/regras-serie-b-2026.json'), 'utf8'));
  // as contas de antes dos jogos usam as regras sem os placares reais que entraram depois
  const regB = JSON.parse(JSON.stringify(regFim));
  regB.playoff.resultados = {};
  const LB = C.preparar(ligaB, regB), MB = C.modelo(LB, C.PARAMS_PADRAO);
  const po = C.playoff(LB, regB, MB, {}, {});
  ok(po.length === 2, 'dois confrontos');
  const c0 = po[0], c1 = po[1];
  ok(LB.times[c0.melhor].slug === 'vilanova' && LB.times[c0.pior].slug === 'atleticogo', '3º Vila Nova x 6º Atlético-GO');
  ok(LB.times[c1.melhor].slug === 'fortaleza' && LB.times[c1.pior].slug === 'criciuma', '4º Fortaleza x 5º Criciúma');
  ok(c0.ida.h === c0.pior && c0.volta.h === c0.melhor, 'ida na casa do pior colocado, volta na do melhor');
  // números do vídeo de 15/11 (ferramentas/video/roteiros/2026-11-15-serie-b-playoffs.js)
  perto(c0.sobeMelhor, 0.583, 0.002, 'Vila Nova sobe');
  perto(c1.sobeMelhor, 0.664, 0.002, 'Fortaleza sobe');
  perto(c0.sobeMelhor + c0.sobePior, 1, 1e-9, 'as chances somam 100%');
  ok(c0.empateAgregado > 0.15 && c0.empateAgregado < 0.25, 'cerca de um em cada cinco termina empatado no agregado');
  ok(c0.doisMelhor > 0 && c0.doisMelhor < c0.venceAgregado, 'vencer os dois jogos é parte de vencer no agregado');
  // com placares: 1x0 para o Atlético na ida e 1x0 para o Vila na volta → agregado 1x1, sobe o Vila
  const pl = {}; pl[c0.ida.chave] = [1, 0]; pl[c0.volta.chave] = [1, 0];
  const d = C.playoff(LB, regB, MB, pl, {})[0];
  ok(d.decidido && d.sobeMelhor === 1 && d.agregado[0] === 1 && d.agregado[1] === 1, 'agregado empatado: sobe a melhor campanha');
  const so = {}; so[c0.ida.chave] = [2, 0];
  const e = C.playoff(LB, regB, MB, so, {})[0];
  ok(e.saldoIda === -2 && e.sobeMelhor > 0.1 && e.sobeMelhor < 0.3, 'perdeu a ida por 2: só sobe vencendo a volta por 2 ou mais');
  // resultado real (da ESPN ou das regras) vale mais que o palpite
  const r = {}; r[c0.ida.chave] = [0, 3];
  const f = C.playoff(LB, regB, MB, so, r)[0];
  ok(f.ida.feito && f.saldoIda === 3, 'placar real da ida substitui o palpite');
  // playoff encerrado: os placares reais ficam nas regras, para a reserva não mostrar jogo em aberto
  const fim = C.playoff(LB, regFim, MB, {}, {});
  ok(fim.every((c) => c.ida.feito && c.volta.feito && c.decidido), 'os quatro jogos do playoff têm placar real');
  ok(fim.map((c) => LB.times[c.sobeMelhor >= c.sobePior ? c.melhor : c.pior].slug).join() === 'vilanova,fortaleza', 'subiram Vila Nova e Fortaleza');
  ok(fim[0].agregado.join() === '3,1' && fim[1].agregado.join() === '2,1', 'agregados 3 a 1 e 2 a 1');
});

grupo('campeonato encerrado: empate que depende de cartões segue a classificação oficial', () => {
  const nomes = ['A', 'B', 'C', 'D'];
  const times = nomes.map((n) => ({ id: n, nome: n, escudo: n.toLowerCase() }));
  const js = (feito) => [['A', 'C'], ['B', 'D']].map((p, k) => ({ id: String(k), data: '2026-01-1' + k + 'T20:00Z', status: feito || !k ? 'STATUS_FULL_TIME' : 'STATUS_SCHEDULED', mandante: p[0], visitante: p[1], gols_mandante: feito || !k ? 1 : null, gols_visitante: feito || !k ? 0 : null }));
  // A e B idênticos e sem confronto direto: a ESPN põe o B na frente
  const cl = [['B', 1, 3], ['A', 2, 3], ['C', 3, 0], ['D', 4, 0]].map(([time, pos, pts]) => ({ time, pos, pts, j: 1 }));
  const ordem = (L, s) => C.tabela(L, {}, s).map((x) => L.times[x.i].nome).join('');
  const LF = C.preparar({ times, jogos: js(true), classificacao: cl }, regras);
  ok(ordem(LF) === 'BACD', 'ordem oficial no empate: ' + ordem(LF));
  ok(ordem(LF, [0.1, 0.9, 0.2, 0.8]) === 'BACD', 'o sorteio das simulações não muda a tabela encerrada');
  ok(!C.preparar({ times, jogos: js(false), classificacao: cl }, regras).oficial, 'com jogo em aberto não vale');
  ok(!C.preparar({ times, jogos: js(true), classificacao: cl.map((c) => Object.assign({}, c, { j: 0 })) }, regras).oficial, 'classificação atrasada não vale');
});

grupo('Champions: fase de liga, desempates da UEFA e força pelo Elo', () => {
  const regC = JSON.parse(fs.readFileSync(path.join(raiz, 'shared/regras-champions.json'), 'utf8'));
  const seis = (jogos, elo) => {
    const times = ['A', 'B', 'C', 'D', 'E', 'F'].map((n, k) => ({ id: n, nome: n, escudo: n.toLowerCase(), elo: elo && elo[k] }));
    const js = jogos.map((j, k) => ({ id: String(k), data: '2026-10-' + String(10 + k).padStart(2, '0') + 'T20:00Z', status: j[2] == null ? 'STATUS_SCHEDULED' : 'STATUS_FULL_TIME', mandante: j[0], visitante: j[1], gols_mandante: j[2], gols_visitante: j[3] }));
    return C.preparar({ times, jogos: js }, regC);
  };
  const ord = (M) => C.tabela(M, {}).map((x) => M.times[x.i].nome).join('');
  // mesmos pontos, saldo, gols e vitórias: A fez 2 gols fora, B nenhum
  let M = seis([['C', 'A', 1, 2], ['A', 'D', 0, 1], ['B', 'E', 2, 1], ['F', 'B', 1, 0]]);
  ok(ord(M).indexOf('A') < ord(M).indexOf('B'), 'gols fora: A à frente de B: ' + ord(M));
  // tudo igual até os gols fora; A venceu fora e B venceu em casa
  M = seis([['C', 'A', 0, 1], ['A', 'D', 1, 1], ['B', 'E', 1, 0], ['F', 'B', 1, 1]]);
  ok(ord(M).indexOf('A') < ord(M).indexOf('B'), 'vitórias fora: A à frente de B: ' + ord(M));
  // A e B iguais em tudo; o adversário de A (C) somou 3 pontos, o de B (D) nenhum
  M = seis([['A', 'C', 1, 0], ['B', 'D', 1, 0], ['C', 'E', 1, 0]]);
  ok(ord(M).indexOf('A') < ord(M).indexOf('B'), 'pontos dos adversários: A à frente de B: ' + ord(M));
  // jogo ainda não disputado também conta para os adversários (os 8 da fase de liga já são conhecidos)
  M = seis([['A', 'C', 1, 0], ['B', 'D', 1, 0], ['B', 'E', null, null], ['C', 'E', 1, 0], ['D', 'F', 0, 1]]);
  ok(M.adversarios[1].length === 2, 'adversários de B incluem o jogo marcado');
  // Elo: o mais forte é favorito mesmo sem jogo disputado
  M = seis([['A', 'B', null, null], ['C', 'D', null, null]], [2000, 1600, 1800, 1800, 1700, 1700]);
  const Mo = C.modelo(M, {}), pAB = Mo.prob(0, 1), pCD = Mo.prob(2, 3);
  ok(pAB.ph > 0.75, 'Elo 400 acima e em casa: favorito claro (' + pAB.ph.toFixed(2) + ')');
  ok(pCD.ph > pCD.pa && pCD.ph < 0.6, 'Elo igual: só o mando pesa (' + pCD.ph.toFixed(2) + ')');
  // objetivos sem repetir a mesma faixa (playoff até o 24º = escapar da eliminação)
  const ob = C.objetivos(regC).map((o) => o.id + ':' + o.ate).join(' ');
  ok(ob === 'titulo:1 lib:8 escapar:24', 'objetivos da Champions: ' + ob);
  // o retrato publicado: 36 times, 8 jogos cada, rodadas sem time repetido
  const ucl = retrato('champions-2026.json');
  const LU = C.preparar(ucl, regC);
  ok(LU.n === 36 && LU.jogos.length === 144, '36 times e 144 jogos');
  ok(LU.adversarios.every((a) => a.length === 8), 'cada time com 8 adversários');
  ok(LU.rodadasConfiaveis, 'rodadas da Champions deduzidas sem time repetido');
  ok(LU.elo && LU.elo.every((e) => e > 1400 && e < 2200), 'Elo de todos os 36 times');
  const tabU = C.tabela(LU, {}), porId = {}; tabU.forEach((x) => { porId[LU.times[x.i].id] = x; });
  ucl.classificacao.forEach((c) => { const x = porId[c.time]; ok(x.pts === c.pts && x.gp === c.gp && x.gc === c.gc, LU.times[x.i].nome + ': números da ESPN'); });
});

grupo('pontos esperados (classificação por xG)', () => {
  const r0 = C.probResultado(0, 0);
  ok(r0.e === 1 && r0.v === 0 && r0.d === 0, 'xG 0 x 0: empate certo');
  const r1 = C.probResultado(1.5, 1.5);
  perto(r1.v, r1.d, 1e-12, 'xG iguais: vitória e derrota com a mesma chance');
  perto(r1.v + r1.e + r1.d, 1, 1e-9, 'as três chances somam 1');
  perto(r1.e, 0.2430, 0.001, 'xG 1,5 x 1,5: empate perto de 24%');
  const r2 = C.probResultado(2.5, 0.3);
  ok(r2.v > 0.8 && r2.d < 0.05, 'xG 2,5 x 0,3: mandante muito favorito (' + r2.v.toFixed(3) + ')');
  // A x B 1-0 (xG 0,4 x 2,0), B x C 2-2 (xG 1,0 x 1,0), C x A 0-3 sem xG, D sem jogo
  const M = mini([['A', 'B', 1, 0], ['B', 'C', 2, 2], ['C', 'A', 0, 3]]);
  const xg = {}; xg[M.jogos[0].id] = [0.4, 2.0, 'g']; xg[M.jogos[1].id] = [1.0, 1.0, 'g'];
  const R = C.pontosEsperados(M, xg), por = {};
  R.tab.forEach((x) => { por[M.times[x.i].nome] = x; });
  ok(R.feitos === 3 && R.comXg === 2, '3 jogos encerrados, 2 com xG');
  ok(!por.D, 'time sem jogo com xG fica fora da tabela');
  ok(por.B.pos === 1, 'B, que criou mais, lidera a classificação por xG');
  ok(por.A.jx === 1 && por.A.j === 2, 'A: 2 jogos, só 1 com xG');
  perto(por.A.xptsProj, por.A.xpts * 2, 1e-9, 'A: total projetado com a média do jogo que tem xG');
  perto(por.A.dif, 3 - por.A.xpts, 1e-9, 'A: diferença compara os pontos reais dos mesmos jogos');
  perto(por.B.xgp, 3.0, 1e-9, 'B: xG pró somado nos dois lados do campo');
  perto(por.B.xgc, 1.4, 1e-9, 'B: xG contra');
  const soma = R.tab.reduce((t, x) => t + x.xpts, 0);
  ok(soma > 2 * 2 && soma <= 2 * 3, 'cada jogo distribui entre 2 e 3 pontos esperados (' + soma.toFixed(3) + ')');
  ok(C.pontosEsperados(M, null).tab.length === 0, 'sem arquivo de xG: tabela vazia, sem erro');
  const D = C.pontosEsperados(M, xg, { desde: M.jogos[1].data }), porD = {};
  D.tab.forEach((x) => { porD[M.times[x.i].nome] = x; });
  ok(D.feitos === 2 && D.comXg === 1, 'recorte desde o 2º jogo: 2 jogos, 1 com xG');
  ok(!porD.A || porD.A.jx === 0, 'recorte: o jogo de A antes da data não conta');
  ok(porD.B.j === 1 && porD.B.pts === 1, 'recorte: B com 1 jogo e 1 ponto (só o empate com C)');
  xg[M.jogos[2].id] = [0.5, 1.5, 'e'];
  ok(C.pontosEsperados(M, xg).estimados === 1, 'conta os jogos com xG estimado');
  // recorte: liga de 40 jogos com 2 jogos soltos no começo e xG em todos os 20 últimos
  const js = [];
  for (let k = 0; k < 40; k++) js.push(['ABCD'[k % 4], 'ABCD'[(k + 1) % 4], 1, 0]);
  const M40 = mini(js.slice(0, 26)), xg40 = {};
  M40.jogos.forEach((j, k) => { if (k === 2 || k === 5 || k >= 13) xg40[j.id] = [1, 1, 'g']; });
  ok(C.recorteXg(M40, xg40) === M40.jogos[13].data.slice(0, 10), 'recorte começa onde o xG fica contínuo, não no jogo solto');
  const cheio = {}; M40.jogos.forEach((j) => { cheio[j.id] = [1, 1, 'g']; });
  ok(C.recorteXg(M40, cheio) === '', 'xG da temporada inteira: sem recorte');
  ok(C.recorteXg(M40, null) === '', 'sem xG: sem recorte');
});

grupo('xG baixado (dados/xg-*.json, quando existe)', () => {
  const comps = JSON.parse(fs.readFileSync(path.join(raiz, 'shared/competicoes.json'), 'utf8')).lista;
  comps.forEach((c) => {
    ok(/^dados\/xg-[a-z]+-\d{4}\.json$/.test(c.xg || ''), c.id + ': caminho do xG em competicoes.json');
    const arq = path.join(raiz, c.xg || '');
    if (!c.xg || !fs.existsSync(arq)) return;
    const X = JSON.parse(fs.readFileSync(arq, 'utf8')), d = JSON.parse(fs.readFileSync(path.join(raiz, c.dados), 'utf8'));
    const ids = {}; d.jogos.forEach((j) => { ids[j.id] = j; });
    const vals = Object.entries(X.jogos || {});
    ok(vals.every(([id, v]) => ids[id] && v[0] >= 0 && v[0] < 10 && v[1] >= 0 && v[1] < 10), c.id + ': todo xG é de um jogo do retrato e fica entre 0 e 10');
    if (vals.length >= 30) {
      const media = vals.reduce((t, [, v]) => t + v[0] + v[1], 0) / vals.length;
      ok(media > 1.6 && media < 4.2, c.id + ': xG médio por jogo plausível (' + media.toFixed(2) + ')');
    }
  });
});

grupo('Série A 2027: tabela da CBF', () => {
  const d = atual('brasileirao-2027.json'), R = JSON.parse(fs.readFileSync(path.join(raiz, 'shared/regras-brasileirao-2027.json'), 'utf8'));
  const LL = C.preparar(d, R), r = {}, pares = {};
  d.jogos.forEach((j) => { (r[j.rodada] = r[j.rodada] || []).push(j); pares[j.mandante + '>' + j.visitante] = j.rodada; });
  ok(LL.n === 20 && d.jogos.length === 380 && Object.keys(pares).length === 380, '20 clubes e 380 confrontos diferentes');
  ok(Object.keys(r).length === 38 && Object.values(r).every((js) => js.length === 10 && new Set([].concat(...js.map((j) => [j.mandante, j.visitante]))).size === 20), '38 rodadas, cada clube uma vez em cada');
  ok(d.jogos.every((j) => Math.abs(pares[j.visitante + '>' + j.mandante] - j.rodada) === 19), 'o returno repete o turno com o mando trocado');
  ok(LL.rodadasConfiaveis && d.times.every((t) => t.elo && t.escudo), 'rodadas confiáveis, força de partida e escudo de todos');
  const E = require('../shared/espn.js'), j0 = d.jogos.find((j) => j.status === 'STATUS_SCHEDULED');
  if (j0) {
    const m = E.mesclar(d, [Object.assign({}, j0, { id: '1', data: '2027-12-20T20:00Z', horario_definido: true, rodada: undefined, ate: undefined })]);
    ok(m.jogos.length === 380 && m.jogos.find((j) => j.id === '1').rodada === j0.rodada, 'jogo remarcado pela ESPN mantém a rodada da CBF');
  }
});

grupo('dados atuais (o que o robô baixou por último)', () => {
  // só o que vale em qualquer momento da temporada; a classificação da ESPN às vezes demora a contar
  // o jogo que acabou de terminar: time com menos jogos na ESPN do que no placar é atraso dela, não erro
  [['brasileirao-2026.json', 'regras-brasileirao-2026.json'], ['serie-b-2026.json', 'regras-serie-b-2026.json'], ['champions-2026.json', 'regras-champions.json']].forEach(([arq, reg]) => {
    const d = atual(arq), R = JSON.parse(fs.readFileSync(path.join(raiz, 'shared', reg), 'utf8'));
    const LL = C.preparar(d, R);
    ok(LL.n === d.times.length && LL.rodadasConfiaveis, arq + ': prepara e deduz as rodadas sem time repetido');
    const tab = C.tabela(LL, {}), porId = {}; tab.forEach((x) => { porId[LL.times[x.i].id] = x; });
    let atrasados = 0;
    (d.classificacao || []).forEach((c) => {
      const x = porId[c.time];
      if (!x) { ok(false, arq + ': time da classificação fora da lista: ' + c.time); return; }
      if (c.j < x.j) { atrasados++; return; }
      ok(x.pts === c.pts && x.j === c.j && x.gp === c.gp && x.gc === c.gc, arq + ': ' + LL.times[x.i].nome + ' bate com a ESPN');
    });
    if (atrasados) console.log('  (' + arq + ': classificação da ESPN ainda sem o último jogo de ' + atrasados + ' times)');
  });
});

console.log(`\n${total - falhas}/${total} conferências passaram`);
process.exit(falhas ? 1 : 0);
