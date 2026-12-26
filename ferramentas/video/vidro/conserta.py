import cv2,numpy as np
from cortes import f
M=np.load('M.npy');b=(M[:,170:238,28:108]<128).mean((1,2))>.012
bad=b.copy()
for d in(1,2,3):bad[d:]|=b[:-d];bad[:-d]|=b[d:]
seg=[];a=0
for i,j in f:seg+= [(a,a+j-i)]*(j-i);a+=j-i
rd=lambda i:cv2.imread(f'mj0/m{i:04d}.jpg',0)
n=0;K=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(13,13))
ramp=np.clip((np.arange(1920)-1180)/80,0,1)[:,None]      # só do ombro para baixo
for i in np.where(bad)[0]:
    s,e=seg[i];p=i
    while p>=s and bad[p]:p-=1
    q=i
    while q<e and bad[q]:q+=1
    P=rd(p) if p>=s else None;Q=rd(q) if q<e else None
    if P is None and Q is None:print('sem vizinho',i);continue
    t=np.minimum(P,Q) if P is not None and Q is not None else cv2.erode(P if P is not None else Q,K)
    m=np.maximum(rd(i),(t*ramp).astype(np.uint8));cv2.imwrite(f'mj/m{i:04d}.jpg',m,[1,92]);n+=1
print('consertados',n)
