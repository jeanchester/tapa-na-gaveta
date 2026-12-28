"""Efeitos e trilha sintetizados (sem banco de áudio).

  python som.py --pasta ~/w            lê ev.json (vidro.py som) e vcut.wav; grava voz, efeitos, trilha, mix e os mp3 do player
  python som.py --banco PASTA          só exporta cada efeito como .wav, para usar em outro motor (vídeos dos jogos)

Efeitos (nome no ev() do roteiro): tapa, boom, grave, pop, vidro, whoosh, riser, torcida, tecla, tique, sinos, cansa,
plim, nota0 a nota2, caixa, carimbo, soco, alerta, coracao, falha, racha, apito, fim, foge.
"""
import argparse,os,numpy as np,json,subprocess,wave
from scipy.signal import butter,sosfilt,fftconvolve
ap=argparse.ArgumentParser(description=__doc__,formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument('--pasta',default='.');ap.add_argument('--banco');A=ap.parse_args()
A.banco=A.banco and os.path.abspath(A.banco);os.chdir(os.path.expanduser(A.pasta))
SR=48000;VEL=1.1
EV={'eventos':[],'som':{},'dur':1} if A.banco else json.load(open('ev.json'))
DUR=EV['dur'];SOM=EV['som'];N=int(DUR*SR)+SR
R=np.random.default_rng(7)
T=lambda d:np.arange(int(d*SR))/SR
def bp(x,a,b,o=2): return sosfilt(butter(o,[a,min(b,SR/2-100)],'band',fs=SR,output='sos'),x)
def lp(x,a,o=2): return sosfilt(butter(o,a,'low',fs=SR,output='sos'),x)
def hp(x,a,o=2): return sosfilt(butter(o,a,'high',fs=SR,output='sos'),x)
def sw(f0,f1,d,exp=True):
    t=T(d);f=f0*(f1/f0)**(t/d) if exp else f0+(f1-f0)*t/d
    return np.sin(2*np.pi*np.cumsum(f)/SR)
ruido=lambda d:R.standard_normal(int(d*SR))
def varre(d,f0,f1,q=.5):   # ruído com filtro andando, em blocos com sobreposição
    n=int(d*SR);x=ruido(d);o=np.zeros(n);B=2048;w=np.hanning(B)
    for i in range(0,n-B,B//2):
        f=f0*(f1/f0)**(i/n);o[i:i+B]+=w*bp(x[max(0,i-B):i+B],f*(1-q/2),f*(1+q/2),1)[-B:]
    return o
norm=lambda x,g=1:x/np.max(np.abs(x))*g
def st(x,larg=.0):
    if x.ndim==2:return x
    if not larg:return np.stack([x,x])
    d=int(larg*SR);return np.stack([np.r_[x,np.zeros(d)],np.r_[np.zeros(d),x]])
ir=np.stack([hp(ruido(1.3),250)*np.exp(-T(1.3)*5.2) for _ in(0,1)]);ir/=np.sqrt((ir**2).sum(1,keepdims=True))
def verb(x,m=.25):
    x=st(x);y=np.stack([fftconvolve(x[i],ir[i]) for i in(0,1)]);y[:,:x.shape[1]]+=x/m*1.0;return y*m
def sat(x,k=2):return np.tanh(k*x)/np.tanh(k)
def multid(d,brilho=1,sobe=.25):   # torcida: ruído com formantes + vogais "ôôô" de muita gente
    t=T(d);e=np.minimum(t/sobe,1)**1.5*np.exp(-np.maximum(t-sobe,0)*(3.2/d));o=[]
    for c in(0,1):
        x=bp(ruido(d),380,1100)+.6*bp(ruido(d),1100,2600)*brilho
        v=np.zeros_like(t)
        for k in range(26):
            f=R.uniform(150,330);vib=1+.012*np.sin(2*np.pi*R.uniform(4,6)*t+R.uniform(0,6))+.05*np.minimum(t/.4,1)
            v+=np.sign(np.sin(2*np.pi*np.cumsum(f*vib)/SR+R.uniform(0,6)))
        v=bp(v,450,900)+.5*bp(v,900,1500);o.append((norm(x)+.9*norm(v))*e*(1+.18*bp(ruido(d),1,6,1)*6))
    return np.stack(o)
def F(n):
    t=lambda d:T(d)
    if n=='tapa':  # palma + corpo + estalo de mesa
        d=.28;x=bp(ruido(d),900,3800)*np.exp(-T(d)*42)*1.0+norm(sw(190,58,d))*np.exp(-T(d)*20)*.9+hp(ruido(d),5000)*np.exp(-T(d)*180)*.7;return verb(sat(norm(x),2.2),.8)
    if n=='boom':d=1.1;return verb(sat(sw(120,34,d)*np.exp(-T(d)*3.6)+.25*lp(ruido(d),300)*np.exp(-T(d)*12),2),.85)
    if n=='grave':d=1.4;return st(sat(sw(70,40,d)*np.sin(np.pi*T(d)/d)+.3*sw(105,62,d)*np.sin(np.pi*T(d)/d),2))
    if n=='pop':d=.11;return st(sw(420,1150,d)*np.exp(-T(d)*34))
    if n=='vidro':  # gota em taça: parciais desafinados que brilham
        d=1.0;x=sum(a*np.sin(2*np.pi*f*T(d)+R.uniform(0,6))*np.exp(-T(d)*k) for f,a,k in[(1870,1,7),(2964,.7,9),(4433,.5,12),(6120,.35,16),(8050,.2,22)]);return verb(norm(x),.5)
    if n=='whoosh':d=.5;e=np.sin(np.pi*(T(d)/d)**.7)**2;a=varre(d,300,4200,.9);b=varre(d,260,3600,.9);p=T(d)/d;return np.stack([a*e*np.cos(p*1.3),b*e*np.sin(.27+p*1.3)])
    if n=='riser':d=1.35;p=T(d)/d;x=norm(varre(d,300,7500,.8))*p**2.2+.35*norm(sw(180,1100,d))*p**2.5*np.sign(np.sin(2*np.pi*T(d)*(8+18*p)));return st(x,.012)
    if n=='torcida':return multid(2.4)
    if n=='tecla':
        d=.05;f=R.uniform(1700,2500);return st(bp(ruido(d),f*.7,f*1.6)*np.exp(-T(d)*130)+.4*np.sin(2*np.pi*230*T(d))*np.exp(-T(d)*90))
    if n in('tique',):d=.04;return st(np.sin(2*np.pi*2100*T(d))*np.exp(-T(d)*140)+.4*hp(ruido(d),4000)*np.exp(-T(d)*260))
    if n=='sinos':  # guizos
        d=1.2;x=np.zeros(int(d*SR))
        for k in range(7):
            i=int(k*.135*SR);q=T(d)[:len(x)-i];x[i:]+=sum(np.sin(2*np.pi*f*R.uniform(.99,1.01)*q) for f in(3150,4210,5290,6870))*np.exp(-q*22)*(1 if k%2==0 else .55)
        return verb(norm(x),.6)
    if n=='cansa':  # fita parando
        d=.75;t=T(d);f=np.linspace(1,.05,len(t))**1.4;ph=np.cumsum(f)/SR;x=sum(np.sign(np.sin(2*np.pi*h*ph)) for h in(196,247,294));return st(lp(norm(x),1400)*np.minimum(1,(d-t)/.1))
    if n=='plim':d=1.3;x=sum(np.r_[np.zeros(int(i*.075*SR)),(np.sin(2*np.pi*f*T(d))+.3*np.sin(4*np.pi*f*T(d)))*np.exp(-T(d)*6)][:int(d*SR)] for i,f in enumerate((784,988,1319)));return verb(norm(x),.55)
    if n.startswith('nota'):d=.7;f=(659,784,988)[int(n[4])];return verb((np.sin(2*np.pi*f*T(d))+.35*np.sin(6*np.pi*f*T(d))*np.exp(-T(d)*20))*np.exp(-T(d)*8),.55)
    if n=='caixa':  # rufo de caixa que cresce até a última bobina parar
        d=1.5;x=np.zeros(int((d+.3)*SR));k=0;tt=0
        while tt<d:
            i=int(tt*SR);q=ruido(.09);h=bp(q,1200,7000)*np.exp(-T(.09)*48)+.5*np.sin(2*np.pi*195*T(.09))*np.exp(-T(.09)*50);x[i:i+len(h)]+=h*(.25+.75*(tt/d)**1.5)*R.uniform(.8,1);tt+=.052;k+=1
        return verb(norm(x),.8)
    if n=='carimbo':d=.35;return verb(sat(sw(240,48,d)*np.exp(-T(d)*17)+.8*bp(ruido(d),300,1800)*np.exp(-T(d)*38)+.35*hp(ruido(d),4500)*np.exp(-T(d)*150),2.4),.8)
    if n=='soco':d=.3;return verb(sat(sw(170,45,d)*np.exp(-T(d)*16)+.9*bp(ruido(d),250,1500)*np.exp(-T(d)*50),3),.85)
    if n=='alerta':d=.55;x=np.sign(np.sin(2*np.pi*139*T(d)))+np.sign(np.sin(2*np.pi*147*T(d)));return verb(lp(x,1500)*np.where((T(d)%.27)<.2,1,0)*.5,.8)
    if n=='coracao':
        x=np.zeros(int(.5*SR))
        for i,g in((0,1),(.15,.7)):h=sw(78,42,.2)*np.exp(-T(.2)*16)*g;x[int(i*SR):int(i*SR)+len(h)]+=h
        return st(sat(x,2.5))
    if n=='falha':
        x=np.concatenate([np.repeat(R.uniform(-1,1,max(1,int(s*SR/h))),h)[:int(s*SR)]*(R.random()>.2) for s,h in[(.035,12),(.03,40),(.05,7),(.02,90),(.045,20),(.06,5),(.03,60),(.06,15)] for _ in[0]]);y=np.roll(x,400);return np.stack([hp(x,300),hp(y,300)])*.7
    if n=='racha':
        d=.9;x=bp(ruido(d),1800,9000)*np.exp(-T(d)*20)+sat(sw(160,40,d)*np.exp(-T(d)*9),2)
        for _ in range(26):
            i=int(R.exponential(.16)*SR)
            if i<len(x)-3000:h=np.sin(2*np.pi*R.uniform(2200,7500)*T(.06))*np.exp(-T(.06)*70)*.35;x[i:i+len(h)]+=h
        return verb(norm(x),.7)
    if n=='apito':
        d=.62;t=T(d);x=np.sin(2*np.pi*np.cumsum(2850+130*np.sign(np.sin(2*np.pi*38*t)))/SR)+.5*np.sin(2*np.pi*np.cumsum(3080+130*np.sin(2*np.pi*38*t))/SR)+.25*bp(ruido(d),2500,3600);e=np.minimum(t/.015,1)*np.minimum((d-t)/.04,1)*np.where((t>.16)&(t<.21),0,1);return verb(x*e*.6,.6)
    if n=='fim':d=1.6;x=sum(np.r_[np.zeros(int(i*.06*SR)),lp(np.sign(np.sin(2*np.pi*f*T(d))),2600)*np.exp(-T(d)*3.2)][:int(d*SR)] for i,f in enumerate((262,392,523,659)));return verb(norm(x),.6)
    if n=='foge':d=.55;p=T(d)/d;return st(norm(varre(d,400,9000,.9))*np.sin(np.pi*p**1.6)+.0,.01)
    raise KeyError(n)
G=dict(tapa=.5,boom=.75,grave=.5,pop=.28,vidro=.13,whoosh=.34,riser=.3,torcida=.42,tecla=.26,tique=.3,sinos=.26,cansa=.34,plim=.26,caixa=.34,carimbo=.6,soco=.62,alerta=.34,coracao=.8,falha=.36,racha=.6,apito=.26,fim=.26,foge=.4,nota0=.26,nota1=.26,nota2=.26)
def pico(x):return x/np.max(np.abs(x))
if A.banco:
    os.makedirs(A.banco,exist_ok=True)
    for n in G:
        x=pico(F(n))*.89;o=wave.open(f'{A.banco}/{n}.wav','wb');o.setnchannels(2);o.setsampwidth(2);o.setframerate(SR);o.writeframes((x.T*32767).astype(np.int16).tobytes());o.close()
    print(len(G),'efeitos em',A.banco);raise SystemExit
sfx=np.zeros((2,N+3*SR));cache={}
for t,n,g in EV['eventos']:
    v=0 if n not in('tapa','tecla','pop') else R.integers(0,3)
    if(n,v)not in cache:cache[n,v]=pico(F(n))
    x=cache[n,v];i=int(t*SR);k=min(x.shape[1],sfx.shape[1]-i)
    if n in('caixa','riser') : pass
    sfx[:,i:i+k]+=x[:,:k]*g*G[n]
sfx=sfx[:,:N]
# ---------------------------------------------------------------- trilha: batucada de arquibancada a 116 bpm, com acorde embaixo
bpm=116;b=60/bpm;s16=b/4;tr=np.zeros((2,N+4*SR))
def bota(x,t,g,pan=0):
    i=int(t*SR);x=st(x)if x.ndim==1 else x
    if i<0 or i>=N:return
    k=min(x.shape[1],tr.shape[1]-i);tr[0,i:i+k]+=x[0,:k]*g*(1-max(0,pan));tr[1,i:i+k]+=x[1,:k]*g*(1+min(0,pan))
surdo=sat(sw(92,56,.55)*np.exp(-T(.55)*6)+.12*lp(ruido(.55),500)*np.exp(-T(.55)*50),1.6);surdo2=sat(sw(122,78,.3)*np.exp(-T(.3)*10),1.5)
cx=[norm(bp(ruido(.1),1500,8500)*np.exp(-T(.1)*50)+.3*np.sin(2*np.pi*210*T(.1))*np.exp(-T(.1)*60)) for _ in range(4)]
tam=[norm(np.sin(2*np.pi*f*T(.07))*np.exp(-T(.07)*70)+.4*hp(ruido(.07),3500)*np.exp(-T(.07)*160)) for f in(860,1010)]
gan=[norm(bp(ruido(.05),6000,13000)*np.exp(-T(.05)*k)) for k in(60,110)]
palma=norm(sum(np.r_[np.zeros(int(o*SR)),bp(ruido(.12),900,3500)*np.exp(-T(.12)*45)][:int(.12*SR)] for o in(0,.007,.013)))
DESDE=SOM.get('desde',0);BREAK=[(a/VEL,b/VEL) for a,b in SOM.get('pausas',[])]
para=lambda t:any(a<=t<e for a,e in BREAK)
teleco=[1,0,1,0,0,1,0,1,0,1,0,1,1,0,1,0];nb=int(DUR/s16)+1
for k in range(nb):
    t=k*s16+R.normal(0,.0025);c=t*VEL
    if para(t):continue
    p=k%16;q=k%4;bar=k//16
    cheio=c>DESDE;forte=any(a<c<e for a,e in SOM.get('fortes',[]))
    if cheio:
        if p in(4,12):bota(surdo,t,.75)
        if p in(0,8):bota(surdo2,t,.5)
        if p==15 and bar%2:bota(surdo2,t,.35)
    elif p%8==0:bota(surdo,t,.55)
    bota(gan[q!=0],t,.13 if q==0 else .08 if q==2 else .055,.35)
    if cheio:bota(cx[k%4],t,(.2 if p in(3,6,10,13) else .075)*(1.35 if forte else 1),-.25)
    if teleco[p]and(cheio):bota(tam[p%3==0],t,.17,.45)
    if forte and p in(4,12):bota(palma,t,.3)
# acordes (lá menor, fá, dó, sol) com nota pulsando
AC=[(110,(220,261.6,329.6)),(87.3,(220,261.6,349.2)),(130.8,(196,261.6,329.6)),(98,(196,246.9,293.7))]
barra=4*b*1
for j in range(int(DUR/barra)+1):
    t0=j*barra;bx,ns=AC[j%4];d=barra+.25;t=T(d);e=np.minimum(t/.12,1)*np.minimum((d-t)/.25,1)
    L=[sum(np.sin(2*np.pi*f*q*t+h)+.35*np.sign(np.sin(2*np.pi*f*q*t))for f in ns)for q,h in((.9975,0),(1.0025,1.2))];pad=np.stack([lp(x,1300) for x in L])*e
    bota(pad,t0,.032 if t0*VEL>DESDE else .05)
    for k in range(8):
        tt=t0+k*b/2
        if not para(tt):bota(sat(lp(np.sign(np.sin(2*np.pi*bx*T(b*.46)))*np.exp(-T(b*.46)*5),420),1.5),tt,.2 if k in(0,3,6) else .1)
# torcida de fundo na reta final
if SOM.get('torcida') is not None:q=multid(7.5,.5,.8);bota(pico(q),SOM['torcida']/VEL,.16)
trl=tr[:,:N];trl/=np.max(np.abs(trl))/.85
i=int(DUR*SR)
fade=np.ones(N);fade[i-int(.25*SR):i]=np.linspace(1,0,int(.25*SR));fade[i:]=0;trl*=fade;sfx*=fade
# ---------------------------------------------------------------- voz
run=lambda s:subprocess.run(s,shell=True,check=True)
run('ffmpeg -v error -y -i vcut.wav -af "highpass=f=85,afftdn=nr=8:nf=-52,equalizer=f=280:t=q:w=1:g=-2,equalizer=f=3400:t=q:w=1.1:g=2.5,deesser=i=.25,acompressor=threshold=-22dB:ratio=3.2:attack=8:release=120:makeup=5dB,atempo=1.1,loudnorm=I=-15:TP=-1.5:LRA=7,aresample=48000" -ac 1 -c:a pcm_s16le voz.wav')
w=wave.open('voz.wav');v=np.frombuffer(w.readframes(w.getnframes()),np.int16)/32768;print('voz',len(v)/SR,DUR);v=np.pad(v,(0,max(0,N-len(v))))[:N]
en=np.sqrt(sosfilt(butter(1,9,'low',fs=SR,output='sos'),v*v).clip(0));duck=np.clip(en/.09,0,1)
duck=np.convolve(duck[::48],np.ones(120)/120,'same').repeat(48)[:N];duck=np.pad(duck,(0,N-len(duck)))
trilha=trl*.32*(1-.52*duck);efeitos=sfx*.54*(1-.30*duck)
mix=np.stack([v,v])*.95+trilha+efeitos
def grava(n,x):
    x=np.clip(x,-1,1);o=wave.open(n,'wb');o.setnchannels(2);o.setsampwidth(2);o.setframerate(SR);o.writeframes((x.T[:i]*32767).astype(np.int16).tobytes());o.close()
def lim(x):
    p=np.abs(x).max(0);p=np.maximum.reduceat(p,np.arange(0,len(p),240)).repeat(240)[:x.shape[1]];g=np.minimum(1,.93/np.maximum(p,1e-6));g=-np.max(-np.stack([np.roll(g,k*240) for k in(-1,0,1)]),0);g=np.convolve(g,np.ones(480)/480,'same');return x*np.minimum(g,1)
mix=lim(mix);grava('mix.wav',mix);grava('voz2.wav',np.stack([v,v])*.95);grava('efeitos.wav',efeitos);grava('trilha.wav',trilha);grava('toque.wav',np.pad(pico(F('tapa'))*.5,((0,0),(0,N)))[:,:N])
db=lambda x:20*np.log10(np.sqrt((x**2).mean())+1e-9);print('rms voz',db(v[:i]),'sfx',db(efeitos),'trilha',db(trilha))
for n,o in(('voz2','voz'),('efeitos','efeitos'),('trilha','trilha')):run(f'ffmpeg -v error -y -i {n}.wav -b:a 128k build/{o}.mp3')
run('ffmpeg -v error -y -t 0.6 -i toque.wav -b:a 128k build/toque.mp3;ffmpeg -nostats -hide_banner -i mix.wav -af ebur128=peak=true -f null - 2>&1 | tail -12')
