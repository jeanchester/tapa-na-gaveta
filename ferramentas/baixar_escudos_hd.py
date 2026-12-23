"""Escudos em alta para as animações, imagens de compartilhar e vídeo.

Os escudos de lista (midia/escudos/<slug>.png, 128 px) continuam como estão. Este script baixa a versão
de 500 px da ESPN de cada time que aparece em dados/*.json (campo logo_espn), recorta a sobra
transparente, centraliza num quadrado com respiro igual para todos e grava
midia/escudos/hd/<slug>.webp (256 px, cabe em 3x num escudo de 80 px na tela).

    python ferramentas/baixar_escudos_hd.py            # só os que faltam
    python ferramentas/baixar_escudos_hd.py --forcar   # todos de novo

Se a ESPN falhar para um time, o site usa o PNG de 128 px (o carregador já cai para ele).
Times cujo escudo da ESPN não bate com o nosso (estrelas ou coroa diferentes da versão oficial da CBF)
vão em MANTER: para eles o HD sai de ferramentas/escudos-fonte/<slug>.png (versões oficiais de cerca
de 210 px, do repositório lucasppinheiro/futebol-dashboard) ou, sem fonte, do PNG de 128 px.
"""
import glob
import io
import json
import os
import sys
import urllib.request

from PIL import Image

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
DESTINO = os.path.join(RAIZ, 'midia', 'escudos', 'hd')
LADO = 256
RESPIRO = 0.0           # fração do lado livre em cada borda: 0, como os PNG de 128 px (o respiro é da placa)
VERSAO = 'lado256-respiro0'   # mudou o enquadramento: tudo é refeito na próxima rodada
# conferido em 18/11/2026 numa folha lado a lado com os escudos de 128 px da Série A
MANTER = {'chapecoense', 'corinthians', 'coritiba', 'cruzeiro', 'mirassol',      # Série A (Corinthians: o da ESPN vem com contorno branco)
          'avai', 'criciuma',                                                     # Série B
          'forest', 'leeds', 'marseille', 'fiorentina'}                           # Europa


def times():
    vistos = {}
    for arq in sorted(glob.glob(os.path.join(RAIZ, 'dados', '*.json'))):
        try:
            d = json.load(open(arq, encoding='utf-8'))
        except Exception:  # noqa: BLE001
            continue
        if not isinstance(d, dict) or not isinstance(d.get('times'), list):
            continue
        for t in d['times']:
            if t.get('escudo') and t.get('logo_espn') and t['escudo'] not in vistos:
                vistos[t['escudo']] = t['logo_espn']
    return vistos


def enquadrar(img):
    img = img.convert('RGBA')
    caixa = img.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox()
    if caixa:
        img = img.crop(caixa)
    util = round(LADO * (1 - 2 * RESPIRO))
    w, h = img.size
    k = util / max(w, h)
    img = img.resize((max(1, round(w * k)), max(1, round(h * k))), Image.LANCZOS)
    tela = Image.new('RGBA', (LADO, LADO), (0, 0, 0, 0))
    tela.paste(img, ((LADO - img.width) // 2, (LADO - img.height) // 2), img)
    return tela


def baixar(url):
    url = url.replace('/soccer/500-dark/', '/soccer/500/')
    req = urllib.request.Request(url, headers={'User-Agent': 'tapa-na-gaveta/1.0'})
    with urllib.request.urlopen(req, timeout=30) as r:
        return Image.open(io.BytesIO(r.read()))


# clubes sem dados/*.json ainda (Série B 2027, sem tabela da CBF): o escudo é procurado pelo nome na ESPN
AVULSOS = {'maringa': ['maringa', 'maringa fc'], 'interlimeira': ['inter de limeira', 'internacional de limeira', 'inter limeira'],
           'ferroviaria': ['ferroviaria'], 'santacruz': ['santa cruz', 'santa cruz fc', 'santa cruz-pe']}


def avulsos():
    """{slug: endereço do escudo de 500 px}; só procura quem ainda não tem o arquivo em alta."""
    import re
    import unicodedata
    from urllib.parse import quote
    faltam = {s: n for s, n in AVULSOS.items() if not os.path.exists(os.path.join(DESTINO, s + '.webp'))}
    achados = {}
    if not faltam:
        return achados
    fixos = {'interlimeira': '18963', 'ferroviaria': '18126'}
    achados.update({k: f'https://a.espncdn.com/i/teamlogos/soccer/500/{i}.png' for k, i in fixos.items() if k in faltam})
    limpo = lambda t: ''.join(c for c in unicodedata.normalize('NFD', t or '') if unicodedata.category(c) != 'Mn').lower().strip()

    def pega(url):
        req = urllib.request.Request(url, headers={'User-Agent': 'tapa-na-gaveta/1.0'})
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.read().decode('utf-8')

    base = 'https://site.api.espn.com/apis/site/v2/sports/soccer/'
    urls = [base + lg + '/teams?limit=400' for lg in ('bra.camp.paulista', 'bra.copa_do_brazil', 'bra.camp.paranaense', 'bra.3', 'bra.2', 'bra.copa_do_nordeste')]
    urls += [base + lg + '/scoreboard?limit=400&dates=' + m for lg in ('bra.copa_do_brazil', 'bra.camp.paulista', 'bra.3') for m in ('202601', '202602', '202603', '202604', '202605')]
    for u in urls:
        try:
            txt = pega(u)
        except Exception as e:  # noqa: BLE001
            print('lista não veio:', u.split('soccer/')[1], e)
            continue

        def varrer(x):
            if isinstance(x, dict):
                if x.get('displayName') and x.get('id') and ('logos' in x or 'logo' in x):
                    nomes = {limpo(x.get(k)) for k in ('displayName', 'shortDisplayName', 'name', 'location')}
                    logo = x.get('logo') or ((x.get('logos') or [{}])[0].get('href') or '')
                    for s, ns in faltam.items():
                        if s not in achados and logo and nomes & set(ns):
                            achados[s] = logo
                            print('achei', s, x['displayName'], x['id'], u.split('soccer/')[1])
                for v in x.values():
                    varrer(v)
            elif isinstance(x, list):
                for v in x:
                    varrer(v)
        varrer(json.loads(txt))
    # o Maringá não tem escudo na ESPN: a imagem do verbete do clube na Wikipédia
    if 'maringa' in faltam and 'maringa' not in achados:
        for lang, t in (('pt', 'Maringá Futebol Clube'), ('en', 'Maringá Futebol Clube'), ('en', 'Maringá FC'), ('es', 'Maringá Futebol Clube')):
            try:
                d = json.loads(pega(f'https://{lang}.wikipedia.org/w/api.php?action=query&format=json&redirects=1&prop=pageimages|images&imlimit=50&piprop=thumbnail|name&pithumbsize=500&pilicense=any&titles=' + quote(t)))
                p = list(d['query']['pages'].values())[0]
                print('wikipedia', lang, p.get('pageimage'), [x['title'] for x in p.get('images', [])][:12])
                nome = limpo(p.get('pageimage') or '')
                if 'maring' in nome and p.get('thumbnail'):
                    achados['maringa'] = p['thumbnail']['source']
                    break
            except Exception as e:  # noqa: BLE001
                print('wikipedia não veio:', lang, e)
    for s, ns in faltam.items():
        if s in achados:
            continue
        try:
            txt = pega('https://site.web.api.espn.com/apis/search/v2?limit=20&type=team&query=' + quote(ns[-1] if s == 'interlimeira' else ns[0]))
            print('busca', s, re.findall(r'"displayName":"([^"]+)"', txt)[:12])
        except Exception as e:  # noqa: BLE001
            print('busca não veio:', s, e)
    return achados


def main():
    os.makedirs(DESTINO, exist_ok=True)
    marca = os.path.join(DESTINO, 'VERSAO')
    forcar = '--forcar' in sys.argv or not os.path.exists(marca) or open(marca).read().strip() != VERSAO
    feitos = falhas = 0
    for slug, url in sorted({**avulsos(), **times()}.items()):
        alvo = os.path.join(DESTINO, slug + '.webp')
        if os.path.exists(alvo) and not forcar:
            continue
        try:
            if slug in MANTER:
                fonte = os.path.join(RAIZ, 'ferramentas', 'escudos-fonte', slug + '.png')
                img = Image.open(fonte if os.path.exists(fonte) else os.path.join(RAIZ, 'midia', 'escudos', slug + '.png'))
            else:
                img = baixar(url)
            enquadrar(img).save(alvo, 'WEBP', quality=90, method=6)
            pequeno = os.path.join(RAIZ, 'midia', 'escudos', slug + '.png')
            if slug in AVULSOS and not os.path.exists(pequeno):
                enquadrar(img).resize((128, 128), Image.LANCZOS).save(pequeno)
            feitos += 1
        except Exception as e:  # noqa: BLE001
            falhas += 1
            print('não saiu:', slug, e)
    if not falhas:
        open(marca, 'w').write(VERSAO + '\n')
    print('escudos HD gravados:', feitos, '| falhas:', falhas)


if __name__ == '__main__':
    main()
