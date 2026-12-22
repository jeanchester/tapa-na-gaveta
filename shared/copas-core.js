/* Tapa na Gaveta · núcleo da Libertadores e da Sul-Americana (regras puras: sem DOM, sem rede).
   Usa o modelo de placares do shared/simulador-core.js. Testes: node tools/testar-copas.js

   Tudo parte de dados/copas-2027.json (doc) e do estado do torcedor:
     E = { p: { chave: [gols mandante, gols visitante] }, sim: { chave: 1 } (os que saíram da simulação),
           pen: { confronto: 'h' | 'a' },
           g: { L: null | 8 grupos de 4, S: idem }, oit: { L: null | 8 pares, S: idem } }
   As duas copas moram no mesmo estado porque se cruzam: quem cai na Fase 3 da Libertadores vai para os
   grupos da Sul-Americana, e o 3º de cada grupo da Libertadores joga o playoff da Sul-Americana.

   Uma vaga é uma referência: "santos" (o time), "V:C8" (vencedor do confronto C8), "P:G1" (perdedor),
   "1:LA" (1º do Grupo A da Libertadores). Mudou um placar lá atrás, quem ocupa a vaga muda sozinho.
   Num confronto, h manda a ida e a manda a volta. Chaves: "C8i" e "C8v" (ida e volta), "LA42" (Grupo A
   da Libertadores, cabeça do pote 4 em casa contra o do pote 2). */
(function (raiz, fabrica) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = fabrica(require('./simulador-core.js'));
  else raiz.TNGCopas = fabrica(raiz.TNGCore);
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';

  const LETRAS = 'ABCDEFGH';
  // rodada a rodada, pelo pote de cada um (o primeiro joga em casa): a tabela da Conmebol
  const RODADAS = [['42', '31'], ['23', '14'], ['21', '43'], ['32', '41'], ['12', '34'], ['13', '24']];
  const NOME_COPA = { L: 'libertadores', S: 'sulamericana' };
  const vazio = () => ({ p: {}, sim: {}, pen: {}, g: { L: null, S: null }, oit: { L: null, S: null } });
  const clonar = (E) => JSON.parse(JSON.stringify(E));

  // ================================================================== preparar
  function preparar(doc) {
    const times = {};
    doc.times.forEach((t) => { times[t.id] = t; });
    const Lm = C.preparar({ times: doc.times.map((t) => ({ id: t.id, nome: t.nome, abrev: t.sigla, escudo: t.escudo, elo: t.forca })), jogos: [], temporada: 2027 },
      { pontos: { vitoria: 3, empate: 1, derrota: 0 }, modelo: { wPPG: 0, wForma: 0 } });
    const M = C.modelo(Lm), cache = {};
    // em campo neutro (final), a média dos gols esperados de um jogo na casa de cada um
    const prob = (h, a, neutro) => {
      const p = M.prob(Lm.idx[h], Lm.idx[a]);
      if (!neutro) return p;
      const k = h + '|' + a;
      if (!cache[k]) { const q = M.prob(Lm.idx[a], Lm.idx[h]); cache[k] = C.matriz((p.lh + q.la) / 2, (p.la + q.lh) / 2, M.params.rho, M.params.maxGols, 0); }
      return cache[k];
    };
    const D = { doc, times, prob, defs: {}, fases: { L: [], S: [] } };
    const incluir = (copa, fase) => { D.fases[copa].push(fase); fase.confrontos.forEach((c) => { D.defs[c.id] = Object.assign({ copa, fase: fase.id }, c); }); };
    ['L', 'S'].forEach((k) => doc[NOME_COPA[k]].fases.forEach((f) => incluir(k, {
      id: f.id, nome: f.nome, previa: true, confrontos: f.confrontos.map((c) => Object.assign({ mando: f.mando || null }, c)) })));
    // mata-mata depois dos grupos: 1º do grupo decide em casa; das quartas em diante, a melhor campanha
    const m = doc.mata, datas = (q) => ({ ida: m[q][0], volta: m[q][1] });
    ['L', 'S'].forEach((k) => {
      if (k === 'S') incluir(k, { id: 'SP', nome: 'Playoff', confrontos: range(8).map((i) => Object.assign({ id: 'SP' + (i + 1), h: 'T:' + (24 - i), a: 'T:' + (9 + i) }, datas('playoff'))) });
      incluir(k, { id: k + 'O', nome: 'Oitavas', confrontos: range(8).map((i) => Object.assign({ id: k + 'O' + (i + 1), h: 'O:' + k + i + '1', a: 'O:' + k + i + '0' }, datas('oitavas'))) });
      incluir(k, { id: k + 'Q', nome: 'Quartas', confrontos: range(4).map((i) => Object.assign({ id: k + 'Q' + (i + 1), h: 'V:' + k + 'O' + (i + 1), a: 'V:' + k + 'O' + (8 - i), mando: 'campanha' }, datas('quartas'))) });
      incluir(k, { id: k + 'S', nome: 'Semifinais', confrontos: range(2).map((i) => Object.assign({ id: k + 'S' + (i + 1), h: 'V:' + k + 'Q' + (i + 1), a: 'V:' + k + 'Q' + (4 - i), mando: 'campanha' }, datas('semi'))) });
      incluir(k, { id: k + 'F', nome: 'Final', confrontos: [{ id: k + 'F1', h: 'V:' + k + 'S1', a: 'V:' + k + 'S2', unico: true, mando: 'campanha', ida: doc[NOME_COPA[k]].final.data }] });
    });
    return D;
  }
  function range(n) { const r = []; for (let i = 0; i < n; i++) r.push(i); return r; }

  // ================================================================== quem joga com quem
  // resolve o torneio inteiro para um estado: confrontos, grupos e vagas (sob demanda, com memória)
  function resolver(D, E) {
    const conf = {}, grupos = {}, doc = D.doc;
    const placar = (ch) => (doc.resultados && doc.resultados[ch]) || E.p[ch] || null;
    const real = (ch) => !!(doc.resultados && doc.resultados[ch]);
    const rank = (t) => D.times[t].rank || 9999;

    function vaga(ref) {
      if (!ref) return null;
      const k = ref.indexOf(':');
      if (k < 0) return ref;
      const op = ref.slice(0, k), id = ref.slice(k + 1);
      if (op === 'V') return confronto(id).vencedor;
      if (op === 'P') return confronto(id).perdedor;
      if (op === 'O') { const o = E.oit[id[0]]; return o ? vaga(o[+id[1]][+id[2]]) : null; }   // sorteio das oitavas
      if (op === 'T') { const s = sementes('S'); return s ? s[+id - 1] || null : null; }         // semente do playoff da Sul-Americana
      const g = grupo(id[0], id[1]);
      return g && g.completo ? g.times[g.tab[+op - 1].i] : null;
    }

    function confronto(id) {
      if (conf[id]) return conf[id];
      const d = D.defs[id];
      let h = vaga(d.h), a = vaga(d.a), rh = d.h, ra = d.a;
      if (h && a && d.mando) {
        // Fase 3: decide em casa o melhor do ranking; quartas em diante: a melhor campanha nos grupos
        const s = d.mando === 'ranking' ? null : sementes(d.copa);
        const nota = (t) => (s ? s.indexOf(t) : rank(t));
        if (d.unico ? nota(h) > nota(a) : nota(h) < nota(a)) { const x = h; h = a; a = x; rh = d.a; ra = d.h; }
      }
      const ida = h && a ? placar(id + 'i') : null, volta = h && a && !d.unico ? placar(id + 'v') : null;
      const r = { id, copa: d.copa, fase: d.fase, unico: !!d.unico, h, a, rh, ra, ida, volta, dIda: d.ida, dVolta: d.volta,
        realIda: real(id + 'i'), realVolta: real(id + 'v'), agregado: null, empatado: false, penaltis: null, vencedor: null, perdedor: null };
      if (ida && (volta || d.unico)) {
        r.agregado = d.unico ? [ida[0], ida[1]] : [ida[0] + volta[1], ida[1] + volta[0]];
        let v = r.agregado[0] > r.agregado[1] ? 'h' : r.agregado[0] < r.agregado[1] ? 'a' : null;
        if (!v) { r.empatado = true; v = r.penaltis = (doc.penaltis && doc.penaltis[id]) || E.pen[id] || null; }
        if (v) { r.vencedor = v === 'h' ? h : a; r.perdedor = v === 'h' ? a : h; }
      }
      return (conf[id] = r);
    }

    function grupo(copa, letra) {
      const k = copa + letra;
      if (k in grupos) return grupos[k];
      if (!E.g[copa]) return (grupos[k] = null);
      const refs = E.g[copa][LETRAS.indexOf(letra)], ts = refs.map(vaga);
      const jogos = [], pl = {};
      RODADAS.forEach((r, n) => r.forEach((q) => {
        const h = +q[0] - 1, a = +q[1] - 1, chave = k + q, p = ts[h] && ts[a] ? placar(chave) : null;
        if (p) pl[chave] = p;
        jogos.push({ chave, rodada: n + 1, data: doc.rodadas[n], h, a, th: ts[h], ta: ts[a], placar: p, real: real(chave), feito: false });
      }));
      const G = { times: ts.map((t, i) => ({ i })), n: 4, jogos, adversarios: [], regras: { pontos: { vitoria: 3, empate: 1, derrota: 0 }, desempate: doc.regras.desempate } };
      const completo = jogos.every((j) => j.placar);
      return (grupos[k] = { copa, letra, refs, times: ts, jogos, liga: G, placares: pl, tab: C.tabela(G, pl), completo, feitos: Object.keys(pl).length });
    }

    // sementes do mata-mata pela campanha: 1 a 8 os primeiros, 9 a 16 os segundos e, na Sul-Americana,
    // 17 a 24 os terceiros da Libertadores. null enquanto faltar jogo de grupo
    const sem = {};
    function sementes(copa) {
      if (copa in sem) return sem[copa];
      sem[copa] = null;
      const gs = (c) => LETRAS.split('').map((l) => grupo(c, l));
      const mine = gs(copa), outros = copa === 'S' ? gs('L') : [];
      if (!mine.concat(outros).every((g) => g && g.completo)) return null;
      const pos = (lista, n) => lista.map((g) => ({ t: g.times[g.tab[n].i], x: g.tab[n] }))
        .sort((p, q) => q.x.pts - p.x.pts || q.x.sg - p.x.sg || q.x.gp - p.x.gp || rank(p.t) - rank(q.t)).map((o) => o.t);
      return (sem[copa] = pos(mine, 0).concat(pos(mine, 1), copa === 'S' ? pos(outros, 2) : []));
    }

    return { vaga, confronto, grupo, sementes, placar, real, E };
  }

  // ================================================================== lista de jogos
  // todos os jogos possíveis do torneio, na ordem fixa que o link usa. etapa: 'previa', 'grupos' ou 'mata'
  function chaves(D) {
    if (D.chaves) return D.chaves;
    const out = [];
    ['L', 'S'].forEach((k) => D.fases[k].forEach((f) => f.confrontos.forEach((c) => {
      const et = f.previa ? 'previa' : 'mata';
      out.push({ chave: c.id + 'i', copa: k, etapa: et, conf: c.id, perna: 'i' });
      if (!c.unico) out.push({ chave: c.id + 'v', copa: k, etapa: et, conf: c.id, perna: 'v' });
    })));
    ['L', 'S'].forEach((k) => LETRAS.split('').forEach((l) => RODADAS.forEach((r) => r.forEach((q) => out.push({ chave: k + l + q, copa: k, etapa: 'grupos', grupo: l })))));
    return (D.chaves = out);
  }
  // quem joga essa partida agora: [mandante, visitante] ou null se ainda não se sabe
  function dupla(R, c) {
    if (c.conf) { const x = R.confronto(c.conf); return x.h && x.a ? (c.perna === 'i' ? [x.h, x.a] : [x.a, x.h]) : null; }
    const g = R.grupo(c.copa, c.grupo);
    if (!g) return null;
    const j = g.jogos.find((x) => x.chave === c.chave);
    return j.th && j.ta ? [j.th, j.ta] : null;
  }
  function duplas(D, E) {
    const R = resolver(D, E), out = {};
    chaves(D).forEach((c) => { const d = dupla(R, c); if (d) out[c.chave] = d.join('|'); });
    return out;
  }

  // ================================================================== mudar o estado
  // aplica fn(E) e apaga o que deixou de fazer sentido: placar de jogo cuja dupla mudou, pênaltis de
  // confronto que não está mais empatado e o sorteio da Sul-Americana que passou a ter dois do mesmo país
  function mudar(D, E, fn) {
    const antes = duplas(D, E);
    fn(E);
    const caiu = { grupos: false };
    for (let volta = 0; volta < 12; volta++) {
      let mexeu = false;
      const R = resolver(D, E), agora = duplas(D, E);
      Object.keys(E.p).forEach((ch) => { if (!agora[ch] || (antes[ch] && antes[ch] !== agora[ch])) { delete E.p[ch]; mexeu = true; } });
      Object.keys(E.pen).forEach((id) => {
        const x = R.confronto(id);
        if (!x.empatado || (antes[id + 'i'] && antes[id + 'i'] !== agora[id + 'i'])) { delete E.pen[id]; mexeu = true; }
      });
      ['L', 'S'].forEach((k) => {
        if (E.g[k] && !gruposValidos(D, R, k)) { E.g[k] = null; caiu.grupos = mexeu = true; }
        if (E.oit[k] && !E.g[k]) { E.oit[k] = null; mexeu = true; }
      });
      if (!mexeu) break;
    }
    Object.keys(E.sim || {}).forEach((ch) => { if (!E.p[ch] && !E.pen[ch]) delete E.sim[ch]; });
    return caiu;
  }
  function pais(D, R, ref) { const t = R.vaga(ref); return t ? D.times[t].pais : null; }
  const isento = (D, copa, ref) => (D.doc[NOME_COPA[copa]].livres_pais || []).indexOf(ref) >= 0;
  function gruposValidos(D, R, copa) {
    return R.E.g[copa].every((g) => {
      const v = {};
      return g.every((ref) => { if (isento(D, copa, ref)) return true; const p = pais(D, R, ref); if (!p) return true; if (v[p]) return false; v[p] = 1; return true; });
    });
  }

  // ================================================================== sorteio dos grupos
  // potes da vez: na Libertadores são os divulgados; na Sul-Americana, os 28 que chegam direto ou pela
  // prévia entram pelo ranking e os quatro que caem na Fase 3 da Libertadores vão para o pote 4
  function potes(D, R, copa) {
    const c = D.doc[NOME_COPA[copa]];
    if (c.potes) return c.potes.map((p) => p.slice());
    const refs = c.diretos.concat(c.fases[0].confrontos.map((x) => 'V:' + x.id));
    if (!refs.concat(c.vindos).every(R.vaga)) return null;
    const rk = (ref) => { const t = D.times[R.vaga(ref)]; return [t.rank || 9999, -t.forca]; };
    refs.sort((x, y) => { const a = rk(x), b = rk(y); return a[0] - b[0] || a[1] - b[1]; });
    return [refs.slice(0, 8), refs.slice(8, 16), refs.slice(16, 24), refs.slice(24).concat(c.vindos)];
  }
  function embaralhar(xs, r) { const a = xs.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  // Como na Conmebol: a bola sai do pote e o time vai para o primeiro grupo, de A a H, em que cabe (dois do
  // mesmo país não ficam juntos; na Libertadores, quem veio da prévia está livre da regra) sem travar os
  // que ainda faltam sair. O campeão da Libertadores é sempre o cabeça do Grupo A.
  function sortearGrupos(D, R, copa, r) {
    const ps = potes(D, R, copa);
    if (!ps) return null;
    const cabeca = D.doc[NOME_COPA[copa]].cabeca;
    for (let vez = 0; vez < 400; vez++) {
      const g = range(8).map(() => []);
      const cabe = (ref, k) => { if (isento(D, copa, ref)) return true; const p = pais(D, R, ref); return !p || !g[k].some((o) => !isento(D, copa, o) && pais(D, R, o) === p); };
      const ok = ps.every((pote) => {
        let bolas = embaralhar(pote, r);
        if (cabeca && bolas.indexOf(cabeca) >= 0) bolas = [cabeca].concat(bolas.filter((b) => b !== cabeca));
        const onde = {}, usado = [];
        const por = (n) => {
          if (n === bolas.length) return true;
          for (let k = 0; k < 8; k++) {
            if (usado[k] || !cabe(bolas[n], k)) continue;
            usado[k] = true; onde[k] = bolas[n];
            if (por(n + 1)) return true;
            usado[k] = false;
          }
          return false;
        };
        if (!por(0)) return false;
        for (let k = 0; k < 8; k++) g[k].push(onde[k]);
        return true;
      });
      if (ok) return g;
    }
    return null;
  }
  // oitavas: um 1º colocado contra um 2º (na Sul-Americana, contra quem passou do playoff), sem restrição
  function sortearOitavas(copa, r) {
    const um = embaralhar(LETRAS.split(''), r).map((l) => '1:' + copa + l);
    const dois = embaralhar(copa === 'L' ? LETRAS.split('').map((l) => '2:L' + l) : range(8).map((i) => 'V:SP' + (i + 1)), r);
    return um.map((u, i) => [u, dois[i]]);
  }

  // ================================================================== simular
  // preenche o que falta. filtro(c): quais jogos entram. O estado muda no lugar; devolve quantos placares pôs
  function preencher(D, E, r, filtro) {
    let n = 0;
    for (let volta = 0; volta < 10; volta++) {
      let pos = 0;
      const R = resolver(D, E);
      chaves(D).forEach((c) => {
        if ((filtro && !filtro(c)) || R.placar(c.chave)) return;
        const d = dupla(R, c);
        if (!d) return;
        E.p[c.chave] = C.amostrarCrivel(D.prob(d[0], d[1], c.conf && D.defs[c.conf].unico), r);
        E.sim[c.chave] = 1;
        pos++;
      });
      const R2 = resolver(D, E);
      Object.keys(D.defs).forEach((id) => {
        if (filtro && !filtro({ conf: id, copa: D.defs[id].copa, etapa: previa(D, id) ? 'previa' : 'mata' })) return;
        const x = R2.confronto(id);
        if (x.empatado && !x.penaltis) { E.pen[id] = r() < 0.5 ? 'h' : 'a'; E.sim[id] = 1; pos++; }
      });
      n += pos;
      if (!pos) break;
    }
    return n;
  }
  const previa = (D, id) => D.fases[D.defs[id].copa].some((f) => f.previa && f.id === D.defs[id].fase);

  // ================================================================== chances
  // saldo do mandante num jogo: { saldo: probabilidade } (placar fixo ou a matriz do modelo)
  function saldos(D, h, a, fixo, neutro) {
    if (fixo) return { [fixo[0] - fixo[1]]: 1 };
    const pr = D.prob(h, a, neutro);
    if (pr.saldos) return pr.saldos;
    const G = pr.G + 1, out = {};
    for (let x = 0; x < G; x++) for (let y = 0; y < G; y++) { const v = pr.m[x * G + y]; if (v) out[x - y] = (out[x - y] || 0) + v; }
    return (pr.saldos = out);
  }
  // chance de h passar por a (h manda a ida); empate no agregado são os pênaltis, meio a meio
  function passar(D, h, a, op) {
    op = op || {};
    if (op.unico) { const s = saldos(D, h, a, op.ida, true); let v = 0; Object.keys(s).forEach((k) => { v += s[k] * (+k > 0 ? 1 : +k === 0 ? meio(op) : 0); }); return v; }
    const A = saldos(D, h, a, op.ida), B = saldos(D, a, h, op.volta);
    let v = 0;
    Object.keys(A).forEach((x) => Object.keys(B).forEach((y) => { const d = +x - +y; v += A[x] * B[y] * (d > 0 ? 1 : d === 0 ? meio(op) : 0); }));
    return v;
  }
  const meio = (op) => (op.penaltis === 'h' ? 1 : op.penaltis === 'a' ? 0 : 0.5);
  // chance de cada time vencer um confronto da prévia, contando os caminhos que ainda não se definiram
  // (conta exata). → { time: probabilidade }
  function chegar(D, R, id, memo) {
    memo = memo || {};
    if (memo[id]) return memo[id];
    const d = D.defs[id], x = R.confronto(id), out = {};
    if (x.h && x.a) {
      const p = passar(D, x.h, x.a, x);
      out[x.h] = p; out[x.a] = 1 - p;
    } else {
      const lado = (ref) => { const t = R.vaga(ref); return t ? { [t]: 1 } : ref.slice(0, 2) === 'V:' ? chegar(D, R, ref.slice(2), memo) : {}; };
      const H = lado(d.h), A = lado(d.a);
      Object.keys(H).forEach((h) => Object.keys(A).forEach((a) => {
        const w = H[h] * A[a], troca = d.mando === 'ranking' && (D.times[h].rank || 9999) < (D.times[a].rank || 9999);
        const ph = troca ? 1 - passar(D, a, h) : passar(D, h, a);
        out[h] = (out[h] || 0) + w * ph; out[a] = (out[a] || 0) + w * (1 - ph);
      }));
    }
    return (memo[id] = out);
  }
  // chance de cada posição no grupo: [[1º, 2º, 3º, 4º] por time], sorteando N vezes o que falta
  function chancesGrupo(D, g, N, r) {
    if (!g || g.times.some((t) => !t)) return null;
    const out = range(4).map(() => [0, 0, 0, 0]), livres = g.jogos.filter((j) => !j.placar);
    if (!livres.length) { g.tab.forEach((x, p) => { out[x.i][p] = 1; }); return out; }
    const probs = livres.map((j) => D.prob(j.th, j.ta)), pl = Object.assign({}, g.placares), sorte = [0, 0, 0, 0];
    for (let n = 0; n < N; n++) {
      livres.forEach((j, k) => { pl[j.chave] = C.amostrar(probs[k], r); });
      for (let i = 0; i < 4; i++) sorte[i] = r();
      const tab = C.tabela(g.liga, pl, sorte);
      for (let p = 0; p < 4; p++) out[tab[p].i][p]++;
    }
    return out.map((x) => x.map((v) => v / N));
  }

  // ================================================================== link do cenário
  // bytes: versão; mapa de bits dos jogos com placar; 2 bits de pênaltis por confronto; para cada copa, os
  // grupos (índice da vaga, 32) e as oitavas (8), quando sorteados; no fim, 1 byte por placar
  function vagasGrupo(D, copa) {
    const c = D.doc[NOME_COPA[copa]];
    return c.potes ? [].concat.apply([], c.potes) : c.diretos.concat(c.fases[0].confrontos.map((x) => 'V:' + x.id), c.vindos);
  }
  const vagasOit = (copa) => [LETRAS.split('').map((l) => '1:' + copa + l), copa === 'L' ? LETRAS.split('').map((l) => '2:L' + l) : range(8).map((i) => 'V:SP' + (i + 1))];
  function codificar(D, E) {
    const cs = chaves(D), ids = Object.keys(D.defs), bits = new Uint8Array(Math.ceil(cs.length / 8)), pen = new Uint8Array(Math.ceil(ids.length / 4)), gols = [], meio_ = [];
    cs.forEach((c, i) => { const p = E.p[c.chave]; if (p) { bits[i >> 3] |= 1 << (i & 7); gols.push(Math.min(15, p[0]) * 16 + Math.min(15, p[1])); } });
    ids.forEach((id, i) => { const v = E.pen[id]; if (v) pen[i >> 2] |= (v === 'h' ? 1 : 2) << ((i & 3) * 2); });
    ['L', 'S'].forEach((k) => {
      meio_.push((E.g[k] ? 1 : 0) + (E.oit[k] ? 2 : 0));
      if (E.g[k]) { const v = vagasGrupo(D, k); E.g[k].forEach((g) => g.forEach((ref) => meio_.push(v.indexOf(ref)))); }
      if (E.oit[k]) { const v = vagasOit(k); E.oit[k].forEach((o) => meio_.push(v[0].indexOf(o[0]) * 8 + v[1].indexOf(o[1]))); }
    });
    return C.b64url([1].concat(Array.from(bits), Array.from(pen), meio_, gols));
  }
  function decodificar(D, cod) {
    const b = C.deB64url(cod), cs = chaves(D), ids = Object.keys(D.defs), nb = Math.ceil(cs.length / 8), np = Math.ceil(ids.length / 4);
    if (!b || b[0] !== 1 || b.length < 3 + nb + np) return null;
    const E = vazio();
    let k = 1 + nb + np;
    for (const copa of ['L', 'S']) {
      const f = b[k++];
      if (f > 3) return null;
      if (f & 1) {
        const v = vagasGrupo(D, copa), xs = Array.from(b.slice(k, k + 32)); k += 32;
        if (xs.length < 32 || new Set(xs).size !== 32 || xs.some((x) => !v[x])) return null;
        E.g[copa] = range(8).map((g) => xs.slice(4 * g, 4 * g + 4).map((x) => v[x]));
      }
      if (f & 2) {
        const v = vagasOit(copa), xs = Array.from(b.slice(k, k + 8)); k += 8;
        if (xs.length < 8 || new Set(xs.map((x) => x >> 3)).size !== 8 || new Set(xs.map((x) => x & 7)).size !== 8 || xs.some((x) => x > 63)) return null;
        E.oit[copa] = xs.map((x) => [v[0][x >> 3], v[1][x & 7]]);
      }
    }
    for (let i = 0; i < cs.length; i++) if (b[1 + (i >> 3)] & (1 << (i & 7))) { if (k >= b.length) return null; const x = b[k++]; E.p[cs[i].chave] = [x >> 4, x & 15]; }
    ids.forEach((id, i) => { const v = (b[1 + nb + (i >> 2)] >> ((i & 3) * 2)) & 3; if (v) E.pen[id] = v === 1 ? 'h' : 'a'; });
    mudar(D, E, () => {});     // link mexido à mão: o que não encaixa sai
    return E;
  }

  return { LETRAS, RODADAS, vazio, clonar, preparar, resolver, chaves, dupla, mudar, potes, sortearGrupos, sortearOitavas, gruposValidos, preencher, passar, chegar, chancesGrupo, codificar, decodificar };
});
