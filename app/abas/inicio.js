/* Tela inicial: o que é o site (no começo), atalhos para as seções e para o simulador de cada
   time, e o "quem somos" no fim. */
(function () {
  'use strict';
  const T = window.TNG;
  const { esc } = T;
  const SETA = '<svg class="seta" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13m-5-6 6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const SECOES = [
    { id: 'palpite', n: '00', t: 'Série A 2027', p: 'Coloque os 20 times na posição em que você acha que cada um termina e mande a tabela pro grupo.' },
    { id: 'simulador', n: '01', t: 'Simulador', p: 'Chute os placares que faltam, veja a tabela mudar na hora e revele a classificação final time a time.' },
    { id: 'escalacao', n: '02', t: 'Escalação', p: 'Comece pela escalação do último jogo, mexa no time, crie jogadores e mande a imagem pro grupo.' },
    { id: 'estatisticas', n: '03', t: 'Estatísticas', p: 'Artilheiros, ataques e defesas e as campanhas em casa e fora, no Brasil e na Europa.' },
    { id: 'jogos', n: '04', t: 'Jogos', p: 'Jogo do Milhão, Football Draft e Fast Football, os nossos jogos de futebol.' },
  ];

  T.aba('inicio', {
    titulo: 'Simulador do Brasileirão 2026',
    descricao: 'Simule os jogos que faltam do Brasileirão 2026, veja as chances de título, Libertadores e rebaixamento do seu time e compartilhe a tabela final.',
    render(view) {
      view.innerHTML =
        '<section class="sim-topo ini-topo"><div class="page-head">' +
        '<h1>A tabela do jeito que você acha que vai terminar</h1>' +
        '<div class="ini-cta"><a class="btn primario" href="#/simulador">Simular agora' + SETA + '</a><a class="link-btn claro" href="#/modelo">Como funciona</a></div></div></section>' +
        '<div class="sec-title"><h2>Simule pelo seu time</h2></div>' +
        '<div class="ini-times">' + T.TIMES_RODAPE.map(([slug, n]) =>
          '<a href="#/simulador/' + slug + '" aria-label="Simulador ' + esc(n) + '"><img src="midia/escudos/' + slug + '.png" alt="" width="40" height="40" loading="lazy"><span>' + esc(n.replace(/^d[oa] /, '')) + '</span></a>').join('') + '</div>' +
        '<div class="sec-title"><h2>O que tem aqui</h2></div>' +
        '<ul class="ini-secoes">' + SECOES.map((s) =>
          '<li><a href="#/' + s.id + '"><b>' + s.t + '</b><p>' + s.p + '</p>' + SETA + '</a></li>').join('') + '</ul>' +
        '<div class="ini-analises" hidden><div class="sec-title"><h2>Análises</h2></div><ul class="ini-secoes"></ul></div>' +
        '<section class="ini-sobre"><div class="ini-sobre-in">' +
        '<h2>Seis amigos, uma calculadora e muita reta final</h2>' +
        '<p>Somos seis amigos, engenheiros civis formados na USP. A gente passava as últimas rodadas fazendo conta no guardanapo: quantos pontos faltam, quem pega quem, o que precisa acontecer. Montamos o simulador que queríamos usar, com dados atualizados todo dia e um modelo de probabilidades aberto.</p>' +
        '<p class="ini-links"><a href="#/sobre">Leia mais sobre o projeto</a><a href="#/modelo">Como as chances são calculadas</a></p></div></section>';
      // as análises mais novas (analises/lista.json só existe no build publicado; no desenvolvimento
      // e no Artifact o bloco fica escondido, sem pedir um arquivo que não está lá)
      if (T.RELEASE && !T.ARTIFACT) fetch('analises/lista.json').then((r) => (r.ok ? r.json() : [])).then((lista) => {
        const box = view.querySelector('.ini-analises');
        if (!box || !lista.length) return;
        box.querySelector('ul').innerHTML = lista.slice(0, 3).map((a) =>
          '<li><a href="' + esc(a.caminho) + '"><b>' + esc(a.titulo) + '</b><p>' + esc(a.descricao) + '</p>' + SETA + '</a></li>').join('') +
          '<li><a href="analises/"><b>Todas as análises</b><p>O balanço da temporada, as contas das vagas e o que os números mostram.</p>' + SETA + '</a></li>';
        box.hidden = false;
      }).catch(() => { /* sem lista: a tela inicial segue sem o bloco */ });
      return null;
    },
  });
})();
