"""python render.py K  → metade K (0/1) dos quadros, 1080x1920 a 33 fps (cada quadro da gravação uma vez, 1,1x)"""
from playwright.sync_api import sync_playwright
import sys,os,time,subprocess
k=int(sys.argv[1]);a,b=(0,1281) if k==0 else (1281,2562)
ff=subprocess.Popen(['ffmpeg','-v','error','-y','-f','image2pipe','-c:v','mjpeg','-framerate','33','-i','-','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-c:v','libx264','-preset','veryfast','-crf','16','-x264-params','keyint=66','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',f'parte{k}.mp4'],stdin=subprocess.PIPE)
with sync_playwright() as p:
    n=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);g=n.new_page(viewport={'width':1080,'height':1920})
    g.on('pageerror',lambda e:print('ERR',e,flush=True));g.goto('http://localhost:8790/build/index.html?render');g.evaluate('VIDEO.pronto()')
    t0=time.time()
    for i in range(a,b):
        while not(os.path.exists(f'mj/c{i:04d}.jpg') and os.path.getsize(f'mj/c{i:04d}.jpg')>0 and (os.path.exists(f'mj/m{i+1:04d}.jpg') or i+1 in(1281,2562))): time.sleep(1)
        g.evaluate("([n,c])=>VIDEO.quadro(n,'../mj/').then(()=>VIDEO.ir(c))",[f'{i:04d}',i/30+1/60])
        ff.stdin.write(g.screenshot(type='jpeg',quality=95))
        if i%100==0: print(i,round(time.time()-t0),flush=True)
    n.close()
ff.stdin.close();ff.wait();print('fim',flush=True)
