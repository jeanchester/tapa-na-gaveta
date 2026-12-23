"""Auditoria do site: percorre todas as rotas, competições, times e controles, e escreve um relatório.

Uso (com o servidor no ar: python serve.py):
  python tools/auditar.py                 # relatório em tools/saida/auditoria.md (código de saída 1 se houver defeito)
  python tools/auditar.py --rapido        # só um time por competição e um tamanho de tela

O que confere, em 390 px (celular) e 1280 px (computador):
  - console: qualquer erro ou exceção, e requisições do próprio site que falharam;
  - layout: rolagem horizontal, texto cortado, alvos de toque pequenos, escudos que não carregaram,
    nomes de time sumidos nas tabelas;
  - coerência: zonas do regulamento (sem buraco nem sobreposição), colunas da tabela de chances, legenda
    igual às zonas, tabela de chances com o total certo por coluna;
  - navegação: cada aba, cada visual, cada competição, cada time (rota própria), cada link do topo e do
    rodapé, voltar do navegador, link de cenário, compartilhar (imagens geradas não podem sair em branco),
    revelação da tabela, preencher e sortear placares;
  - Libertadores e Sul-Americana 2027: prévia, sorteio dos grupos (4 por grupo, país), mata-mata até o
    campeão, link do torneio e as três imagens;
  - acabamento (docs/CRAFT.md): o primeiro jogo do simulador inteiro na primeira tela do celular, com e
    sem time escolhido; CSS sem `transition: all`, sem `ease-in`, sem `scale(0)`, com no máximo três raios
    (fora a pílula, círculos e ícones de app) e sem degradê decorativo novo; o mesmo nome para "simular o
    que falta" no celular e no computador.
Os defeitos entram no relatório com a rota, o tamanho da tela e o que foi visto. As "ideias" são
observações que não quebram nada, mas valem uma olhada.
"""
import json
import os
import subprocess
import sys
import time

from playwright.sync_api import sync_playwright

BASE = 'http://localhost:8780/'
AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
SAIDA = os.path.join(AQUI, 'saida')
RAPIDO = '--rapido' in sys.argv
TELAS = [(390, 844)] if RAPIDO else [(390, 844), (1280, 800)]

defeitos, ideias, passos = [], [], []


def ruim(onde, msg):
    defeitos.append(f'{onde}: {msg}')


def ideia(onde, msg):
    ideias.append(f'{onde}: {msg}')


def esperar(pg):
    pg.wait_for_function("document.querySelector('#conteudo') && !document.querySelector('#conteudo').hasAttribute('aria-busy') && !document.querySelector('.carregando')", timeout=15000)
    pg.evaluate('document.fonts.ready')
    try:
        pg.wait_for_load_state('networkidle', timeout=4000)
    except Exception:  # noqa: BLE001  (jogos com animação contínua nunca ficam ociosos)
        pass
    pg.wait_for_timeout(250)


def clicar(pg, sel):
    """Clica no primeiro elemento (visível ou não, para poder testar a ação de qualquer aba)."""
    return pg.evaluate("(s) => { const e = [...document.querySelectorAll(s)].find((x) => x.offsetParent) || document.querySelector(s); if (!e) return false; e.click(); return true; }", sel)


def abrir(pg, rota, onde):
    pg.goto('about:blank')
    pg.goto(f'{BASE}?offline{rota}')
    try:
        esperar(pg)
    except Exception as e:  # noqa: BLE001
        ruim(onde, f'não terminou de carregar ({str(e)[:80]})')
        return False
    return True


def layout(pg, onde, larg):
    """Defeitos de layout da tela aberta agora."""
    sw = pg.evaluate('document.documentElement.scrollWidth')
    if sw > larg + 1:
        ruim(onde, f'rolagem horizontal ({sw}px numa tela de {larg}px)')
    cortados = pg.evaluate("""[...document.querySelectorAll('.tbl td.t span, .time span, .nav a, .btn, .po-nome b, .rs-time b')]
        .filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).textOverflow !== 'ellipsis')
        .map(e => e.textContent.trim().slice(0, 40))""")
    if cortados:
        ruim(onde, f'texto cortado: {sorted(set(cortados))[:6]}')
    # nome do time sumido: vale se a tabela está na tela e nem o nome nem a sigla aparecem (o CSS pode esconder o span)
    sumidos = pg.evaluate("""[...document.querySelectorAll('.tbl tbody th.t')].filter(th => {
        const tbl = th.closest('.tbl'); if (!tbl.offsetParent) return false;
        const vis = [...th.querySelectorAll('span, abbr')].some(e => getComputedStyle(e).display !== 'none' && e.textContent.trim() && e.getBoundingClientRect().width > 4);
        return !vis;
      }).length""")
    if sumidos:
        ruim(onde, f'{sumidos} nomes de time sem aparecer nas tabelas')
    # tabelas: cada título de coluna visível tem de ficar em cima da sua coluna de números (a mesma posição na horizontal)
    desalinhadas = pg.evaluate("""[...document.querySelectorAll('table.tbl')].filter(t => t.offsetParent).map(t => {
        const vis = (c) => [...c.children].filter(e => getComputedStyle(e).display !== 'none');
        const h = t.querySelector('thead tr'), r = t.querySelector('tbody tr:not(.dist-linha)');
        if (!h || !r) return null;
        const H = vis(h), R = vis(r);
        if (H.length > 1 && H.length !== R.length - 0 && H.length + 1 !== R.length) return t.className + ': ' + H.length + ' títulos x ' + R.length + ' células';
        const hr = H.map((e) => e.getBoundingClientRect()), rr = R.map((e) => e.getBoundingClientRect());
        const off = hr.slice().reverse().findIndex((x, k) => { const y = rr[rr.length - 1 - k]; return y && !H[H.length - 1 - k].getAttribute('colspan') && Math.abs((x.left + x.right) / 2 - (y.left + y.right) / 2) > 6; });
        return off >= 0 ? t.className + ': título "' + H[H.length - 1 - off].textContent.trim() + '" fora da sua coluna' : null;
      }).filter(Boolean)""")
    if desalinhadas:
        ruim(onde, f'colunas desalinhadas: {desalinhadas}')
    # playoff: cada título do cabeçalho fica em cima da sua coluna de números
    po_desalinhado = pg.evaluate("""[...document.querySelectorAll('.po-card')].filter(c => c.offsetParent).map(c => {
        const h = [...c.querySelectorAll('.po-cols > span')], r = c.querySelector('.po-time');
        const cel = [...r.children];
        if (h.length !== cel.length) return h.length + ' títulos x ' + cel.length + ' colunas';
        const bad = h.findIndex((e, k) => e.textContent.trim() && Math.abs(e.getBoundingClientRect().right - cel[k].getBoundingClientRect().right) > 3);
        return bad >= 0 ? 'título "' + h[bad].textContent.trim() + '" fora da coluna' : null;
      }).filter(Boolean)""")
    if po_desalinhado:
        ruim(onde, f'playoff: {po_desalinhado[0]}')
    # sigla pela metade ("B" para o B04 da Bundesliga) e título de seção vazando da caixa (nome comprido de time)
    curtas = pg.evaluate("[...document.querySelectorAll('abbr.sig')].filter(e => e.textContent.trim().length < 3).map(e => e.textContent + ' (' + e.title + ')')")
    if curtas:
        ruim(onde, f'sigla com menos de 3 letras: {sorted(set(curtas))[:5]}')
    vazando = pg.evaluate("""[...document.querySelectorAll('.sec-title h2')].filter(h => h.offsetParent
        && h.getBoundingClientRect().right > h.parentElement.getBoundingClientRect().right + 1).map(h => h.textContent.trim())""")
    if vazando:
        ruim(onde, f'título vazando para fora da tela: {vazando[:3]}')
    # a competição aberta tem de estar à vista na fileira (no celular, a Premier ficava escondida à direita)
    fora = pg.evaluate("""[...document.querySelectorAll('.comp-sel a[aria-current="page"]')].filter(a => {
        const r = a.getBoundingClientRect(), n = a.parentElement.getBoundingClientRect();
        return a.offsetParent && (r.left < Math.max(0, n.left) - 1 || r.right > Math.min(innerWidth, n.right) + 1); }).map(a => a.textContent.trim())""")
    if fora:
        ruim(onde, f'competição aberta fora da vista na fileira: {fora[0]}')
    escudos = pg.evaluate("""[...document.querySelectorAll('img.crest, img.rv-crest')]
        .filter(i => i.offsetParent && i.complete && i.naturalWidth === 0).map(i => i.getAttribute('src'))""")
    if escudos:
        ruim(onde, f'escudos que não carregaram: {sorted(set(escudos))[:5]}')
    pequenos = pg.evaluate("""[...document.querySelectorAll('a, button, select, summary')].filter(e => {
        const r = e.getBoundingClientRect(); return e.offsetParent && r.width && (r.height < 30 || r.width < 30) && !e.closest('.nav-skip');
      }).map(e => (e.textContent || e.getAttribute('aria-label') || e.tagName).trim().slice(0, 24))""")
    if pequenos:
        ideia(onde, f'alvos de toque pequenos (<30 px): {sorted(set(pequenos))[:6]}')


def craft_css():
    """Conferências de acabamento que dá para medir lendo o CSS."""
    import re
    css = open(os.path.join(RAIZ, 'app', 'app.css'), encoding='utf-8').read()
    sem_coment = re.sub(r'/\*.*?\*/', '', css, flags=re.S)
    if re.search(r'transition:\s*all\b', sem_coment):
        ruim('acabamento', 'CSS com `transition: all` (diga as propriedades)')
    if re.search(r'\bease-in\b(?!-out)', sem_coment):
        ruim('acabamento', 'CSS com `ease-in` em interface (use var(--ease-out))')
    if re.search(r'scale\(0\)', sem_coment):
        ruim('acabamento', 'CSS com `scale(0)` (nada surge do nada: comece em .95)')
    raios = set()
    for linha in sem_coment.split('\n'):
        if re.search(r'\.(ficha img|so-app img|app img)|\.bdr|\.confete', linha):
            continue          # ícones de app imitam o formato do sistema; bandeiras e confete são desenho
        for r in re.findall(r'border-radius:\s*([^;}]+)', linha):
            r = r.strip()
            if r in ('50%', '999px', 'inherit', '0') or r.startswith('var(--r') or r.startswith('calc(var(--r'):
                continue
            raios.add(r)
    if raios:
        ruim('acabamento', 'raios fora da escala (--r-sm, --r, --r-lg, pílula): ' + ', '.join(sorted(raios)))
    degrades = [l.strip()[:80] for l in sem_coment.split('\n') if re.search(r'(?<!repeating-)linear-gradient\(\s*\d+deg[^)]*transparent \d+%', l)]
    if degrades:
        ruim('acabamento', f'degradê decorativo: {degrades[0]}')


def craft_tela(pg, larg, alt):
    """Primeira tela do celular: o primeiro jogo cabe inteiro, sem rolar (com e sem time)."""
    if larg > 500:
        return
    for rota in ('#/simulador', '#/simulador/corinthians', '#/simulador/premier'):
        if not abrir(pg, rota, f'acabamento {rota}'):
            continue
        fundo = pg.evaluate("(() => { const j = document.querySelector('.jogo'); return j ? Math.round(j.getBoundingClientRect().bottom) : null; })()")
        if fundo is not None and fundo > alt:
            ruim(f'acabamento {rota} {larg}px', f'o primeiro jogo termina em {fundo} px, abaixo da primeira tela ({alt} px)')


def sem_jogo_e_nomes(pg, larg):
    """Série A encerrada: a Escalação não marca pendurado nem suspenso. Nos pódios das Estatísticas, nome nunca cortado."""
    liga = json.load(open(os.path.join(RAIZ, 'dados/brasileirao-2026.json')))
    onde = f'escalação sem jogo a fazer {larg}px'
    if all(j.get('gols_mandante') is not None for j in liga['jogos']) and abrir(pg, '#/escalacao', onde):
        pg.wait_for_timeout(1500)  # os cartões chegam depois da tela
        n = pg.evaluate("document.querySelectorAll('#conteudo .cartoes, #conteudo [data-e=cartoes]').length")
        if n:
            ruim(onde, f'campeonato encerrado ainda mostra cartões de pendurado ou suspenso ({n})')
        passos.append(f'{onde}: conferida')
    for rota in ('#/estatisticas', '#/estatisticas/serieb'):
        if not abrir(pg, rota, f'pódios {rota}'):
            continue
        cortados = pg.evaluate("""[...document.querySelectorAll('.podio li span')]
            .filter(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).textOverflow === 'ellipsis')
            .map(e => e.textContent.trim())""")
        if cortados:
            ruim(f'pódios {rota} {larg}px', f'nome de time cortado: {sorted(set(cortados))[:5]}')


def botao_do_time(pg, larg):
    """No celular, o "só os jogos / todos os jogos" do cartão do time tem de mostrar a lista, de qualquer aba."""
    if larg > 500 or not abrir(pg, '#/simulador/corinthians', f'botão do time {larg}px'):
        return
    clicar(pg, '.seg-cel [data-aba="tabela"]')
    clicar(pg, '.meu-acoes [data-a="so-meus"]')
    pg.wait_for_timeout(300)
    if pg.evaluate("getComputedStyle(document.querySelector('.col-jogos')).display === 'none'"):
        ruim(f'botão do time {larg}px', 'tocar no botão de jogos do cartão do time na aba Tabela não mostra nada')


def tela_inicial(pg, larg):
    """A tela inicial já é a simulação da Série A 2027, com o primeiro jogo à vista, e as seções embaixo."""
    onde = f'início {larg}px'
    if not abrir(pg, '#/', onde):
        return
    q = pg.evaluate("""({ jogo: (document.querySelector('#ini-sim .jogo') || { getBoundingClientRect: () => ({ top: 9999 }) }).getBoundingClientRect().top,
        linhas: document.querySelectorAll('#ini-sim .tbl tbody tr').length, titulo: (document.querySelector('#ini-sim h1') || {}).textContent })""")
    if '2027' not in (q['titulo'] or '') or q['linhas'] < 20:
        ruim(onde, f'a simulação de 2027 não apareceu: {q}')
    if larg == 390 and q['jogo'] > 844:
        ruim(onde, f'o primeiro jogo começa em {q["jogo"]:.0f} px, abaixo da primeira tela')
    # uma rodada por vez: trocar de rodada troca a lista, e as seções de baixo ficam ao alcance
    n = pg.evaluate("document.querySelectorAll('#ini-sim .jogo').length")
    pg.evaluate("document.querySelector('#ini-sim .uma-nav .btn').click()")
    r = pg.evaluate("[document.querySelectorAll('#ini-sim .jogo').length, document.querySelector('#ini-sim #col-jogos .sec-title h2').textContent, document.querySelector('#ini-resto').getBoundingClientRect().top + scrollY]")
    if n != 10 or r[0] != 10 or 'Rodada 2' not in r[1]:
        ruim(onde, f'a troca de rodada falhou: {n} jogos, depois {r}')
    if r[2] > 3200:
        ruim(onde, f'as seções da tela inicial começam em {r[2]:.0f} px, longe demais')
    pg.evaluate("document.querySelector('#ini-marco').scrollIntoView()")
    pg.wait_for_timeout(1200)
    if not pg.evaluate("document.querySelectorAll('#ini-ligas li').length"):
        ideia(onde, 'nenhuma liga com jogo a fazer na tela inicial')
    layout(pg, onde, larg)


def craft_rotulos(pg):
    """O mesmo botão diz a mesma coisa no celular e no computador."""
    vistos = {}
    for larg in (390, 1280):
        pg.set_viewport_size({'width': larg, 'height': 844})
        if not abrir(pg, '#/simulador', f'acabamento rótulos {larg}px'):
            return
        vistos[larg] = pg.evaluate("[...document.querySelectorAll('[data-a=\"simular\"]')].filter(b => b.offsetParent).map(b => b.textContent.trim())[0] || ''")
    if vistos.get(390) and vistos.get(1280) and vistos[390] != vistos[1280]:
        ruim('acabamento', f'"simular" com nomes diferentes: "{vistos[390]}" no celular e "{vistos[1280]}" no computador')


def regras_ok(comp, regras, n):
    """Zonas do regulamento: sem buraco no meio do bloco, sem sobreposição e batendo com as colunas."""
    onde = f'regras {comp["id"]}'
    zs = sorted(regras['zonas'], key=lambda z: z['de'])
    for a, b in zip(zs, zs[1:]):
        if a['ate'] >= b['de']:
            ruim(onde, f'zonas {a["id"]} e {b["id"]} se sobrepõem')
    for z in zs:
        if z['de'] > z['ate'] or z['ate'] > n:
            ruim(onde, f'zona {z["id"]} fora da tabela ({z["de"]}–{z["ate"]} com {n} times)')
    ids = {z['id'] for z in zs}
    for c in regras.get('colunas', []):
        for zid in c['zonas']:
            if zid not in ids:
                ruim(onde, f'coluna {c["rotulo"]} usa a zona {zid}, que não existe')
        faixa = [z for z in zs if z['id'] in c['zonas']]
        if faixa:
            esperado = f'{min(z["de"] for z in faixa)}º' + (' e ' if len(faixa) == 1 and faixa[0]['ate'] - faixa[0]['de'] == 1 else ' ao ')
            t = c.get('titulo', '')
            lo, hi = min(z['de'] for z in faixa), max(z['ate'] for z in faixa)
            if t and str(lo) not in t and str(hi) not in t:
                ideia(onde, f'título da coluna "{c["rotulo"]}" ({t}) não cita {lo}º e {hi}º')
    cobertas = {zid for c in regras.get('colunas', []) for zid in c['zonas']}
    if regras.get('colunas') and ids - cobertas:
        ideia(onde, f'zonas sem coluna na tabela de chances: {sorted(ids - cobertas)}')


def simulador(pg, comp, larg, times):
    cid = comp['id']
    base = '#/simulador' + ('' if cid == 'seriea' else '/' + cid)
    onde = f'{cid} {larg}px'
    if not abrir(pg, base, onde):
        return
    if not pg.evaluate("!!document.querySelector('#conteudo h1')"):
        ruim(onde, 'sem título (h1)')
    layout(pg, onde, larg)
    playoff = pg.evaluate("!!document.querySelector('.po-lista')")
    if playoff and pg.evaluate("![...document.querySelectorAll('.po .placar input')].some(i => !i.disabled)"):
        passos.append(f'{onde}: playoff encerrado')
        playoff_encerrado(pg, base, onde, larg, times)
        return
    if not playoff and pg.evaluate("!!window.TNG_SIM && TNG_SIM.L.jogos.every(j => j.feito)"):
        passos.append(f'{onde}: campeonato encerrado')
        encerrado(pg, base, onde, larg, times)
        return
    if playoff:
        passos.append(f'{onde}: modo playoff')
        # os palpites do playoff entram na conta e mudam as chances
        antes = pg.evaluate("document.querySelector('[data-f=\"sobe-m\"]').textContent")
        pg.evaluate("""const i = document.querySelectorAll('.po .placar input');
            i[0].value = '0'; i[0].dispatchEvent(new Event('input', {bubbles: true}));
            i[1].value = '3'; i[1].dispatchEvent(new Event('input', {bubbles: true}));""")
        pg.wait_for_timeout(400)
        depois = pg.evaluate("document.querySelector('[data-f=\"sobe-m\"]').textContent")
        if antes == depois:
            ruim(onde, f'preencher a ida não mudou a chance do melhor colocado ({antes})')
        pg.click('[data-a="simular"]')
        pg.wait_for_timeout(500)
        pg.click('[data-a="limpar"]')
        pg.wait_for_timeout(300)
        pg.click('[data-a="partilhar"]')
        pg.wait_for_selector('[data-j="img-po"]')
        pg.click('[data-j="img-po"]')
        pg.wait_for_timeout(2500)
        if not imagem_ok(pg):
            ruim(onde, 'imagem do playoff saiu em branco')
        pg.keyboard.press('Escape')
        for t in times:
            if abrir(pg, f'{base}/{t}', f'{onde} time {t}'):
                layout(pg, f'{onde} time {t}', larg)
        return
    # abas e visuais
    for aba in ('chances', 'jogos'):
        b = pg.query_selector(f'button[data-aba="{aba}"]')
        if b and b.is_visible():
            b.click()
            pg.wait_for_timeout(700)
            layout(pg, f'{onde} aba {aba}', larg)
    for v in ('lista', 'cartoes', 'lado'):
        # no celular a escolha de visual fica no menu "mais opções"
        mais = pg.query_selector('[data-a="mais"]')
        if mais and mais.is_visible():
            mais.click()
            pg.wait_for_timeout(250)
        b = pg.query_selector(f'[data-vis="{v}"]')
        if b and b.is_visible():
            b.click()
            pg.wait_for_timeout(300)
            layout(pg, f'{onde} visual {v}', larg)
    # tabela de chances: nome em toda linha, cada coluna soma o número de vagas
    pg.evaluate("document.querySelector('button[data-aba=\"chances\"]') && [...document.querySelectorAll('button[data-aba=\"chances\"]')].filter(b => b.offsetParent)[0]?.click()")
    try:
        pg.wait_for_selector('table.chances tbody tr', timeout=20000)
        pg.wait_for_function("!document.querySelector('#chances-prog') || document.querySelector('#chances-prog').hidden", timeout=30000)
        linhas = pg.evaluate("""[...document.querySelectorAll('table.chances tbody tr[data-t]')].map(tr => ({
            nome: (tr.querySelector('th span') || {}).textContent || '', v: [...tr.querySelectorAll('td')].map(td => td.textContent.trim())}))""")
        if len(linhas) != comp['n']:
            ruim(onde, f'tabela de chances com {len(linhas)} linhas, esperado {comp["n"]}')
        if any(not l['nome'].strip() for l in linhas):
            ruim(onde, 'tabela de chances com time sem nome')
        for k, c in enumerate(comp['colunas']):
            vagas = c['vagas']
            tot = 0
            for l in linhas:
                x = l['v'][k + 1] if len(l['v']) > k + 1 else ''
                if x.endswith('%'):
                    tot += 0.5 if x in ('<1%',) else float(x.strip('<>%'))
            if abs(tot / 100 - vagas) > max(1.2, 0.15 * vagas):
                ruim(onde, f'coluna "{c["rotulo"]}" soma {tot / 100:.1f} vagas, esperado {vagas}')
    except Exception as e:  # noqa: BLE001
        ruim(onde, f'tabela de chances não apareceu ({str(e)[:70]})')
    # um jogo: preencher, ver a barra 1-X-2 e sortear
    pg.evaluate("[...document.querySelectorAll('button[data-aba=\"jogos\"]')].filter(b => b.offsetParent)[0]?.click()")
    pg.wait_for_timeout(300)
    if pg.query_selector('[data-vis="cartoes"]'):
        clicar(pg, '[data-vis="cartoes"]')
        pg.wait_for_timeout(300)
    if pg.query_selector('.jogo .prob button'):
        pg.click('.jogo .prob button >> nth=0')
        pg.wait_for_timeout(300)
        if not pg.evaluate("document.querySelector('.jogo.set') !== null"):
            ruim(onde, 'tocar na barra 1-X-2 não preencheu o placar')
        if not clicar(pg, '[data-a="simular"]'):
            ruim(onde, 'sem o botão de simular os jogos restantes')
        pg.wait_for_timeout(600)
        layout(pg, f'{onde} depois de sortear', larg)
        # revelação
        if pg.query_selector('[data-a="esconder"]'):
            clicar(pg, '[data-a="esconder"]')
            pg.wait_for_timeout(300)
            clicar(pg, '[data-a="revelar"]')
            pg.wait_for_timeout(1500)
            if not pg.query_selector('.revela'):
                ruim(onde, 'a revelação da tabela não abriu')
            else:
                pg.keyboard.press('Escape')
                pg.wait_for_timeout(300)
                if pg.query_selector('.revela'):
                    ideia(onde, 'a revelação não fecha com Esc')
                    fechar = pg.query_selector('.revela .icon-btn')
                    if fechar:
                        fechar.click()
            pg.evaluate("[...document.querySelectorAll('[data-a=\"esconder\"]')].filter(b => b.getAttribute('aria-pressed') === 'true').forEach(b => b.click())")
        # compartilhar: o link muda com os placares e as imagens não saem em branco
        clicar(pg, '[data-a="partilhar"]')
        pg.wait_for_selector('.link-linha input')
        url = pg.evaluate("document.querySelector('.link-linha input').value")
        if '?c=' not in url:
            ruim(onde, f'link de cenário sem os placares: {url}')
        btn = pg.query_selector('[data-j="img-tabela"]')
        if btn:
            btn.click()
            pg.wait_for_timeout(2500)
            if not imagem_ok(pg):
                ruim(onde, 'imagem da tabela final saiu em branco')
        pg.keyboard.press('Escape')
        pg.evaluate("document.querySelector('.janela [data-fechar], .modal [data-fechar]')?.click()")
    # cada time (rota própria): título e jogos do time
    for t in times:
        o2 = f'{onde} time {t}'
        if abrir(pg, f'{base}/{t}', o2):
            if not pg.evaluate("!!document.querySelector('.meu-heroi')"):
                ruim(o2, 'sem o cartão do time')
            layout(pg, o2, larg)
    # o time de nome mais comprido, na aba "o que precisa": o título tem de quebrar a linha
    longo = pg.evaluate("window.TNG_SIM ? [...TNG_SIM.L.times].sort((a, b) => b.nome.length - a.nome.length)[0].slug : null")
    if longo and abrir(pg, f'{base}/{longo}', f'{onde} time {longo}'):
        clicar(pg, 'button[data-aba="chances"]')
        pg.wait_for_timeout(900)
        layout(pg, f'{onde} time {longo}, o que precisa', larg)


def playoff_encerrado(pg, base, onde, larg, times):
    """Com todos os placares reais, nada de palpite, sorteio ou "na sua simulação"."""
    sobra = pg.evaluate("""(() => { const t = document.querySelector('#conteudo').innerText;
        return [document.querySelector('[data-a="simular"]') && 'botão Sortear', /na sua simulação/i.test(t) && '"na sua simulação"',
          /já subiram/i.test(t) && '"já subiram"'].filter(Boolean); })()""")
    if sobra:
        ruim(onde, f'playoff encerrado ainda mostra {sobra}')
    clicar(pg, '[data-a="partilhar"]')
    pg.wait_for_selector('[data-j="img-po"]')
    pg.click('[data-j="img-po"]')
    pg.wait_for_timeout(2500)
    if not imagem_ok(pg):
        ruim(onde, 'imagem do playoff saiu em branco')
    pg.keyboard.press('Escape')
    for t in times:
        if abrir(pg, f'{base}/{t}', f'{onde} time {t}'):
            layout(pg, f'{onde} time {t}', larg)


def encerrado(pg, base, onde, larg, times):
    """Pontos corridos sem jogo a fazer: nada de preencher, sortear ou "0 de 0", a tabela à vista,
    a revelação e a imagem funcionando e cada time com a mesma faixa que pinta a tabela."""
    def sobras(o):
        s = pg.evaluate("""(() => { const v = (q) => [...document.querySelectorAll(q)].some((e) => e.offsetParent);
            const t = document.querySelector('#conteudo').innerText;
            return [v('[data-a="simular"]') && 'botão de simular', v('[data-a="esconder"]') && 'esconder até o fim',
              /\b0 de 0\b/.test(t) && '"0 de 0"', /Líder hoje/i.test(t) && '"Líder hoje"', /o que .* precisa/i.test(t) && '"o que precisa"'].filter(Boolean); })()""")
        if s:
            ruim(o, f'campeonato encerrado ainda mostra {s}')
    sobras(onde)
    if not pg.evaluate("[...document.querySelectorAll('#painel-tabela .tbl tbody tr')].some((e) => e.offsetParent)"):
        ruim(onde, 'campeonato encerrado: a tabela final não está à vista')
    if not clicar(pg, '#painel-tabela [data-a="revelar"]'):
        ruim(onde, 'campeonato encerrado: sem o botão de revelar a tabela final')
    else:
        pg.wait_for_timeout(1200)
        if not pg.query_selector('.revela'):
            ruim(onde, 'a revelação da tabela final não abriu')
        pg.keyboard.press('Escape')
        pg.wait_for_timeout(300)
    clicar(pg, '[data-a="partilhar"]')
    pg.wait_for_selector('[data-j="img-tabela"]')
    pg.click('[data-j="img-tabela"]')
    pg.wait_for_timeout(2500)
    if not imagem_ok(pg):
        ruim(onde, 'imagem da tabela final saiu em branco')
    pg.keyboard.press('Escape')
    for t in times:
        o2 = f'{onde} time {t}'
        if not abrir(pg, f'{base}/{t}', o2):
            continue
        sobras(o2)
        layout(pg, o2, larg)
        clicar(pg, 'button[data-aba="chances"]')
        pg.wait_for_timeout(300)
        sobras(f'{o2} aba do fim')
        dif = pg.evaluate("""(() => { const S = TNG_SIM, tab = TNGCore.tabela(S.L, {}), x = tab.find((q) => q.i === S.meu.i);
            const z = TNGCore.zonasTab(S.L, tab)[x.pos - 1], el = document.querySelector('#painel-chances .garante');
            if (!el) return 'sem a frase de como terminou';
            const nome = z && z !== 'rb' && (x.pos > 1 || S.regras.primeiro) ? S.regras.zonas.find((q) => q.id === z).nome : null;
            return nome && !el.textContent.includes('Faixa: ' + nome + '.') ? el.textContent + ' (a tabela diz ' + nome + ')' : null; })()""")
        if dif:
            ruim(o2, dif)


def estatisticas_fim(pg, cid, larg):
    """Pontos corridos encerrados: Estatísticas não fala de próxima rodada nem de sequência "atual"."""
    onde = f'estatísticas {cid} {larg}px'
    if not abrir(pg, '#/estatisticas' + ('' if cid == 'seriea' else '/' + cid), onde):
        return
    s = pg.evaluate("""(() => { const t = document.querySelector('#conteudo').innerText;
        return [/Pendurados/.test(t) && '"Pendurados"', /Suspensos/.test(t) && '"Suspensos"', /jogos que faltam/i.test(t) && '"jogos que faltam"',
          /(invencibilidade|jejum) atual/.test(t) && 'sequência "atual"', /chega embalado/i.test(t) && '"chega embalado"'].filter(Boolean); })()""")
    if s:
        ruim(onde, f'campeonato encerrado ainda mostra {s}')
    passos.append(f'{onde}: campeonato encerrado')


def imagem_ok(pg):
    """A imagem gerada (window.TNG_IMAGEM) não pode ser lisa: precisa de pelo menos 4 cores distintas."""
    return pg.evaluate("""(() => {
        const c = window.TNG_IMAGEM; if (!c) return false;
        const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, s = new Set();
        for (let i = 0; i < d.length; i += 4 * 997) s.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2]);
        return s.size >= 4;
    })()""")


def encaixe(b):
    """Celular: título da rodada ou semana dentro da meia coluna dos jogos, nome do jogo inteiro na barra e,
    nas páginas publicadas (dist/), nome de time sem entrar na coluna dos pontos."""
    comps = json.load(open(os.path.join(RAIZ, 'shared/competicoes.json')))['lista']
    dist = os.path.join(RAIZ, 'dist')

    def servir(rota):
        caminho = os.path.join(dist, rota.request.url.split('//', 1)[1].split('/', 1)[1].split('?')[0])
        if os.path.isdir(caminho):
            caminho = os.path.join(caminho, 'index.html')
        if os.path.isfile(caminho):
            rota.fulfill(path=caminho)
        else:
            rota.fulfill(status=404)

    for larg in (320, 390):
        ctx = b.new_context(viewport={'width': larg, 'height': 844}, reduced_motion='reduce')
        ctx.route('http://dist.tng/**', servir)
        pg = ctx.new_page()
        for c in comps:
            onde = f'{c["id"]} {larg}px'
            if not abrir(pg, '#/simulador' + ('' if c['id'] == 'seriea' else '/' + c['id']), onde):
                continue
            fora = pg.evaluate("""[...document.querySelectorAll('.col-jogos .sec-title h2')].filter(h => {
                if (!h.offsetParent) return false; const r = document.createRange(); r.selectNodeContents(h);
                return r.getBoundingClientRect().right > h.closest('.col-jogos').getBoundingClientRect().right + 1; }).map(h => h.textContent)""")
            if fora:
                ruim(onde, f'título da lista de jogos sai da coluna: {fora[:3]}')
        for jogo in ('draft', 'milhao', 'fast'):
            onde = f'barra do jogo {jogo} {larg}px'
            if abrir(pg, '#/jogos/' + jogo, onde) and pg.evaluate("(() => { const e = document.querySelector('.jogo-barra b'); return !!e && e.scrollWidth > e.clientWidth + 1; })()"):
                ruim(onde, 'nome do jogo cortado')
        for rota in ('brasileirao-2026/', 'simulador/flamengo/'):
            if not os.path.isfile(os.path.join(dist, rota, 'index.html')):
                continue
            pg.goto('http://dist.tng/' + rota)
            pg.wait_for_timeout(500)
            sobre = pg.evaluate("""[...document.querySelectorAll('table.tab td.esq a')]
                .filter(a => a.getBoundingClientRect().right > a.closest('td').getBoundingClientRect().right + 1).map(a => a.textContent)""")
            if sobre:
                ruim(f'página {rota} {larg}px', f'nome de time entra na coluna dos pontos: {sorted(set(sobre))[:4]}')
        ctx.close()
    passos.append('encaixe no celular (320 e 390 px): conferido')


def paginas(pg, larg):
    """Páginas fora do simulador: topo, rodapé, textos, jogos."""
    rotas = ['#/', '#/escalacao', '#/jogos', '#/estatisticas', '#/sobre', '#/privacidade', '#/termos', '#/modelo', '#/desempate', '#/contato',
             '#/palpite', '#/palpite/serieb', '#/jogos/draft', '#/jogos/milhao', '#/jogos/fast', '#/nao-existe']
    for r in rotas:
        onde = f'{r} {larg}px'
        if abrir(pg, r, onde):
            jogo = r.startswith('#/jogos/')
            if jogo:
                if pg.evaluate("document.querySelector('#conteudo iframe, #conteudo canvas') === null && (document.querySelector('#conteudo').innerText || '').trim().length < 40"):
                    ruim(onde, 'o jogo não abriu')
                layout(pg, onde, larg)
                continue
            if r != '#/nao-existe' and pg.evaluate("document.querySelector('#conteudo h1') === null"):
                ruim(onde, 'sem título (h1)')
            if r != '#/nao-existe' and pg.evaluate("document.title.length < 8"):
                ruim(onde, 'título da aba vazio')
            if r != '#/nao-existe' and pg.evaluate("(document.querySelector('#conteudo').innerText || '').trim().length < 80"):
                ruim(onde, 'página quase vazia')
            layout(pg, onde, larg)
    # links do topo e do rodapé: cada um leva para uma rota que carrega
    abrir(pg, '#/', 'links')
    hrefs = pg.evaluate("""[...new Set([...document.querySelectorAll('header a[href], footer a[href]')].map(a => a.getAttribute('href')).filter(h => h && h.startsWith('#/')))]""")
    for h in hrefs:
        if h not in rotas and h != '#/':
            abrir(pg, h, f'link {h} {larg}px')
    # voltar do navegador
    abrir(pg, '#/simulador', 'voltar')
    pg.evaluate("location.hash = '#/sobre'")
    pg.wait_for_timeout(500)
    pg.go_back()
    pg.wait_for_timeout(800)
    if pg.evaluate("location.hash") not in ('#/simulador', '', '#/'):
        ruim('voltar', f'voltar do navegador foi para {pg.evaluate("location.hash")}')


def copas(pg, larg):
    """Libertadores e Sul-Americana 2027: da prévia ao campeão, desfazer, link e as três imagens."""
    for copa in ('libertadores', 'sulamericana'):
        onde = f'#/{copa} {larg}px'
        if not abrir(pg, f'#/{copa}', onde):
            continue
        pg.evaluate("localStorage.removeItem('tng.copas2027')")
        abrir(pg, f'#/{copa}', onde)
        n = pg.evaluate("document.querySelectorAll('.mm').length")
        if n != (15 if copa == 'libertadores' else 16):
            ruim(onde, f'prévia com {n} confrontos')
        alto = pg.evaluate("(() => { const e = document.querySelector('.mm input.gol'); return e ? e.getBoundingClientRect().bottom : 9999; })()")
        if larg < 700 and alto > 844:
            ruim(onde, f'o primeiro placar da prévia fica fora da primeira tela ({int(alto)}px)')
        layout(pg, onde + ' prévia', larg)
        # um placar digitado muda a chance e avança o foco
        campo = pg.locator('.mm input.gol').first
        campo.click()
        pg.keyboard.type('3')
        if not pg.evaluate("document.activeElement.matches('input.gol') && document.activeElement.value === ''"):
            ruim(onde, 'depois de digitar um gol o foco não foi para o próximo campo')
        clicar(pg, '[data-aba=grupos]')
        clicar(pg, '[data-a=sortear-g]')
        pg.wait_for_timeout(300)
        errados = pg.evaluate("""(() => { const s = window.TNG_COPA, k = s.copa, g = s.E.g[k], P = (r) => r;
            if (!g) return ['sem sorteio'];
            const xs = [...document.querySelectorAll('.gr')].map(e => [...e.querySelectorAll('tbody .np small')].map(x => x.textContent.trim()));
            const out = []; xs.forEach((p, i) => { if (p.length !== 4) out.push('grupo ' + (i + 1) + ' com ' + p.length + ' times'); });
            if (k === 'S') xs.forEach((p, i) => { if (new Set(p).size !== p.length) out.push('país repetido no grupo ' + (i + 1)); });
            return xs.length === 8 ? out : ['são ' + xs.length + ' grupos']; })()""")
        if errados:
            ruim(onde, f'sorteio dos grupos: {errados[:3]}')
        if pg.evaluate("document.querySelector('#aviso button') === null"):
            ruim(onde, 'o sorteio não oferece desfazer')
        layout(pg, onde + ' grupos', larg)
        clicar(pg, '[data-a=simular-g]')
        pg.wait_for_timeout(200)
        clicar(pg, '[data-aba=mata]')
        clicar(pg, '[data-a=ate-mata]') if pg.query_selector('[data-a=ate-mata]') else clicar(pg, '[data-a=sortear-o]')
        pg.wait_for_timeout(200)
        clicar(pg, '[data-a=simular-m]')
        pg.wait_for_timeout(300)
        if pg.evaluate("document.querySelector('.cp-campeao b') === null"):
            ruim(onde, 'simular até a final não chegou a um campeão')
        layout(pg, onde + ' mata-mata', larg)
        clicar(pg, '.cp-barra [data-a=partilhar]')
        pg.wait_for_timeout(300)
        link = pg.evaluate("(document.querySelector('.link-linha input') || {}).value || ''")
        campeao = pg.evaluate("document.querySelector('.cp-campeao b').textContent")
        for q in ('mata', 'grupos', 'previa'):
            pg.evaluate("window.TNG_IMAGEM = null")
            clicar(pg, f'[data-j={q}]')
            try:
                pg.wait_for_function('window.TNG_IMAGEM', timeout=9000)
                if not imagem_ok(pg):
                    ruim(onde, f'imagem "{q}" saiu em branco')
            except Exception:  # noqa: BLE001
                ruim(onde, f'imagem "{q}" não foi gerada')
        if '?c=' not in link or not abrir(pg, f'#/{copa}?c=' + link.split('?c=')[1], onde + ' link'):
            ruim(onde, 'o link do torneio não abre')
        elif pg.evaluate("(document.querySelector('.cp-campeao b') || {}).textContent") != campeao:
            ruim(onde, 'o link do torneio abre com outro campeão')
        pg.evaluate("localStorage.removeItem('tng.copas2027')")


def build_ok():
    # o workflow de publicação roda o build depois dos testes: se ele quebra, o site para de ser publicado
    # (21 a 22/11/2026: "{{rodada 35}}: rodada sem jogos" nas análises). Aqui a falha aparece antes.
    r = subprocess.run(['node', 'tools/build.js', '--release', '--site', 'https://tapanagaveta.com.br'], cwd=RAIZ, capture_output=True, text=True)
    if r.returncode != 0:
        msg = [l for l in (r.stderr or r.stdout).splitlines() if l.strip().startswith('Error') or 'Error:' in l]
        ruim('build', 'node tools/build.js falhou, o site não seria publicado: ' + (msg[0].strip() if msg else (r.stderr or r.stdout).strip()[-160:]))
    else:
        passos.append('build de publicação: ok')
        # quadro de análise com o campeonato encerrado não pode falar em jogo que falta
        pasta = os.path.join(RAIZ, 'dist', 'analises')
        for slug in sorted(os.listdir(pasta)) if os.path.isdir(pasta) else []:
            arq = os.path.join(pasta, slug, 'index.html')
            if os.path.isfile(arq) and 'faltam 0 jogos' in open(arq, encoding='utf-8').read():
                ruim(f'análise {slug}', 'quadro diz "faltam 0 jogos"')


def main():
    os.makedirs(SAIDA, exist_ok=True)
    build_ok()
    comps = json.load(open(os.path.join(RAIZ, 'shared/competicoes.json')))['lista']
    inicio = time.time()
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get('TNG_CHROME') or None)  # TNG_CHROME: outro Chrome, se o do Playwright não estiver instalado
        for larg, alt in TELAS:
            ctx = b.new_context(viewport={'width': larg, 'height': alt}, reduced_motion='reduce')
            pg = ctx.new_page()
            pg.set_default_timeout(15000)
            pg.on('console', lambda m: m.type == 'error' and ruim('console', m.text[:160]))
            pg.on('pageerror', lambda e: ruim('exceção', str(e)[:160]))
            pg.on('requestfailed', lambda r: ruim('requisição', f'falhou {r.url[:100]}') if r.url.startswith(BASE) and r.method != 'HEAD' else None)
            pg.on('response', lambda r: ruim('requisição', f'{r.status} {r.url[:100]}') if r.url.startswith(BASE) and r.status >= 400 and r.request.method != 'HEAD' else None)
            paginas(pg, larg)
            copas(pg, larg)
            craft_tela(pg, larg, alt)
            tela_inicial(pg, larg)
            sem_jogo_e_nomes(pg, larg)
            botao_do_time(pg, larg)
            for c in comps:
                dados = os.path.join(RAIZ, c['dados'])
                if not os.path.exists(dados):
                    continue
                regras = json.load(open(os.path.join(RAIZ, c['regras'])))
                liga = json.load(open(dados))
                n = len(liga['times'])
                if larg == TELAS[0][0]:
                    regras_ok(c, regras, n)
                slugs = sorted({t['escudo'] for t in liga['times'] if t.get('escudo')})
                amostra = slugs[:1] if RAPIDO else slugs
                feitos = sum(1 for j in liga['jogos'] if j.get('gols_mandante') is not None)
                c2 = dict(c, n=n, colunas=[{'rotulo': k['rotulo'], 'vagas': sum(z['ate'] - z['de'] + 1 for z in regras['zonas'] if z['id'] in k['zonas'])}
                                           for k in regras.get('colunas', [])])
                if not c2['colunas']:
                    c2['colunas'] = []
                try:
                    simulador(pg, c2, larg, amostra if larg == TELAS[0][0] else amostra[:3])
                except Exception as e:  # noqa: BLE001
                    ruim(f'{c["id"]} {larg}px', f'o roteiro de navegação parou: {str(e)[:120]}')
                if feitos == len(liga['jogos']) and not c.get('fase_de_liga'):
                    estatisticas_fim(pg, c['id'], larg)
            ctx.close()
        ctx = b.new_context(reduced_motion='reduce')
        craft_rotulos(ctx.new_page())
        ctx.close()
        encaixe(b)
        b.close()
    craft_css()
    linhas = ['# Auditoria do site', '', f'{time.strftime("%d/%m/%Y %H:%M")} · {int(time.time() - inicio)} s · telas {", ".join(str(t[0]) for t in TELAS)} px', '']
    vistos = []
    for d in defeitos:
        if d not in vistos:
            vistos.append(d)
    linhas += [f'## Defeitos ({len(vistos)})', ''] + ([f'- {d}' for d in vistos] or ['Nenhum.']) + ['']
    iv = []
    for d in ideias:
        if d not in iv:
            iv.append(d)
    linhas += [f'## Ideias e atenção ({len(iv)})', ''] + ([f'- {d}' for d in iv] or ['Nenhuma.']) + ['']
    linhas += ['## Passos especiais', ''] + ([f'- {d}' for d in passos] or ['Nenhum.']) + ['']
    open(os.path.join(SAIDA, 'auditoria.md'), 'w').write('\n'.join(linhas))
    print('\n'.join(linhas))
    sys.exit(1 if vistos else 0)


if __name__ == '__main__':
    main()
