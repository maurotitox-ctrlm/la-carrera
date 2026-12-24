// The digital tsunami seen from outside: the station at sea and the wave that grows as the date gets closer.
(() => {
let S=null,cv=null,cx=null,D=1;
const WW=480,WH=270,HZ=176,SR={x:357,y:106,w:50,h:49},STX=382,UP=16;
const wo=document.createElement('canvas');wo.width=WW;wo.height=WH;const qo=wo.getContext('2d');let q=qo;
const wv=document.createElement('canvas');wv.width=WW*2;wv.height=WH+UP;const qw=wv.getContext('2d');
function hash(n){const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s)}
const STARS=Array.from({length:110},(_,i)=>({x:hash(i),y:hash(i+500),p:hash(i+900)*7}));
const SPRAY=Array.from({length:180},()=>({l:0}));
const GLY=(()=>{const B={0:[7,5,5,5,7],1:[2,6,2,2,7]},o={};for(const ch of '01')for(const [k,col] of [['a','#1b8fa8'],['b','#39e6ff'],['c','#e0fdff'],['d','#0c4e60']]){
  const c=document.createElement('canvas');c.width=3;c.height=5;const z=c.getContext('2d');z.fillStyle=col;B[ch].forEach((r,y)=>{for(let x=0;x<3;x++)if(r&(4>>x))z.fillRect(x,y,1,1)});o[ch+k]=c}return o})();
function qp(x,y,w,h,c){q.fillStyle=c;q.fillRect(Math.round(x),Math.round(y),w,h)}
const TS0={inicio:'2026-12-21',impacto:'2027-06-21',escudo_por_integrante:150,arca_pts:50,fases:[[180,'Oleaje'],[120,'Mar de fondo'],[60,'Muro de agua'],[20,'Horizonte de eventos'],[0,'Singularidad']]};
const MESES=['ENE','FEB','MAR','ABR','MAY','JUN','JUL','AGO','SEP','OCT','NOV','DIC'];
function seasonInfo(){const pts=p=>{const r=S.rules,s=p.stats;return s.respuestas*r.respuesta+s.llamadas*r.llamada+s.clientes*r.cliente+Math.floor(s.cop/r.cop_por_punto)+(s.bonus||0)};const T=Object.assign({},TS0,(S&&S.rules&&S.rules.tsunami)||{}),day=s=>new Date(s+'T00:00:00-05:00');
  const a=day(T.inicio),b=day(T.impacto),now=Date.now(),f=Math.max(0,Math.min(1,(now-a)/(b-a))),left=Math.ceil((b-now)/864e5);
  const fases=T.fases||TS0.fases;let ph=0;fases.forEach((x,i)=>{if(left<=x[0])ph=i});
  const team=S?S.players.reduce((a,p)=>a+pts(p),0):0,goal=T.escudo_por_integrante*Math.max(1,S?S.players.length:7);
  const ark=S?S.players.filter(p=>pts(p)>=T.arca_pts).length:0;
  return {f,left,team,goal,shield:Math.min(1,team/goal),phase:ph,name:fases[ph][1],nph:fases.length,arrived:left<=0,
    date:`${b.getDate()} ${MESES[b.getMonth()]} ${b.getFullYear()}`,ark,arca:T.arca_pts}}
function waveTop(x,XC,XF,t){if(x<=XC)return 6+(XC-x)*.12+3*Math.sin(x*.09+t*.0021)+2*Math.sin(x*.23-t*.0033);
  return 6+(HZ-6)*Math.pow((x-XC)/(XF-XC),1.7)+1.5*Math.sin(x*.3+t*.004)}
function drawWorld(t,dt){const {x:VX,y:VY,w:VW,h:VH}=view,VB=VY+VH,I=seasonInfo(),surge=Math.sin(t/2600)*6+Math.sin(t/900)*2,XF=(I.arrived?STX+44:170+130*I.f)+surge,XC=XF-70;
  const SCL=I.arrived?1:.72+.28*I.f;
  // sky, stars, amber moon
  const sk=q.createLinearGradient(0,VY,0,HZ);sk.addColorStop(0,'#010207');sk.addColorStop(.7,'#05101a');sk.addColorStop(1,'#0b1e2a');q.fillStyle=sk;q.fillRect(VX,VY,VW,HZ-VY);
  for(const s of STARS)qp(VX+s.x*VW,VY+s.y*(HZ-24-VY),1,1,`rgba(255,217,163,${(.25+.6*Math.abs(Math.sin(t/800+s.p))).toFixed(2)})`);
  q.fillStyle='rgba(255,170,51,.06)';q.beginPath();q.arc(430,44,34,0,7);q.fill();q.fillStyle='#3a2408';q.beginPath();q.arc(430,44,24,0,7);q.fill();
  q.fillStyle='#4e3110';q.beginPath();q.arc(424,40,17,0,7);q.fill();for(let y=22;y<68;y+=3)qp(404,y,52,1,'rgba(3,2,1,.35)');qp(418,36,4,3,'#2a1a06');qp(432,50,6,4,'#2a1a06');
  // wind streaks between the wave and the station
  for(let i=0;i<14;i++){const y=20+hash(i)*140,x=VX+(hash(i+40)*VW+t*(.05+hash(i+80)*.06))%(VW+60)-30;if(x>XF-20)qp(x,y,8+hash(i)*14,1,'rgba(127,233,255,.12)')}
  // sea
  const sea=q.createLinearGradient(0,HZ,0,VB);sea.addColorStop(0,'#06222c');sea.addColorStop(1,'#01080c');q.fillStyle=sea;q.fillRect(VX,HZ,VW,VB-HZ);
  for(let y=HZ+2,i=0;y<VB;y+=3+((y-HZ)/16|0),i++){const sp=.004+(y-HZ)*.0004;for(let x=0;x<VW+40;x+=22+(i%5)*3){const xx=VX+((x+t*sp*20+i*37)%(VW+40))-20;qp(xx,y,5+((y-HZ)/9|0),1,(i%3)?'#0d3946':'#12505f')}}
  for(let i=0;i<12;i++)qp(STX-7+Math.sin(t/260+i)*3,HZ+8+i*7,14-i,1,`rgba(255,170,51,${(.4-i*.03).toFixed(2)})`);
  // the wave body, clipped: rising glyph streams, current lines, lightning (on the wave layer)
  q=qw;q.setTransform(1,0,0,1,0,0);q.clearRect(0,0,WW*2,WH+UP);q.setTransform(1,0,0,1,WW,UP);const X0=Math.max(-WW,Math.floor(XF-(XF-VX+8)/SCL));
  q.save();q.beginPath();q.moveTo(X0,HZ+4);for(let x=X0;x<=XF;x+=2)q.lineTo(x,waveTop(x,XC,XF,t));q.lineTo(XF,HZ+4);q.closePath();
  const wg=q.createLinearGradient(0,0,0,HZ);wg.addColorStop(0,'#118099');wg.addColorStop(.3,'#08485c');wg.addColorStop(1,'#03161e');q.fillStyle=wg;q.fill();q.clip();
  for(let y=8;y<HZ;y+=7){const o=(t*.02+y*3)%40;for(let x=X0-40+o;x<XF;x+=40)qp(x,y,22,1,'rgba(57,230,255,.09)')}
  for(let c=Math.floor(X0/5);c*5<XF;c++){const x=c*5,sp=.012+hash(Math.abs(c))*.022,ph=hash(Math.abs(c)+9)*400;
    for(let r=0;r<24;r++){const y=Math.round(HZ-((r*8+t*sp+ph)%(HZ+8))),h=hash(c*41+r);if(h<.4)continue;
      const k=h>.94?'c':h>.76?'b':y/HZ>.62?'d':'a';q.drawImage(GLY[(h*97|0)%2?'1'+k:'0'+k],x,y)}}
  const L=Math.floor(t/3900),lt=t%3900;if(lt<200&&hash(L)>.3){q.fillStyle='rgba(255,224,138,.10)';q.fillRect(0,0,XF,HZ);
    let bx=XC-70+hash(L+1)*80,by=20;q.fillStyle='#ffe08a';while(by<HZ-20){const nx=bx+(hash(by+L)-.5)*14,ny=by+8+hash(by*3+L)*8;
      for(let s2=0;s2<=1;s2+=.12)q.fillRect(Math.round(bx+(nx-bx)*s2),Math.round(by+(ny-by)*s2),1,2);bx=nx;by=ny}}
  q.restore();
  // the curl: barrel shadow under the lip, the lip with foam, drips from the tip
  const lip=[];for(let s2=0;s2<=1.0001;s2+=.025)lip.push([XC+66*s2,6-12*Math.sin(Math.PI*s2*.9)+74*Math.pow(s2,2.6)]);
  q.fillStyle='rgba(0,6,10,.55)';q.beginPath();q.moveTo(XC,14);for(const [x,y] of lip)q.lineTo(x,y+3);for(let x=XC+66;x>=XC;x-=2)q.lineTo(x,waveTop(x,XC,XF,t));q.closePath();q.fill();
  for(const [x,y] of lip){qp(x-3,y-2,7,6,'#0f6f86');qp(x-3,y-3,7,2,hash(x+(t/110|0))>.5?'#e8ffff':'#8ff0ff')}
  const tip=lip[lip.length-1];for(let i=0;i<7;i++){const y=tip[1]+((t*.09+i*29)%(HZ-tip[1]));qp(tip[0]-3+hash(i)*6,y,1,3,'#9ff3ff')}
  for(let x=X0;x<XC;x+=2){const y=waveTop(x,XC,XF,t);qp(x,y-1,2,2,hash(x+(t/120|0))>.5?'#e8ffff':'#6fdfff');if(hash(x*7+(t/90|0))>.86)qp(x,y-3,1,1,'#c8fbff')}
  for(let i=0;i<26;i++)qp(XF-34+hash(i+(t/140|0))*44,HZ-3+hash(i*3)*6,2,1,'#cffaff');
  for(const s2 of SPRAY){if(s2.l<=0){const x=X0+Math.random()*(XC-X0);s2.x=x;s2.y=waveTop(x,XC,XF,t);s2.vx=.02+Math.random()*.05;s2.vy=-.01-Math.random()*.03;s2.l=900+Math.random()*1800}
    s2.l-=dt;s2.x+=s2.vx*dt;s2.y+=s2.vy*dt;s2.vy+=.00002*dt;qp(s2.x,s2.y,1,1,`rgba(200,251,255,${Math.min(1,s2.l/700).toFixed(2)})`)}
  q.setTransform(1,0,0,1,0,0);q=qo;q.save();q.imageSmoothingEnabled=false;
  q.drawImage(wv,Math.round(XF-(XF+WW)*SCL),Math.round(HZ+4-(HZ+4+UP)*SCL),Math.round(WW*2*SCL),Math.round((WH+UP)*SCL));q.restore();
  // the station: hull around the room window, side modules, solar wings, antenna, hover thrusters
  for(const tx of [STX-24,STX+20]){const fl=3+((t/70|0)%3);qp(tx-1,HZ-14,6,4,'#3a2d1d');qp(tx,HZ-10,4,fl,'#ffaa33');qp(tx+1,HZ-10+fl,2,2,'#ffe08a');
    q.fillStyle='rgba(255,170,51,.10)';q.fillRect(tx-6,HZ-12,16,12)}
  qp(SR.x-34,SR.y+12,22,10,'#13304a');qp(SR.x+SR.w+12,SR.y+12,22,10,'#13304a');for(let i=0;i<4;i++){qp(SR.x-34+i*6,SR.y+12,1,10,'#0a1b2a');qp(SR.x+SR.w+12+i*6,SR.y+12,1,10,'#0a1b2a')}
  qp(SR.x-12,SR.y+14,12,6,'#3a2d1d');qp(SR.x+SR.w,SR.y+14,12,6,'#3a2d1d');
  qp(SR.x-8,SR.y-8,SR.w+16,SR.h+22,'#2a2219');qp(SR.x-8,SR.y-8,SR.w+16,2,'#7a5f48');qp(SR.x-8,SR.y+SR.h+12,SR.w+16,2,'#1a140d');
  qp(SR.x-4,SR.y-14,SR.w+8,6,'#3a2d1d');qp(STX-1,SR.y-28,2,14,'#5b4636');qp(STX-2,SR.y-31,4,3,(t/500|0)%2?'#ff5c4d':'#4a1a14');
  for(let i=0;i<6;i++)qp(SR.x-4+i*13,SR.y+SR.h+6,6,2,((t/400|0)+i)%3?'#ffaa33':'#5a3f17');
  qp(SR.x-2,SR.y-2,SR.w+4,SR.h+4,'#0b0f14');
  // the team's shield: brighter with more points, flaring on the side that faces the wave
  q.save();q.strokeStyle=`rgba(255,170,51,${(.18+.5*I.shield).toFixed(2)})`;q.lineWidth=1;q.beginPath();q.ellipse(STX,SR.y+22,76,62,0,Math.PI,2*Math.PI);q.lineTo(STX+76,HZ);q.stroke();
  q.fillStyle=`rgba(255,170,51,${(.03+.07*I.shield).toFixed(3)})`;q.fill();
  for(let a=Math.PI;a<2*Math.PI;a+=.09){const x=STX+76*Math.cos(a),y=SR.y+22+62*Math.sin(a);if(hash(a*50+(t/300|0))>.55)qp(x,y,1,1,'#ffd9a3')}
  const fl=.25+.25*Math.sin(t/220);q.strokeStyle=`rgba(255,217,163,${(fl*(.4+I.shield)).toFixed(2)})`;q.lineWidth=2;q.beginPath();q.ellipse(STX,SR.y+22,76,62,0,Math.PI*1.05,Math.PI*1.35);q.stroke();q.restore();
  if(I.arrived&&I.shield<1){const lv=SR.y+SR.h+8-Math.min(SR.h+20,(t/40)%(SR.h+40));q.fillStyle='rgba(17,128,153,.55)';q.fillRect(SR.x-40,lv,SR.w+80,HZ-lv+4);
    for(let x=SR.x-40;x<SR.x+SR.w+40;x+=3)qp(x,lv+Math.sin(x*.3+t/200)*1.5,2,1,'#c8fbff')}
  const mx=VX+VW/2,my=VY+VH/2,far=Math.hypot(VW,VH)/2,v=q.createRadialGradient(mx,my,far*.4,mx,my,far*1.1);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(0,0,0,.6)');q.fillStyle=v;q.fillRect(VX,VY,VW,VH);
  for(let y=VY;y<VB;y+=2)qp(VX,y,VW,1,'rgba(0,0,0,.12)')}
// what must always be visible, in scene pixels: the wave front on the left, the whole shield on the right
const NEED={x0:75,x1:462,y0:-10,y1:HZ+14};
let view={x:0,y:0,w:WW,h:WH,k:1};
const coarse=matchMedia('(pointer: coarse)');
function panel(){const I=seasonInfo(),low=cv.height<380*D;let s=Math.max(14*D,Math.min(24*D,cv.width/34,cv.height/(low?18:16)));
  const L1=I.arrived?'LLEGÓ LA SINGULARIDAD':`TSUNAMI DIGITAL · FASE ${I.phase+1}/${I.nph}`;
  const L2=I.arrived?(I.shield>=1?'EL ESCUDO RESISTIÓ · LA ESTACIÓN CRUZÓ':'LA OLA PASÓ · EL MUNDO CAMBIÓ'):`${I.name.toUpperCase()} · IMPACTO EN ${I.left} DÍA${I.left===1?'':'S'} (${I.date})`;
  const L3=`ESCUDO ${Math.round(I.shield*100)}% · ${I.team}/${I.goal} PTS · ARCA ${I.ark} (${I.arca}+ PTS)`;
  const wide=z=>{cx.font=z*1.3+'px VT323';const a=low?0:cx.measureText(L1).width;cx.font=z+'px VT323';return Math.max(a,cx.measureText(L2).width,cx.measureText(L3).width,low?0:z*14)+z};
  const room=cv.width-s*.8,need=wide(s);if(need>room)s*=room/need;s=Math.floor(s);
  const h=s*(low?2.7:5),y=Math.round(cv.height-h-s*.4);return {I,s,low,L1,L2,L3,w:wide(s),h,y}}
function frameView(P){const top=P.s*2.2,free=P.y-P.s*.4-top,nw=NEED.x1-NEED.x0,nh=NEED.y1-NEED.y0,k=Math.min(cv.width/nw,free/nh),w=Math.ceil(cv.width/k)+1,h=Math.ceil(cv.height/k)+1;
  const f=P.I.f,XF=P.I.arrived?STX+44:170+130*f,SCL=P.I.arrived?1:.72+.28*f,edge=Math.ceil(XF+8-(XF+WW)*SCL)+2;   // the wave layer ends there
  view={x:Math.max(edge,Math.round(NEED.x0-(w-nw)*.7)),y:Math.round(NEED.y0-(top+(free-nh*k)/2)/k),w,h,k};if(wo.width!==w||wo.height!==h){wo.width=w;wo.height=h}}
function hud(P){const {I,s,low}=P,x=Math.round(s*.9),y=P.y+Math.round(s*.4);
  cx.save();cx.textAlign='left';cx.textBaseline='top';
  cx.fillStyle='rgba(2,10,14,.86)';cx.fillRect(x-s*.5,P.y,P.w,P.h);cx.strokeStyle='#1b8fa8';cx.lineWidth=Math.max(1,Math.round(s/10));cx.strokeRect(x-s*.5,P.y,P.w,P.h);
  if(!low){cx.font=Math.round(s*1.3)+'px VT323';cx.fillStyle='#7fe9ff';cx.fillText(P.L1,x,y)}
  cx.font=s+'px VT323';cx.fillStyle='#c8fbff';cx.fillText(P.L2,x,y+(low?0:s*1.55));cx.fillStyle='#ffd9a3';cx.fillText(P.L3,x,y+s*(low?1.1:2.7));
  if(!low){cx.fillStyle='#3a2708';cx.fillRect(x,y+s*3.85,s*14,Math.round(s*.45));cx.fillStyle='#ffaa33';cx.fillRect(x,y+s*3.85,Math.round(s*14*I.shield),Math.round(s*.45))}
  const back=coarse.matches?'TOCA PARA VOLVER':'TOCA O PULSA ESC PARA VOLVER',m=['CADA PUNTO REFUERZA EL ESCUDO · '+back,back].find(q=>cx.measureText(q).width+s<cv.width-124*D)||'TOCA PARA VOLVER',w=cx.measureText(m).width+s;
  cx.textAlign='center';cx.fillStyle='rgba(2,10,14,.75)';cx.fillRect(cv.width/2-w/2,s*.5,w,s*1.3);cx.fillStyle='#ffaa33';cx.fillText(m,cv.width/2,s*.65);cx.restore()}

window.Tsunami={
  info(state){S=state;return seasonInfo()},get view(){return view},
  draw(canvas,ctx,state,mini,t,dt,dpr){cv=canvas;cx=ctx;S=state;D=dpr;cx.setTransform(1,0,0,1,0,0);const P=panel();frameView(P);
    q.setTransform(1,0,0,1,-view.x,-view.y);drawWorld(t,dt);q.imageSmoothingEnabled=true;q.drawImage(mini,SR.x,SR.y,SR.w,SR.h);
    cx.imageSmoothingEnabled=false;cx.fillStyle='#010207';cx.fillRect(0,0,cv.width,cv.height);cx.drawImage(wo,0,0,view.w*view.k,view.h*view.k);hud(P)}};
})();
