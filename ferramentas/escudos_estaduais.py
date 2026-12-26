"""Escudos dos clubes dos estaduais e da Copinha 2027 (dados/estaduais-2027.json).

Para cada clube sem escudo, procura o verbete dele na Wikipédia em português (conferindo o nome e o estado
no texto) e, se não achar, as listas de times da ESPN. Grava midia/escudos/<slug>.png (128 px), o campo
"escudo" no JSON e a origem de cada imagem em ferramentas/escudos-estaduais.json, para conferir um por um.
Roda no GitHub (.github/workflows/escudos-estaduais.yml).
"""
import io
import json
import os
import re
import time
import unicodedata
import urllib.parse
import urllib.request

from PIL import Image, ImageDraw

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
ARQ = os.path.join(RAIZ, 'dados', 'estaduais-2027.json')
ORIGEM = os.path.join(RAIZ, 'ferramentas', 'escudos-estaduais.json')
UA = {'User-Agent': 'tapa-na-gaveta/1.0 (https://tapanagaveta.com.br)'}
ESTADOS = {'AC': 'acre', 'AL': 'alagoas', 'AP': 'amapa', 'AM': 'amazonas', 'BA': 'bahia', 'CE': 'ceara', 'DF': 'distrito federal',
           'ES': 'espirito santo', 'GO': 'goias', 'MA': 'maranhao', 'MT': 'mato grosso', 'MS': 'mato grosso do sul', 'MG': 'minas gerais',
           'PA': 'para', 'PB': 'paraiba', 'PR': 'parana', 'PE': 'pernambuco', 'PI': 'piaui', 'RJ': 'rio de janeiro', 'RN': 'rio grande do norte',
           'RS': 'rio grande do sul', 'RO': 'rondonia', 'RR': 'roraima', 'SC': 'santa catarina', 'SP': 'sao paulo', 'SE': 'sergipe', 'TO': 'tocantins'}
TORNEIO = {'paulista': 'SP', 'carioca': 'RJ', 'mineiro': 'MG', 'gaucho': 'RS'}
# clubes da Copinha que não são de São Paulo e não trazem a sigla do estado no nome
FORA = {'Bangu': 'RJ', 'CSA': 'AL', 'Retrô': 'PE', 'Cascavel': 'PR', 'Brasiliense': 'DF', 'Itabaiana': 'SE', 'Camaçariense': 'BA',
        'Sobradinho': 'DF', 'Porto Vitória': 'ES', 'Macapá': 'AP', 'Fluminense de Feira': 'BA', 'Ji-Paraná': 'RO', 'Monte Roraima': 'RR'}
# verbete certo quando a busca não basta (nome do clube -> título na Wikipédia)
VERBETE = {}
GENERICAS = {'ec', 'fc', 'sc', 'ac', 'clube', 'esporte', 'futebol', 'de', 'do', 'da', 'atletico'}


def simples(s):
    s = ''.join(c for c in unicodedata.normalize('NFD', s or '') if unicodedata.category(c) != 'Mn').lower()
    return re.sub(r'[^a-z0-9]+', ' ', s).strip()


def baixar(url):
    for tentativa in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
                return r.read()
        except Exception:  # noqa: BLE001
            if tentativa == 3:
                raise
            time.sleep(3 * (tentativa + 1))


def wiki(**p):
    time.sleep(0.3)
    return json.loads(baixar('https://pt.wikipedia.org/w/api.php?' + urllib.parse.urlencode({'format': 'json', 'formatversion': 2, **p})))


def arquivo_do_escudo(wt):
    for campo in ('escudo', 'imagem', 'logo', 'emblema'):
        m = re.search(r'^\s*\|\s*' + campo + r'\s*=\s*(?:\[\[)?\s*(?:(?:Ficheiro|Arquivo|Imagem|File|Image)\s*:)?\s*([^|\]\n{}<]+\.(?:svg|png|jpe?g|gif|webp))', wt, re.I | re.M)
        if m:
            return m.group(1).strip()
    return None


def url_da_imagem(nome):
    p = wiki(action='query', titles='File:' + nome, prop='imageinfo', iiprop='url', iiurlwidth=500)['query']['pages'][0]
    i = (p.get('imageinfo') or [None])[0]
    return i and (i.get('thumburl') or i.get('url'))


def candidatos(busca):
    """Até 8 verbetes da busca, com categorias, imagem principal e texto."""
    base = {'action': 'query', 'generator': 'search', 'gsrsearch': busca, 'gsrlimit': 8, 'redirects': 1,
            'prop': 'categories|pageimages|revisions', 'cllimit': 'max', 'piprop': 'name', 'pilicense': 'any', 'pilimit': 'max',
            'rvprop': 'content', 'rvslots': 'main'}
    paginas, mais = {}, {}
    for _ in range(6):
        r = wiki(**base, **mais)
        for p in r.get('query', {}).get('pages', []):
            a = paginas.setdefault(p['title'], {'indice': p.get('index', 99), 'cats': [], 'img': None, 'wt': ''})
            a['cats'] += [simples(c['title']) for c in p.get('categories', [])]
            a['img'] = a['img'] or p.get('pageimage')
            a['wt'] = a['wt'] or (p.get('revisions') or [{}])[0].get('slots', {}).get('main', {}).get('content', '')
        if 'continue' not in r:
            break
        mais = r['continue']
    return sorted(paginas.items(), key=lambda x: x[1]['indice'])


def da_wikipedia(nome, uf):
    base = re.sub(r'-[A-Z]{2}$', '', nome)
    chaves = [t for t in simples(base).split() if t not in GENERICAS] or simples(base).split()
    recusas = {}
    for busca in (f'{base} clube de futebol {ESTADOS[uf]}', f'{base} futebol {uf}', f'"{base}" futebol'):
        for titulo, a in candidatos(busca):
            wt = a['wt']
            alvo = ' ' + simples(titulo) + ' ' + simples(wt[:1500]) + ' '
            if not all(f' {c} ' in alvo for c in chaves) or chaves[0] not in simples(titulo).replace(' ', ''):
                recusas[titulo] = 'nome'
                continue
            if not any('clubes de futebol' in c or 'equipes de futebol' in c for c in a['cats']):
                recusas[titulo] = 'não é clube de futebol'
                continue
            if not any(c.endswith(' ' + ESTADOS[uf]) or f' {ESTADOS[uf]} ' in c + ' ' for c in a['cats']) and f' {ESTADOS[uf]} ' not in ' ' + simples(wt[:2500]) + ' ':
                recusas[titulo] = 'outro estado'
                continue
            arq = arquivo_do_escudo(wt)
            if not arq and a['img'] and re.search(r'\.(png|svg|gif)$|escudo|logo|bras[aã]o', a['img'], re.I):
                arq = a['img']
            if arq and re.search(r'camisa|uniforme|kit|est[aá]dio|mapa|bandeira|flag', arq, re.I):
                arq = None
            url = arq and url_da_imagem(arq)
            if url:
                return url, f'wikipedia: {titulo} ({arq})'
            recusas[titulo] = f'sem escudo (principal: {a["img"]})'
    print('  sem', nome, uf, list(recusas.items())[:6])
    return None


def da_espn(listas, nome):
    alvo = simples(re.sub(r'-[A-Z]{2}$', '', nome))
    # nomes repetidos em vários estados: só a Wikipédia, que confere o estado
    if re.search(r'-[A-Z]{2}$', nome) or alvo in ('america', 'sao jose', 'comercial', 'portuguesa', 'olimpia', 'nacional', 'rio branco', 'independencia'):
        return None
    for t in listas:
        if alvo in t['nomes']:
            return t['logo'], f"espn: {t['nome']} ({t['id']})"
    return None


def listas_espn():
    out = []
    for liga in ('bra.camp.paulista', 'bra.camp.carioca', 'bra.camp.mineiro', 'bra.camp.gaucho', 'bra.3', 'bra.copa_do_brazil'):
        try:
            d = json.loads(baixar(f'https://site.api.espn.com/apis/site/v2/sports/soccer/{liga}/teams?limit=400'))
            for x in d['sports'][0]['leagues'][0]['teams']:
                t = x['team']
                logo = ((t.get('logos') or [{}])[0].get('href') or '').replace('/500-dark/', '/500/')
                if logo:
                    out.append({'id': t['id'], 'nome': t.get('displayName'), 'logo': logo,
                                'nomes': {simples(t.get(k)) for k in ('displayName', 'shortDisplayName', 'name', 'location')} - {''}})
        except Exception as e:  # noqa: BLE001
            print('lista', liga, 'não veio:', e)
    return out


def enquadrar(img):
    img = img.convert('RGBA')
    # imagem sem transparência: apaga o fundo branco a partir dos cantos
    if img.getchannel('A').getextrema()[0] == 255:
        w, h = img.size
        for canto in ((0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)):
            p = img.getpixel(canto)
            if p[3] and min(p[:3]) > 240:
                ImageDraw.floodfill(img, canto, (255, 255, 255, 0), thresh=30)
    caixa = img.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox()
    img = img.crop(caixa) if caixa else img
    k = 128 / max(img.size)
    img = img.resize((max(1, round(img.width * k)), max(1, round(img.height * k))), Image.LANCZOS)
    tela = Image.new('RGBA', (128, 128), (0, 0, 0, 0))
    tela.paste(img, ((128 - img.width) // 2, (128 - img.height) // 2), img)
    return tela


def main():
    doc = json.load(open(ARQ, encoding='utf-8'))
    origem = json.load(open(ORIGEM, encoding='utf-8')) if os.path.exists(ORIGEM) else {}
    clubes = {}
    for t in doc['torneios']:
        for c in t['clubes'].values():
            clubes.setdefault((c['nome'], TORNEIO[t['id']]), []).append(c)
    for g in doc['copinha']['grupos']:
        for c in g['times']:
            m = re.search(r'-([A-Z]{2})$', c['nome'])
            uf = m.group(1) if m else FORA.get(c['nome'], 'SP')
            clubes.setdefault((c['nome'], uf), []).append(c)
    listas, faltaram = listas_espn(), []
    for (nome, uf), entradas in clubes.items():
        if any(c.get('escudo') for c in entradas):
            continue
        slug = simples(re.sub(r'-[A-Z]{2}$', '', nome)).replace(' ', '') + uf.lower()
        png = os.path.join(RAIZ, 'midia', 'escudos', slug + '.png')
        try:
            achou = da_wikipedia(nome, uf) or da_espn(listas, nome)
            if not achou:
                faltaram.append(f'{nome} ({uf})')
                continue
            enquadrar(Image.open(io.BytesIO(baixar(achou[0])))).save(png, optimize=True)
        except Exception as e:  # noqa: BLE001
            print('não saiu:', nome, e)
            faltaram.append(f'{nome} ({uf})')
            continue
        for c in entradas:
            c['escudo'] = slug
        origem[slug] = {'clube': nome, 'uf': uf, 'fonte': achou[1]}
        print(nome, uf, '->', achou[1])
    json.dump(doc, open(ARQ, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    json.dump(origem, open(ORIGEM, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('faltaram', len(faltaram), faltaram)


if __name__ == '__main__':
    main()
