'use strict';
// Chess sounds worked out from how each material behaves instead of recordings, so they need no files and work offline.
// A board is one fixed set of vibrations. Where a piece lands decides which of them ring, how it settles adds small
// extra taps, and a short room echo sits behind everything. The arcade packs are plain game-console style tones.
(()=>{
 let context=null,enabled=true;
 try{enabled=localStorage.getItem('chess-sound')!=='off';}catch{}
 const button=document.getElementById('sound');
 function label(){button.textContent=enabled?'Sound: On':'Sound: Off';button.setAttribute('aria-pressed',String(enabled));}
 function unlock(){if(!enabled)return;try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;if(!context)context=new Audio();if(context.state!=='running')context.resume().catch(()=>{});}catch{}}
 document.addEventListener('pointerdown',unlock,true);document.addEventListener('pointerup',unlock,true);document.addEventListener('touchend',unlock,true); // iPhones only allow sound once a finger lifts.
 document.addEventListener('keydown',unlock,true);

 const vary=amount=>1+(Math.random()*2-1)*amount;
 // Materials. base: lowest vibration in Hz. grain: stiffness across the board. fade/damp: how fast vibrations die, and how much
 // faster the high ones do. bright: where the highs roll off. touch: how long a piece presses. pitch/ring/body: the piece itself.
 const materials={
  wood:{base:110,grain:.35,fade:42,damp:.085,bright:4000,touch:.72,pitch:1,ring:1,body:.8,level:1.25,top:6500},
  marble:{base:330,grain:1,fade:75,damp:.03,bright:5200,touch:.42,pitch:1.55,ring:.75,body:.75,level:1.1,top:12000},
  glass:{base:640,grain:1,fade:15,damp:.0062,bright:5600,touch:.36,pitch:1.9,ring:.3,body:.4,level:.8,top:12000},
  steel:{base:255,grain:.92,fade:8.5,damp:.0042,bright:4200,touch:.45,pitch:1.35,ring:.35,body:.45,level:.8,top:9000},
  mat:{base:120,grain:1,fade:80,damp:.14,bright:1500,touch:1.7,pitch:.5,ring:1.6,body:.6,level:1.2,top:3600}
 };
 for(const kind of Object.values(materials)){
  kind.modes=[];
  for(let m=1;m<=7;m++)for(let n=1;n<=8;n++){
   const uneven=1+.035*Math.sin(m*12.9+n*78.2),hz=kind.base*Math.sqrt(m**4+1.1*m*m*n*n+kind.grain*n**4)*uneven;
   if(hz<kind.top)kind.modes.push({m,n,hz,fade:kind.fade+kind.damp*hz,loud:(hz/600)**.4/(1+(hz/kind.bright)**2)});
  }
 }
 let kind=materials.wood;
 // Pieces: taller, heavier ones sound lower and touch down for slightly longer.
 const pieces={p:{hz:3100,touch:.42,level:.4},n:{hz:2500,touch:.52,level:.48},b:{hz:2250,touch:.52,level:.47},r:{hz:2350,touch:.6,level:.52},q:{hz:1850,touch:.66,level:.56},k:{hz:1680,touch:.72,level:.58}};
 const pieceModes=(hz,loud)=>[[1,1],[1.62,.6],[2.41,.32],[3.3,.14]].map(([ratio,part])=>({hz:hz*kind.pitch*ratio,fade:(95+.075*hz*ratio)*kind.ring,gain:loud*part}));

 // Strikes a set of vibrations with short pushes: {at seconds, force, touch in milliseconds}.
 function strike(audio,modes,pushes,level,seconds){
  seconds=Math.max(seconds,pushes.at(-1).at+Math.min(1.1,5/kind.fade+.06));
  const rate=audio.sampleRate,length=Math.ceil(rate*seconds),push=new Float32Array(length),buffer=audio.createBuffer(1,length,rate),out=buffer.getChannelData(0);
  for(const {at,force,touch} of pushes){
   const first=Math.round(at*rate),width=Math.max(4,Math.round(touch*kind.touch/1000*rate));
   for(let i=0;i<width&&first+i<length;i++)push[first+i]+=force/width*Math.sin(Math.PI*(i+.5)/width)**1.5*vary(.35);
  }
  for(const {hz,fade,gain} of modes){
   if(hz>rate*.45)continue;
   const turn=2*Math.PI*hz/rate,keep=Math.exp(-fade/rate),a=2*keep*Math.cos(turn),b=keep*keep,g=gain*Math.sin(turn),stop=Math.min(length,Math.ceil((pushes.at(-1).at+.006+8/fade)*rate));let y1=0,y2=0; // stop once it has died away
   for(let i=0;i<stop;i++){const y=a*y1-b*y2+g*push[i];y2=y1;y1=y;out[i]+=y;}
  }
  let peak=0;for(let i=0;i<length;i++)peak=Math.max(peak,Math.abs(out[i]));
  const scale=peak?level*kind.level/peak:0,tail=Math.round(rate*.01);
  for(let i=0;i<length;i++)out[i]*=scale*Math.min(1,(length-i)/tail);
  return buffer;
 }
 // A small furnished room: a few early reflections, then a soft tail.
 const rooms=new WeakMap();
 function room(audio){
  if(rooms.has(audio))return rooms.get(audio);
  const rate=audio.sampleRate,length=Math.round(rate*.28),echo=audio.createBuffer(2,length,rate);
  for(let side=0;side<2;side++){
   const data=echo.getChannelData(side);let soft=0;
   for(let i=Math.round(rate*.006);i<length;i++){const t=i/rate;soft+=.22*((Math.random()*2-1)-soft);data[i]=soft*Math.exp(-t*24)*.5;}
   for(const [at,loud] of side?[[.0052,.5],[.0117,.34],[.0189,.2]]:[[.0043,.5],[.0098,.36],[.0213,.2]])data[Math.round(at*rate)]+=loud;
  }
  const entry=audio.createGain(),reverb=audio.createConvolver();entry.gain.value=.3;reverb.normalize=true;reverb.buffer=echo;entry.connect(reverb);reverb.connect(audio.destination);
  rooms.set(audio,entry);return entry;
 }
 function play(audio,buffer,start,pan,{loud=1,speed=1,to=null}={}){
  const source=audio.createBufferSource(),side=audio.createStereoPanner?audio.createStereoPanner():audio.createGain();
  source.buffer=buffer;if(side.pan)side.pan.value=pan;let last=source;source.playbackRate.value=speed;
  if(loud!==1){const volume=audio.createGain();volume.gain.value=loud;source.connect(volume);last=volume;}
  last.connect(side);side.connect(to||audio.destination);if(!to)side.connect(room(audio));source.start(start);
  source.onended=()=>{source.disconnect();last.disconnect();side.disconnect();};
 }
 const across=square=>(typeof flipped!=='undefined'&&flipped?7-square%8:square%8);
 const pan=square=>(across(square)-3.5)/3.5*.28;
 function boardAt(square,loud=1){const x=.07+(square%8+.5)/8*.86,y=.07+(Math.floor(square/8)+.5)/8*.86;return kind.modes.map(({m,n,hz,fade,loud:l})=>({hz,fade,gain:loud*l*Math.sin(m*Math.PI*x*vary(.012))*Math.sin(n*Math.PI*y*vary(.012))}));}
 // Setting a piece down: the edge of its base lands first, then it rocks flat.
 function place(audio,start,type,square,force=1){
  const piece=pieces[type]||pieces.n,rock=.017*vary(.3),settle=rock+.011*vary(.3),touch=piece.touch/Math.sqrt(force)*vary(.1);
  const pushes=[{at:0,force:1,touch},{at:rock,force:.34*vary(.35),touch:touch*1.15},{at:settle,force:.13*vary(.4),touch:touch*1.3}];
  play(audio,strike(audio,[...boardAt(square),...pieceModes(piece.hz*vary(.015),kind.body)],pushes,Math.min(.8,piece.level*force*vary(.07)),.3),start,pan(square));
 }
 // Two pieces knocking together: almost all piece, hardly any board.
 function clack(audio,start,type,taken,square,force=1){
  const a=pieces[type]||pieces.n,b=pieces[taken]||pieces.p;
  play(audio,strike(audio,[...boardAt(square,.12),...pieceModes(a.hz*1.08*vary(.02),.7),...pieceModes(b.hz*1.13*vary(.02),.6)],[{at:0,force:1,touch:.24},{at:.009*vary(.3),force:.3,touch:.28}],.36*force,.14),start,pan(square));
 }
 // Checkmate: the losing king tips over and rocks to a stop.
 function topple(audio,start,square){
  const pushes=[{at:0,force:1,touch:.6}];let at=0,gap=.074,force=.5;
  while(gap>.014){at+=gap*vary(.1);pushes.push({at,force:force*vary(.2),touch:.55});gap*=.77;force*=.76;}
  play(audio,strike(audio,[...boardAt(square,.8),...pieceModes(pieces.k.hz*.93,.8)],pushes,.62,at+.25),start,pan(square));
 }
 function knock(audio,start,square,level){play(audio,strike(audio,boardAt(square),[{at:0,force:1,touch:.95}],level,.25),start,pan(square));}

 // Arcade: each note slides from one pitch to another. Waves: square, saw, sine or noise.
 function synth(audio,start,notes,where){
  const rate=audio.sampleRate,length=Math.ceil(rate*(Math.max(...notes.map(n=>n.at+n.long))+.02)),buffer=audio.createBuffer(1,length,rate),out=buffer.getChannelData(0);
  for(const {at,long,from,to=from,wave='square',level=.2,snap=3} of notes){
   const first=Math.round(at*rate),count=Math.round(long*rate);let turn=0,held=0,step=0,smooth=0;
   for(let i=0;i<count;i++){
    const k=i/count,hz=from*(to/from)**k;turn+=hz/rate;let v;
    if(wave==='noise'){if((step+=hz/rate)>=1){step%=1;held=Math.random()*2-1;}v=held;}
    else{const p=turn%1;v=wave==='square'?(p<.5?1:-1):wave==='saw'?2*p-1:Math.sin(2*Math.PI*p);}
    smooth+=.55*(v-smooth);out[first+i]+=smooth*level*Math.exp(-snap*k)*Math.min(1,i/40,(count-i)/120);
   }
  }
  play(audio,buffer,start,pan(where));
 }
 const tune=(notes,gap,long,wave,level,at=0)=>notes.map((hz,i)=>({at:at+i*gap,long:i===notes.length-1?long*2.2:long,from:hz,wave,level,snap:2.2}));
 const tones={p:523,n:587,b:659,r:440,q:784,k:392},values={p:1,n:3,b:3,r:5,q:9};
 const arcade={
  '8bit':{
   move:h=>[{at:0,long:.05,from:h,level:.16},{at:.05,long:.08,from:h*1.5,level:.16}],
   take:(h,v)=>[{at:0,long:.2+v*.015,from:5200,to:500,wave:'noise',level:.3},{at:0,long:.16,from:h,to:h/4,level:.17}],
   castle:()=>tune([392,523,659,784],.055,.07,'square',.15),check:()=>tune([988,740,988,740],.07,.07,'square',.14),promote:()=>tune([523,659,784,1047,1319,1568],.055,.07,'square',.15),
   win:()=>[...tune([523,523,523,698,880,784,880,1047],.105,.12,'square',.16),...tune([131,175,220,262],.21,.2,'square',.1)],draw:()=>tune([523,494,440,392],.13,.13,'square',.14)},
  laser:{
   move:h=>[{at:0,long:.13,from:h*3.4,to:h*.7,wave:'saw',level:.17,snap:2.5}],
   take:(h,v)=>[{at:0,long:.12,from:2600,to:240,wave:'saw',level:.2,snap:2},{at:.08,long:.34+v*.03,from:3000,to:130,wave:'noise',level:.24,snap:4},{at:.08,long:.36,from:170,to:45,wave:'sine',level:.24,snap:3}],
   castle:()=>[{at:0,long:.3,from:180,to:1500,wave:'saw',level:.14,snap:1.2},{at:.3,long:.16,from:1500,to:750,wave:'sine',level:.24}],check:()=>[0,.13,.26].map(at=>({at,long:.12,from:620,to:1240,wave:'saw',level:.14,snap:1})),promote:()=>[{at:0,long:.55,from:140,to:2200,wave:'saw',level:.15,snap:.8},...tune([1047,1319,1568],.07,.1,'sine',.2,.5)],
   win:()=>[...[0,.16,.3].map((at,i)=>({at,long:.5,from:2600-i*500,to:110,wave:'noise',level:.22,snap:4})),{at:0,long:.8,from:140,to:40,wave:'sine',level:.24,snap:2},...tune([392,523,659,784,1047],.1,.14,'saw',.13,.55)],draw:()=>[{at:0,long:.7,from:700,to:90,wave:'saw',level:.14,snap:1.4}]},
  bubble:{
   move:h=>[{at:0,long:.085,from:h*.75,to:h*1.9,wave:'sine',level:.32,snap:1.6}],
   take:(h,v)=>[...Array(Math.min(6,2+Math.ceil(v/2)))].map((_,i)=>({at:i*.052,long:.08,from:h*(.6+i*.2),to:h*(1.5+i*.42),wave:'sine',level:.32-.02*i,snap:1.6})),
   castle:()=>[523,784].map((h,i)=>({at:i*.12,long:.11,from:h*.7,to:h*1.7,wave:'sine',level:.42,snap:1.6})),check:()=>tune([1319,1047,1319],.09,.13,'sine',.32),promote:()=>tune([523,659,784,1047,1319],.07,.14,'sine',.34),
   win:()=>tune([523,659,784,1047,784,1047,1319],.11,.2,'sine',.36),draw:()=>tune([659,587,523],.16,.22,'sine',.32)}
 };

 // The sound setting: "match" follows the board, anything else is always used.
 const matching={marble:'marble',glass:'glass',steel:'steel',mat:'mat',neon:'8bit'};
 let choice='match';try{choice=JSON.parse(localStorage.getItem('chess-sound-pack'))||'match';}catch{}
 const known=pack=>pack==='match'||!!materials[pack]||!!arcade[pack];if(!known(choice))choice='match';
 const pack=()=>choice==='match'?matching[document.body.dataset.board]||'wood':choice;

 // What happened in a move, worked out from the position before it (puzzles use their own positions).
 function facts(before,move,promotion){
  const type=before.b[move.from].toLowerCase(),taken=before.b[move.to]?.toLowerCase()||(move.ep?'p':''),rises=type==='p'&&(move.to<8||move.to>=56),now=state.b.join();
  let after=apply(before,move,promotion||move.promotion||'q'),live=after.b.join()===now;
  if(rises&&!live)for(const p of 'rbn'){const other=apply(before,move,p);if(other.b.join()===now){after=other;live=true;break;}}
  const check=inCheck(after,after.turn),mate=check&&!allLegal(after).length;
  return {side:before.turn,board:after.b,live,type,taken,value:values[taken]||0,castle:!!move.castle,from:move.from,to:move.to,promoted:rises?after.b[move.to].toLowerCase():'',check,mate,draw:!mate&&live&&!!result(),king:after.b.indexOf(after.turn==='w'?'K':'k')};
 }
 // Everything one move should sound like.
 function schedule(audio,start,f,name=pack()){
  let t=start;const game=arcade[name];
  if(game){
   const h=tones[f.type],main=f.promoted?game.promote():f.castle?game.castle():f.taken?game.take(h,f.value):game.move(h);synth(audio,t,main,f.to);
   const next=t+Math.min(.42,Math.max(...main.map(n=>n.at+n.long)));
   if(f.mate)synth(audio,next,game.win(),27);else if(f.draw)synth(audio,next,game.draw(),27);else if(f.check)synth(audio,next,game.check(),f.to);
   return;
  }
  kind=materials[name];
  if(f.taken){clack(audio,t,f.type,f.taken,f.to);t+=.07*vary(.12);}
  place(audio,t,f.type,f.to,f.taken?1.22:1);
  if(f.castle){t+=.17*vary(.08);place(audio,t,'r',(f.from+f.to)/2,.95);}
  if(f.promoted){t+=.19;place(audio,t,f.promoted,f.to,1.1);}
  if(f.mate)topple(audio,t+.34,f.king);
  else if(f.draw){knock(audio,t+.3,27,.34);knock(audio,t+.47,28,.26);}
  else if(f.check){knock(audio,t+.15,f.to,.3);knock(audio,t+.245,f.to,.22);}
 }
 function playMove(before,move,promotion){try{
  const f=facts(before,move,promotion);globalThis.arcadeEffect?.(f,arcade[pack()]?pack():'');
  if(enabled&&context?.state==='running'){schedule(context,context.currentTime+.005,f);globalThis.pieceVoices?.onMove(f);}
 }catch(error){console.warn('Sound skipped',error);}}
 // A short sample for the settings page: a quiet move, then a capture.
 function preview(){ready(()=>{const t=context.currentTime+.01,f={type:'n',taken:'',value:0,from:62,to:45,promoted:''};schedule(context,t,f);schedule(context,t+.45,{...f,type:'q',taken:'r',value:5,to:27});});}
 // Runs something that makes sound as soon as the browser allows it.
 function ready(run){if(!enabled)return;unlock();if(!context)return;const now=()=>{try{run(context);}catch{}};context.state==='running'?now():context.resume().then(now,()=>{});}
 function choose(name){if(!known(name))return;choice=name;try{localStorage.setItem('chess-sound-pack',JSON.stringify(name));}catch{}preview();}
 globalThis.chessSounds={playMove,schedule,facts,preview,choose,pack,play,pan,room,ready,live:()=>enabled&&context?.state==='running'?context:null,get choice(){return choice;}};
 const originalCommit=commit;commit=async function(move,promotion='q'){const before=state;await originalCommit(move,promotion);playMove(before,move,promotion);};
 button.onclick=()=>{enabled=!enabled;try{localStorage.setItem('chess-sound',enabled?'on':'off');}catch{}if(!enabled)globalThis.pieceVoices?.hush();unlock();label();};label();
})();
