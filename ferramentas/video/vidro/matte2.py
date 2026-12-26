import onnxruntime as o,cv2,numpy as np,sys,os
k=int(sys.argv[1]);so=o.SessionOptions();so.intra_op_num_threads=1
S=o.InferenceSession('modelos/u2net_human_seg.onnx',so,providers=['CPUExecutionProvider']);n=S.get_inputs()[0].name
c=cv2.VideoCapture('cam.mp4');i=-1
a,b=(0,1281) if k==0 else (1281,2562)
while True:
    ok=c.grab();i+=1
    if not ok or i>=b: break
    if i<a: continue
    _,f=c.retrieve()
    x=cv2.cvtColor(cv2.resize(f,(320,320),interpolation=cv2.INTER_AREA),cv2.COLOR_BGR2RGB).astype(np.float32);x/=x.max();x=(x-[.485,.456,.406])/[.229,.224,.225]
    m=S.run(None,{n:x.transpose(2,0,1)[None].astype(np.float32)})[0][0,0];m=(m-m.min())/(m.max()-m.min())
    m=cv2.resize(m.astype(np.float32),(540,960),interpolation=cv2.INTER_CUBIC)
    g=cv2.resize(cv2.cvtColor(f,cv2.COLOR_BGR2GRAY),(540,960)).astype(np.float32)/255
    m=np.clip((cv2.ximgproc.guidedFilter(g,m,9,1e-4)-.35)/.5,0,1)
    cv2.imwrite(f'mj/m{i:04d}.jpg',cv2.resize((m*255).astype(np.uint8),(1080,1920)),[1,90]); cv2.imwrite(f'mj/c{i:04d}.jpg',f,[1,93])
print('ok',k)
