"""Baixa da ESPN o xG (gols esperados) de cada jogo encerrado e grava um arquivo por competição.

Uso:  python ferramentas/baixar_xg.py                 todas as competições de shared/competicoes.json
      python ferramentas/baixar_xg.py --comp premier  uma competição
      python ferramentas/baixar_xg.py --forcar        tenta de novo os jogos que vieram sem xG

De onde vem o número: a ESPN não dá o xG do time, mas a súmula de cada jogo (summary?event=ID) traz,
nos "leaders" de cada time, o xG sofrido pelo goleiro (expectedGoalsConceded). O xG sofrido pelo
goleiro de um time é o xG do adversário. Se a súmula trouxer o xG de todos os jogadores (rosters),
a soma deles vale mais e é a usada. Conferido em 02/12/2026 (Atlético-MG x Vasco, 29/11: goleiros
com 1,07 e 1,42; o maior xG individual do Vasco, 0,81, cabe dentro de 1,07).

Cuidados:
- quando a súmula ainda não fechou, a ESPN devolve os líderes da TEMPORADA (com goalsLeaders e
  assistsLeaders, números enormes): essa súmula é descartada e o jogo fica para a próxima rodada;
- se só um goleiro aparece e houve troca no gol, o xG do adversário sai um pouco menor;
- jogo sem xG é tentado de novo nas próximas 3 execuções (a ESPN às vezes completa depois) e então
  deixado de lado; --forcar tenta tudo de novo.

Saída (campo "xg" de cada competição em shared/competicoes.json):
  {"fonte": ..., "atualizado": ..., "jogos": {"<id ESPN>": [xg_mandante, xg_visitante, "g"|"j"]},
   "sem_xg": {"<id ESPN>": tentativas}, "cobertura": {"encerrados": N, "com_xg": M}}
"""
import datetime
import json
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from baixar_espn import BASE, baixar, competicoes  # noqa: E402

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
TENTATIVAS = 3
PAUSA = 0.25          # segundos entre súmulas, para não martelar a ESPN
FONTE = 'ESPN, súmula de cada jogo (xG sofrido pelos goleiros ou soma do xG dos jogadores)'


def _num(x):
    try:
        v = float(x)
    except (TypeError, ValueError):
        return None
    return v if 0 <= v < 10 else None


def _stat(lista, nome):
    for s in lista or []:
        if isinstance(s, dict) and s.get('name') == nome:
            return _num(s.get('value', s.get('displayValue')))
    return None


def encerrada(s):
    try:
        return bool(s['header']['competitions'][0]['status']['type']['completed'])
    except (KeyError, IndexError, TypeError):
        return True   # sem cabeçalho: decide pelos líderes


def xg_jogadores(s):
    """{id do time: soma do xG dos jogadores}, só se todo jogador que entrou tiver o número."""
    out = {}
    for r in s.get('rosters') or []:
        tid = str((r.get('team') or {}).get('id'))
        jogou = [p for p in r.get('roster') or [] if p.get('starter') or p.get('subbedIn')]
        vals = [_stat(p.get('stats'), 'expectedGoals') for p in jogou]
        if jogou and all(v is not None for v in vals):
            out[tid] = round(sum(vals), 3)
    return out


def xg_sofrido_goleiros(s):
    """{id do time: xG sofrido pelos goleiros dele}, a partir dos líderes da súmula do jogo."""
    out = {}
    for bloco in s.get('leaders') or []:
        cats = bloco.get('leaders') or []
        if any(c.get('name') in ('goalsLeaders', 'assistsLeaders') for c in cats):
            return {}   # líderes da temporada, não do jogo
        tid = str((bloco.get('team') or {}).get('id'))
        vistos, soma = set(), None
        for c in cats:
            for x in c.get('leaders') or []:
                v = _stat(x.get('statistics'), 'expectedGoalsConceded')
                quem = str((x.get('athlete') or {}).get('id') or (x.get('athlete') or {}).get('displayName'))
                if v is None or quem in vistos:
                    continue
                vistos.add(quem)
                soma = (soma or 0) + v
        if soma is not None:
            out[tid] = round(soma, 3)
    return out


def xg_do_jogo(s, mandante, visitante):
    """[xg_mandante, xg_visitante, fonte] ou None."""
    if not s or not encerrada(s):
        return None
    pj = xg_jogadores(s)
    if mandante in pj and visitante in pj:
        return [pj[mandante], pj[visitante], 'j']
    gk = xg_sofrido_goleiros(s)
    if mandante in gk and visitante in gk:
        return [gk[visitante], gk[mandante], 'g']   # o que o goleiro do visitante sofreu é o xG do mandante
    return None


def ler(caminho):
    try:
        with open(caminho, encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def baixar_comp(c, forcar=False):
    dados = ler(os.path.join(RAIZ, c['dados']))
    if not dados.get('jogos'):
        print(c['id'], 'sem retrato de jogos, pulando')
        return
    caminho = os.path.join(RAIZ, c['xg'])
    antigo = ler(caminho)
    jogos, sem = dict(antigo.get('jogos') or {}), dict(antigo.get('sem_xg') or {})
    feitos = [j for j in dados['jogos'] if j.get('status') in ('STATUS_FULL_TIME', 'STATUS_FINAL', 'STATUS_FINAL_AET', 'STATUS_FINAL_PEN')
              and j.get('gols_mandante') is not None]
    ids = {str(j['id']) for j in feitos}
    jogos = {k: v for k, v in jogos.items() if k in ids}   # jogo que sumiu do retrato (remarcado) sai
    novos = 0
    for j in feitos:
        jid = str(j['id'])
        if jid in jogos or (not forcar and sem.get(jid, 0) >= TENTATIVAS):
            continue
        try:
            s = baixar(f'{BASE}/site/v2/sports/soccer/{c["espn"]}/summary?event={jid}')
        except Exception as e:  # noqa: BLE001
            print(c['id'], jid, 'súmula falhou:', e)
            continue
        x = xg_do_jogo(s, str(j['mandante']), str(j['visitante']))
        if x:
            jogos[jid] = x
            sem.pop(jid, None)
            novos += 1
        else:
            sem[jid] = sem.get(jid, 0) + 1
        time.sleep(PAUSA)
    sem = {k: v for k, v in sem.items() if k in ids and k not in jogos}
    cob = {'encerrados': len(feitos), 'com_xg': len(jogos)}
    out = {'fonte': FONTE, 'atualizado': antigo.get('atualizado'), 'jogos': dict(sorted(jogos.items())),
           'sem_xg': dict(sorted(sem.items())), 'cobertura': cob}
    if out != antigo:
        out['atualizado'] = datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds')
        os.makedirs(os.path.dirname(caminho), exist_ok=True)
        with open(caminho, 'w', encoding='utf-8') as f:
            json.dump(out, f, ensure_ascii=False, indent=0, separators=(',', ':'))
    fs = {}
    for v in jogos.values():
        fs[v[2]] = fs.get(v[2], 0) + 1
    print(f'{c["id"]}: {len(jogos)}/{len(feitos)} jogos com xG ({novos} novos; por fonte {fs}; sem xG {len(sem)})')


def main():
    alvo = sys.argv[sys.argv.index('--comp') + 1] if '--comp' in sys.argv else None
    forcar = '--forcar' in sys.argv
    for c in competicoes():
        if not c.get('xg') or (alvo and c['id'] != alvo):
            continue
        try:
            baixar_comp(c, forcar)
        except Exception as e:  # noqa: BLE001
            print(f'::warning::xG de {c["id"]} não saiu: {e}')


if __name__ == '__main__':
    main()
