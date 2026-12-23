// Confere uma notícia antes de publicar (docs/NOTICIAS.md).
//   node tools/conferir-noticia.js analises/noticias/AAAA-MM-DD-assunto.md [--so-ela]
// --so-ela: exige também que a branch só mude arquivos de analises/noticias/ em relação a origin/main.
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const raiz = path.join(__dirname, '..'), arq = process.argv[2], erros = [];
const ruim = (m) => erros.push(m);
if (!arq || !fs.existsSync(arq)) { console.error('uso: node tools/conferir-noticia.js analises/noticias/<arquivo>.md'); process.exit(2); }
const nome = path.basename(arq), pasta = path.join(raiz, 'analises/noticias');
if (path.resolve(path.dirname(arq)) !== pasta) ruim('o arquivo precisa estar em analises/noticias/');
if (!/^\d{4}-\d{2}-\d{2}-[a-z0-9-]{5,70}\.md$/.test(nome)) ruim('nome do arquivo: AAAA-MM-DD-assunto.md, sem acento');
const cab = (t) => { const m = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(t.replace(/\r\n/g, '\n')); if (!m) return null; const o = {}; m[1].split('\n').forEach((l) => { const k = l.indexOf(':'); if (k > 0) o[l.slice(0, k).trim()] = l.slice(k + 1).trim(); }); return { meta: o, corpo: m[2] }; };
const a = cab(fs.readFileSync(arq, 'utf8'));
if (!a) { console.error('falta o cabeçalho entre --- e ---'); process.exit(1); }
const { meta, corpo } = a, hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
['titulo', 'descricao', 'data', 'autor', 'rascunho'].forEach((k) => { if (!meta[k]) ruim('falta "' + k + '" no cabeçalho'); });
if (meta.data !== nome.slice(0, 10)) ruim('a data do cabeçalho é diferente da do nome do arquivo');
if (meta.data > hoje) ruim('data no futuro');
if (!/^n[ãa]o$/i.test(meta.rascunho || '')) ruim('rascunho precisa ser "não"');
if ((meta.titulo || '').length > 100) ruim('título com ' + meta.titulo.length + ' caracteres (até 100)');
const td = (meta.descricao || '').length; if (td < 80 || td > 170) ruim('descrição com ' + td + ' caracteres (80 a 170)');
// repetida: mesmo dia ou título quase igual (metade das palavras longas em comum)
const pal = (t) => new Set((t || '').toLowerCase().match(/[a-zà-ú]{5,}/g) || []), meu = pal(meta.titulo);
fs.readdirSync(pasta).filter((f) => f.endsWith('.md') && f !== nome).forEach((f) => {
  if (f.slice(0, 10) === nome.slice(0, 10)) ruim('já existe notícia deste dia: ' + f);
  const o = cab(fs.readFileSync(path.join(pasta, f), 'utf8')), s = pal(o && o.meta.titulo), n = [...meu].filter((p) => s.has(p)).length;
  if (n >= 4 && n / meu.size > 0.6) ruim('título parecido demais com ' + f);
});
// texto
const links = [...corpo.matchAll(/\]\(([^)\s]+)\)/g)].map((m) => m[1]);
const hosts = new Set(links.filter((u) => /^https:\/\//.test(u)).map((u) => new URL(u).hostname.replace(/^www\./, '')).filter((h) => h !== 'tapanagaveta.com.br'));
const dados = meta.pauta === 'dados';                    // texto só com os nossos números, sem notícia de fora
if (!dados && hosts.size < 2) ruim('precisa de links de pelo menos 2 sites diferentes (tem ' + hosts.size + '); texto só com os nossos dados leva "pauta: dados" no cabeçalho');
links.filter((u) => !/^https:\/\//.test(u) && !/^\.\.\/\.\.\/\.\.\//.test(u)).forEach((u) => ruim('link estranho: ' + u));
if (links.some((u) => /bet365|betano|sportingbet|betfair|\bbet\b|aposta/i.test(u))) ruim('link de casa de aposta');
const limpo = corpo.replace(/<!--[\s\S]*?-->/g, '').replace(/\{\{[^}]*\}\}/g, '').replace(/\]\([^)]*\)/g, ']').replace(/[[\]*#>]/g, '');
const n = (limpo.match(/[\wÀ-ú]+/g) || []).length; if (n < 230 || n > 600) ruim(n + ' palavras (250 a 500)');
if (/[—–]/.test(corpo + meta.titulo + meta.descricao)) ruim('tem travessão');
[/mesa de bar/i, /não é só .{1,60}, é /i, /vale (destacar|ressaltar|lembrar que)/i, /resta saber/i, /em um cenário/i, /promete (ser|muito|agitar)/i, /divisor de águas/i, /no mundo do futebol/i, /odds|palpite de aposta/i]
  .forEach((r) => { const m = r.exec(limpo); if (m) ruim('expressão vetada: "' + m[0] + '"'); });
(limpo.match(/[“"][^”"]+[”"]/g) || []).forEach((q) => { if (q.split(/\s+/).length >= 15) ruim('citação longa: ' + q.slice(0, 50)); });
if ((corpo.match(/^## /gm) || []).length > 3) ruim('mais de 3 subtítulos');
if (/<(script|iframe|img|style)/i.test(corpo)) ruim('HTML no texto');
if (process.argv.includes('--so-ela')) {
  const mud = cp.execSync('git diff --name-only origin/main...HEAD', { cwd: raiz, encoding: 'utf8' }).trim().split('\n').filter(Boolean);
  if (mud.length !== 1 || mud[0] !== 'analises/noticias/' + nome) ruim('a branch deveria mudar só esta notícia, mas muda: ' + (mud.join(', ') || 'nada'));
}
if (erros.length) { erros.forEach((e) => console.log('- ' + e)); process.exit(1); }
console.log('ok: ' + n + ' palavras, ' + hosts.size + ' fontes');
