// Monta dist/ (o que vai para o ar).
//   node tools/build.js                                   desenvolvimento (faixa de erro ligada)
//   node tools/build.js --release --site https://dominio  versão publicada
// --release grava TNG_RELEASE (site, Milhão, Fast) e DEZ_RELEASE (Draft): some a faixa de erro.
// --site    endereço definitivo: Open Graph com URL absoluta, sitemap.xml e robots.txt.
// --adsense ca-pub-XXXXXXXXXXXXXXXX (opcional; vazio = sem anúncios): põe o código do AdSense e a
//           meta de verificação em todas as páginas do site (não nos jogos) e gera o ads.txt.
// --ga      G-XXXXXXXXXX (opcional): Google Analytics nas mesmas páginas (cada aba do site conta como uma visita).
// Páginas de entrada (tools/paginas.json): título, descrição e imagem certos para o WhatsApp.
// As de cada time (simulador/<time>/) e de cada jogo (jogar/<jogo>/) saem com texto (tools/paginas-texto.js).
// Material de consulta (referencias/, apps/, ferramentas/, tapa-na-gaveta-midia/, docs/, tools/) não é publicado.
const fs = require('fs');
const path = require('path');

const raiz = path.resolve(__dirname, '..');
const dist = path.join(raiz, 'dist');
const args = process.argv.slice(2);
const release = args.includes('--release');
const iSite = args.indexOf('--site');
const site = iSite >= 0 ? String(args[iSite + 1] || '').replace(/\/+$/, '') + '/' : '';
if (iSite >= 0 && !/^https:\/\//.test(site)) throw new Error('--site precisa de um endereço https://');
const iAds = args.indexOf('--adsense');
const adsense = iAds >= 0 ? String(args[iAds + 1] || '').trim() : '';
if (adsense && !/^ca-pub-\d{10,20}$/.test(adsense)) throw new Error('--adsense precisa do ID no formato ca-pub-1234567890123456');
const iGa = args.indexOf('--ga');
const ga = iGa >= 0 ? String(args[iGa + 1] || '').trim() : '';
if (ga && !/^G-[A-Z0-9]{6,14}$/.test(ga)) throw new Error('--ga precisa do ID de medição no formato G-XXXXXXXXXX');

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });
const PUBLICAR = [
  'index.html', 'favicon.ico', 'apple-touch-icon.png', 'app', 'shared',
  'dados/brasileirao-2026.json', 'dados/elencos-escalacao.json', 'dados/times-voce-escala.json', 'dados/copas-2027.json', 'dados/estaduais-2027.json',
  'midia/escudos', 'midia/icones', 'midia/og', 'midia/campo.svg', 'midia/campo-v.svg', 'jogos', 'textos',
];
for (const item of PUBLICAR) {
  const de = path.join(raiz, item);
  if (!fs.existsSync(de)) throw new Error('falta ' + item);
  fs.cpSync(de, path.join(dist, item), { recursive: true });
}
// dados opcionais (saem do Actions; o site funciona sem eles)
const COMPETICOES = JSON.parse(fs.readFileSync(path.join(raiz, 'shared/competicoes.json'), 'utf8')).lista;
for (const f of ['dados/ultimas-escalacoes.json', 'dados/elencos-espn.json', 'dados/estatisticas-jogadores.json', 'dados/bola-de-prata.json'].concat(COMPETICOES.map((c) => c.dados), COMPETICOES.map((c) => c.jogadores), COMPETICOES.map((c) => c.xg).filter(Boolean))) {
  if (fs.existsSync(path.join(raiz, f))) fs.cpSync(path.join(raiz, f), path.join(dist, f));
}
// JSON publicados sem espaços (o retrato da ESPN é gravado indentado para ser legível no repositório)
for (const f of ['dados/brasileirao-2026.json', 'dados/elencos-escalacao.json', 'dados/times-voce-escala.json', 'dados/copas-2027.json', 'dados/estaduais-2027.json', 'shared/regras-brasileirao-2026.json', 'jogos/milhao/perguntas.json']) {
  const p = path.join(dist, f);
  fs.writeFileSync(p, JSON.stringify(JSON.parse(fs.readFileSync(p, 'utf8'))));
}
const ler = (f) => fs.readFileSync(path.join(dist, f), 'utf8');
const gravar = (f, s) => { fs.mkdirSync(path.dirname(path.join(dist, f)), { recursive: true }); fs.writeFileSync(path.join(dist, f), s); };
function marcar(f, antes, marca) {
  const html = ler(f);
  if (!html.includes(antes)) throw new Error(f + ' mudou: não achei onde marcar a versão publicada');
  gravar(f, html.replace(antes, '<script>' + marca + '</script>\n  ' + antes));
}
if (release) {
  marcar('index.html', '<script src="app/app.js">', 'window.TNG_RELEASE = true;');
  marcar('jogos/milhao/index.html', '<script src="milhao-core.js">', 'window.TNG_RELEASE = true;');
  marcar('jogos/fast/index.html', '<script src="../../shared/vendor/', 'window.TNG_RELEASE = true;');
  marcar('jogos/draft/app/index.html', '<script src="web.js">', 'window.DEZ_RELEASE = true;');
}

// ------------------------------------------------------------------ Open Graph e páginas de entrada
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const abs = (p) => (site ? site + p : p);
const { paginas } = JSON.parse(fs.readFileSync(path.join(raiz, 'tools/paginas.json'), 'utf8'));
// as páginas de cada time entram pelo tools/paginas-texto.js (abaixo)

function meta(p) {
  const img = abs('midia/og/' + p.og + '.png'), url = abs(p.caminho);
  return '<title>' + esc(p.titulo) + ' · Tapa na Gaveta</title>\n' +
    '  <meta name="description" content="' + esc(p.descricao) + '">\n' +
    (site ? '  <link rel="canonical" href="' + esc(url) + '">\n' : '') +
    '  <meta property="og:type" content="website">\n  <meta property="og:site_name" content="Tapa na Gaveta">\n  <meta property="og:locale" content="pt_BR">\n' +
    '  <meta property="og:title" content="' + esc(p.titulo) + '">\n  <meta property="og:description" content="' + esc(p.descricao) + '">\n' +
    (site ? '  <meta property="og:url" content="' + esc(url) + '">\n' : '') +
    '  <meta property="og:image" content="' + esc(img) + '">\n  <meta property="og:image:width" content="1200">\n  <meta property="og:image:height" content="630">\n' +
    '  <meta name="twitter:card" content="summary_large_image">';
}

// página inicial: troca o bloco de título/descrição/og pelo gerado
const inicio = paginas.find((p) => p.caminho === '');
let html = ler('index.html');
const ini = html.indexOf('<title>'), fim = html.indexOf('<meta property="og:locale"');
if (ini < 0 || fim < 0) throw new Error('index.html mudou: não achei o bloco de título e Open Graph');
html = html.slice(0, ini) + meta(inicio) + html.slice(html.indexOf('\n', fim) + 1);
gravar('index.html', html);

// Só redirecionam as páginas sem texto próprio (simulador/, escalacao/, jogos/, estatisticas/):
// ficam fora do sitemap e com noindex. As de cada time e de cada jogo têm conteúdo (abaixo).
const COM_TEXTO = /^(simulador\/[^/]+|jogar\/[^/]+)\/$/;
let n = 0;
paginas.filter((p) => p.caminho && !COM_TEXTO.test(p.caminho)).forEach((p) => {
  const nivel = p.caminho.split('/').filter(Boolean).length;
  const volta = '../'.repeat(nivel);
  gravar(p.caminho + 'index.html', '<!doctype html>\n<html lang="pt-BR">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width,initial-scale=1">\n  ' +
    meta(p) + '\n  <meta name="robots" content="noindex, follow">\n  <meta name="theme-color" content="#0b1640">\n  <meta http-equiv="refresh" content="0; url=' + volta + p.rota + '">\n' +
    '  <script>location.replace("' + volta + '" + "' + p.rota + '" + (location.search ? "?" + location.search.slice(1) : ""));</script>\n' +
    '</head>\n<body style="background:#0b1640;color:#f4f6fb;font:16px system-ui;padding:24px"><a href="' + volta + p.rota + '" style="color:#ffc23d">Abrir o Tapa na Gaveta</a></body>\n</html>\n');
  p.semIndice = true;
  n++;
});

// ------------------------------------------------------------------ páginas de texto estáticas
// HTML de verdade, sem redirecionar: é o que o Google e a revisão do AdSense leem sem rodar
// JavaScript. Os textos fixos moram em textos/*.html (os mesmos que o site mostra em #/sobre...);
// as páginas de cada time, do campeonato e dos jogos saem de tools/paginas-texto.js.
const TEXTOS = [
  { id: 'sobre', caminho: 'sobre/', titulo: 'Quem somos', curto: 'Quem somos', descricao: 'Quem faz o Tapa na Gaveta, o simulador do Brasileirão feito por torcedores, e de onde vêm os dados.' },
  { id: 'modelo', caminho: 'como-funciona/', titulo: 'Como funciona o simulador', curto: 'Como funciona', descricao: 'Como o Tapa na Gaveta calcula as chances de cada jogo e de título, Libertadores e rebaixamento: Poisson, forma recente, mando de campo e Monte Carlo.' },
  { id: 'desempate', caminho: 'criterios-de-desempate/', titulo: 'Critérios de desempate e vagas do Brasileirão 2026', curto: 'Desempates', descricao: 'A ordem dos critérios de desempate do Brasileirão 2026, as vagas para Libertadores e Sul-Americana, o rebaixamento e como o simulador trata cada um.' },
  { id: 'contato', caminho: 'contato/', titulo: 'Contato', curto: 'Contato', descricao: 'Fale com o Tapa na Gaveta: erros nos dados, ideias, problemas no site e parcerias.' },
  { id: 'privacidade', caminho: 'privacidade/', titulo: 'Política de privacidade', curto: 'Privacidade', descricao: 'Quais dados o Tapa na Gaveta usa, cookies, publicidade e como controlar os seus dados.' },
  { id: 'termos', caminho: 'termos/', titulo: 'Termos de uso', curto: 'Termos de uso', descricao: 'Termos de uso do Tapa na Gaveta, simulador do Brasileirão.' },
];
const appSrc = fs.readFileSync(path.join(raiz, 'app/app.js'), 'utf8');
const mEmail = /CONTATO = \{ email: '([^']*)', github: '([^']*)'/.exec(appSrc);
const contato = mEmail && mEmail[1] ? 'Escreva para <a href="mailto:' + mEmail[1] + '">' + mEmail[1] + '</a>.' : 'Mande uma mensagem pelo <a href="' + (mEmail ? mEmail[2] : '#') + '">GitHub do projeto</a>.';

// casca comum: topo com a marca e um botão para o site, o texto e a navegação entre as páginas
// cta.redirecionarComParametros: um link de cenário (?c=...) vai direto para o simulador
function casca(p, corpo, volta, cta) {
  cta = cta || { href: volta + '#/simulador/seriea27', rotulo: 'Simular' };
  const ir = cta.redirecionarComParametros
    ? '  <script>if (location.search) location.replace("' + volta + cta.redirecionarComParametros + '?" + location.search.slice(1));</script>\n' : '';
  const nav = [['brasileirao-2026/', 'Brasileirão 2026'], ['analises/noticias/', 'Notícias'], ['analises/', 'Análises']].concat(TEXTOS.map((x) => [x.caminho, x.curto]), [['jogar/draft/', 'Football Draft'], ['jogar/milhao/', 'Jogo do Milhão'], ['jogar/fast/', 'Fast Football']]);
  // semIndice: página fora do Google (noindex), do sitemap e dos anúncios; continua no ar para quem chega por link
  const robots = p.semIndice ? '  <meta name="robots" content="noindex, follow">\n' : '';
  return '<!doctype html>\n<html lang="pt-BR">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width,initial-scale=1">\n' + ir + robots + '  ' + meta(p) +
    '\n  <meta name="theme-color" content="#0b1640">\n  <link rel="icon" href="' + volta + 'favicon.ico" sizes="48x48">\n  <link rel="icon" href="' + volta + 'app/icones/favicon.svg" type="image/svg+xml">\n  <link rel="icon" href="' + volta + 'app/icones/favicon-192.png" type="image/png" sizes="192x192">\n  <link rel="apple-touch-icon" href="' + volta + 'apple-touch-icon.png">\n  <link rel="stylesheet" href="' + volta + 'app/app.css">\n</head>\n<body>\n' +
    '  <header class="head"><div class="wrap head-row"><a class="marca" href="' + volta + '" aria-label="Tapa na Gaveta, início"><b style="font:900 19px var(--f-num);color:#fff;white-space:nowrap;display:inline-block;transform:skewX(-6deg)">tapa na <span style="color:#ffc23d">gaveta</span></b></a><span class="sp"></span>' +
    '<a class="btn primario" style="background:var(--gold);border-color:var(--gold);color:#0b1640;white-space:nowrap" href="' + esc(cta.href) + '">' + esc(cta.rotulo) + '</a></div></header>\n' +
    '  <main class="wrap"><article class="texto">' + corpo + '<nav class="texto-nav" aria-label="Mais do Tapa na Gaveta">' +
    nav.map(([c, nome]) => '<a href="' + volta + c + '"' + (c === p.caminho ? ' aria-current="page"' : '') + '>' + nome + '</a>').join('') +
    '<a href="' + volta + '">Início</a></nav></article></main>\n</body>\n</html>\n';
}

TEXTOS.forEach((t) => {
  const corpo = fs.readFileSync(path.join(raiz, 'textos', t.id + '.html'), 'utf8').replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<span data-contato><\/span>/g, contato)
    .replace(/href="#\/(sobre|modelo|privacidade|termos|desempate|contato)"/g, (m, k) => 'href="../' + TEXTOS.find((x) => x.id === k).caminho + '"')
    .replace(/href="#\//g, 'href="../#/')
    .replace(/href="(brasileirao-2026|jogar|simulador)\//g, 'href="../$1/');
  const p = { caminho: t.caminho, og: 'simulador', titulo: t.titulo, descricao: t.descricao };
  gravar(t.caminho + 'index.html', casca(p, corpo, '../'));
  paginas.push(p);
});
const geradas = require('./paginas-texto.js')({ raiz, gravar, casca, esc }).concat(require('./analises.js')({ raiz, gravar, casca, esc }));
// troca as entradas antigas (só redirecionamento) pelas páginas com texto
geradas.forEach((g) => {
  const k = paginas.findIndex((p) => p.caminho === g.caminho);
  if (k >= 0) paginas[k] = g; else paginas.push(g);
});

// ------------------------------------------------------------------ página inicial em HTML
// O site abre pelo app.js (rotas com #), que o Google e a revisão do AdSense nem sempre rodam. O
// bloco <article class="texto"> do index.html é o que eles leem: aqui ele vira a porta de entrada de
// verdade, com o campeonato, as análises mais novas, os jogos e quem faz. O app.js troca ao abrir.
{
  const C = require('../shared/simulador-core.js');
  const liga = JSON.parse(fs.readFileSync(path.join(raiz, 'dados/brasileirao-2026.json'), 'utf8'));
  const regras = JSON.parse(fs.readFileSync(path.join(raiz, 'shared/regras-brasileirao-2026.json'), 'utf8'));
  const L = C.preparar(liga, regras), tab = C.tabela(L, {}), zs = C.zonasTab(L, tab);
  const faltam = L.jogos.filter((j) => !j.feito).length;
  const CURTO = { athletico: 'Athletico', atleticomg: 'Atlético-MG', bragantino: 'Bragantino', sp: 'São Paulo', vasco: 'Vasco' };
  const nome = (i) => CURTO[L.times[i].slug] || L.times[i].nome;
  const lk = (i) => '<a href="simulador/' + L.times[i].slug + '/">' + esc(nome(i)) + '</a>';
  const juntar = (xs) => xs.join(', ').replace(/, ([^,]*)$/, ' e $1');
  const naZona = (id) => tab.filter((x, k) => zs[k] === id).map((x) => lk(x.i));
  const lider = tab[0];
  const campeonato = faltam
    ? '<p>Faltam ' + faltam + ' jogos. ' + lk(lider.i) + ' lidera com ' + lider.pts + ' pontos, ' + (lider.pts - tab[1].pts) + ' à frente ' + (L.times[tab[1].i].slug === 'chapecoense' ? 'da ' : 'do ') + lk(tab[1].i) + '. No <a href="#/simulador">simulador</a> dá para chutar cada placar que falta e ver onde cada time termina; o <a href="brasileirao-2026/">panorama do campeonato</a> traz a tabela, os jogos e as chances de todo mundo.</p>'
    : '<p>O campeonato terminou com ' + (L.times[lider.i].slug === 'chapecoense' ? 'a ' : 'o ') + lk(lider.i) + (L.times[lider.i].slug === 'chapecoense' ? ' campeã, ' : ' campeão, ') + lider.pts + ' pontos em 38 jogos. ' +
      (() => {
        // vagas pela tabela (do 1º para baixo, sem buraco) e quem entrou por fora (finalista da Copa do Brasil)
        let k = 0; const pela = [];
        while (k < tab.length && (zs[k] === 'lib' || zs[k] === 'pre')) pela.push(lk(tab[k++].i));
        const fora = tab.filter((x, j) => j >= k && (zs[j] === 'lib' || zs[j] === 'pre')).map((x) => lk(x.i));
        return pela.length ? 'Foram à Libertadores ' + juntar(pela) + (fora.length ? ', além ' + (fora.length > 1 ? 'de ' : 'do ') + juntar(fora) + ', pela Copa do Brasil' : '') + '; ' : '';
      })() +
      'caíram ' + juntar(naZona('rb')) + '. A <a href="brasileirao-2026/">tabela final com as vagas</a> está no ar, e no <a href="#/simulador">simulador</a> dá para refazer a temporada com os seus placares.</p>';
  const competicoes = JSON.parse(fs.readFileSync(path.join(raiz, 'shared/competicoes.json'), 'utf8')).lista.map((c) => c.rotulo);
  let ultimas = [];
  try { ultimas = JSON.parse(ler('analises/lista.json')); } catch (e) { /* sem análises publicadas */ }
  const dataTxt = (iso) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso + 'T12:00:00-03:00'));
  const corpo =
    '<h1>Simulador do Brasileirão feito por torcedores</h1>' +
    '<p class="lead">O Tapa na Gaveta é um simulador de campeonato: você chuta os placares dos jogos que faltam, vê a tabela mudar na hora e descobre onde o seu time termina, com os critérios de desempate do regulamento e as chances de título, vaga e rebaixamento calculadas por um modelo aberto.</p>' +
    '<p>Dá para simular ' + juntar(competicoes.map(esc)) + '. Também tem estatísticas da temporada, montagem de escalação e três jogos de futebol.</p>' +
    '<p class="cta"><a class="btn primario" href="#/simulador/seriea27">Abrir o simulador</a></p>' +
    '<h2>Brasileirão 2027</h2><p>A tabela básica da CBF já saiu e os 380 jogos estão no <a href="#/simulador/seriea27">simulador da Série A 2027</a>, rodada por rodada. Na <a href="#/palpite/serieb">Série B 2027</a>, que começa em março e ainda não tem jogos marcados, dá para montar a classificação final com os 20 clubes.</p>' +
    '<h2>Brasileirão 2026</h2>' + campeonato +
    [['noticia', 'Notícias'], ['analise', 'Análises mais recentes']].map(([tipo, h]) => [h, ultimas.filter((a) => a.tipo === tipo)]).map(([h, xs]) => (xs.length ? '<h2>' + h + '</h2><ul class="lista-analises">' + xs.map((a) => '<li><a href="' + esc(a.caminho) + '">' + esc(a.titulo) + '</a><span>' + esc(a.descricao) + '</span><small>' + esc(a.autor) + ', ' + esc(dataTxt(a.data)) + '</small></li>').join('') + '</ul>' : '')).join('') + (ultimas.length ? '<p><a href="analises/">Todas as notícias e análises</a></p>' : '') +
    '<h2>Os jogos</h2><ul>' +
    '<li><a href="jogar/milhao/">Jogo do Milhão do Futebol</a>: quiz de 16 perguntas, de R$ 1 mil a R$ 1 milhão, com futebol brasileiro, europeu, Copa do Mundo e um modo só de escudos.</li>' +
    '<li><a href="jogar/draft/">Football Draft</a>: sorteie clubes e seleções de várias épocas, escolha um jogador de cada e leve o seu time para uma campanha inteira.</li>' +
    '<li><a href="jogar/fast/">Fast Football</a>: futebol relâmpago numa arena redonda, com uma barra giratória no meio que muda o rumo da bola.</li></ul>' +
    '<h2>Quem faz</h2><p>Somos seis amigos, engenheiros civis formados na Poli-USP, que passavam as últimas rodadas fazendo conta no guardanapo. Os dados vêm da ESPN e são atualizados duas vezes por dia; o modelo está explicado em <a href="como-funciona/">como funciona</a> e os desempates em <a href="criterios-de-desempate/">critérios de desempate</a>. Mais sobre a gente em <a href="sobre/">quem somos</a>; erros e ideias, pelo <a href="contato/">contato</a>.</p>' +
    '<p>Leia também a nossa <a href="privacidade/">política de privacidade</a> e os <a href="termos/">termos de uso</a>.</p>';
  const h = ler('index.html'), a = h.indexOf('<article class="texto">'), b = h.indexOf('</article>', a);
  if (a < 0 || b < 0) throw new Error('index.html mudou: não achei o <article class="texto"> da página inicial');
  gravar('index.html', h.slice(0, a) + '<article class="texto">' + corpo + h.slice(b));
  const ini = paginas.find((p) => p.caminho === '');
  if (ini) ini.lastmod = [ultimas.map((a) => a.data).sort().pop() || '', ultimaRodada(L)].sort().pop();
  const pan = paginas.find((p) => p.caminho === 'brasileirao-2026/');
  if (pan) pan.lastmod = ultimaRodada(L);
}
// data do último jogo disputado (o que muda as páginas feitas dos dados)
function ultimaRodada(L) {
  return L.jogos.filter((j) => j.feito).map((j) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(j.data))).sort().pop() || '';
}

// ------------------------------------------------------------------ sitemap e robots
// lastmod só onde a data é verdadeira (análise: data ou "atualizado"; campeonato: último jogo).
// Data de build em tudo diz ao Google que tudo mudou hoje, o que ele aprende a ignorar.
if (site) {
  gravar('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    paginas.filter((p) => !p.semIndice).map((p) => '  <url><loc>' + esc(abs(p.caminho)) + '</loc>' + (p.lastmod ? '<lastmod>' + p.lastmod + '</lastmod>' : '') + '</url>').join('\n') + '\n</urlset>\n');
  gravar('robots.txt', 'User-agent: *\nAllow: /\nSitemap: ' + site + 'sitemap.xml\n');
} else {
  gravar('robots.txt', 'User-agent: *\nAllow: /\n');
}

// ------------------------------------------------------------------ AdSense e Google Analytics
// Nas páginas do site (os jogos ficam de fora: abrem num iframe; as que só redirecionam também).
// AdSense: código dos anúncios automáticos + meta de verificação; ads.txt na raiz.
// Analytics: nas páginas estáticas a visita conta sozinha; na página do site (index.html), que
// troca de aba sem recarregar, cada rota (#/simulador/flamengo...) é enviada como uma visita,
// com o título da aba e sem os parâmetros do link (os placares de um cenário não vão para o Google).
function tagAnalytics(spa) {
  return '<script async src="https://www.googletagmanager.com/gtag/js?id=' + ga + '"></script>\n  ' +
    '<script>window.dataLayer = window.dataLayer || []; function gtag() { dataLayer.push(arguments); } gtag("js", new Date());' +
    (spa ? ' gtag("config", "' + ga + '", { send_page_view: false });' +
      ' (function () { var ultima = null; function visita() { var r = (location.hash || "#/").split("?")[0]; if (r === "#") r = "#/"; if (r === ultima) return; ultima = r;' +
      ' setTimeout(function () { gtag("event", "page_view", { page_location: location.origin + location.pathname + r, page_title: document.title }); }, 500); }' +
      ' window.addEventListener("hashchange", visita); visita(); })();'
      : ' gtag("config", "' + ga + '");') + '</script>\n';
}
if (adsense || ga) {
  const ads = adsense ? '<meta name="google-adsense-account" content="' + adsense + '">\n  ' +
    '<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + adsense + '" crossorigin="anonymous"></script>\n' : '';
  let k = 0;
  const varrer = (d) => fs.readdirSync(path.join(dist, d), { withFileTypes: true }).forEach((e) => {
    const rel = d ? d + '/' + e.name : e.name;
    if (e.isDirectory()) { if (!/^(jogos|app|shared|dados|midia|textos)$/.test(rel)) varrer(rel); return; }
    if (e.name !== 'index.html') return;
    const h = ler(rel);
    if (h.includes('http-equiv="refresh"')) return;                    // só redireciona: nem anúncio nem Analytics
    if (!h.includes('</head>')) throw new Error(rel + ': sem </head> para o AdSense/Analytics');
    const foraDoGoogle = h.includes('name="robots" content="noindex');  // páginas dos times, rascunhos: só Analytics
    const tags = (ga ? tagAnalytics(rel === 'index.html') : '') + (ads && !foraDoGoogle ? (ga ? '  ' : '') + ads : '');
    if (!tags) return;
    gravar(rel, h.replace('</head>', '  ' + tags + '</head>')); k++;
  });
  varrer('');
  if (adsense) gravar('ads.txt', 'google.com, ' + adsense.replace(/^ca-/, '') + ', DIRECT, f08c47fec0942fa0\n');
  console.log((adsense ? 'AdSense ' + adsense + (ga ? ' e ' : '') : '') + (ga ? 'Analytics ' + ga : '') + ' em ' + k + ' páginas' + (adsense ? ', ads.txt gravado' : ''));
}

// ------------------------------------------------------------------ versão (cache)
// O GitHub Pages manda o navegador guardar tudo por 10 min, sempre no mesmo endereço: depois de
// publicar, o celular podia juntar app.js novo com app.css velho (ou o contrário). Agora cada
// publicação tem uma versão (resumo do conteúdo) e os arquivos são pedidos como app.js?v=VERSÃO:
// mudou um byte, muda o endereço e o navegador baixa de novo; não mudou, usa o que já tem.
// versao.json (pedido sem cache) avisa a página aberta que saiu uma versão nova.
const crypto = require('crypto');
const VERSAO = (() => {
  const h = crypto.createHash('sha1');
  const ir = (d) => fs.readdirSync(path.join(dist, d), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1)).forEach((e) => {
    const rel = d ? d + '/' + e.name : e.name;
    if (e.isDirectory()) return ir(rel);
    if (/\.(html|xml|txt)$/.test(e.name)) return;           // as páginas apontam para a versão; não entram nela
    h.update(rel); h.update(fs.readFileSync(path.join(dist, rel)));
  });
  ir('');
  return h.digest('hex').slice(0, 10);
})();
{
  let k = 0;
  const comV = (s) => s.replace(/((?:\.\.\/)*app\/(?:app\.css|app\.js|efeitos\.js))(["'])/g, '$1?v=' + VERSAO + '$2');
  const varrer = (d) => fs.readdirSync(path.join(dist, d), { withFileTypes: true }).forEach((e) => {
    const rel = d ? d + '/' + e.name : e.name;
    if (e.isDirectory()) { if (!/^(jogos|app|shared|dados|midia|textos)$/.test(rel)) varrer(rel); return; }
    if (!e.name.endsWith('.html')) return;
    let h = ler(rel);
    const novo = comV(h).replace(/(<script src="(?:\.\.\/)*app\/app\.js)/, '<script>window.TNG_V = "' + VERSAO + '";</script>\n  $1');
    if (novo !== h) { gravar(rel, novo); k++; }
  });
  varrer('');
  // o worker carrega o modelo por conta própria
  const w = ler('shared/simulador-worker.js');
  if (!w.includes("importScripts('simulador-core.js')")) throw new Error('simulador-worker.js mudou: não achei o importScripts');
  gravar('shared/simulador-worker.js', w.replace("importScripts('simulador-core.js')", "importScripts('simulador-core.js?v=" + VERSAO + "')"));
  if (!ler('index.html').includes('window.TNG_V')) throw new Error('index.html sem a versão');
  gravar('versao.json', JSON.stringify({ v: VERSAO, em: new Date().toISOString() }));
  console.log('versão ' + VERSAO + ' em ' + k + ' páginas');
}

// ------------------------------------------------------------------ conferências
let bytes = 0;
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
  const p = path.join(d, e.name);
  if (e.isDirectory()) walk(p); else bytes += fs.statSync(p).size;
});
walk(dist);
let pagina = 0, gz = 0;
const zlib = require('zlib');
for (const f of ['index.html', 'app/app.css', 'app/app.js', 'app/abas/simulador.js', 'shared/simulador-core.js', 'shared/espn.js', 'shared/regras-brasileirao-2026.json', 'dados/brasileirao-2026.json',
  'shared/fonts/archivo-latin-variable.woff2']) {
  pagina += fs.statSync(path.join(dist, f)).size;
  gz += zlib.gzipSync(fs.readFileSync(path.join(dist, f))).length;
}
if (JSON.stringify(fs.readdirSync(dist)).includes('CHAVE')) throw new Error('algo com "CHAVE" no nome foi para o ar');
console.log(`dist/ pronto: ${(bytes / 1048576).toFixed(1)} MB, ${n} páginas de entrada, ${paginas.filter((p) => !p.semIndice && p.caminho).length} páginas com texto, página inicial (sem imagens) ${(pagina / 1024).toFixed(0)} KB, ${(gz / 1024).toFixed(0)} KB com gzip · ` +
  `${release ? 'versão publicada' : 'desenvolvimento'}${site ? ' · ' + site : ' · sem --site (Open Graph com endereço relativo)'}`);
