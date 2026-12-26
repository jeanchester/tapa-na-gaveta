const K=require('../../../shared/copas-core.js'),C=require('../../../shared/simulador-core.js');
const D=K.preparar(require('../../../dados/copas-2027.json'));const r=Math.random;
let E=K.vazio();
const tenta=(filtro,ok)=>{for(let i=0;i<200000;i++){const e=K.clonar(E);K.preencher(D,e,r,filtro);const R=K.resolver(D,e);if(ok(R)){E=e;return R}}throw 'nao deu'};
const conf=id=>c=>c.conf===id, v=(R,id)=>R.confronto(id).vencedor;
tenta(c=>c.conf&&/^E/.test(c.conf),()=>1);
const W={C1:'coquimbo',C2:'athletico',C7:'atl_nacional',C8:'santos'};
for(const id in W)tenta(conf(id),R=>v(R,id)===W[id]);
tenta(c=>/^C[3-6]$/.test(c.conf||''),()=>1);
tenta(conf('G1'),R=>v(R,'G1')==='santos');tenta(conf('G2'),R=>v(R,'G2')==='athletico');tenta(c=>/^G[34]$/.test(c.conf||''),()=>1);
E.g.L=[['palmeiras','alianza_lima','santa_fe','belgrano'],['boca','cruzeiro','u_chile','macara'],['river','colocolo','bahia','metropolitanos'],['fluminense','bolivar','argentinos','V:G1'],['flamengo','rosario','always_ready','V:G2'],['penarol','gremio','platense','V:G3'],['delvalle','junior','liverpool_uru','nacional_par'],['olimpia','universitario','carabobo','V:G4']];
console.log(K.gruposValidos?'':'' , JSON.stringify(E.g.L[0]));
const cl=(R,g)=>{const x=R.grupo('L',g);return x};
{const e=K.clonar(E);K.preencher(D,e,r,c=>!c.conf&&c.copa==='L');const R=K.resolver(D,e);console.log(Object.keys(K.chaves(D).find(c=>!c.conf)),JSON.stringify(R.vaga('1:LA')),R.vaga('2:LA'))}
const pas=(R,l,ts)=>ts.every(t=>[R.vaga('1:L'+l),R.vaga('2:L'+l)].includes(t));
for(const [l,ok] of [['A',R=>R.vaga('1:LA')==='palmeiras'],['B',R=>pas(R,'B',['cruzeiro','boca'])],['C',R=>pas(R,'C',['river','bahia'])],['D',R=>pas(R,'D',['fluminense','santos'])],['E',R=>R.vaga('1:LE')==='flamengo'],['F',R=>pas(R,'F',['gremio'])],['G',()=>1],['H',()=>1]]) tenta(c=>!c.conf&&c.chave.startsWith('L'+l),ok);
let R=K.resolver(D,E);
const um={},dois={};for(const l of 'ABCDEFGH'){um[R.vaga('1:L'+l)]='1:L'+l;dois[R.vaga('2:L'+l)]='2:L'+l}
console.log(um,dois);
const o=Array(8).fill(0).map(()=>[null,null]);const S={fluminense:0,santos:0,gremio:7,flamengo:3,boca:1,bahia:6,cruzeiro:2,palmeiras:5};
for(const t in S){if(um[t]){o[S[t]][0]=um[t];delete um[t]}else{o[S[t]][1]=dois[t];delete dois[t]}}
const u=Object.values(um),d=Object.values(dois);o.forEach(x=>{if(!x[0])x[0]=u.pop();if(!x[1])x[1]=d.pop()});E.oit.L=o;
const M={LO1:'santos',LO2:'boca',LO3:'cruzeiro',LO4:'flamengo',LO6:'palmeiras',LO7:'bahia',LO8:'gremio',LQ1:'santos',LQ2:'boca',LQ3:'cruzeiro',LQ4:'flamengo',LS1:'santos',LS2:'boca'};
tenta(conf('LO5'),()=>1);for(const id in M)tenta(conf(id),R=>v(R,id)===M[id]);
require('fs').writeFileSync('cen.json',JSON.stringify({E,meu:null}));console.log('ok');
