/* Roteiro: Libertadores 2027 (26/12/2026). Copie para o próximo vídeo e troque dados e cenas.
   Todos os tempos são em segundos da gravação já cortada (c), tirados da transcrição por palavra. */
const DURC=85.4, ESTADO='libertadores 2027';
const EMENDAS=[0,5.633,11.967,17,20.567,21.867,25.333,28.467,31.133,32.133,34.4,35.7,37.767,41.9,44.167,46.433,51.333,55.7,56.733,57.433,58.733,60.133,66.267,73.067,76.8,78.633,82.367,83.967];
const SOCOS=[[2,.07],[5.28,.05],[28.12,.05],[30.83,.1],[37.15,.09],[39.6,.07],[43.53,.13],[47.01,.05],[55.5,.07],[59.6,.08],[66.7,.1],[68.6,.09],[70.3,.05],[84.88,.25]];   // sai do `vidro.py cortar`
const NOME={santos:'Santos',athletico:'Athletico',atl_nacional:'Atlético Nacional',coquimbo:'Coquimbo Unido',everton_chi:'Everton',cruzeiro:'Cruzeiro',boca:'Boca Juniors',fluminense:'Fluminense',bahia:'Bahia',river:'River Plate',palmeiras:'Palmeiras',santa_fe:'Santa Fe',belgrano:'Belgrano',alianza_lima:'Alianza Lima',gremio:'Grêmio',flamengo:'Flamengo'};
// cor dos discos por trecho (esquerda, direita): a cor dos times em cena passa por trás do vidro
const CORES=[[0,'#2b4bff','#2b4bff'],[24.9,'#2b4bff','#8a5b00'],[28.4,'#c8102e','#00843d'],[32.1,'#5a6275','#c79a00'],[34.4,'#2b4bff','#2b4bff'],[36.5,'#a3121c','#6d0f1c'],[37.8,'#1446c8','#d9a400'],[41.9,'#8a1538','#56607a'],[44.2,'#0a5cc0','#c81e2b'],[47.2,'#0b7a3c','#0b7a3c'],[51.3,'#1d8fd0','#1d8fd0'],[52.9,'#c8102e','#c8102e'],[55.7,'#2b4bff','#2b4bff'],[58.7,'#1446c8','#0b7a3c'],[60.1,'#d9a400','#0a5cc0'],[61.9,'#56607a','#2b4bff'],[66.27,'#c8102e','#c8102e'],[73,'#2b4bff','#2b4bff']];
// trechos com a câmera cheia (parede); fora deles, dividida (campo)
const CHEIA=[[-9,5.63],[67.76,73.07],[82.37,99]];
// socos de zoom [instante, força] e tremidas [instante, px]
const TREME=[[28.12,10],[30.83,26],[37.15,16],[38.95,22],[43.53,40],[46,14],[59.6,26],[60.8,14],[63.51,14],[65.45,18],[65.75,18],[66.05,26],[66.72,40],[68.55,34]];
// clarões [instante, cor, força]
const FL=[[28.12,'#ffc23d',.0],[30.83,'#ff2a30',.35],[38.95,'#fff',.5],[43.53,'#fff',.7],[59.55,'#fff',.55],[66.68,'#fff',.8],[68.2,'#fff',.6],[84.92,'#0a1230',0]];
// som: desde: batucada completa; pausas: onde a trilha cala; fortes: palmas e caixa mais alta; torcida: fundo de arquibancada
const SOM={desde:5.6,pausas:[[5.25,5.75],[24.2,25.2],[35.95,37.75],[43.4,43.9],[67,67.75],[84.85,999]],fortes:[[21.8,25.3],[28.4,34.4],[58.7,73]],torcida:66.4};
// escudos gigantes atrás da pessoa [de, até, esquerda, direita]
const FUNDO=[[25.33,28.4,'athletico','santos'],[28.47,32.1,'athletico','atl_nacional'],[32.13,34.35,'santos','coquimbo'],[37.8,41.85,'cruzeiro','boca'],[41.9,44.15,'fluminense','santos'],[44.2,47.2,'bahia','river'],[47.25,51.3,'palmeiras','palmeiras'],[51.33,52.85,'gremio','gremio'],[52.89,55.65,'flamengo','athletico'],[58.7,60.1,'cruzeiro','palmeiras'],[60.13,61.88,'boca','bahia'],[61.91,66.2,'santos','santos'],[66.27,67.7,'santos','flamengo'],[21.87,25.3,'flamengo','boca']];
// legenda: palavra@instante, | separa frases
const FALA=`Rapaziada,@.05 vamos@.72 matar@.88 a@1.12 saudade@1.2 do@1.6 futebol@1.68 sul-americano?@2 Sei@2.64 que@2.8 já@2.88 estamos@2.96 em@3.2 clima@3.28 de@3.44 festa@3.52 aí,@3.76 depois@4 do@4.24 Natal,@4.32 dando@4.64 aquela@4.88 leseira@5.2 | Vamos@5.66 brincar@5.81 aqui@6.13 no@6.29 site@6.45 tapanagaveta.com.br@6.69 | Ele@8.29 já@8.53 tem@8.69 todas@8.85 as@9.09 competições@9.17 de@9.57 2027:@9.65 | Libertadores,@10.45 Sul-Americana,@11.17 Copinha,@12.06 estaduais,@12.54 Brasileiro@13.1 | E@13.58 o@13.74 legal@13.82 é@14.06 que@14.14 você@14.22 pode@14.3 simular@14.54 desde@14.94 a@15.1 fase@15.18 pré-Libertadores,@15.5 por@16.54 exemplo@16.7 | até@17 fazer@17.3 o@17.54 sorteio@17.62 dos@18.1 grupos@18.18 ali@18.42 | Você@18.66 pode@18.74 brincar,@18.98 fazer@19.38 a@19.54 montagem@19.7 que@20.02 quiser@20.25 | até@20.6 o@20.84 final@20.92 do@21.16 mata-mata@21.28 | Vamos@21.87 focar@22.08 aqui@22.4 na@22.72 Libertadores,@22.88 vamos@23.6 ver@23.76 o@23.84 que@24 nosso@24.4 sorteio@24.64 deu@25.05 | Então,@25.33 na@25.4 pré-Libertadores,@25.6 Santos@26.44 e@26.68 Athletico@26.76 Paranaense@27.08 passaram@27.64 de@28.04 boa@28.12 | O@28.47 Athletico@28.6 pegaria@29.23 o@29.55 Atlético@29.63 Nacional@30.03 aqui,@30.35 que@30.59 é@30.7 difícil,@30.83 mas@31.13 acho@31.39 que@31.47 passaria@31.6 | O@32.13 Santos@32.2 pegaria@32.39 o@32.75 Coquimbo@32.87 Unido@33.35 e@33.75 o@33.8 Everton@33.95 | Vamos@34.4 ver@34.55 como@34.71 ficariam@34.87 os@35.3 grupos@35.43 | Vamos@35.7 ver@35.75 se@35.87 tem@36.03 algum@36.27 grupo@36.51 da@36.91 morte@37.1 aqui@37.5 | Acho@37.81 que@37.97 Cruzeiro@38.13 pegando@38.61 o@38.85 Boca@38.93 Juniors@39.2 de@39.57 novo,@39.65 eles@39.89 já@40.05 se@40.21 engancharam@40.53 no@41.17 ano@41.33 passado@41.5 | Fluminense@41.9 caindo@42.49 no@42.81 grupo@42.89 do@43.05 Santos,@43.13 doideira@43.53 | Bahia@44.61 caindo@45.17 no@45.49 grupo@45.57 do@45.73 River@45.81 Plate,@46.05 mesmo@46.43 assim@46.7 passa@46.98 | Palmeiras,@47.25 assim@47.73 como@47.9 quase@48.05 sempre,@48.29 pegando@48.53 um@48.85 grupinho@49.01 tranquilo@49.33 ali:@49.6 Santa@49.81 Fe,@50.05 Belgrano,@50.29 Alianza@50.77 Lima@51.12 | O@51.33 Grêmio@51.4 também@51.85 pegando@52.09 um@52.33 grupo@52.41 ok@52.62 | O@52.89 Flamengo@52.97 caiu@53.45 no@53.69 grupo@53.77 do@53.93 Athletico@54.01 Paranaense,@54.33 mas@54.73 classificando@54.89 em@55.4 primeiro@55.5 | Vamos@55.72 ver@55.78 como@55.83 ficou@55.99 o@56.2 mata-mata@56.31 | Eu@56.73 acho,@56.95 nessa@57.43 combinação@57.75 aqui,@58.4 Cruzeiro@58.73 passa@59.25 do@59.49 Palmeiras@59.57 | Boca@60.15 pega@60.47 o@60.71 Bahia@60.79 nas@61.27 quartas@61.43 | Santos@61.91 só@62.31 pega@62.47 brasileiro:@62.71 primeiro@63.05 o@63.43 Fluminense,@63.51 depois@63.95 o@64.2 Grêmio,@64.28 depois@64.52 o@64.7 Flamengo@64.79 | Acho@65.19 que@65.27 vai@65.35 conseguir@65.51 tirar@65.83 todos@66.05 | Flamengo@66.27 morre@66.64 na@66.95 semi@67.1 para@67.4 o@67.48 Santos@67.52 | Santos@67.78 e@68.08 Boca@68.2 na@68.5 final@68.6 | E@68.88 aí,@68.96 o@69.15 que@69.2 você@69.25 acha@69.36 que@69.52 vai@69.6 acontecer?@69.76 | Me@70.16 cobra@70.32 daqui@70.64 a@70.8 um@70.88 ano@70.96 | Vamos@71.2 ver@71.3 se@71.4 eu@71.52 acertei@71.6 aqui@72.08 nessa@72.24 primeira@72.4 simulação@72.6 | Mas@73.07 dá@73.12 uma@73.2 olhada@73.26 lá@73.54 no@73.7 site@73.78 Tapa@74.02 na@74.25 Gaveta,@74.4 brinque@74.82 do@75.06 seu@75.14 jeito,@75.3 tem@75.62 todas@75.78 as@75.94 competições@76.1 já@76.6 | Pode@76.8 brincar@76.95 com@77.22 os@77.38 simuladores@77.46 de@78.02 todas@78.1 elas@78.34 | Compartilha@78.63 aqui@79.13 com@79.29 a@79.37 gente,@79.45 aqui@79.85 nos@80.25 comentários@80.41 o@81.13 que@81.21 a@81.35 sua@81.45 simulação@81.69 deu@82.1 | Muito@82.37 obrigado@82.45 pela@82.69 atenção@82.93 mais@83.33 uma@83.49 vez@83.65 | Boas@83.97 festas!@84.24 Fui!@84.88`;

// 0. gancho: parede, texto atrás da cabeça
cena(0,5.95,atras,r=>{
  const a=txt(r,'t',74,250,58,'simulei a','padding:14px 30px 18px;border-radius:26px;background:var(--ouro);color:#0b1640;transform-origin:0 100%');
  const b=meio(r,356,140,'Libertadores','color:#0b1640'), n=meio(r,474,352,'2027','color:#2b4bff;letter-spacing:-.05em',"t");
  const S=['flamengo','boca','palmeiras','river','fluminense','penarol','santos','colocolo','gremio','olimpia','cruzeiro','nacional','bahia','universitario'];
  const es=S.map((s,i)=>{const e=esc(s,540,900,150);r.append(e);return e});
  ev(0,'boom',.8);ev(0,'tapa',.8);ev(1.68,'riser',.5);ev(2,'torcida',.9);ev(2,'vidro',.8);
  return()=>{const s=seg(5.28),cai=ent(cl(s/.5));
    a.style.transform=`rotate(${-3-10*cai}deg) translateY(${cai*1500}px) scale(${1+.25*(1-mola(P(-.1,.4)))})`;
    b.style.transform=`rotate(${5*cai}deg) translateY(${cai*1500}px) scale(${1+.02*seg(0)/5})`;
    n.style.transform=`rotate(${-6*cai}deg) translateY(${cai*1700}px) scale(${(1.25-.25*mola(P(-.12,.5)))*(1+.02*seg(0)/5)})`;
    es.forEach((e,i)=>{const lado=i%2?1:-1,j=i>>1,k=mola(P(2+j*.07,.55)),x=lado*(300+(j%2)*150+20*rnd(i)),y=-120+j*105;
      e.style.opacity=c>2+j*.07?1:0;e.style.transform=`translate(${x*k}px,${y*k+8*Math.sin(c*2+i)+cai*(1500+90*i)}px) scale(${.2+.8*k}) rotate(${lado*(6*Math.sin(c*1.3+i))+cai*lado*50}deg)`})}
},'Abertura');
// Natal: pisca-pisca na frente e neve leve; "leseira" derruba tudo
cena(4.1,5.95,frente,r=>{
  const L=Array.from({length:13},(_,i)=>{const e=el('luz',`left:${i*88-4}px;background:${['#ffc23d','#ff5b60','#3fcf95','#5d7bff'][i%4]}`);r.append(e);return e});
  r.insertAdjacentHTML('afterbegin','<svg class="abs" style="left:0;top:0" width="1080" height="300"><path d="M0 150Q135 235 270 150T540 150T810 150T1080 150" fill="none" stroke="#0b1640" stroke-width="6"/></svg>');
  const N=Array.from({length:46},(_,i)=>{const t=6+rnd(i)*13,e=el('neve',`width:${t}px;height:${t}px;left:${rnd(i+50)*1080}px`);r.append(e);return e});
  ev(4.32,'sinos',.9);ev(5.28,'cansa',1);
  return()=>{const k=sai(P(4.2,.3)),cai=ent(P(5.35,.35));r.style.transform=`translateY(${(k-1)*300+cai*1900}px) rotate(${cai*6}deg)`;
    L.forEach((e,i)=>{const x=i*88+9,y=150+42*Math.sin(((x%540)/270)*Math.PI)*(1);const on=Math.sin(c*9+i*1.9)>-.2;e.style.top=(y+2)+'px';e.style.opacity=on?1:.35;e.style.boxShadow=on?`0 0 30px 6px ${e.style.background}`:'none'});
    N.forEach((e,i)=>{e.style.top=(((rnd(i+9)*1920+seg(4)*(260+rnd(i)*260))%1920)-(k-1)*300)+'px';e.style.opacity=.85*k;e.style.transform=`translateX(${30*Math.sin(c*2+i)}px)`})}
});

// 1. o site
cena(5.63,8.35,palco,r=>{
  const v=vidro(r,90,350,900,190,'','border-radius:95px'),t=el('t','position:absolute;left:146px;top:70px;font-size:50px');v.append(t);
  v.insertAdjacentHTML('beforeend','<svg style="position:absolute;left:48px;top:58px" width="76" height="76" viewBox="0 0 24 24" fill="none" stroke="#ffc23d" stroke-width="2.6" stroke-linecap="round"><circle cx="10" cy="10" r="6.500"/><path d="M15 15l6 6"/></svg>');
  const s=meio(r,610,52,'o simulador de graça do torcedor','color:var(--tinta2);font-style:normal;font-weight:800;font-stretch:100%;letter-spacing:-.01em');s.textContent='vamos brincar?';s.style.color='var(--ouro)';s.className='abs mid t';s.style.fontSize='84px';
  const url='tapanagaveta.com.br',t0=6.6,t1=8;ev(5.6,'whoosh',.9);ev(5.8,'vidro',.6);for(let i=0;i<url.length;i++)ev(t0+(t1-t0)*i/url.length,'tecla',.8);ev(8.02,'pop',.9);
  return()=>{gota(v,5.75);const n=Math.floor(cl((c-t0)/(t1-t0))*url.length+.001),u=url.slice(0,n);t.innerHTML=u.replace('gaveta','<b style="color:var(--ouro);font-weight:900">gaveta</b>')+(Math.sin(c*14)>0||n<url.length?'<i style="display:inline-block;width:6px;height:48px;background:var(--ouro);margin-left:6px;vertical-align:-8px"></i>':'');sobe(s,5.81)}
},'O site');

// 2. tudo de 2027
cena(8.35,13.75,palco,r=>{
  const t=meio(r,262,76,'todas as competições de'),n=meio(r,330,150,'2027','color:var(--ouro)');
  const I=[['Libertadores',10.4,['flamengo','boca','river']],['Sul-Americana',11.1,['corinthians','sp','lanus']],['Copinha',11.97,['santos','cruzeiro','portuguesa']],['Estaduais',12.5,['palmeiras','juventusmooca','gremio']],['Brasileirão',13.02,['bahia','fluminense','mirassol']]];
  const G=[[90,498,440,152],[550,498,440,152],[90,668,287,176],[397,668,286,176],[703,668,287,176]];
  const cs=I.map(([nm,c0,es],i)=>{const[x,y,w,h]=G[i],g=i>1,v=vidro(r,x,y,w,h,`<div class="t" style="position:absolute;left:0;right:0;text-align:center;top:${g?104:92}px;font-size:${g?39:45}px">${nm}</div>`,'border-radius:40px');es.forEach((s,j)=>v.append(esc(s,w/2+(j-1)*(g?76:92),g?58:52,g?66:74)));ev(c0,'tapa',.8);ev(c0+.03,'vidro',.45);return[v,c0,es.length]});
  ev(8.35,'whoosh',.5);ev(9.6,'boom',.5);
  return()=>{sobe(t,8.5);const m=mola(P(9.6,.45));n.style.opacity=c>=9.6?1:0;n.style.transform=`scale(${1.9-.9*m})`;cs.forEach(([v,c0],q)=>{if(c<c0)gota(v,8.7+q*.1);else gota(v,c0);const tt=v.firstChild;tt.style.opacity=c>=c0?1:0;v.style.setProperty('opacity',c>=c0?1:Math.min(+v.style.opacity,.6));[...v.querySelectorAll('.esc')].forEach((e,j)=>{const k=mola(P(c0+.08+j*.07,.4));e.style.transform=`scale(${k})`})})}
},'Tudo de 2027');

// 3. telas de verdade do site, com a mesma simulação que ele conta
cena(13.75,21.87,palco,r=>{
  const F=[['previa',15.1,'desde a pré-Libertadores'],['grupos',17.4,'até o sorteio dos grupos'],['mata',20.75,'e o mata-mata inteiro']];
  const f=F.map(([n],i)=>{const v=vidro(r,305,338,470,500,`<img src="img/${n}.jpg" alt="">`);v.classList.add('fone');v.style.width='470px';v.style.height='500px';return v});
  const tt=F.map(([,c0,s])=>meio(r,252,57,s)),dedo=el('abs vidro','width:92px;height:92px;border-radius:50%;background:rgba(255,194,61,.55)');r.append(dedo);
  const h=meio(r,500,118,'e o legal é que...');
  ev(13.7,'whoosh',.6);F.forEach(([,c0])=>{ev(c0,'whoosh',.8);ev(c0+.3,'vidro',.6)});[18.98,19.6,20.2].forEach(t=>ev(t,'pop',.7));
  return()=>{h.style.opacity=c<15.1?1:0;h.style.transform=`scale(${mola(P(13.8,.4))})`;
    let pos=-1.4;F.forEach(([,c0],i)=>{pos+=(i?1:1.4)*vai(P(c0-.15,.42))});
    f.forEach((v,i)=>{const d=i-pos;v.style.opacity=c<14.9?0:1;v.style.transform=`translateX(${d*496}px) scale(${1-.17*Math.min(1,Math.abs(d))}) rotate(${d*5}deg)`;const im=v.firstChild;im.style.objectPosition=`50% ${cl(seg(F[i][1])/3.2)*(i===1?100:60)}%`});
    tt.forEach((t,i)=>{const s=c>=F[i][1]&&(i===2||c<F[i+1][1]);t.style.opacity=s?1:0;if(s)t.style.transform=`translateY(${(1-sai(P(F[i][1],.25)))*30}px)`});
    // o dedo arrasta, "a montagem que você quiser"
    const k=P(18.7,1.75),on=c>18.7&&c<20.75;dedo.style.opacity=on?sai(k*8)*(1-ent((k-.85)/.15)):0;dedo.style.left='0';dedo.style.top='0';dedo.style.transform=`translate(${560+120*Math.sin(k*9)}px,${560+130*Math.cos(k*7)}px) scale(${[18.98,19.6,20.2].some(t=>c>=t&&c<t+.14)?.72:1})`}
},'Dá pra simular');

// 4. foco na Libertadores + sorteio (caça-níqueis)
cena(21.87,25.33,palco,r=>{
  const a=meio(r,268,66,'vamos focar na','color:var(--tinta2)'),b=meio(r,336,136,'Libertadores'),R=['santos','boca','flamengo','palmeiras'],T=['river','gremio','cruzeiro','bahia','penarol','fluminense','athletico','olimpia','colocolo','delvalle'];
  const cx=R.map((s,i)=>{const v=vidro(r,90+i*229,520,213,300,'','overflow:hidden;border-radius:50px'),f=el('abs','left:0;top:0;width:213px');v.append(f);const L=[s];for(let j=1;j<16;j++)L.push(T[(j*3+i*4)%10]);L.forEach((q,j)=>f.append(esc(q,106,150-j*260,164)));return[v,f]});
  const fim=i=>24.2+i*.3;ev(21.9,'boom',.9);ev(21.87,'whoosh',.8);ev(23.45,'caixa',.9);R.forEach((_,i)=>ev(fim(i),'tapa',1));ev(25.12,'plim',.9);
  return()=>{sobe(a,21.95,.2);const m=mola(P(22.8,.4));b.style.opacity=c>=22.75?1:0;b.style.transform=`scale(${1.7-.7*m})`;cx.forEach(([v,f],i)=>{gota(v,23.3+i*.06);const k=cl((c-23.3)/(fim(i)-23.3)),y=(1-(1-Math.pow(1-k,1.6)))*15*260,s=seg(fim(i));f.style.transform=`translateY(${y+(s>0?26*Math.exp(-9*s)*Math.sin(28*s):0)}px)`})}
},'O sorteio');

// 5. pré-Libertadores
cena(25.33,28.47,palco,r=>{
  const t=meio(r,270,80,'pré-Libertadores'),D=[['santos',26.44,300],['athletico',26.95,780]].map(([s,c0,x],i)=>{const v=vidro(r,x-210,392,420,440,`<div class="t" style="position:absolute;left:0;right:0;text-align:center;top:282px;font-size:52px">${NOME[s]}</div>`),e=esc(s,210,150,230),p=el('abs n ouro','left:86px;top:356px;width:248px;height:86px;border-radius:43px;font-size:46px;display:grid;place-items:center','passou');v.append(e,p);ev(c0,'tapa',.9);ev(27.64+i*.2,'carimbo',.9);return[v,e,p,c0,27.64+i*.2]});
  ev(25.33,'whoosh',.6);ev(28.0,'torcida',.35);
  return()=>{sobe(t,25.45);D.forEach(([v,e,p,c0,c1],i)=>{gota(v,c0-.12);bate(e,c0,-30);const m=mola(P(c1,.35));p.style.opacity=c>=c1?1:0;p.style.transform=`scale(${2.2-1.2*m}) rotate(${-5+i*9}deg)`})}
},'Pré-Libertadores');
cena(28.47,32.13,palco,r=>{
  const d=duelo(r,'athletico','atl_nacional',28.6,29.63,520),z=meio(r,760,92,'difícil','color:var(--mal)'),k=meio(r,760,92,'mas passa','color:var(--ok)');ev(28.6,'tapa',.9);ev(29.63,'tapa',1);ev(29.7,'boom',.6);ev(30.83,'alerta',.9);ev(31.63,'plim',.9);
  return()=>{const{v}=d();const s=c>=30.75&&c<31.5,m=mola(P(30.78,.35));z.style.opacity=s?1:0;z.style.transform=`scale(${1.8-.8*m})`;k.style.opacity=c>=31.55?1:0;k.style.transform=`scale(${1.8-.8*mola(P(31.58,.35))})`;v[1].style.filter=''}
});
cena(32.13,34.4,palco,r=>{
  const t=meio(r,262,70,'o caminho do Santos'),v=vidro(r,90,380,900,430),s=esc('santos',170,190,220),A=[['everton_chi',33.83,440],['coquimbo',32.87,735]].map(([q,c0,x])=>{const e=esc(q,x,190,190);v.append(e);const n=el('t',`position:absolute;left:${x-160}px;width:320px;text-align:center;top:318px;font-size:38px`,NOME[q].split(' ')[0]);v.append(n);ev(c0,'tapa',.95);ev(c0+.02,'vidro',.4);return[e,n,c0]});v.append(s);
  v.append(el('abs',''),el('t','position:absolute;left:10px;width:320px;text-align:center;top:318px;font-size:38px',NOME.santos));
  v.insertAdjacentHTML('beforeend','<svg class="abs" style="left:0;top:0" width="900" height="380"><path d="M290 190h50M555 190h65" stroke="#ffc23d" stroke-width="10" stroke-linecap="round" stroke-dasharray="1 20"/></svg>');ev(32.2,'whoosh',.5);
  return()=>{sobe(t,32.2);gota(v,32.2);bate(s,32.2,-20);A.forEach(([e,n,c0])=>{bate(e,c0,25);n.style.opacity=P(c0,.15)})}
});

// 6. grupos: caça ao grupo da morte
cena(34.4,37.8,palco,r=>{
  const H=['palmeiras','flamengo','boca','river','penarol','fluminense','delvalle','olimpia'],t=meio(r,264,82,'como ficariam os grupos?'),m=meio(r,264,82,'tem grupo da morte?','color:var(--mal)');t.style.fontSize='74px';
  const g=H.map((s,i)=>{const v=vidro(r,90+(i%4)*229,384+(i>>2)*234,213,218,'','border-radius:40px');const e=esc(s,106,82,112);v.append(e);[0,1,2].forEach(j=>v.append(el('abs',`left:${35+j*50}px;top:158px;width:42px;height:42px;border-radius:50%;border:3px dashed rgba(200,214,255,.6)`)));const c0=34.55+i*.09;ev(c0,'pop',.55);return[v,c0,e]});
  const mira=el('abs','left:0;top:0;width:249px;height:254px;border-radius:52px;border:9px solid var(--mal)');r.append(mira);
  [36.2,36.62,37.04,37.46].forEach(x=>ev(x,'coracao',1));const seq=[0,5,2,7,1,6,3,2];seq.forEach((_,i)=>ev(36.1+i*.15,'tique',.8));ev(37.15,'grave',.7);
  return()=>{t.style.opacity=c<36.1?1:0;t.style.transform=`translateY(${(1-sai(P(34.5,.3)))*50}px)`;m.style.opacity=c>=36.1?1:0;m.style.transform=`scale(${(1.4-.4*sai(P(36.1,.25)))*(1+.04*Math.exp(-6*((seg(36.2)%.382+.382)%.382)))})`;
    const i=Math.min(7,Math.floor((c-36.1)/.15)),q=seq[Math.max(0,i)];g.forEach(([v,c0],j)=>{gota(v,c0);if(c>=36.1)v.style.opacity=j===q?1:.5});mira.style.opacity=c>=36.1?1:0;mira.style.transform=`translate(${72+(q%4)*229}px,${366+(q>>2)*234}px) scale(${1+.12*Math.exp(-9*((c-36.1)%.15))})`}
},'Os grupos');
cena(37.8,41.9,palco,r=>{
  const d=duelo(r,'cruzeiro','boca',38.13,38.93,490,300,false),n=el('n ouro','position:absolute;left:250px;top:690px;width:580px;height:132px;border-radius:66px;display:grid;place-items:center;font-size:88px;font-style:italic;letter-spacing:-.02em','de novo'),v=vidro(r,140,690,800,132,'<div class="t" style="position:absolute;inset:0;display:grid;place-items:center;font-size:51px">mesmo grupo em 2026</div>','border-radius:66px');r.append(n);
  ev(38.13,'tapa',1);ev(38.93,'tapa',1);ev(38.95,'boom',.8);ev(39.57,'carimbo',1);ev(40.53,'soco',.8);ev(40.75,'soco',.9);ev(41.1,'vidro',.8);
  return()=>{const{e}=d();const m=mola(P(39.57,.35));n.style.opacity=c>=39.57&&c<41.1?1:0;n.style.transform=`scale(${2.3-1.3*m}) rotate(-4deg)`;gota(v,41.1);
    const s=seg(40.45);if(s>0&&s<.75){const k=Math.sin(s*24)*Math.exp(-3*s);e[0].style.transform=`translateX(${60*k}px) rotate(${10*k}deg)`;e[1].style.transform=`translateX(${-60*k}px) rotate(${-10*k}deg)`}}
},'Cruzeiro e Boca');
cena(41.9,44.2,palco,r=>{
  const d=duelo(r,'fluminense','santos',42.0,43.1,490,300,false),t=meio(r,694,132,'doideira','color:var(--ouro)'),g=['#ff5b60','#5d7bff'].map(k=>{const e=meio(r,694,132,'doideira',`color:${k};mix-blend-mode:screen`);return e});ev(42,'tapa',.9);ev(43.1,'tapa',1);ev(43.5,'falha',1);ev(43.55,'boom',.9);
  return()=>{const{e,x}=d();x.textContent='+';const s=seg(43.5),on=s>=0,f=on?Math.exp(-4*s):0,j=Math.floor(c*24);t.style.opacity=on?1:0;t.style.transform=`scale(${1+.7*f}) rotate(${-3}deg)`;g.forEach((q,i)=>{q.style.opacity=on?.85:0;q.style.transform=`translate(${(i?1:-1)*(8+60*f*rnd(j+i))}px,${20*f*(rnd(j+7*i)-.5)}px) scale(${1+.7*f}) rotate(-3deg)`});if(on)e.forEach((q,i)=>q.style.transform=`rotate(${(i?-1:1)*360*sai(s/.6)}deg)`)}
});
cena(44.2,47.42,palco,r=>{
  const d=duelo(r,'bahia','river',44.61,45.81,490,300,false),p=el('n ouro','position:absolute;left:110px;top:690px;width:396px;height:124px;border-radius:62px;display:grid;place-items:center;font-size:72px;font-style:italic','passa');r.append(p);ev(44.61,'tapa',.9);ev(45.81,'tapa',1);ev(45.85,'boom',.5);ev(46.55,'carimbo',1);ev(46.6,'torcida',.5);
  return()=>{const{v,x}=d();x.textContent='+';const m=mola(P(46.55,.35));p.style.opacity=c>=46.55?1:0;p.style.transform=`scale(${2.3-1.3*m}) rotate(-3deg)`;if(c>=46.55)v[0].style.transform=`translateY(${-26*m}px) scale(${1+.04*m})`}
});
cena(47.42,51.33,palco,r=>{
  const v=vidro(r,90,356,900,484),L=[['palmeiras',47.5],['santa_fe',49.75],['belgrano',50.25],['alianza_lima',50.75]].map(([s,c0],i)=>{const h=121,l=el('abs',`left:0;width:900px;top:${i*h}px;height:${h}px;${i?'border-top:2px solid rgba(220,230,255,.22)':''}`),e=esc(s,130,h/2,100);l.append(e,el('t',`position:absolute;left:230px;top:32px;font-size:58px;${i?'':'color:var(--ouro)'}`,NOME[s]));v.append(l);ev(c0,'tapa',i?.85:.9);return[l,e,c0]}),t=meio(r,262,70,'grupinho tranquilo');
  [49.33,49.45,49.57].forEach((x,i)=>ev(x,'nota'+i,.7));ev(47.42,'whoosh',.5);
  return()=>{gota(v,47.42);L.forEach(([l,e,c0],i)=>{const k=mola(P(c0,.35));l.style.opacity=c>=c0?1:.0;l.children[0].style.transform=`scale(${1.8-.8*k})`;l.children[1].style.transform=`translateX(${(1-k)*90}px)`});t.style.opacity=c>=48.9?1:0;t.style.transform=`translateY(${(1-sai(P(48.9,.3)))*40}px)`}
},'Palmeiras');
cena(51.33,52.89,palco,r=>{
  const v=vidro(r,250,300,580,530,'<div class="t" style="position:absolute;left:0;right:0;top:410px;text-align:center;font-size:66px">grupo ok</div>'),e=esc('gremio',290,215,310);v.append(e);ev(51.4,'tapa',1);ev(52.6,'pop',.9);
  return()=>{gota(v,51.33);bate(e,51.4,-25);v.children[0].style.opacity=c>=52.35?1:0;v.children[0].style.transform=`scale(${mola(P(52.35,.35))})`}
});
cena(52.89,55.7,palco,r=>{
  const v=vidro(r,90,330,900,250),w=vidro(r,90,600,900,220),a=esc('flamengo',290,125,190),b=esc('athletico',290,110,150),n=el('n','position:absolute;left:52px;top:75px;font-size:100px;color:var(--ouro)','1º');v.append(a,n,el('t','position:absolute;left:420px;top:86px;font-size:72px','Flamengo'));w.append(b,el('t','position:absolute;left:420px;top:78px;font-size:62px;color:var(--tinta2)','Athletico'));
  ev(53,'tapa',1);ev(54.01,'tapa',.9);ev(55.4,'plim',1);ev(55.45,'torcida',.5);
  return()=>{gota(v,52.95);gota(w,53.95);bate(a,53,-20);bate(b,54.01,20);const m=mola(P(55.4,.35));n.style.opacity=c>=55.4?1:0;n.style.transform=`scale(${2.6-1.6*m})`}
});

// 7. mata-mata
cena(55.7,58.7,palco,r=>{
  const t=meio(r,262,104,'mata-mata');let p='';const V=[];
  const X=[90,330,520],h=[70,140,280];                               // chave que se desenha sozinha
  for(const l of[0,1]){const m=x=>l?1080-x:x;for(let i=0;i<4;i++){const y=420+i*135;p+=`<path d="M${m(200)} ${y}H${m(270)}V${y+(i%2?-67:67)}"/>`;V.push([m(145),y,104,55.9+i*.12])}for(let i=0;i<2;i++){const y=487+i*270;p+=`<path d="M${m(270)} ${y}H${m(420)}V${i?622:622}"/>`;V.push([m(345),y,104,56.5+i*.1])}p+=`<path d="M${m(420)} 622H${m(540)}"/>`}
  r.insertAdjacentHTML('beforeend',`<svg class="abs" style="left:0;top:0" width="1080" height="1000" fill="none" stroke="#ffc23d" stroke-width="7" stroke-linejoin="round" stroke-linecap="round">${p.replace(/<path/g,'<path pathLength="1" stroke-dasharray="1 1"')}</svg>`);
  const vs=V.map(([x,y,s,c0])=>[vidro(r,x-s/2,y-s/2,s,s,'<div class="n" style="position:absolute;inset:0;display:grid;place-items:center;font-size:50px;color:var(--tinta2)">?</div>','border-radius:34px'),c0]);const f=vidro(r,450,532,180,180,'<div class="n" style="position:absolute;inset:0;display:grid;place-items:center;font-size:100px;color:var(--ouro)">?</div>','border-radius:56px');
  ev(55.7,'whoosh',.8);ev(56.31,'boom',.9);[0,1,2,3,4,5].forEach(i=>ev(55.95+i*.13,'pop',.5));ev(57.1,'riser',.6);const ps=[...r.querySelectorAll('path')];
  return()=>{const m=mola(P(56.2,.4));t.style.opacity=c>=56.15?1:0;t.style.transform=`scale(${1.8-.8*m})`;ps.forEach((q,i)=>q.style.strokeDashoffset=1-vai(P(56+(i%7)*.16,.6)));vs.forEach(([v,c0])=>gota(v,c0));gota(f,57.1);f.style.transform+=` rotate(${5*Math.sin(c*3)}deg)`}
},'Mata-mata');
cena(58.7,60.13,palco,r=>{
  const d=duelo(r,'cruzeiro','palmeiras',58.72,58.85,560);ev(58.72,'tapa',1);ev(58.85,'tapa',.8);ev(59.55,'racha',1);ev(59.55,'boom',.9);
  return()=>{const{v,e}=d();quebra(e[1],59.55);const k=P(59.55,.25);v[1].style.opacity=1-.55*k;if(k)v[0].style.transform=`scale(${1+.06*mola(k)})`}
});
cena(60.13,61.91,palco,r=>{
  const t=meio(r,262,82,'quartas','color:var(--ouro)'),d=duelo(r,'boca','bahia',60.15,60.75,600);ev(60.15,'tapa',1);ev(60.75,'tapa',1);ev(61.27,'carimbo',.8);
  return()=>{d();t.style.opacity=c>=61.2?1:0;t.style.transform=`scale(${1.8-.8*mola(P(61.2,.35))})`}
});
cena(61.91,66.27,palco,r=>{
  const t=meio(r,262,78,'Santos só pega brasileiro'),v=vidro(r,90,392,900,440);t.style.fontSize='66px';
  const s=esc('santos',540,102,170),A=[['fluminense',63.45,160,'oitavas',65.4],['gremio',64.25,450,'quartas',65.72],['flamengo',64.75,740,'semi',66.04]].map(([q,c0,x,f,q0])=>{const b=vidro(v,x-125,200,250,220,`<div class="t" style="position:absolute;left:0;right:0;text-align:center;top:164px;font-size:34px;color:var(--tinta2)">${f}</div>`,'border-radius:38px;-webkit-backdrop-filter:none;backdrop-filter:none'),e=esc(q,125,86,140,true);b.append(e);ev(c0,'tapa',1);ev(q0,'soco',1);return[b,e,c0,q0,x]});v.append(s);
  ev(61.95,'tapa',1);ev(62.4,'whoosh',.5);
  return()=>{gota(v,61.95);sobe(t,62.1);const sc=1;bate(s,61.95,-25);A.forEach(([b,e,c0,q0,x])=>{gota(b,c0);if(c>=c0)b.style.opacity=1;bate(e,c0,20);const k=P(q0,.4);if(k>0)e.style.transform=`rotate(${-16*Math.sin(k*20)*(1-k)}deg) scale(${1-.16*sai(k)})`;e.style.filter=k>0?`grayscale(${.9*sai(k)}) brightness(${1-.4*sai(k)})`:'';
      if(c>=q0&&c<q0+.32)s.style.transform=`translate(${(x-450)*.8*Math.sin(cl((c-q0)/.32)*Math.PI)-0}px,${70*Math.sin(cl((c-q0)/.32)*Math.PI)}px) scale(1.12)`})}
},'O caminho do Santos');
cena(66.27,67.95,palco,r=>{
  const t=meio(r,262,92,'semifinal','color:var(--ouro)'),d=duelo(r,'santos','flamengo',66.27,66.3,600);ev(66.27,'tapa',1);ev(66.68,'racha',1);ev(66.7,'boom',1);ev(66.75,'torcida',.8);ev(67.1,'riser',.8);
  return()=>{const{v,e}=d();quebra(e[1],66.68);sobe(t,66.3,.2);const k=P(66.68,.25);v[1].style.opacity=1-.55*k;if(k)v[0].style.transform=`scale(${1+.07*mola(k)})`;const s=ent(P(67.6,.3));r.style.transform=`translateY(${-1000*s}px)`}
});

// 8. a final, câmera cheia, escudos atrás dele
cena(67.6,73.4,atras,r=>{
  const a=meio(r,250,74,'a final','color:#0b1640'),b=meio(r,330,232,'final','color:#2b4bff'),es=[['santos',67.82,190,-1],['boca',68.2,890,1]].map(([s,c0,x,l])=>{const o=onda(r,x,760,l<0?'#0b1640':'#ffc23d'),e=esc(s,x,760,330);r.append(e);ev(c0,'tapa',1);ev(c0+.03,'boom',.8);return[e,o,c0,l]});a.textContent='olha que';
  const q=meio(r,280,150,'quem leva?','color:#0b1640');ev(68.6,'apito',.8);ev(68.55,'torcida',1);ev(69.2,'pop',.8);
  return()=>{const s=ent(P(73,.3));r.style.transform=`translateY(${-1300*s}px)`;const f=c<69.15,m=mola(P(68.5,.4));a.style.opacity=f&&c>68.4?1:0;b.style.opacity=f&&c>=68.5?1:0;b.style.transform=`scale(${1.8-.8*m})`;q.style.opacity=c>=69.15&&c<70.2?1:0;q.style.transform=`scale(${mola(P(69.15,.4))}) rotate(-2deg)`;
    es.forEach(([e,o,c0,l])=>{bate(e,c0,l*40,.5);ondaAt(o,c0+.05,2.4);if(c>c0+.6)e.style.transform=`rotate(${l*6*Math.sin(c*2.2)}deg) scale(${(1+.05*Math.sin(c*4+l))*(palpite&&c>69.2?(palpite===e.dataset.s?1.18:.8):1)})`})}
},'A final');
cena(70.1,73.4,frente,r=>{
  const v=vidro(r,240,196,600,390,'','border-radius:60px;background:linear-gradient(180deg,rgba(18,32,92,.72),rgba(18,32,92,.55))'),t=el('t','position:absolute;left:0;right:0;top:44px;text-align:center;font-size:54px;color:var(--ouro)','me cobra em'),d=el('n','position:absolute;left:0;right:0;top:128px;text-align:center;font-size:122px'),m=el('t','position:absolute;left:0;right:0;top:292px;text-align:center;font-size:35px');v.append(t,d,m);
  const M=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'],passos=22;for(let i=0;i<passos;i+=1)ev(70.3+1.15*(1-Math.pow(1-i/passos,.55)),'tique',.7);ev(71.5,'carimbo',1);ev(70.1,'vidro',.8);
  return()=>{gota(v,70.1);const k=sai(P(70.3,1.05)),dia=Math.round(k*335),dt=new Date(2026,11,27+dia);const D=dt.getDate(),mm=dt.getMonth(),y=dt.getFullYear();d.textContent=D+' '+M[mm];m.textContent=c>71.45?'final da Libertadores '+y:String(y);const p=mola(P(71.5,.35));d.style.color=c>=71.5?'#fff':'#b9c3e2';d.style.transform=c>=71.5?`scale(${1.35-.35*p})`:'';const s=ent(P(73,.25));if(s)v.style.transform=`translateY(${-900*s}px)`}
});

// 9. chamada para o site
cena(73.07,78.63,palco,r=>{
  const v=vidro(r,90,256,398,594,'<img src="img/home.jpg" alt="">');v.classList.add('fone');v.style.width='380px';v.style.height='594px';
  const L=['brinque','do seu','jeito'],l=L.map((s,i)=>txt(r,'t',524,300+i*104,i===2?118:92,s,i===2?'color:var(--ouro)':''));
  const u=vidro(r,510,690,480,120,'<div class="t" style="position:absolute;inset:0;display:grid;place-items:center;font-size:31px">tapanagaveta.com.br</div>','border-radius:60px');
  const Es=['flamengo','corinthians','palmeiras','sp','santos','vasco','cruzeiro','gremio','bahia','fluminense','atleticomg','internacional'],es=Es.map((s,i)=>{const e=esc(s,580+(i%4)*120,350+(i>>2)*110,98);r.append(e);ev(75.65+i*.075,'pop',.45);return[e,75.65+i*.075]});
  ev(73.07,'whoosh',.9);ev(73.9,'pop',.7);ev(74.18,'vidro',.8);[74.82,75.06,75.3].forEach(x=>ev(x,'tapa',.75));ev(76.8,'carimbo',.5);
  return()=>{gota(v,73.2);v.firstChild.style.objectPosition=`50% ${100*vai(P(74.3,2.5))}%`;gota(u,74.1);u.style.transform+=` scale(${1+.03*Math.sin(c*5)})`;[74.82,75.06,75.3].forEach((x,i)=>{const k=mola(P(x,.35));l[i].style.opacity=c>=x&&c<75.62?1:0;l[i].style.transform=`translateX(${(1-k)*160}px)`});es.forEach(([e,c0],i)=>{const k=mola(P(c0,.4));e.style.opacity=c>=c0?1:0;e.style.transform=`scale(${k*(1+.05*Math.sin(c*4+i))}) rotate(${6*Math.sin(c*2+i)}deg)`})}
},'Simule você');
cena(78.63,82.5,palco,r=>{
  const t=meio(r,262,84,'conta nos comentários'),v=vidro(r,90,400,900,300,'','border-radius:70px'),x=el('t','position:absolute;left:62px;top:52px;font-size:62px;line-height:1.55;white-space:normal'),R=['flamengo','palmeiras','boca','corinthians','river','cruzeiro','santos'],cx=el('abs','left:480px;top:142px;width:130px;height:130px'),b=el('ouro','position:absolute;right:48px;top:150px;width:112px;height:112px;border-radius:50%;display:grid;place-items:center','<svg width="60" viewBox="0 0 24 24" fill="none" stroke="#0b1640" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20V4M5 11l7-7 7 7"/></svg>');t.style.fontSize='71px';
  const es=R.map(s=>{const e=esc(s,65,65,130);cx.append(e);return e});v.append(x,cx,b);const A='na minha simulação',t0=79.4,t1=80.9;for(let i=0;i<14;i++)ev(t0+(t1-t0)*i/14,'tecla',.7);R.forEach((_,i)=>ev(81.0+i*.16,'tique',.9));ev(82.1,'plim',1);ev(78.63,'whoosh',.6);ev(78.8,'vidro',.6);
  return()=>{sobe(t,78.75);gota(v,78.8);const n=Math.floor(cl((c-t0)/(t1-t0))*(A.length+7));x.innerHTML=A.slice(0,n)+'<br>'+'deu ...'.slice(0,Math.max(0,n-A.length)).replace('...','');const on=c>=81;let q=Math.min(6,Math.max(0,Math.floor((c-81)/.16)));if(palpite)q=palpite==='boca'?2:6;es.forEach((e,i)=>{e.style.opacity=on&&i===q?1:0;e.style.transform=`scale(${1+.25*Math.exp(-10*((c-81)%.16))})`});cx.style.left='210px';b.style.transform=`scale(${1+.25*Math.exp(-7*Math.max(0,seg(82.1)))*(c>=82.1)})`}
},'Comenta aí');

// 10. tchau
cena(82.37,99,atras,r=>{
  const o=el('abs','left:140px;top:330px;width:800px;color:#0b1640',LOGO),f=meio(r,330,196,'boas','color:#0b1640'),g=meio(r,500,196,'festas','color:#2b4bff');r.append(o);
  ev(82.4,'whoosh',.8);ev(82.5,'fim',.8);ev(83.97,'sinos',.9);ev(84,'tapa',.8);ev(84.05,'torcida',.6);ev(84.24,'tapa',.8);ev(84.88,'foge',1);ev(84.9,'boom',.8);
  return()=>{const k=mola(P(82.5,.5));o.style.opacity=c<83.9?1:0;o.style.transform=`scale(${k})`;f.style.opacity=c>=83.95?1:0;g.style.opacity=c>=84.24?1:0;f.style.transform=`scale(${1.7-.7*mola(P(83.95,.35))}) rotate(-3deg)`;g.style.transform=`scale(${1.7-.7*mola(P(84.24,.35))}) rotate(-3deg)`}
},'Boas festas');
cena(83.95,99,frente,r=>{const N=Array.from({length:70},(_,i)=>{const e=el('conf',`background:${['#ffc23d','#2b4bff','#ff5b60','#f4f6fb','#3fcf95'][i%5]}`);r.append(e);return e});
  return()=>{const s=seg(83.97);N.forEach((e,i)=>{const l=i%2?1:-1,a=rnd(i)*.9+.25,v=1100+rnd(i+40)*1300,x=(l<0?0:1080)-l*Math.cos(a)*v*s*.55,y=1500-Math.sin(a)*v*s*1.15+900*s*s;e.style.left=x+'px';e.style.top=y+'px';e.style.transform=`rotate(${s*700*(rnd(i+3)-.5)}deg) scaleX(${Math.cos(s*12+i)})`;e.style.opacity=s<0?0:1})}});
