import json,wave,numpy as np,subprocess
FPS=30
seg=[(1.80,7.42),(7.70,14.02),(14.46,19.50),(19.70,23.28),(23.56,24.86),(25.48,28.92),(29.54,32.66),(33.0,35.68),(36.08,37.06),(37.28,39.52),(40.18,41.46),(41.68,43.72),(44.2,48.34),(49.18,51.42),(52.44,54.70),(54.86,59.76),(60.66,65.04),(65.52,66.58),(67.78,68.48),(69.26,70.56),(71.08,72.46),(74.08,80.20),(80.78,87.58),(87.86,91.60),(92.0,93.84),(94.10,97.84),(100.02,101.62),(101.78,103.2)]
f=[(round(a*FPS),round(b*FPS)) for a,b in seg]
def fin(t):
    acc=0
    for a,b in f:
        if t<a/FPS: return acc/FPS
        if t<=b/FPS: return acc/FPS+t-a/FPS
        acc+=b-a
    return acc/FPS
N=sum(b-a for a,b in f)
if __name__=='__main__':
    acc=0;emendas=[]
    for a,b in f: emendas.append(round(acc/FPS,3));acc+=b-a
    print('dur',N/FPS,'emendas',emendas)
    json.dump({'dur':N/FPS,'emendas':emendas,'seg':seg},open('cortes.json','w'))
    for ws in json.load(open('words.json')): print(' '.join(f'{w}@{fin(t):.2f}' for w,t in ws),'\n')
    W=''
    subprocess.run(f'ffmpeg -v error -y -i {W}raw.mp4 -vn -ac 1 -ar 48000 {W}v48.wav',shell=True,check=True)
    w=wave.open(W+'v48.wav');x=np.frombuffer(w.readframes(w.getnframes()),np.int16).astype(np.float32)
    out=[]
    for a,b in f:
        s=x[a*1600:b*1600].copy();n=len(s);fd=240;s[:fd]*=np.linspace(0,1,fd);s[-fd:]*=np.linspace(1,0,fd)
        if n<(b-a)*1600: s=np.pad(s,(0,(b-a)*1600-n))
        out.append(s)
    o=wave.open(W+'vcut.wav','wb');o.setnchannels(1);o.setsampwidth(2);o.setframerate(48000);o.writeframes(np.concatenate(out).astype(np.int16).tobytes());o.close()
    sel='+'.join(f'between(n,{a},{b-1})' for a,b in f)
    g="eq=contrast=1.07:saturation=1.14:brightness=0.005,colorbalance=rm=.015:bm=-.02,scale=1080:1920:flags=lanczos,unsharp=5:5:.5"
    subprocess.run(['ffmpeg','-v','error','-y','-i',W+'raw.mp4','-an','-vf',f"fps=30,select='{sel}',setpts=N/30/TB,{g}",'-r','30','-c:v','libx264','-crf','14','-preset','veryfast','-pix_fmt','yuv420p',W+'cam.mp4'],check=True)
    print(subprocess.run(['ffprobe','-v','error','-count_packets','-show_entries','stream=nb_read_packets,duration','-of','csv',W+'cam.mp4'],capture_output=True,text=True).stdout,N)
