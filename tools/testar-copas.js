/* Testes da Libertadores e da Sul-Americana 2027 (shared/copas-core.js): node tools/testar-copas.js */
'use strict';
const fs = require('fs'), path = require('path');
const raiz = path.join(__dirname, '..');
const C = require('../shared/simulador-core.js'), K = require('../shared/copas-core.js');
const doc = JSON.parse(fs.readFileSync(path.join(raiz, 'dados/copas-2027.json'), 'utf8'));
let total = 0, falhas = 0;
const ok = (c, m) => { total++; if (!c) { falhas++; console.log('  FALHOU: ' + m); } };
const grupo = (n, f) => { console.log(n); f(); };
// os testes de regra usam o documento sem placares de verdade: continuam valendo depois que a bola rolar
const limpo = Object.assign({}, doc, { resultados: {}, penaltis: {} });
const D = K.preparar(limpo);
const L8 = K.LETRAS.split('');

grupo('dados: clubes, confrontos e potes', () => {
  const ids = doc.times.map((t) => t.id), ex = (x) => !!D.times[x];
  ok(ids.length === 91 && new Set(ids).size === 91, '91 clubes, sem repetir');
  ok(new Set(doc.times.map((t) => t.sigla)).size === 91, 'siglas sem repetir');
  ok(doc.times.every((t) => t.forca > 1200 && t.forca < 1950 && doc.paises[t.pais]), 'força e país de todo clube');
  const lib = doc.libertadores, sul = doc.sulamericana;
  const daLib = new Set(), daSul = new Set(sul.diretos);
  lib.potes.forEach((p) => { ok(p.length === 8, 'pote com 8'); p.filter(ex).forEach((t) => daLib.add(t)); });
  lib.fases.forEach((f) => f.confrontos.forEach((c) => [c.h, c.a].filter(ex).forEach((t) => { ok(!daLib.has(t), t + ' só entra uma vez na Libertadores'); daLib.add(t); })));
  sul.fases[0].confrontos.forEach((c) => { daSul.add(c.h); daSul.add(c.a); ok(D.times[c.h].pais === D.times[c.a].pais, c.id + ': a prévia da Sul-Americana é entre times do mesmo país'); });
  ok(daLib.size === 47 && daSul.size === 44, '47 na Libertadores e 44 na Sul-Americana (' + daLib.size + ', ' + daSul.size + ')');
  ok([...daLib].every((t) => !daSul.has(t)), 'ninguém nas duas');
  lib.potes.slice(0, 3).forEach((p, k) => { const r = p.map((t) => D.times[t].rank); ok(r.every((x, i) => !i || x > r[i - 1]), 'pote ' + (k + 1) + ' na ordem do ranking'); });
  ok(['BRA', 'ARG'].every((p) => sul.diretos.filter((t) => D.times[t].pais === p).length === 6), 'seis brasileiros e seis argentinos direto nos grupos');
  // as chances de cada clube batem com os PNG que o site mostra (sem arquivo, cai no disco com a sigla)
  const sem = doc.times.filter((t) => !fs.existsSync(path.join(raiz, 'midia/escudos', t.escudo + '.png'))).map((t) => t.id);
  ok(sem.length <= 4, 'escudos que faltam: ' + sem.join(', '));
});

grupo('ida e volta: agregado, pênaltis e mando', () => {
  const E = K.vazio();
  let x = K.resolver(D, E).confronto('C8');
  ok(x.h === 'everton_chi' && x.a === 'santos' && !x.vencedor, 'Everton manda a ida, Santos decide na Vila');
  ok(K.resolver(D, E).confronto('C2').h === null, 'C2 espera o vencedor do E1');
  E.p.C8i = [1, 0]; E.p.C8v = [2, 0]; x = K.resolver(D, E).confronto('C8');
  ok(x.vencedor === 'santos' && x.perdedor === 'everton_chi' && x.agregado.join() === '1,2', 'Santos passa por 2 a 1 no agregado');
  E.p.C8v = [1, 0]; x = K.resolver(D, E).confronto('C8');
  ok(x.empatado && !x.vencedor, 'agregado empatado espera os pênaltis (sem gol fora)');
  E.pen.C8 = 'h'; ok(K.resolver(D, E).confronto('C8').vencedor === 'everton_chi', 'Everton passa nos pênaltis');
  // Fase 3: o melhor do ranking decide em casa
  E.pen.C8 = 'a'; E.p.C1i = [0, 0]; E.p.C1v = [1, 0]; x = K.resolver(D, E).confronto('G1');
  ok(x.h === 'america_cali' && x.a === 'santos', 'G1: Santos (24º) decide em casa contra o América (33º)');
});

grupo('mudar um placar apaga o que dependia dele', () => {
  const E = K.vazio();
  Object.assign(E.p, { E1i: [0, 0], E1v: [2, 0], C2i: [1, 1], C2v: [3, 0], E2i: [1, 0] });
  K.mudar(D, E, (e) => { e.p.E1v = [0, 1]; });
  ok(!E.p.C2i && !E.p.C2v && E.p.E1i && E.p.E2i, 'o Real Potosí passou: os placares do Melgar contra o Athletico saem');
  Object.assign(E.p, { C2i: [1, 1], C2v: [3, 0] });
  K.mudar(D, E, (e) => { e.p.E1v = [0, 3]; });
  ok(E.p.C2i && E.p.C2v, 'mesmo vencedor: a fase seguinte fica');
  E.p.E1v = [0, 0]; E.pen.E1 = 'h';
  K.mudar(D, E, (e) => { e.p.E1v = [2, 0]; });
  ok(!E.pen.E1, 'deixou de empatar: os pênaltis saem');
});

grupo('sorteio dos grupos', () => {
  const r = C.rng(11);
  ok(K.sortearGrupos(D, K.resolver(D, K.vazio()), 'S', r) === null, 'Sul-Americana só sorteia com as prévias definidas');
  let primeiros = {};
  for (let n = 0; n < 300; n++) {
    const E = K.vazio();
    K.preencher(D, E, r, (c) => c.etapa === 'previa');
    ['L', 'S'].forEach((k) => { const R = K.resolver(D, E); E.g[k] = K.sortearGrupos(D, R, k, r); });
    const R = K.resolver(D, E);
    ok(E.g.L && E.g.S, 'sorteio saiu');
    if (!E.g.L || !E.g.S) return;
    ok(E.g.L[0][0] === 'palmeiras', 'o campeão é o cabeça do Grupo A');
    const ps = { L: K.potes(D, R, 'L'), S: K.potes(D, R, 'S') };
    ['L', 'S'].forEach((k) => {
      ok(K.gruposValidos(D, R, k), k + ': dois do mesmo país no grupo');
      ok(E.g[k].every((g) => g.every((ref, p) => ps[k][p].indexOf(ref) >= 0)), k + ': um de cada pote');
      const ts = [].concat(...E.g[k]).map(R.vaga);
      ok(new Set(ts).size === 32 && ts.every(Boolean), k + ': 32 times diferentes');
    });
    const cairam = ['G1', 'G2', 'G3', 'G4'].map((g) => R.confronto(g).perdedor);
    ok(cairam.every((t) => E.g.S.some((g) => R.vaga(g[3]) === t)), 'quem cai na Fase 3 vai para o pote 4 da Sul-Americana');
    const onde = E.g.L.findIndex((g) => g[0] === 'flamengo'); primeiros[onde] = (primeiros[onde] || 0) + 1;
  }
  ok(Object.keys(primeiros).length === 7, 'o Flamengo cai em qualquer grupo menos o A');
});

grupo('grupos: jogos, tabela e critérios', () => {
  const E = K.vazio(), r = C.rng(5);
  K.preencher(D, E, r, (c) => c.etapa === 'previa');
  E.g.L = K.sortearGrupos(D, K.resolver(D, E), 'L', r);
  let g = K.resolver(D, E).grupo('L', 'A');
  ok(g.jogos.length === 12 && new Set(g.jogos.map((j) => j.h + '-' + j.a)).size === 12, 'turno e returno: 12 jogos');
  ok([1, 2, 3, 4, 5, 6].every((n) => { const js = g.jogos.filter((j) => j.rodada === n); return js.length === 2 && new Set(js.flatMap((j) => [j.h, j.a])).size === 4; }), 'cada time joga uma vez por rodada');
  // empate em pontos: vale o confronto direto antes do saldo
  const pl = { LA12: [1, 0], LA21: [0, 0], LA13: [0, 1], LA31: [0, 0], LA23: [5, 0], LA32: [0, 0], LA14: [1, 0], LA41: [0, 0], LA24: [0, 0], LA42: [0, 0], LA34: [0, 0], LA43: [0, 0] };
  Object.assign(E.p, pl); g = K.resolver(D, E).grupo('L', 'A');
  const p1 = g.tab.findIndex((x) => x.i === 0), p2 = g.tab.findIndex((x) => x.i === 1), t = (i) => g.tab.find((x) => x.i === i);
  ok(t(0).pts === 9 && t(1).pts === 7 && p1 < p2 && g.completo, 'pontos na frente do saldo');
  E.p.LA13 = [0, 0]; E.p.LA14 = [0, 1]; g = K.resolver(D, E).grupo('L', 'A');
  ok(t(0) && g.tab.find((x) => x.i === 0).pts === 7 && g.tab.find((x) => x.i === 1).pts === 7, 'os dois com 7');
  ok(g.tab.findIndex((x) => x.i === 0) < g.tab.findIndex((x) => x.i === 1), 'empate em pontos: passa quem venceu o confronto direto, mesmo com saldo pior');
});

grupo('do sorteio ao campeão', () => {
  const r = C.rng(77), camp = {};
  for (let n = 0; n < 40; n++) {
    const E = K.vazio();
    K.preencher(D, E, r, (c) => c.etapa === 'previa');
    ['L', 'S'].forEach((k) => { E.g[k] = K.sortearGrupos(D, K.resolver(D, E), k, r); });
    K.preencher(D, E, r, (c) => c.etapa === 'grupos');
    let R = K.resolver(D, E);
    const s = R.sementes('S');
    ok(s.length === 24 && new Set(s).size === 24, 'Sul-Americana: 24 sementes');
    ok(R.confronto('SP1').a === s[8] && R.confronto('SP1').h === s[23], 'playoff: o melhor 2º recebe a volta contra o pior 3º');
    ['L', 'S'].forEach((k) => { E.oit[k] = K.sortearOitavas(k, r); });
    K.preencher(D, E, r);
    R = K.resolver(D, E);
    ['L', 'S'].forEach((k) => {
      const f = R.confronto(k + 'F1');
      ok(f.vencedor && f.vencedor !== f.perdedor, k + ': tem campeão');
      const oit = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => R.confronto(k + 'O' + i));
      ok(new Set(oit.flatMap((o) => [o.h, o.a])).size === 16, k + ': 16 nas oitavas');
      ok(oit.every((o) => R.sementes(k).indexOf(o.a) < 8), k + ': o 1º do grupo decide em casa');
    });
    ok(K.chaves(D).every((c) => E.p[c.chave]), 'todos os jogos com placar');
    camp[R.confronto('LF1').vencedor] = 1;
    // link: ida e volta sem perda
    const cod = K.codificar(D, E), F = K.decodificar(D, cod);
    ok(F && JSON.stringify([E.g, E.oit]) === JSON.stringify([F.g, F.oit]) && K.chaves(D).every((c) => String(E.p[c.chave]) === String(F.p[c.chave])) && Object.keys(E.pen).every((i) => E.pen[i] === F.pen[i]), 'o link guarda tudo');
    if (!n) console.log('  link do torneio inteiro: ' + cod.length + ' caracteres');
  }
  ok(Object.keys(camp).length > 4, 'o campeão varia');
  ok(K.decodificar(D, 'abc') === null && K.decodificar(D, '') === null, 'link quebrado não passa');
});

grupo('chances', () => {
  const R = K.resolver(D, K.vazio());
  const g1 = K.chegar(D, R, 'G1'), soma = Object.values(g1).reduce((a, b) => a + b, 0);
  ok(Math.abs(soma - 1) < 1e-9, 'as chances de chegar aos grupos por uma chave somam 100%');
  ok(g1.santos > g1.everton_chi && g1.santos > 0.4, 'Santos é o favorito da chave 1 (' + Math.round(100 * g1.santos) + '%)');
const ps = ['h', undefined, 'a'].map((v) => K.passar(D, 'everton_chi', 'santos', { penaltis: v }));
  ok(ps[0] > ps[1] && ps[1] > ps[2] && Math.abs((ps[0] + ps[2]) / 2 - ps[1]) < 1e-9, 'pênaltis sem palpite valem meio a meio');
  // conta exata contra o sorteio
  const r = C.rng(3); let v = 0; const N = 20000;
  for (let n = 0; n < N; n++) { const a = C.amostrar(D.prob('coquimbo', 'america_cali'), r), b = C.amostrar(D.prob('america_cali', 'coquimbo'), r), d = a[0] + b[1] - a[1] - b[0]; v += d > 0 ? 1 : d === 0 ? 0.5 : 0; }
  ok(Math.abs(v / N - K.passar(D, 'coquimbo', 'america_cali')) < 0.012, 'chance de passar bate com 20 mil sorteios');
  ok(Math.abs(K.passar(D, 'flamengo', 'boca', { unico: true }) + K.passar(D, 'boca', 'flamengo', { unico: true }) - 1) < 1e-9, 'final em campo neutro é simétrica');
  const E = K.vazio(); K.preencher(D, E, r, (c) => c.etapa === 'previa'); E.g.L = K.sortearGrupos(D, K.resolver(D, E), 'L', r);
  L8.forEach((l) => { const c = K.chancesGrupo(D, K.resolver(D, E).grupo('L', l), 400, r); ok([0, 1, 2, 3].every((p) => Math.abs(c.reduce((a, x) => a + x[p], 0) - 1) < 1e-9), 'grupo ' + l + ': cada posição soma 100%'); });
});

console.log(`\n${total - falhas}/${total} conferências passaram`);
process.exit(falhas ? 1 : 0);
