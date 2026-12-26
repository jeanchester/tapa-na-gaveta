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
console.log('estaduais: ok');

// nomes como a ESPN escreve (conferidos em 26/12/2026)
for (const [id, nomes] of [['mineiro', ['North EC', 'Betim FC', 'Villa Nova-MG', 'América Mineiro', 'Democrata SL']], ['gaucho', ['Caxias do Sul', 'São Luiz-RS', 'São José-RS', 'Guarany de Bagé']], ['carioca', ['Americano Campos', 'Portuguesa-RJ', 'Vasco da Gama']]]) {
  const t = D.torneios.find((x) => x.id === id);
  for (const n of nomes) assert(E.clubeDaEspn(t, n), id + ': ' + n);
}
console.log('nomes da ESPN: ok');
