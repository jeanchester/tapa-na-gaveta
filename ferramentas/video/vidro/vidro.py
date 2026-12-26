"""Edição "vidro líquido" do Tapa na Gaveta, passo a passo (veja LEIA.md).

  python vidro.py PASSO --pasta ~/w [opções]

  transcrever   palavras com tempo (Parakeet) + frases (Whisper) + lista das pausas; baixa os modelos do GitHub
  cortar        lê seg.json (trechos que ficam) e grava vcut.wav, cam.mp4, cortes.json e as palavras no tempo novo
  recortar      separa a pessoa da parede em todos os quadros (dois processos), conserta os buracos e confere
  montar        monta build/ (html, motor, roteiro, fontes, telas e só os escudos citados)
  quadros C C.. folha com os quadros nesses segundos (c), para conferir antes do render longo
  som           efeitos, trilha, voz tratada e mix (som.py), a partir dos ev() do roteiro
  render        o vídeo final; --de C --ate C refaz só um trecho e emenda no que já existe
  tudo          recortar, montar, som e render

A pasta de trabalho fica fora do git e recebe a gravação como raw.mp4.
"""
import argparse, functools, http.server, json, os, pathlib, re, shutil, subprocess, sys, threading, wave
import numpy as np

AQUI = pathlib.Path(__file__).resolve().parent
RAIZ = AQUI.parents[2]
FPS, VEL = 30, 1.1                       # gravação a 30 qps; o final sai a 33, um quadro da gravação por quadro
MOD = pathlib.Path.home() / 'asr'
REL = 'https://github.com/k2-fsa/sherpa-onnx/releases/download/'


def run(*c, **k):
    return subprocess.run([str(x) for x in c], check=True, **k)


def baixar(url, alvo, tar=False):
    MOD.mkdir(exist_ok=True)
    if (MOD / alvo).exists():
        return
    arq = MOD / url.rsplit('/', 1)[1]
    run('curl', '-fsSL', '-o', arq, url)
    if tar:
        run('tar', 'xjf', arq, '-C', MOD); arq.unlink()


# ------------------------------------------------------------------ transcrever
def transcrever(a):
    baixar(REL + 'asr-models/sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8.tar.bz2', 'sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8', True)
    baixar(REL + 'asr-models/sherpa-onnx-whisper-turbo.tar.bz2', 'sherpa-onnx-whisper-turbo', True)
    try:
        import sherpa_onnx
    except ImportError:
        run(sys.executable, '-m', 'pip', 'install', '-q', '--break-system-packages', 'sherpa-onnx'); import sherpa_onnx
    run('ffmpeg', '-v', 'error', '-y', '-i', 'raw.mp4', '-vn', '-ac', 1, '-ar', 16000, 'narr.wav')
    w = wave.open('narr.wav'); x = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
    # pausas pelo volume
    r = np.sqrt((x[:len(x) // 320 * 320].reshape(-1, 320) ** 2).mean(1)); db = np.convolve(20 * np.log10(r + 1e-6), np.ones(3) / 3, 'same')
    q = db < np.percentile(db, 90) - 24; pausas = []; i = 0
    while i < len(q):
        j = i
        while j < len(q) and q[j]: j += 1
        if (j - i) * .02 >= .22: pausas.append((round(i * .02, 2), round(j * .02, 2)))
        i = max(j, i + 1)
    # blocos de até ~13 s, cortados no meio das pausas
    fim, blocos, ini = len(x) / 16000, [], 0
    for p, s in pausas:
        m = (p + s) / 2
        if m - ini > 9: blocos.append((ini, m)); ini = m
    blocos.append((ini, fim))
    P, W = MOD / 'sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8', MOD / 'sherpa-onnx-whisper-turbo'
    rec = sherpa_onnx.OfflineRecognizer.from_transducer(encoder=f'{P}/encoder.int8.onnx', decoder=f'{P}/decoder.int8.onnx', joiner=f'{P}/joiner.int8.onnx', tokens=f'{P}/tokens.txt', num_threads=2, model_type='nemo_transducer')
    whi = sherpa_onnx.OfflineRecognizer.from_whisper(encoder=f'{W}/turbo-encoder.int8.onnx', decoder=f'{W}/turbo-decoder.int8.onnx', tokens=f'{W}/turbo-tokens.txt', language='pt', task='transcribe', num_threads=2)
    pal = []
    for s, e in blocos:
        t = x[int(s * 16000):int(e * 16000)]
        st = rec.create_stream(); st.accept_waveform(16000, t); rec.decode_stream(st); ws = []
        for k, ts in zip(st.result.tokens, st.result.timestamps):
            if k.startswith((' ', '▁')) or not ws: ws.append([k.strip(' ▁'), round(s + ts, 2)])
            else: ws[-1][0] += k
        s2 = whi.create_stream(); s2.accept_waveform(16000, t); whi.decode_stream(s2)
        print(f'\n[{s:.1f}–{e:.1f}] whisper: {s2.result.text}\n  ' + ' '.join(f'{w}@{t}' for w, t in ws)); pal += ws
    json.dump(pal, open('palavras.json', 'w'), ensure_ascii=False)
    # ponto de partida do seg.json: tudo menos as pausas, com ~0,06 s de cada lado
    seg, ini = [], max(0, pausas[0][1] - .06) if pausas and pausas[0][0] < .1 else 0
    for p, s in pausas:
        if p > ini + .3: seg.append([round(ini, 2), round(p + .06, 2)]); ini = max(0, s - .06)
    if fim - ini > .3: seg.append([round(ini, 2), round(fim, 2)])
    if not os.path.exists('seg.json'): json.dump(seg, open('seg.json', 'w'))
    print('\npausas:', pausas, '\nseg.json: rascunho sem as pausas. Tire à mão as instruções faladas, repetições e tropeços.')


# ------------------------------------------------------------------ cortar
def quadros_seg():
    return [(round(x * FPS), round(y * FPS)) for x, y in json.load(open('seg.json'))]


def cortar(a):
    f = quadros_seg(); N = sum(y - x for x, y in f)

    def novo(t):
        ac = 0
        for x, y in f:
            if t < x / FPS: return ac / FPS, False
            if t <= y / FPS: return ac / FPS + t - x / FPS, True
            ac += y - x
        return ac / FPS, False
    ac, em = 0, []
    for x, y in f: em.append(round(ac / FPS, 3)); ac += y - x
    pal = [(w, novo(t)) for w, t in json.load(open('palavras.json'))] if os.path.exists('palavras.json') else []
    run('ffmpeg', '-v', 'error', '-y', '-i', 'raw.mp4', '-vn', '-ac', 1, '-ar', 48000, 'v48.wav')
    w = wave.open('v48.wav'); v = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32); out = []
    for x, y in f:
        s = v[x * 1600:y * 1600].copy(); s = np.pad(s, (0, (y - x) * 1600 - len(s))); s[:240] *= np.linspace(0, 1, 240); s[-240:] *= np.linspace(1, 0, 240); out.append(s)
    o = wave.open('vcut.wav', 'wb'); o.setnchannels(1); o.setsampwidth(2); o.setframerate(48000); o.writeframes(np.concatenate(out).astype(np.int16).tobytes()); o.close()
    sel = '+'.join(f'between(n,{x},{y - 1})' for x, y in f)
    trc = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=color_transfer', '-of', 'csv=p=0', 'raw.mp4'], capture_output=True, text=True).stdout
    hdr = 'zscale=t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p,' if re.search('arib-std-b67|smpte2084', trc) else ''
    cor = 'eq=contrast=1.07:saturation=1.14:brightness=0.005,colorbalance=rm=.015:bm=-.02,scale=1080:1920:flags=lanczos,unsharp=5:5:.5'
    run('ffmpeg', '-v', 'error', '-y', '-i', 'raw.mp4', '-an', '-vf', f"fps={FPS},select='{sel}',setpts=N/{FPS}/TB,{hdr}{cor}", '-r', FPS, '-c:v', 'libx264', '-crf', 14, '-preset', 'veryfast', '-pix_fmt', 'yuv420p', 'cam.mp4')
    n = contar('cam.mp4')
    if n != N: print(f'ATENÇÃO: {n} quadros no cam.mp4, esperava {N} (o último trecho passa do fim da gravação?)')
    json.dump({'n': n, 'dur': n / FPS, 'emendas': em, 'f': f}, open('cortes.json', 'w'))
    print(f'DURC={round(n / FPS, 3)}  (vídeo final: {n / FPS / VEL:.1f} s)\nEMENDAS={json.dumps(em)}\n\nFALA (corrija nomes e texto; as marcadas com ✂ caíram num corte):\n' + ' '.join(('' if d else '✂') + f'{w}@{t:.2f}' for w, (t, d) in pal))


def contar(arq):
    return int(subprocess.run(['ffprobe', '-v', 'error', '-count_packets', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', arq], capture_output=True, text=True).stdout.strip().strip(','))


# ------------------------------------------------------------------ recortar
def _recorte(k, partes):
    import cv2, onnxruntime as ort
    so = ort.SessionOptions(); so.intra_op_num_threads = 1
    S = ort.InferenceSession(str(MOD / 'u2net_human_seg.onnx'), so, providers=['CPUExecutionProvider']); nm = S.get_inputs()[0].name
    N = json.load(open('cortes.json'))['n']; ini, fim = N * k // partes, N * (k + 1) // partes
    c = cv2.VideoCapture('cam.mp4')
    for i in range(fim):
        if not c.grab(): break
        if i < ini: continue
        _, q = c.retrieve()
        x = cv2.cvtColor(cv2.resize(q, (320, 320), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2RGB).astype(np.float32); x /= x.max(); x = (x - [.485, .456, .406]) / [.229, .224, .225]
        m = S.run(None, {nm: x.transpose(2, 0, 1)[None].astype(np.float32)})[0][0, 0]; m = (m - m.min()) / (m.max() - m.min())
        m = cv2.resize(m.astype(np.float32), (540, 960), interpolation=cv2.INTER_CUBIC)
        g = cv2.resize(cv2.cvtColor(q, cv2.COLOR_BGR2GRAY), (540, 960)).astype(np.float32) / 255       # filtro guiado: a borda cola no cabelo
        m = np.clip((cv2.ximgproc.guidedFilter(g, m, 9, 1e-4) - .35) / .5, 0, 1)
        cv2.imwrite(f'mj0/m{i:04d}.jpg', cv2.resize((m * 255).astype(np.uint8), (1080, 1920)), [1, 90]); cv2.imwrite(f'mj/c{i:04d}.jpg', q, [1, 93])


def recortar(a):
    baixar('https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2net_human_seg.onnx', 'u2net_human_seg.onnx')
    os.makedirs('mj', exist_ok=True); os.makedirs('mj0', exist_ok=True); n = os.cpu_count() or 2
    ps = [subprocess.Popen([sys.executable, __file__, '_recorte', '--pasta', '.', str(k), str(n)]) for k in range(n)]
    if any(p.wait() for p in ps): sys.exit('o recorte falhou')
    consertar(a)


def consertar(a):
    """O recorte abre buraco no tronco quando a mão passa na frente da camisa: cobre com os vizinhos bons do mesmo trecho."""
    import cv2
    C = json.load(open('cortes.json')); N = C['n']; seg = []; ac = 0
    for x, y in C['f']: seg += [(ac, ac + y - x)] * (y - x); ac += y - x
    rd = lambda i: cv2.imread(f'mj0/m{i:04d}.jpg', 0)
    y0, y1, x0, x1 = a.tronco
    ruim = np.array([(rd(i)[y0:y1:8, x0:x1:8] < 128).mean() > .012 for i in range(N)]); b = ruim.copy()
    for d in (1, 2, 3): b[d:] |= ruim[:-d]; b[:-d] |= ruim[d:]
    K = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13)); rampa = np.clip((np.arange(1920) - (y0 - 180)) / 80, 0, 1)[:, None]; sem = []
    for i in range(N):
        if not b[i]: shutil.copy(f'mj0/m{i:04d}.jpg', f'mj/m{i:04d}.jpg'); continue
        s, e = seg[i]; p = q = i
        while p >= s and b[p]: p -= 1
        while q < e and b[q]: q += 1
        P, Q = (rd(p) if p >= s else None), (rd(q) if q < e else None); m = rd(i)
        if P is None and Q is None: sem.append(i)
        else:
            t = np.minimum(P, Q) if P is not None and Q is not None else cv2.erode(P if P is not None else Q, K)
            m = np.maximum(m, (t * rampa).astype(np.uint8))
        cv2.imwrite(f'mj/m{i:04d}.jpg', m, [1, 92])
    print(f'recorte: {int(ruim.sum())} quadros com buraco, {int(b.sum())} consertados, sem vizinho bom: {sem[:20]}')
    # folha com os piores quadros, para olhar as mãos e as bordas
    pior = [i for i in np.where(ruim)[0]][::max(1, int(ruim.sum()) // 12)][:12] or list(range(0, N, max(1, N // 12)))[:12]; o = []
    for i in pior:
        c = cv2.imread(f'mj/c{i:04d}.jpg'); m = np.clip((cv2.imread(f'mj/m{i:04d}.jpg', 0)[..., None] / 255. - .3) / .65, 0, 1); o.append(cv2.resize((c * m + np.array([90, 40, 20]) * (1 - m)).astype(np.uint8), (270, 480)))
    while len(o) < 12: o.append(np.zeros((480, 270, 3), np.uint8))
    cv2.imwrite('recorte.jpg', np.vstack([np.hstack(o[:6]), np.hstack(o[6:])])); print('olhe recorte.jpg')


# ------------------------------------------------------------------ montar
def montar(a):
    b = pathlib.Path('build'); (b / 'escudos').mkdir(parents=True, exist_ok=True); (b / 'fontes').mkdir(exist_ok=True); (b / 'img').mkdir(exist_ok=True)
    rot = pathlib.Path('roteiro.js') if os.path.exists('roteiro.js') else AQUI / 'roteiro.js'
    shutil.copy(rot, b / 'roteiro.js'); [shutil.copy(AQUI / n, b / n) for n in ('index.html', 'motor.js')]
    shutil.copy(RAIZ / 'shared/fonts/archivo-latin-variable.woff2', b / 'fontes')
    for f in (AQUI / 'img').glob('*.jpg'):
        if not (b / 'img' / f.name).exists(): shutil.copy(f, b / 'img')
    txt = rot.read_text(encoding='utf-8'); usados = set(re.findall(r"'([a-z0-9_]+)'", txt)); faltam = []
    for f in (b / 'escudos').iterdir(): f.unlink()
    for s in usados:
        hd, sd = RAIZ / f'midia/escudos/hd/{s}.webp', RAIZ / f'midia/escudos/{s}.png'
        if hd.exists(): shutil.copy(hd, b / 'escudos')
        elif sd.exists(): shutil.copy(sd, b / 'escudos'); faltam.append(s)
    (b / 'roteiro.js').write_text(f"const SO_PNG={json.dumps(faltam)};\n" + txt, encoding='utf-8')
    if faltam: print('sem versão HD (128 px, use pequeno):', faltam)


# ------------------------------------------------------------------ navegador
class Pagina:
    def __enter__(self):
        class H(http.server.SimpleHTTPRequestHandler):
            def log_message(self, *x): pass
        self.s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory='.')); threading.Thread(target=self.s.serve_forever, daemon=True).start()
        from playwright.sync_api import sync_playwright
        self.p = sync_playwright().start(); self.n = self.p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        g = self.n.new_page(viewport={'width': 1080, 'height': 1920}); erros = []; g.on('pageerror', lambda e: erros.append(str(e)))
        g.on('response', lambda r: r.status == 404 and 'favicon' not in r.url and print('faltou', r.url, flush=True))
        g.goto(f'http://127.0.0.1:{self.s.server_port}/build/index.html?render'); g.wait_for_timeout(300)
        if erros: sys.exit('erro no roteiro: ' + ' | '.join(erros))
        g.evaluate('VIDEO.pronto()'); return g

    def __exit__(self, *x): self.n.close(); self.p.stop(); self.s.shutdown()


def tirar(g, i):
    if os.path.exists(f'mj/m{i:04d}.jpg'): g.evaluate("([n,c])=>VIDEO.quadro(n,'../mj/').then(()=>VIDEO.ir(c))", [f'{i:04d}', i / FPS + 1 / 60])
    else: g.evaluate('c=>VIDEO.ir(c)', i / FPS + 1 / 60)
    return g.screenshot(type='jpeg', quality=95)


def quadros(a):
    import cv2
    with Pagina() as g: o = [cv2.resize(cv2.imdecode(np.frombuffer(tirar(g, int(float(c) * FPS)), np.uint8), 1), (400, 711), interpolation=cv2.INTER_AREA) for c in a.resto]
    while len(o) % 5 and len(o) > 5: o.append(np.zeros_like(o[0]))
    cv2.imwrite('folha.jpg', np.vstack([np.hstack(o[i:i + 5]) for i in range(0, len(o), 5)])); print('olhe folha.jpg')


def som(a):
    with Pagina() as g: json.dump(g.evaluate('({eventos:VIDEO.eventos,som:VIDEO.som,dur:VIDEO.DUR})'), open('ev.json', 'w'))
    run(sys.executable, AQUI / 'som.py', '--pasta', '.')


X264 = ['-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709']


def _render(ini, fim, saida):
    ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', str(round(FPS * VEL)), '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-crf', '16', '-g', '66', *X264, saida], stdin=subprocess.PIPE)
    with Pagina() as g:
        for i in range(ini, fim):
            ff.stdin.write(tirar(g, i))
            if (i - ini) % 200 == 0: print(saida, i, flush=True)
    ff.stdin.close()
    if ff.wait(): sys.exit('ffmpeg falhou')


def render(a):
    N = json.load(open('cortes.json'))['n']; R = round(FPS * VEL)
    if a.de is None:
        n = os.cpu_count() or 2; lim = [N * k // n for k in range(n + 1)]
        ps = [subprocess.Popen([sys.executable, __file__, '_render', '--pasta', '.', str(lim[k]), str(lim[k + 1]), f'parte{k}.mp4']) for k in range(n)]
        if any(p.wait() for p in ps): sys.exit('o render falhou')
        ent = [f'parte{k}.mp4' for k in range(n)]; filtro = ''.join(f'[{k}:v]setpts=PTS-STARTPTS[p{k}];' for k in range(n)) + ''.join(f'[p{k}]' for k in range(n)) + f'concat=n={n},setpts=N/{R}/TB[v]'
    else:                                # remendo: só um trecho
        x, y = int(a.de * FPS), min(N, int(a.ate * FPS)); _render(x, y, 'remendo.mp4'); ent = ['inteiro.mp4', 'remendo.mp4']
        ped = ([(0, f'trim=end_frame={x}')] if x else []) + [(1, 'null')] + ([(0, f'trim=start_frame={y}')] if y < N else [])
        filtro = ''.join(f'[{e}:v]{t},setpts=PTS-STARTPTS[p{k}];' for k, (e, t) in enumerate(ped)) + ''.join(f'[p{k}]' for k in range(len(ped))) + f'concat=n={len(ped)},setpts=N/{R}/TB[v]'
    # sempre pelo filtro concat e com setpts=N: o "concat -c copy" some com quadros e descasa a boca
    run('ffmpeg', '-v', 'error', '-y', *sum((['-i', e] for e in ent), []), '-filter_complex', filtro, '-map', '[v]', '-r', R, '-crf', 16, *X264, 'novo.mp4')
    if contar('novo.mp4') != N: sys.exit(f"quadros não batem: {contar('novo.mp4')} de {N}")
    os.replace('novo.mp4', 'inteiro.mp4')
    run('ffmpeg', '-v', 'error', '-y', '-i', 'inteiro.mp4', '-i', 'mix.wav', '-map', '0:v', '-map', '1:a', '-crf', 21, '-maxrate', '7M', '-bufsize', '14M', *X264, '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', a.saida)
    # câmera do player: cor e máscara lado a lado (vídeo com transparência não toca no iPhone)
    if a.player: run('ffmpeg', '-v', 'error', '-y', '-framerate', R, '-i', 'mj/c%04d.jpg', '-framerate', R, '-i', 'mj/m%04d.jpg', '-filter_complex', '[0]scale=540:960[a];[1]scale=540:960[b];[a][b]hstack,scale=out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', 22, '-g', 33, '-movflags', '+faststart', 'build/cam.mp4')
    print('pronto:', a.saida, f'{N} quadros, {N / R:.1f} s')


def tudo(a): recortar(a); montar(a); som(a); render(a)


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('passo'); ap.add_argument('resto', nargs='*'); ap.add_argument('--pasta', default='.')
    ap.add_argument('--de', type=float); ap.add_argument('--ate', type=float); ap.add_argument('--saida', default='final.mp4'); ap.add_argument('--player', action='store_true')
    ap.add_argument('--tronco', type=int, nargs=4, default=[1360, 1904, 224, 864], metavar=('Y0', 'Y1', 'X0', 'X1'), help='área que é sempre camisa, para achar buracos')
    a = ap.parse_args(); os.chdir(os.path.expanduser(a.pasta)); __file__ = str(AQUI / 'vidro.py')
    if a.passo == '_recorte': _recorte(int(a.resto[0]), int(a.resto[1]))
    elif a.passo == '_render': _render(int(a.resto[0]), int(a.resto[1]), a.resto[2])
    elif a.passo in ('transcrever', 'cortar', 'recortar', 'consertar', 'montar', 'quadros', 'som', 'render', 'tudo'): globals()[a.passo](a)
    else: sys.exit('passo desconhecido: ' + a.passo)
