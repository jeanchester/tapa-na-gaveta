'use strict';
/* Motor da edição "vidro líquido" (1080×1920). O roteiro.js traz os dados e as cenas; veja LEIA.md.
   c = segundo da gravação já cortada; T = c / VEL = segundo do vídeo final. Tudo é função de c: nada de @keyframes. */
const VEL=1.1, RENDER=/[?&]render/.test(location.search);
const $=s=>document.querySelector(s);
const el=(cls,css,html)=>{const e=document.createElement('div');if(cls)e.className=cls;if(css)e.style.cssText=css;if(html!=null)e.innerHTML=html;return e};
const cl=k=>k<0?0:k>1?1:k, sai=k=>1-Math.pow(1-cl(k),4), ent=k=>Math.pow(cl(k),3), vai=k=>{k=cl(k);return k<.5?8*k**4:1-Math.pow(-2*k+2,4)/2};
const mola=k=>{if(k<=0)return 0;if(k>=1)return 1;return 1-Math.exp(-6.5*k)*Math.cos(13*k)*(1-k*.0)};
const rnd=i=>{const x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x)};
let c=0, palpite=null;                             // relógio
const P=(c0,d)=>cl((c-c0)/(d*VEL));               // 0→1 em d segundos de vídeo a partir da palavra em c0
const seg=(c0)=>(c-c0)/VEL;
const EVS=[];const ev=(t,tipo,g=1)=>EVS.push([+(t/VEL).toFixed(4),tipo,g]);
const src=s=>'escudos/'+s+(typeof SO_PNG!=='undefined'&&SO_PNG.includes(s)?'.png':'.webp');
function esc(s,x,y,t,quebra){const e=el('esc',`left:${x}px;top:${y}px;--s:${t}px`,`<img class="in" src="${src(s)}" alt="">`+(quebra?`<img class="m1" src="${src(s)}" alt=""><img class="m2" src="${src(s)}" alt="">`:''));e.dataset.s=s;return e}
// escudo que bate na tela: vem grande e cai no lugar
function bate(e,c0,rot=0,d=.42){const k=P(c0,d),m=mola(k);e.style.opacity=c>=c0?1:0;e.style.transform=`scale(${2.3-1.3*m}) rotate(${(1-m)*rot}deg)`}
// some/aparece como gota de vidro (achata e estica)
function gota(e,c0,extra=''){const s=seg(c0);if(s<0){e.style.opacity=0;return}const k=Math.exp(-7*s)*Math.cos(17*s),a=sai(s/.12);e.style.opacity=a;e.style.transform=`${extra} scale(${1-.32*k},${1-.55*k})`}
// eliminado: racha no meio e cai
function quebra(e,c0){const s=seg(c0),on=s>=0;e.children[0].style.visibility=on?'hidden':'visible';[1,2].forEach(i=>{const x=e.children[i],q=i===1?-1:1;x.style.visibility=on?'visible':'hidden';if(on){const g=q*34*s*4+q*8,y=q<0?(-120*s+900*s*s):(60*s+900*s*s);x.style.transform=`translate(${g}px,${y}px) rotate(${q*95*s}deg)`;x.style.opacity=1-cl((s-.35)/.35);x.style.filter=`grayscale(${cl(s/.15)}) brightness(${1-.35*cl(s/.2)})`}})}
const LOGO='<svg viewBox="0 0 238 40"><g fill="none" stroke="currentColor" stroke-linecap="round"><path d="M3 6H35V38" stroke-width="4.6"/><path d="M10 6l25 25M19 6l16 16M28 6l7 7M3 14h22M3 22h14" stroke-width="1" opacity=".45"/></g><circle cx="24" cy="17" r="5.5" fill="#ffc23d"/><text x="49" y="28" transform="skewX(-6)" style="font-stretch:125%" font-family="Archivo" font-weight="900" font-size="19" letter-spacing="-.3" fill="currentColor">tapa na <tspan fill="#ffc23d">gaveta</tspan></text></svg>';

// ============================================================ fundo: o campo do site
const campo=$('#campo');
const B=[['#1b2f78',900],['#2b4bff',620],['#2b4bff',520]].map(([k,t])=>{const b=el('bola',`width:${t}px;height:${t}px;margin:-${t/2}px 0 0 -${t/2}px;background:${k}`);campo.append(b);return b});
campo.insertAdjacentHTML('beforeend','<svg viewBox="0 0 1080 1920"><path d="M0 1000H1080"/><circle cx="540" cy="1000" r="270"/><path d="M240 0V240H840V0M390 0V96H690V0"/></svg>');
const hex=h=>[1,3,5].map(i=>parseInt(h.substr(i,2),16));
function cor(j){let i=0;while(i+1<CORES.length&&c>=CORES[i+1][0])i++;const a=hex((CORES[i-1]||CORES[0])[j]),b=hex(CORES[i][j]),k=sai(P(CORES[i][0],.35));return`rgb(${a.map((v,q)=>Math.round(v+(b[q]-v)*k))})`}


// ============================================================ câmera
// pessoa recortada (WebGL: cor + máscara). A parede de verdade só aparece nos trechos "cheia".
const parede=$('#parede'),pessoa=$('#pessoa'),ctxP=parede.getContext('2d');
const gl=pessoa.getContext('webgl',{premultipliedAlpha:true,preserveDrawingBuffer:true});
let U={};
if(gl){const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);return o},p=gl.createProgram();
 gl.attachShader(p,sh(gl.VERTEX_SHADER,'attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}'));
 gl.attachShader(p,sh(gl.FRAGMENT_SHADER,'precision highp float;varying vec2 v;uniform sampler2D C,M;uniform float lado,lat;void main(){vec2 q=lado>.5?vec2(v.x*.5,v.y):v;vec2 w=lado>.5?vec2(v.x*.5+.5,v.y):v;if(lado>.5){q.x=clamp(q.x,.002,.498);w.x=clamp(w.x,.502,.998);}vec3 k=texture2D(C,q).rgb;float m=smoothstep(.3,.95,texture2D(M,w).r);k*=mix(1.,smoothstep(.0,.9,m),.35*lat);float f=smoothstep(0.,.05,v.x)*smoothstep(0.,.05,1.-v.x);m*=mix(1.,f,lat);gl_FragColor=vec4(k*m,m);}'));
 gl.linkProgram(p);gl.useProgram(p);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);const l=gl.getAttribLocation(p,'a');gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,2,gl.FLOAT,false,0,0);
 ['C','M','lado','lat'].forEach(n=>U[n]=gl.getUniformLocation(p,n));
 U.t=[0,1].map(i=>{const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);[[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]].forEach(([a,b])=>gl.texParameteri(gl.TEXTURE_2D,a,b));return t});gl.uniform1i(U.C,0);gl.uniform1i(U.M,1)}
let fonte=null;                                    // {cor, mascara} (render) ou {video}
function kDiv(){let k=1;for(const[a,b]of CHEIA){k=Math.min(k,Math.max(1-vai(P(a,.38)),vai(P(b,.38))))}return k}   // 1 = dividida
function zoom(){let i=0;while(i+1<EMENDAS.length&&c>=EMENDAS[i+1])i++;let z=(i%2?1.045:1)+.012*Math.min(1,seg(EMENDAS[i])/3);for(const[t,f]of SOCOS){const s=seg(t);if(s>=0&&s<.9)z+=f*Math.exp(-5*s)*cl(s/.045)}return z}
function tremor(){let x=0,y=0,r=0;for(const[t,f]of TREME){const s=seg(t);if(s>=0&&s<.6){const a=f*Math.exp(-7*s);x+=a*Math.sin(s*90);y+=a*Math.cos(s*73);r+=a*.03*Math.sin(s*61)}}return[x,y,r]}

// ============================================================ cenas
const palco=$('#palco'),atras=$('#atras'),frente=$('#frente'),CENAS=[],VIDROS=[];
function cena(a,b,onde,monta,capitulo){const r=el('cena');onde.append(r);const at=monta(r);CENAS.push({a,b,r,at,capitulo})}
const vidro=(r,x,y,w,h,html,extra='')=>{const v=el('vidro',`left:${x}px;top:${y}px;width:${w}px;height:${h}px;${extra}`,html);r.append(v);VIDROS.push(v);return v};
const txt=(r,cls,x,y,tam,html,extra='')=>{const t=el('abs '+cls,`left:${x}px;top:${y}px;font-size:${tam}px;${extra}`,html);r.append(t);return t};
const meio=(r,y,tam,html,extra='',cls='t')=>txt(r,'mid '+cls,0,y,tam,html,extra);
const onda=(r,x,y,k='#fff')=>{const o=el('onda',`left:${x}px;top:${y}px;border-color:${k}`);r.append(o);return o};
const ondaAt=(o,c0,f=3)=>{const s=seg(c0);o.style.opacity=s<0||s>.5?0:(.8*(1-s/.5));o.style.transform=`scale(${.5+f*sai(s/.5)})`};
const sobe=(e,c0,d=.3,y=60)=>{const k=sai(P(c0,d));e.style.opacity=cl(k*1.6);e.style.transform=`translateY(${(1-k)*y}px)`};

// duelo entre dois times: um cartão de cada lado, × no meio; devolve { v: vidros, e: escudos, x }
const duelo=(r,h,a,ch,ca,y=560,t=300,nomes=true)=>{const v=[vidro(r,90,y-210,435,nomes?430:380),vidro(r,555,y-210,435,nomes?430:380)],e=[esc(h,217,185,t,true),esc(a,217,185,t,true)];v[0].append(e[0]);v[1].append(e[1]);if(nomes)[h,a].forEach((s,i)=>v[i].append(el('t',`position:absolute;left:0;right:0;text-align:center;top:350px;font-size:${NOME[s].length>13?37:46}px`,NOME[s])));const x=el('n ouro',`position:absolute;left:480px;top:${y-70}px;width:120px;height:120px;border-radius:50%;display:grid;place-items:center;font-size:76px;padding-bottom:10px`,'×');r.append(x);const o=onda(r,540,y);
  return()=>{const k0=mola(P(ch-.05,.45)),k1=mola(P(ca-.05,.45));v[0].style.opacity=c>=ch-.05?1:0;v[1].style.opacity=c>=ca-.05?1:0;v[0].style.transform=`translateX(${(1-k0)*-700}px)`;v[1].style.transform=`translateX(${(1-k1)*700}px)`;bate(e[0],ch,-20);bate(e[1],ca,20);x.style.opacity=c>=ca?1:0;x.style.transform=`scale(${mola(P(ca+.08,.4))}) rotate(${(1-sai(P(ca,.4)))*180}deg)`;ondaAt(o,ca+.12,4);return{v,e,x}}};

// ============================================================ legenda
let GR=[];
const leg=$('#leg');let gAt=-1,LEG=true;
function legenda(kd){let i=-1;while(i+1<GR.length&&c>=GR[i+1][0][1]-.04)i++;const g=GR[i],prox=GR[i+1];const ult=g&&g[g.length-1];const ok=LEG&&g&&(c<ult[1]+.75);
  leg.style.display=ok?'':'none';if(!ok)return;if(i!==gAt){gAt=i;leg.innerHTML=g.map(([w])=>`<span>${w}</span>`).join('');leg.style.fontSize='66px';}
  const L=g.reduce((s,[w])=>s+w.length+1,0);leg.style.fontSize=(L>17?Math.max(50,66*17.5/L):66)+'px';
  const m=mola(cl(seg(g[0][1]-.04)/.28));leg.style.top=(1392+(862-1392)*kd)+'px';leg.style.transform=`scale(${.8+.2*m})`;
  let j=0;while(j+1<g.length&&c>=g[j+1][1]-.03)j++;[...leg.children].forEach((e,q)=>{e.className=q===j?'on':'';const k=q===j?1-sai(seg(g[q][1])/.2):0;e.style.transform=`translateY(${-10*k}px) scale(${1+.05*k})`})}

const flash=$('#flash'),tre=$('#tremor'),marca=$('#marca');

// ============================================================ desenha o instante c
function desenhar(nc){
  c=nc;const kd=kDiv(),z=zoom(),[tx,ty,tr]=tremor();
  tre.style.transform=`translate(${tx}px,${ty}px) rotate(${tr}deg) scale(${1+.0009*(Math.abs(tx)+Math.abs(ty))})`;
  // câmera
  const les=c>5.28&&c<5.75?Math.sin(cl((c-5.28)/.47)*Math.PI):0,fuga=ent(P(84.95,.3));
  const s=(1-.08*kd)*z,px=540,py=930,X=540-px*s,Y=(930+(352+930*.92-930)*kd)-py*s;
  const tf=`translate(${X}px,${Y+60*les}px) rotate(${5*les}deg) scale(${s*(1+.17*les)*(1+1.6*fuga)})`;
  pessoa.style.transform=parede.style.transform=tf;pessoa.style.transformOrigin=parede.style.transformOrigin=fuga?'540px 900px':'0 0';
  parede.style.filter=pessoa.style.filter=les>.02?`saturate(${1-.8*les}) brightness(${1-.2*les})`:'';
  parede.style.opacity=1-cl((kd-.15)/.6);
  if(fonte){
    const lado=fonte.video?1:0,a=fonte.video||fonte.cor,b=fonte.video||fonte.mascara;
    if(!fonte.video||fonte.video.readyState>=2){
      if(kd<.8){if(lado)ctxP.drawImage(a,0,0,a.videoWidth/2,a.videoHeight,0,0,parede.width,parede.height);else ctxP.drawImage(a,0,0)}
      if(gl){gl.viewport(0,0,pessoa.width,pessoa.height);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,U.t[0]);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,a);if(!lado){gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,U.t[1]);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,b)}gl.uniform1i(U.M,lado?0:1);gl.uniform1f(U.lado,lado);gl.uniform1f(U.lat,kd);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
    }}
  // campo
  campo.style.display=kd<=0?'none':'';
  B[0].style.transform=`translate(${250+70*Math.sin(c*.4)}px,${1450+60*Math.cos(c*.33)}px)`;
  B[1].style.transform=`translate(${170+90*Math.sin(c*.7)}px,${520+110*Math.cos(c*.55)}px)`;B[1].style.background=cor(1);
  B[2].style.transform=`translate(${900+80*Math.cos(c*.62)}px,${620+120*Math.sin(c*.5)}px)`;B[2].style.background=cor(2);
  for(const q of CENAS){const v=c>=q.a-.02&&c<q.b;if(v!==q.v){q.r.style.display=v?'':'none';q.v=v}if(v){q.r.style.transform='';q.at();if(q.r.parentNode===palco&&q.b<67&&q.b-c<.13*VEL){const k=ent((c-(q.b-.13*VEL))/(.13*VEL));q.r.style.transform=`translate${q.b%2>1?'X':'Y'}(${-(q.b%2>1?1200:1000)*k}px)`}}}
  FUNDOS.forEach(({a,b,e})=>e.forEach((x,i)=>{const on=c>=a-.02&&c<b+.1;x.style.display=on?'':'none';if(on){const k=sai(P(a+.05,.4))*(1-cl((c-b+.1)/.15));x.style.opacity=.5*k;x.style.transform=`translate(${(i?1:-1)*(1-k)*300}px,${14*Math.sin(c*1.4+i*2)}px) rotate(${(i?1:-1)*(10+3*Math.sin(c+i))}deg)`}}));
  const ang=(c*70)%360;VIDROS.forEach((v,i)=>v.style.setProperty('--a',(ang+i*37)+'deg'));
  marca.style.transform=`translateY(${-(1-kd)*260}px)`;
  legenda(kd);
  let fo=0;for(const[t,k,f]of FL){const q=seg(t);if(q>=0&&q<.35){fo=f*Math.exp(-13*q);flash.style.background=k}}if(fuga>.4){fo=cl((fuga-.4)/.4);flash.style.background='#0a1230'}flash.style.opacity=fo;
}
window.VIDEO={get DUR(){return DUR},get DURC(){return DURC},VEL,eventos:EVS,get som(){return typeof SOM==='undefined'?{}:SOM},pronto:async()=>{await document.fonts.load('italic 900 60px Archivo');await document.fonts.ready;
  // textos de linha inteira nunca passam da área segura
  document.querySelectorAll('.mid').forEach(m=>{const q=m.closest('.cena'),d=q.style.display,f=m.style.cssText;q.style.display='';m.style.transform='none';m.style.width='auto';const w=m.offsetWidth,z=parseFloat(m.style.fontSize);m.style.cssText=f;if(w>930)m.style.fontSize=z*930/w+'px';q.style.display=d});await Promise.all([...document.images].map(i=>i.decode().catch(()=>0)))},
  quadro:async(i,base)=>{const a=new Image(),b=new Image();a.src=base+'c'+i+'.jpg';b.src=base+'m'+i+'.jpg';await Promise.all([a.decode(),b.decode()]);fonte={cor:a,mascara:b}},ir:desenhar};

// ============================================================ montagem: chamado depois do roteiro
let DUR=0,FUNDOS=[];
function montar(){
  DUR=DURC/VEL;$('#marca').innerHTML=LOGO+'<span>'+ESTADO+'</span>';
  FUNDOS=FUNDO.map(([a,b,l,d])=>{const e=[esc(l,150,1230,400),esc(d,930,1230,400)];e.forEach(x=>{x.style.opacity=0;atras.append(x)});return{a,b,e}});
  GR=[];FALA.split('|').forEach(f=>{let g=[],n=0;const fim=()=>{if(g.length)GR.push(g);g=[];n=0};f.trim().split(/\s+/).forEach(x=>{const i=x.lastIndexOf('@'),w=x.slice(0,i),t=+x.slice(i+1);if(g.length&&(n+w.length>17||g.length>=4))fim();g.push([w,t]);n+=w.length+1;if(/[,:?!]$/.test(w))fim()});fim()});
  CENAS.forEach(q=>{q.r.style.display='none';q.v=false});
EVS.sort((a,b)=>a[0]-b[0]);
  player();
}
function player(){
// ============================================================ player
if(RENDER){document.body.classList.add('render');$('#moldura').style.cssText='width:1080px;height:1920px';desenhar(0)}
else{
  const mol=$('#moldura'),q=$('#q'),ajusta=()=>{const w=Math.min(innerWidth,(innerHeight-(innerWidth>900?40:110))*9/16,540);mol.style.width=w+'px';mol.style.height=w*16/9+'px';q.style.transform=`scale(${w/1080})`};ajusta();addEventListener('resize',ajusta);
  parede.width=pessoa.width=540;parede.height=pessoa.height=960;
  const vid=document.createElement('video');vid.src='cam.mp4';vid.muted=true;vid.playsInline=true;vid.setAttribute('playsinline','');vid.preload='auto';vid.style.cssText='position:fixed;width:2px;height:2px;opacity:.01;pointer-events:none;left:0;top:0';document.body.append(vid);fonte={video:vid};
  const barra=$('#barra');barra.max=DUR;let ac,buf,ganho,nos=[],toca=false,t0=0,pos=0,carga=null;
  const vol={voz:.85,efeitos:.85,trilha:.85};
  const carregar=()=>carga||(carga=(async()=>{ac=new(window.AudioContext||window.webkitAudioContext)();ac.resume();buf={};ganho={};await Promise.all(['voz','efeitos','trilha','toque'].map(async n=>{const r=await fetch(n+'.mp3');buf[n]=await ac.decodeAudioData(await r.arrayBuffer());ganho[n]=ac.createGain();ganho[n].connect(ac.destination)}))})());
  const agora=()=>toca?Math.min(DUR,pos+ac.currentTime-t0):pos;
  const mostra=()=>{const t=agora();barra.value=t;$('#tempo').textContent=Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');desenhar(Math.min(t*VEL,DURC-.02));const k=CENAS.filter(s=>s.capitulo&&s.a<=t*VEL+.01).pop();[...$('#caps').children].forEach(b=>b.setAttribute('aria-pressed',k&&b.dataset.c==k.a))};
  function parar(){if(!toca)return;pos=agora();toca=false;nos.forEach(n=>{try{n.stop()}catch(e){}});vid.pause();$('#tocar').textContent='Tocar';$('#play').style.display='';mostra()}
  async function tocar(){if(toca)return parar();$('#tocar').textContent='Carregando';if(pos>=DUR-.1)pos=0;const pv=vid.play();try{await carregar();await ac.resume();await pv}catch(e){$('#msg').textContent='O som não carregou aqui. Toque de novo.';carga=null;$('#tocar').textContent='Tocar';return}
    vid.playbackRate=1;vid.currentTime=pos;t0=ac.currentTime+.06;nos=['voz','efeitos','trilha'].map(n=>{const s=ac.createBufferSource();s.buffer=buf[n];ganho[n].gain.value=vol[n];s.connect(ganho[n]);s.start(t0,pos);return s});toca=true;$('#tocar').textContent='Pausar';$('#play').style.display='none';requestAnimationFrame(passo)}
  function passo(){if(!toca)return;const t=agora();if(t>=DUR-.03){parar();pos=0;mostra();return}const d=vid.currentTime-t;if(Math.abs(d)>.25)vid.currentTime=t;else vid.playbackRate=Math.abs(d)>.03?1-d*1.5:1;mostra();requestAnimationFrame(passo)}
  function pular(t){const era=toca;if(era)parar();pos=t;vid.currentTime=t;if(era)tocar();else mostra()}
  vid.addEventListener('seeked',()=>{if(!toca)mostra()});vid.addEventListener('loadeddata',()=>{if(!toca)mostra()});
  $('#tocar').onclick=$('#play').onclick=tocar;barra.oninput=()=>pular(+barra.value);
  CENAS.filter(s=>s.capitulo).sort((a,b)=>a.a-b.a).forEach(s=>{const b=document.createElement('button');b.textContent=s.capitulo;b.dataset.c=s.a;b.onclick=()=>pular(s.a/VEL);$('#caps').append(b)});
  const liga=(id,f)=>$(id).onclick=e=>{const b=e.currentTarget,on=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',on);f(on);if(!toca)mostra()};
  liga('#bleg',o=>LEG=o);liga('#bsfx',o=>{vol.efeitos=.85*o;if(ganho)ganho.efeitos.gain.value=.85*o});liga('#btri',o=>{vol.trilha=.85*o;if(ganho)ganho.trilha.gain.value=.85*o});liga('#bgui',o=>$('#guia').style.display=o?'block':'none');
  const tapa=()=>{if(!ac||!buf||!buf.toque)return;const s=ac.createBufferSource();s.buffer=buf.toque;s.connect(ganho.toque);s.start()};
  ['santos','boca'].forEach(s=>{const b=document.createElement('button');b.setAttribute('aria-pressed',false);b.innerHTML=`<img src="${src(s)}" alt="">${s==='boca'?'Boca':'Santos'}`;b.onclick=()=>{palpite=palpite===s?null:s;[...$('#voto').children].forEach(x=>x.setAttribute('aria-pressed',x===b&&!!palpite));$('#msg').textContent=palpite?`Palpite marcado: ${s==='boca'?'Boca':'Santos'} campeão. A cobrança é em 27 de novembro de 2027.`:'Seu palpite aparece no comentário do fim do vídeo.';tapa();if(!toca)mostra()};$('#voto').append(b)});
  // toque no vídeo: no escudo, tapa nele; fora, pausa
  mol.addEventListener('click',e=>{if(e.target.closest('#play'))return;let x=null;for(const f of document.querySelectorAll('.esc')){if(!f.offsetParent)continue;const b=f.getBoundingClientRect();if(+getComputedStyle(f).opacity>.6&&e.clientX>b.left&&e.clientX<b.right&&e.clientY>b.top&&e.clientY<b.bottom)x=f}
    if(x){tapa();x.animate([{scale:1},{scale:.7,rotate:'-14deg'},{scale:1.25,rotate:'8deg'},{scale:1,rotate:'0deg'}],{duration:420,easing:'cubic-bezier(.23,1,.32,1)'})}else tocar()});
  addEventListener('keydown',e=>{if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();tocar()}});
  VIDEO.pronto().then(()=>desenhar(.3));
}
}
