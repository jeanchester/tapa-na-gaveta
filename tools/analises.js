// Análises: textos escritos pelo grupo, com quadros de dados que se atualizam sozinhos a cada build.
//   analises/noticias/<AAAA-MM-DD-slug>.md  →  analises/noticias/<...>/  (docs/NOTICIAS.md; quadros de 2027)
//   analises/<slug>.md  →  analises/<slug>/index.html   (e a lista em analises/index.html)
// O texto é Markdown simples (veja analises/LEIA-ME.md). Os quadros entram com uma linha {{...}}:
//   {{tabela 15-20}}          classificação de hoje, do 15º ao 20º (zonas com a regra da Copa do Brasil)
//   {{chances rb}}            chance de cada time terminar na zona (rb, libertadores, lib, pre, sula ou titulo)
//   {{rodada 35}}             jogos da rodada com as chances de cada resultado e o placar mais provável
//   {{time COR}}              ficha do time: posição, pontos, jogos que faltam e chances
//   {{simular COR}}           botão para simular os jogos do time no site
// rascunho: sim  →  a página sai no ar com aviso de rascunho, sem índice no Google, fora da lista,
// do sitemap e sem anúncios. Para publicar, troque para "rascunho: não".
'use strict';
const fs = require('fs');
const path = require('path');
const C = require('../shared/simulador-core.js');

const N_SIM = 20000, SEMENTE = 2026;
const CURTO = { athletico: 'Athletico', atleticomg: 'Atlético-MG', bragantino: 'Bragantino', sp: 'São Paulo', vasco: 'Vasco' };
const FIMNOME = { titulo: 'campeão', libertadores: 'na Libertadores (fase de grupos ou pré)', lib: 'na fase de grupos da Libertadores', pre: 'na pré-Libertadores', sula: 'na Sul-Americana', rb: 'rebaixados' };
const ZNOME = { titulo: 'título', libertadores: 'Libertadores (fase de grupos ou pré)', lib: 'Libertadores (fase de grupos)', pre: 'pré-Libertadores', sula: 'Sul-Americana', rb: 'rebaixamento' };

// hoje em Brasília (TNG_HOJE=AAAA-MM-DD simula outro dia, para conferir o agendamento)
function hoje() {
  if (process.env.TNG_HOJE) return process.env.TNG_HOJE;
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

function lerArtigo(arq) {
  const bruto = fs.readFileSync(arq, 'utf8').replace(/\r\n/g, '\n');
  const m = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(bruto);
  if (!m) throw new Error(arq + ': falta o cabeçalho entre --- e ---');
  const meta = {};
  m[1].split('\n').forEach((l) => { const k = l.indexOf(':'); if (k > 0) meta[l.slice(0, k).trim()] = l.slice(k + 1).trim(); });
  ['titulo', 'descricao', 'data', 'autor'].forEach((c) => { if (!meta[c]) throw new Error(arq + ': falta "' + c + '" no cabeçalho'); });
  meta.rascunho = /^(sim|s|true|1)$/i.test(meta.rascunho || 'sim');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(meta.data)) throw new Error(arq + ': "data" precisa ser AAAA-MM-DD');
  // data no futuro = agendada: fica fora do ar (como rascunho) até o dia; o site é republicado
  // duas vezes por dia pelo robô dos dados, então ela entra sozinha na manhã da data
  meta.agendada = !meta.rascunho && meta.data > hoje();
  return { meta, corpo: m[2] };
}

function gerar(o) {
  const { raiz, gravar, casca, esc } = o;
  const pasta = path.join(raiz, 'analises');
  if (!fs.existsSync(pasta)) return [];
  const pNot = path.join(pasta, 'noticias');
  const nots = fs.existsSync(pNot) ? fs.readdirSync(pNot).filter((f) => /^\d{4}-\d{2}-\d{2}-[a-z0-9-]+\.md$/.test(f)).sort().map((f) => 'noticias/' + f) : [];
  const arqs = fs.readdirSync(pasta).filter((f) => f.endsWith('.md') && !/^LEIA-ME/i.test(f)).sort();
  if (!arqs.length && !nots.length) return [];
  const fData = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: 'numeric', month: 'long', year: 'numeric' });
  const dataTxt = (iso) => fData.format(new Date(iso + 'T12:00:00-03:00'));

  // os quadros de uma temporada (as análises de 2026 e as notícias de 2027 convivem)
  const contextos = {};
  const contexto = (ano) => contextos[ano] || (contextos[ano] = montar(ano));
  function montar(ano) {
  const liga = JSON.parse(fs.readFileSync(path.join(raiz, 'dados/brasileirao-' + ano + '.json'), 'utf8'));
  const regras = JSON.parse(fs.readFileSync(path.join(raiz, 'shared/regras-brasileirao-' + ano + '.json'), 'utf8'));
  const app = ano === '2026' ? 'simulador/' : 'simulador/seriea27/';                       // rota do simulador (#/...)
  const pag = (slug) => (ano === '2026' ? 'simulador/' + slug + '/' : '#/' + app + slug);   // página do time
  const L = C.preparar(liga, regras);
  const M = C.modelo(L, C.PARAMS_PADRAO);
  const tab = C.tabela(L, {});
  const zs = C.zonasTab(L, tab);
  const ch = C.chances(L, C.monteCarlo(L, {}, M, N_SIM, SEMENTE));
  // campeonato encerrado: os quadros de chance e de time contam como terminou, sem porcentagem
  const fim = L.jogos.every((j) => j.feito);
  const nome = (i) => CURTO[L.times[i].slug] || L.times[i].nome;
  const porSigla = (s) => { const i = L.times.findIndex((t) => t.abrev.toUpperCase() === String(s).toUpperCase() || t.slug === String(s).toLowerCase()); if (i < 0) throw new Error('time desconhecido: ' + s); return i; };
  const posDe = []; tab.forEach((x, k) => { posDe[x.i] = k + 1; });
  const pct = (p) => (p <= 0 ? '0%' : p >= 1 ? '100%' : p < 0.005 ? '<1%' : p > 0.995 ? '>99%' : Math.round(p * 100) + '%');
  const quando = new Date(liga.baixado_em.length <= 19 ? liga.baixado_em + '-03:00' : liga.baixado_em);
  const fHora = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' });
  const fJogo = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'short', day: '2-digit', month: '2-digit' });
  const dataDados = fData.format(quando) + ', às ' + fHora.format(quando).replace(':', 'h');

  // rodada dos jogos já disputados: o k-ésimo jogo feito de cada time (pela data) é a rodada k;
  // no jogo, vale a maior das duas (o adiado de um time entra na rodada a que pertence)
  const rodadaFeita = {};
  { const cont = new Array(L.n).fill(0);
    L.jogos.filter((j) => j.feito).sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0))
      .forEach((j) => { rodadaFeita[j.id] = Math.max(++cont[j.h], ++cont[j.a]); }); }
  function quadros(volta) {
    const escudo = (i, t) => L.times[i].escudo ? '<img class="crest" src="' + volta + 'midia/escudos/' + esc(L.times[i].escudo) + '.png" alt="" width="' + t + '" height="' + t + '" loading="lazy">' : '';
    const link = (i) => '<a href="' + volta + pag(L.times[i].slug) + '">' + esc(nome(i)) + '</a>';
    const nota = fim ? 'O campeonato terminou: os quadros mostram o resultado final, com dados de ' + esc(dataDados) + '.'
      : 'Dados de ' + esc(dataDados) + ', atualizados a cada rodada. Chances em ' + N_SIM.toLocaleString('pt-BR') + ' simulações do <a href="' + volta + 'como-funciona/">modelo do Tapa na Gaveta</a>.';
    return {
      nota, usados: 0,   // nota dos dados (uma vez, no fim do texto) e quantos quadros a página usou
      tabela(arg) {
        const [de, ate] = (arg || '1-20').split('-').map(Number);
        return '<div class="tabela-rola"><table class="tab"><thead><tr><th>#</th><th class="esq">Time</th><th>P</th><th>J</th><th>V</th><th>SG</th><th>GP</th></tr></thead><tbody>' +
          tab.slice(de - 1, ate).map((x, k) => { const p = de + k, z = zs[p - 1]; return '<tr class="' + (z ? 'z-' + z : '') + '"><td>' + p + '</td><td class="esq">' + escudo(x.i, 20) + link(x.i) + '</td><td><b>' + x.pts + '</b></td><td>' + x.j + '</td><td>' + x.v + '</td><td>' + (x.sg > 0 ? '+' : '') + x.sg + '</td><td>' + x.gp + '</td></tr>'; }).join('') +
          '</tbody></table></div>';
      },
      chances(arg) {
        const z = (arg || 'rb').trim();
        if (!ZNOME[z]) throw new Error('{{chances ' + z + '}}: use titulo, libertadores, lib, pre, sula ou rb');
        if (fim) {
          const dentro = (p) => (z === 'titulo' ? p === 1 : z === 'libertadores' ? zs[p - 1] === 'lib' || zs[p - 1] === 'pre' : zs[p - 1] === z);
          return '<div class="tabela-rola"><table class="tab"><caption>Como terminou: ' + esc(FIMNOME[z]) + '</caption><tbody>' +
            tab.map((x, k) => (dentro(k + 1) ? '<tr><td class="esq">' + escudo(x.i, 20) + link(x.i) + ' <small>(' + (k + 1) + 'º)</small></td><td><b>' + x.pts + '</b> pontos</td></tr>' : '')).join('') +
            '</tbody></table></div>';
        }
        const v = (c) => (z === 'libertadores' ? (c.lib || 0) + (c.pre || 0) : c[z] || 0);
        const lista = ch.filter((c) => v(c) >= 0.005).sort((a, b) => v(b) - v(a));
        return '<div class="tabela-rola"><table class="tab"><caption>Chance de ' + esc(ZNOME[z]) + '</caption><tbody>' +
          lista.map((c) => '<tr><td class="esq">' + escudo(c.i, 20) + link(c.i) + (L.jogos.some((j) => j.feito) ? ' <small>(' + posDe[c.i] + 'º)</small>' : '') + '</td><td class="barra-td"><span class="barra-pct" style="width:' + Math.max(2, Math.round(v(c) * 100)) + '%"></span></td><td><b>' + pct(v(c)) + '</b></td></tr>').join('') +
          '</tbody></table></div>';
      },
      rodada(arg) {
        const r = Number(arg);
        // jogos já disputados não guardam a rodada no núcleo (rodadaFeita); os que faltam, sim (j.rodada)
        const js = L.jogos.filter((j) => (j.feito ? rodadaFeita[j.id] : j.rodada) === r).sort((a, b) => (a.data < b.data ? -1 : 1));
        // uma rodada vazia não pode travar a publicação do site inteiro: some o quadro e avisa no log
        if (!js.length) { console.log('::warning::{{rodada ' + arg + '}}: nenhum jogo com essa rodada no retrato; quadro omitido'); return ''; }
        return '<div class="tabela-rola"><table class="tab tab-jogos"><caption>Rodada ' + r + '</caption><thead><tr><th class="esq">Jogo</th><th>Casa</th><th>Empate</th><th>Fora</th><th>Provável</th></tr></thead><tbody>' +
          js.map((j) => {
            const d = new Date(j.data), dia = fJogo.format(d).replace('.', '').replace(',', '');
            if (j.feito) return '<tr><td class="esq jogo2"><small>' + esc(dia) + '</small><br>' + escudo(j.h, 18) + link(j.h) + ' <b>' + j.gh + '</b><br>' + escudo(j.a, 18) + link(j.a) + ' <b>' + j.ga + '</b></td><td colspan="4"><small>encerrado</small></td></tr>';
            const p = M.prob(j.h, j.a);
            return '<tr><td class="esq jogo2"><small>' + esc(dia) + '</small><br>' + escudo(j.h, 18) + link(j.h) + '<br>' + escudo(j.a, 18) + link(j.a) + '</td><td>' + pct(p.ph) + '</td><td>' + pct(p.pd) + '</td><td>' + pct(p.pa) + '</td><td>' + p.provavel[0] + ' x ' + p.provavel[1] + '</td></tr>';
          }).join('') + '</tbody></table></div>';
      },
      time(arg) {
        const i = porSigla(arg.trim()), x = tab[posDe[i] - 1], c = ch[i];
        const resta = L.jogos.filter((j) => !j.feito && (j.h === i || j.a === i));
        if (fim) {
          const z = zs[posDe[i] - 1];
          const onde = posDe[i] === 1 ? 'Campeão' : z === 'rb' ? 'Zona de rebaixamento' : z ? 'Faixa: ' + (z === 'lib' ? 'Libertadores' : z === 'pre' ? 'pré-Libertadores' : 'Sul-Americana') : 'Fora das faixas de vaga e de queda';
          return '<div class="ficha">' + escudo(i, 44) + '<div><b>' + link(i) + '</b><span>Terminou em ' + posDe[i] + 'º, com ' + x.pts + ' pontos</span><span>' + onde + '</span></div></div>';
        }
        return '<div class="ficha">' + escudo(i, 44) + '<div><b>' + link(i) + '</b><span>' + posDe[i] + 'º · ' + x.pts + ' pontos · faltam ' + resta.length + ' jogos (até ' + (x.pts + 3 * resta.length) + ' pontos)</span>' +
          '<span>Título ' + pct(c.titulo) + ' · Libertadores ' + pct((c.lib || 0) + (c.pre || 0)) + ' · Sul-Americana ' + pct(c.sula || 0) + ' · rebaixamento ' + pct(c.rb) + '</span></div></div>';
      },
      simular(arg) {
        const i = porSigla(arg.trim());
        return '<p class="cta-simular"><a class="btn primario" href="' + volta + '#/' + app + L.times[i].slug + '">' + (fim ? 'Ver a tabela final' : 'Simular os jogos ' + (L.times[i].slug === 'chapecoense' ? 'da ' : 'do ') + esc(nome(i))) + '</a></p>';
      },
    };
  }

  return { quadros, fim };
  }

  // Markdown simples: ## título, parágrafos, - listas, > citação, | tabela |, **negrito**, *itálico*, [link](url)
  function md(txt, Q, arq) {
    const inline = (s) => esc(s).replace(/&quot;/g, '"').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>')
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, u) => '<a href="' + u.replace(/"/g, '%22') + '">' + t + '</a>');
    const out = [];
    txt.replace(/<!--[\s\S]*?-->/g, '').split(/\n{2,}/).forEach((bloco) => {
      const b = bloco.trim(); if (!b) return;
      const q = /^\{\{\s*(\w+)\s*([^}]*)\}\}$/.exec(b);
      if (q) { if (typeof Q[q[1]] !== 'function') throw new Error(arq + ': quadro desconhecido {{' + q[1] + '}}'); Q.usados++; out.push(Q[q[1]](q[2].trim())); return; }
      // tabela: | a | b | / |---|---| / | 1 | 2 |   (coluna com só número, sinal ou % fica centralizada)
      if (/^\|.*\|$/.test(b.split('\n')[0]) && /^\|[\s:|-]+\|$/.test((b.split('\n')[1] || '').trim())) {
        const ls = b.split('\n').map((l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim()));
        const corpo = ls.slice(2);
        const esq = ls[0].map((c, k) => corpo.some((r) => r[k] && !/^[+\-−]?[\d.,]+[%º]?$|^[\d]+ x [\d]+$/.test(r[k])));
        out.push('<div class="tabela-rola"><table class="tab"><thead><tr>' + ls[0].map((c, k) => '<th' + (esq[k] ? ' class="esq"' : '') + '>' + inline(c) + '</th>').join('') + '</tr></thead><tbody>' +
          corpo.map((r) => '<tr>' + r.map((c, k) => '<td' + (esq[k] ? ' class="esq"' : '') + '>' + inline(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>');
        return;
      }
      if (/^#{2,3} /.test(b)) { const n = /^(#+)/.exec(b)[1].length; out.push('<h' + n + '>' + inline(b.replace(/^#+ /, '')) + '</h' + n + '>'); return; }
      if (/^[-*] /.test(b)) { out.push('<ul>' + b.split('\n').map((l) => '<li>' + inline(l.replace(/^[-*] /, '')) + '</li>').join('') + '</ul>'); return; }
      if (/^> /.test(b)) { out.push('<blockquote>' + inline(b.replace(/^> ?/gm, '')) + '</blockquote>'); return; }
      out.push('<p>' + inline(b).replace(/\n/g, ' ') + '</p>');
    });
    return out.join('\n');
  }

  const paginas = [], publicadas = [];
  arqs.concat(nots).forEach((f) => {
    // notícia com defeito fica de fora com um aviso no log: a publicação do site não pode parar por ela
    try { pagina1(f); } catch (e) { if (!/^noticias\//.test(f)) throw e; console.log('::warning::notícia fora do ar, ' + e.message); }
  });
  function pagina1(f) {
    const slug = f.replace(/\.md$/, ''), arq = path.join('analises', f), noticia = /^noticias\//.test(f);
    const { meta, corpo } = lerArtigo(path.join(pasta, f));
    const { quadros, fim } = contexto(meta.temporada || (noticia ? '2027' : '2026'));
    const volta = noticia ? '../../../' : '../../', Q = quadros(volta);
    let html = '<h1>' + esc(meta.titulo) + '</h1>' +
      '<p class="assinatura">Por <b>' + esc(meta.autor) + '</b>, ' + esc(dataTxt(meta.data)) + (meta.rodada ? ', rodada ' + esc(meta.rodada) : '') + (meta.atualizado ? ' (atualizado em ' + esc(dataTxt(meta.atualizado)) + ')' : '') + '</p>' +
      md(corpo, Q, arq) +
      // uma nota só, no fim (antes ia embaixo de cada quadro: até 4 vezes a mesma frase na página)
      '<p class="fonte">' + (noticia ? 'As informações vêm das fontes com link no texto; a leitura é de quem assina. Achou um erro? <a href="' + volta + 'contato/">Avise a gente</a>. ' : 'O texto é a opinião de quem assina. ') + (Q.usados ? Q.nota + ' ' : '') + (noticia && !Q.usados ? '</p>' : 'Os quadros saem dos resultados da ESPN (não oficiais)' + (fim ? '.' : ' e do <a href="' + volta + 'como-funciona/">modelo do simulador</a>; não são dicas de aposta.') + '</p>');
    if (meta.rascunho) html = '<p class="aviso-rascunho">Rascunho: esta página ainda não foi publicada (não aparece no Google nem na lista de análises).</p>' + html;
    else if (meta.agendada) html = '<p class="aviso-rascunho">Agendada para ' + esc(dataTxt(meta.data)) + ': até lá não aparece no Google nem na lista de análises.</p>' + html;
    const p = { caminho: 'analises/' + slug + '/', og: meta.og || 'simulador', titulo: meta.titulo, descricao: meta.descricao, data: meta.data, autor: meta.autor, lastmod: meta.atualizado || meta.data, tipo: noticia ? 'noticia' : 'analise' };
    const ld = '<script type="application/ld+json">' + JSON.stringify({ '@context': 'https://schema.org', '@type': noticia ? 'NewsArticle' : 'Article', headline: meta.titulo, description: meta.descricao, datePublished: meta.data, dateModified: meta.atualizado || meta.data, author: { '@type': 'Person', name: meta.autor }, publisher: { '@type': 'Organization', name: 'Tapa na Gaveta' } }).replace(/</g, '\\u003c') + '</script>';
    let pagina = casca(p, html, volta, { href: volta + '#/simulador' + (noticia ? '/seriea27' : ''), rotulo: 'Simular' }).replace('</head>', '  ' + ld + '\n</head>');
    if (meta.rascunho || meta.agendada) { pagina = pagina.replace('</head>', '  <meta name="robots" content="noindex, nofollow">\n</head>'); p.semIndice = true; }
    else publicadas.push(p);
    gravar(p.caminho + 'index.html', pagina);
    paginas.push(p);
  }

  // lista de análises (só as publicadas, da mais nova para a mais antiga)
  publicadas.sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : 0));
  const noticias = publicadas.filter((p) => p.tipo === 'noticia'), textos = publicadas.filter((p) => p.tipo !== 'noticia');
  const itens = (ps, volta) => '<ul class="lista-analises">' + ps.map((p) => '<li><a href="' + volta + p.caminho + '">' + esc(p.titulo) + '</a><span>' + esc(p.descricao) + '</span><small>' + esc(p.autor) + ', ' + esc(dataTxt(p.data)) + '</small></li>').join('') + '</ul>';
  const lista = '<h1>' + (noticias.length ? 'Notícias e análises' : 'Análises') + '</h1><p class="lead">O Brasileirão, a Série B e a Champions contados por quem faz o simulador: o que cada time precisa, as contas das vagas e do rebaixamento, o balanço da temporada e o que os números mostram que a tabela esconde.</p>' +
    (noticias.length ? '<h2>Notícias</h2>' + itens(noticias.slice(0, 5), '../') + (noticias.length > 5 ? '<p><a href="noticias/">Todas as notícias</a></p>' : '') + '<h2>Análises</h2>' : '') +
    (textos.length ? itens(textos, '../') : '<p>As primeiras análises saem nos próximos dias.</p>');
  const idx = { caminho: 'analises/', og: 'simulador', titulo: 'Notícias e análises do Brasileirão', descricao: 'Análises do Tapa na Gaveta: o que cada time precisa, vagas, rebaixamento, o balanço da temporada e os números por trás da tabela.', lastmod: publicadas.length ? publicadas[0].lastmod : undefined };
  // as mais novas, para a tela inicial do site (app/abas/inicio.js) e a home estática (tools/build.js)
  gravar('analises/lista.json', JSON.stringify(noticias.slice(0, 3).concat(textos.slice(0, 6)).map((p) => ({ tipo: p.tipo, caminho: p.caminho, titulo: p.titulo, descricao: p.descricao, data: p.data, autor: p.autor }))));
  if (!publicadas.length) idx.semIndice = true;
  let pIdx = casca(idx, lista, '../');
  if (!publicadas.length) pIdx = pIdx.replace('</head>', '  <meta name="robots" content="noindex, follow">\n</head>');
  gravar('analises/index.html', pIdx);
  paginas.push(idx);
  if (noticias.length) {
    const pn = { caminho: 'analises/noticias/', og: 'simulador', titulo: 'Notícias do Brasileirão', descricao: 'Uma notícia por dia sobre o Brasileirão e os clubes da Série A, com o que ela muda na conta da tabela.', lastmod: noticias[0].lastmod };
    gravar(pn.caminho + 'index.html', casca(pn, '<h1>Notícias</h1><p class="lead">Uma por dia, sobre o Brasileirão e os clubes da Série A, com o que muda na conta da tabela.</p>' + itens(noticias, '../../'), '../../'));
    paginas.push(pn);
  }
  return paginas;
}

module.exports = gerar;
