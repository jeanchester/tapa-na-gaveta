import cv2,numpy as np
from cortes import f
M=np.stack([cv2.imread(f'mj/m{i:04d}.jpg',0)[::8,::8] for i in range(2562)]);np.save('M.npy',M)
z=M[:,170:238,28:108]  # tronco: y 1360-1904, x 224-864
b=(z<128).mean((1,2));c=(M[:,75:155,50:85]<128).mean((1,2))
def runs(b,t):
    i=0;o=[]
    while i<len(b):
        if b[i]>t:
            j=i
            while j<len(b) and b[j]>t:j+=1
            o.append((i,j,round(float(b[i:j].max()),2)));i=j
        else:i+=1
    return o
print('tronco',runs(b,.02));print('rosto',runs(c,.03))
# sobras: manchas soltas fora do corpo (cantos de cima)
t=(M[:,:70]>128).mean((1,2));print('topo',runs(t,.004))
e=np.concatenate([M[:,75:150,:22],M[:,75:150,113:]],2);print('lados',runs((e>128).mean((1,2)),.04))
