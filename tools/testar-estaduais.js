// Testes dos estaduais 2027: node tools/testar-estaduais.js
'use strict';
const assert = require('assert');
const E = require('../shared/estaduais-core.js');
const D = require('../dados/estaduais-2027.json');

for (const t of D.torneios) {
  const L = E.preparar(t);
  assert.strictEqual(L.jogos.length, t.jogos.length);
  const gs = E.grupos(t, L, {});
  assert.strictEqual(gs.reduce((s, g) => s + g.linhas.length, 0), Object.keys(t.clubes).length);
  const ch = E.chances(t, L, {}, 500);
  for (const f of t.faixas) {
    const soma = Object.values(ch).reduce((s, c) => s + c[f.id], 0);
    assert(Math.abs(soma - (f.ate - f.de + 1) * t.grupos.length) < 1e-6, t.id + ' ' + f.id + ' ' + soma);
  }
  // um placar real vindo da ESPN trava o jogo e entra na tabela
  const [, , h, a] = t.jogos[0];
  const ev = [{ date: '2027-01-13T22:00Z', competitions: [{ status: { type: { name: 'STATUS_FULL_TIME' } }, competitors: [
    { homeAway: 'home', score: '2', team: { displayName: t.clubes[h].nome } }, { homeAway: 'away', score: '0', team: { displayName: t.clubes[a].nome } }] }] }];
  const reais = E.daEspn(t, ev);
  assert.deepStrictEqual(reais[h + '-' + a].g, [2, 0], t.id);
  const lider = [].concat(...E.grupos(t, E.preparar(t, reais), {}).map((g) => g.linhas)).find((x) => x.slug === h);
  assert.strictEqual(lider.pts, 3);
}
assert.strictEqual(D.copinha.grupos.length, 32);
assert.strictEqual(E.clubeDaEspn(D.torneios.find((t) => t.id === 'carioca'), 'Sampaio Correa RJ'), 'sam');
assert.strictEqual(E.clubeDaEspn(D.torneios.find((t) => t.id === 'paulista'), 'EC Noroeste'), 'nor');
// mata-mata: com a primeira fase completa, escolher sempre quem decide em casa leva a um campeão
for (const t of D.torneios) {
  const L = E.preparar(t), p = {}, esc = {};
  L.jogos.forEach((j, k) => { p[j.chave] = [(k * 7) % 3, (k * 5) % 2]; });
  let m = E.mata(t, L, p, esc);
  assert.strictEqual(m.fases[0].jogos.length, 4, t.id);
  assert.strictEqual(m.campeao, null);
  for (let volta = 0; volta < 3; volta++) { m.fases.forEach((f) => f.jogos.forEach((c) => { esc[c.id] = c.a; })); m = E.mata(t, L, p, esc); }
  assert.deepStrictEqual(m.fases.map((f) => f.jogos.length), [4, 2, 1], t.id);
  assert(m.campeao, t.id);
  if (t.id === 'paulista') assert.deepStrictEqual(m.fases.map((f) => f.idaVolta), [false, false, true]);
  const de = (s) => t.grupos.findIndex((g) => g.times.indexOf(s) >= 0);
  if (t.id !== 'paulista') { m.fases[0].jogos.forEach((c) => assert.strictEqual(de(c.a), de(c.b), t.id)); assert.notStrictEqual(de(m.fases[2].jogos[0].a), de(m.fases[2].jogos[0].b), t.id); }
  if (t.id === 'mineiro' || t.id === 'carioca') m.fases[1].jogos.forEach((c) => assert.strictEqual(de(c.a), de(c.b), t.id));
  for (const f of m.fases) for (const c of f.jogos) { const q = E.chancePassa(L, c.a, c.b, c.jogos, m.neutro); assert(q > 0 && q < 1, t.id + ' ' + q); }
}
// Copinha: 32 grupos prontos dão 63 jogos; um grupo mexido derruba só o que dependia dele
{
  const G = D.copinha.grupos, cl = {}, esc = {};
  G.forEach((g) => { cl[g.n] = [0, 1]; });
  let c = E.copinha(G, cl, esc);
  assert.deepStrictEqual([c.fases[0].jogos[0].a, c.fases[0].jogos[0].b, c.fases[0].jogos[1].a, c.fases[0].jogos[1].b], ['1:0', '2:1', '2:0', '1:1']);
  for (let v = 0; v < 6; v++) { c.fases.forEach((f) => f.jogos.forEach((j) => { if (j.id) esc[j.id] = j.a; })); c = E.copinha(G, cl, esc); }
  assert.strictEqual(c.fases.reduce((s, f) => s + f.jogos.filter((j) => j.venc).length, 0), 63);
  assert(c.campeao);
  cl[1] = [2, 3];
  c = E.copinha(G, cl, esc);
  assert.strictEqual(c.campeao, null);
  assert.strictEqual(c.fases[0].jogos.filter((j) => j.venc).length, 30);
}
console.log('estaduais: ok');

// nomes como a ESPN escreve (conferidos em 26/12/2026)
for (const [id, nomes] of [['mineiro', ['North EC', 'Betim FC', 'Villa Nova-MG', 'América Mineiro', 'Democrata SL']], ['gaucho', ['Caxias do Sul', 'São Luiz-RS', 'São José-RS', 'Guarany de Bagé']], ['carioca', ['Americano Campos', 'Portuguesa-RJ', 'Vasco da Gama']]]) {
  const t = D.torneios.find((x) => x.id === id);
  for (const n of nomes) assert(E.clubeDaEspn(t, n), id + ': ' + n);
}
console.log('nomes da ESPN: ok');
