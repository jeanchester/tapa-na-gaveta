"""Escudos dos clubes da Libertadores e da Sul-Americana (dados/copas-2027.json).

Procura cada clube nas listas de times da ESPN (a liga do país e as duas copas), grava o id e o endereço do
escudo no próprio JSON (campos espn e logo_espn) e, para os que não têm arquivo, cria
midia/escudos/<id>.png (128 px). O escudo em alta sai depois, do ferramentas/baixar_escudos_hd.py.

    python ferramentas/escudos_copas.py
"""
import io
import json
import os
import re
import sys
import unicodedata
import urllib.request

from PIL import Image

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
ARQ = os.path.join(RAIZ, 'dados', 'copas-2027.json')
LIGAS = {'ARG': 'arg.1', 'BOL': 'bol.1', 'BRA': 'bra.1', 'CHI': 'chi.1', 'COL': 'col.1', 'ECU': 'ecu.1', 'PAR': 'par.1', 'PER': 'per.1', 'URU': 'uru.1', 'VEN': 'ven.1'}
# como a ESPN chama quem não bate pelo nome (sem acento, minúsculo)
OUTROS = {
    'boca': ['boca juniors'], 'junior': ['junior', 'atletico junior', 'junior de barranquilla'], 'santa_fe': ['santa fe', 'independiente santa fe'],
    'universitario': ['universitario', 'universitario de deportes'], 'nacional_par': ['nacional asuncion', 'club nacional', 'nacional'],
    'nacional': ['nacional', 'club nacional'], 'la_guaira': ['deportivo la guaira', 'la guaira'], 'u_catolica_ecu': ['universidad catolica (quito)', 'universidad catolica (ecuador)', 'universidad catolica del ecuador'],
    'torque': ['montevideo city torque', 'city torque', 'torque'], 'riv_mendoza': ['independiente rivadavia'], 'athletico': ['athletico-pr', 'athletico paranaense'],
    'huancayo': ['sport huancayo'], 'estudiantes': ['estudiantes de la plata', 'estudiantes'], 'velez': ['velez sarsfield', 'velez'],
    'gimnasia': ['gimnasia la plata', 'gimnasia y esgrima la plata', 'gimnasia (lp)'], 'instituto': ['instituto', 'instituto (cordoba)', 'instituto cordoba'],
    'atleticomg': ['atletico-mg'], 'bragantino': ['red bull bragantino'], 'vasco': ['vasco da gama'], 'u_catolica_chi': ['universidad catolica', 'universidad catolica (chile)'],
    'la_serena': ['deportes la serena', 'la serena'], 'limache': ['deportes limache', 'limache'], 'medellin': ['independiente medellin', 'deportivo independiente medellin'],
    'bucaramanga': ['atletico bucaramanga', 'bucaramanga'], 'libertad_ecu': ['libertad (ecuador)', 'libertad loja', 'libertad', 'libertad fc'], 'ldu': ['ldu quito', 'liga de quito', 'ldu de quito'],
    'barcelona_ecu': ['barcelona sc', 'barcelona', 'barcelona guayaquil', 'barcelona sporting club'], 'guarani_par': ['guarani', 'club guarani'], 'ameliano': ['sportivo ameliano', 'ameliano'],
    'trinidense': ['sportivo trinidense', 'trinidense'], 'cienciano': ['cienciano', 'cienciano del cusco'], 'cusco': ['cusco fc', 'cusco'], 'garcilaso': ['deportivo garcilaso', 'asociacion deportiva garcilaso'],
    'wanderers_uru': ['montevideo wanderers', 'wanderers'], 'racing_uru': ['racing (montevideo)', 'racing montevideo', 'racing club montevideo', 'racing', 'racing club'],
    'ucv': ['universidad central', 'universidad central de venezuela', 'ucv', 'ucv fc', 'universidad central (venezuela)'], 'portuguesa_ven': ['portuguesa', 'portuguesa fc'],
    'estudiantes_merida': ['estudiantes de merida', 'estudiantes merida'], 'puerto_cabello': ['academia puerto cabello', 'puerto cabello'],
    'liverpool_uru': ['liverpool (uru)', 'liverpool montevideo', 'liverpool', 'liverpool fc'], 'everton_chi': ['everton cd', 'everton', 'everton de vina del mar'], 'libertad': ['libertad', 'club libertad'],
    'colocolo': ['colo colo', 'colo-colo'], 'america_cali': ['america de cali'], 'cali': ['deportivo cali'], 'melgar': ['melgar', 'fbc melgar'], 'coquimbo': ['coquimbo unido'],
    'racing': ['racing club'], 'metropolitanos': ['metropolitanos', 'metropolitanos fc'], 'carabobo': ['carabobo', 'carabobo fc'], 'oriente': ['oriente petrolero'],
    'recoleta': ['deportivo recoleta', 'recoleta'], 'guayaquil_city': ['guayaquil city fc', 'guayaquil city'],
    'gremio': ['gremio'], 'bolivar': ['bolivar', 'club bolivar'], 'albion': ['albion', 'albion fc'], 'maldonado': ['deportivo maldonado', 'maldonado'],
}


def simples(s):
    s = ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c) != 'Mn').lower()
    return re.sub(r'\s+', ' ', s).strip()


def baixar(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'tapa-na-gaveta/1.0'})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read()


def lista(liga):
    try:
        d = json.loads(baixar(f'https://site.api.espn.com/apis/site/v2/sports/soccer/{liga}/teams?limit=200'))
        ts = [x['team'] for x in d['sports'][0]['leagues'][0]['teams']]
    except Exception as e:  # noqa: BLE001
        print('lista', liga, 'não veio:', e)
        return []
    return [{'id': str(t['id']), 'nomes': {simples(t.get(k) or '') for k in ('displayName', 'shortDisplayName', 'name', 'location')} - {''},
             'logo': ((t.get('logos') or [{}])[0].get('href') or '').replace('/500-dark/', '/500/'), 'nome': t.get('displayName')} for t in ts]


def main():
    doc = json.load(open(ARQ, encoding='utf-8'))
    por_pais = {p: lista(l) for p, l in LIGAS.items()}
    copas = lista('conmebol.libertadores') + lista('conmebol.sudamericana')
    faltam, usados = [], {}
    for t in doc['times']:
        nomes = OUTROS.get(t['id']) or [simples(t['nome'])]
        achou = next((x for n in nomes for x in por_pais[t['pais']] if n in x['nomes']), None)
        # nas copas o mesmo nome serve para dois países (Nacional, Libertad): só vale o nome que não se repete
        achou = achou or next((c[0] for n in nomes for c in [[x for x in copas if n in x['nomes']]] if len({x['id'] for x in c}) == 1), None)
        png = os.path.join(RAIZ, 'midia', 'escudos', t['id'] + '.png')      # sem escudo na ESPN: "escudo" fica null e o site mostra a sigla
        if achou and achou['id'] in usados:      # dois clubes com o mesmo nome (Universidad Católica): não repete o escudo
            print(t['id'], 'e', usados[achou['id']], 'acharam o mesmo time na ESPN:', achou['nome'])
            achou = None
        if not achou or not achou['logo']:
            faltam.append(t['id'])
            continue
        usados[achou['id']] = t['escudo'] = t['id']
        t['espn'], t['logo_espn'] = achou['id'], achou['logo']
        print(t['id'], '->', achou['id'], achou['nome'])
        if os.path.exists(png):
            continue
        try:
            img = Image.open(io.BytesIO(baixar(achou['logo']))).convert('RGBA')
            caixa = img.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox()
            img = img.crop(caixa) if caixa else img
            k = 128 / max(img.size)
            img = img.resize((max(1, round(img.width * k)), max(1, round(img.height * k))), Image.LANCZOS)
            tela = Image.new('RGBA', (128, 128), (0, 0, 0, 0))
            tela.paste(img, ((128 - img.width) // 2, (128 - img.height) // 2), img)
            tela.save(png, optimize=True)
        except Exception as e:  # noqa: BLE001
            print('escudo de', t['id'], 'não saiu:', e)
            faltam.append(t['id'])
    # um time por linha, como no arquivo original
    s = json.dumps(doc, ensure_ascii=False, indent=1)
    s = re.sub(r'\{\n\s+"id": (.*?)\n\s+\}', lambda m: '{ "id": ' + re.sub(r'\n\s+', ' ', m.group(1)) + ' }', s, flags=re.S)
    json.loads(s)
    open(ARQ, 'w', encoding='utf-8').write(s + '\n')
    print('faltaram:', faltam)
    if faltam:
        for p in LIGAS:
            print(p, sorted(x['nome'] for x in por_pais[p]))
    return 0


if __name__ == '__main__':
    sys.exit(main())
