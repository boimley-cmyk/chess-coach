'use strict';
// The pieces' own little voices: a word on each move, a yelp when taken, and a small crowd that cheers a win.
// Nothing is recorded. Each voice adds up the overtones a throat makes and shapes them the way a mouth shapes vowels,
// so it needs no files and works offline. The crowd is the winning side's surviving pieces, each heard from its own square.
(()=>{
 const rate=22050,rand=(a,b)=>a+Math.random()*(b-a),pick=list=>list[Math.floor(Math.random()*list.length)];
 let level='all';try{const kept=JSON.parse(localStorage.getItem('chess-voices'));if(['off','big','all'].includes(kept))level=kept;}catch{}

 // Mouth shapes: the three strongest resonances of each sound in Hz, and how loud it is.
 const mouth={a:[850,1220,2810,1],ae:[800,1950,2800,1],e:[560,2250,2950,.95],i:[330,2700,3250,.8],o:[560,860,2600,1],u:[380,900,2500,.85],v:[720,1350,2750,.95],m:[260,1050,2350,.5],l:[380,1250,2700,.55],r:[380,1150,1650,.6]};
 // Who is speaking: throat pitch, and how small the mouth is.
 const throats={p:[540,1.42],n:[410,1.25],b:[350,1.18],r:[265,1.06],q:[480,1.32],k:[235,1.02]};
 // Words. shape: mouth shapes over time. tune: pitch over time, 1 being the speaker's own. start: a breath (h) or a tap (t).
 const words={
  hup:[{long:.13,shape:'v',tune:[1,1.3,1],start:'h'}],
  neigh:[{long:.5,shape:'i e a',tune:[1.5,2.1,1.6,.95],trill:.1,rough:.35}],
  mhm:[{long:.1,shape:'m',tune:[1,1]},{at:.13,long:.17,shape:'m',tune:[1.1,1.35]}],
  hoh:[{long:.19,shape:'o',tune:[1.15,.85],start:'h'}],
  lala:[{long:.12,shape:'l a a',tune:[1,1.02]},{at:.13,long:.2,shape:'l a a',tune:[1.26,1.26,1.2]}],
  hum:[{long:.13,shape:'m',tune:[1.1,1]},{at:.16,long:.2,shape:'m',tune:[.95,.8]}],
  ha:[{long:.17,shape:'a',tune:[1.1,1.4,1],start:'h'}],
  eek:[{long:.24,shape:'i',tune:[1.5,2.1,1.9]}],
  ow:[{long:.3,shape:'a a u',tune:[1.3,1.45,.8]}],
  uhoh:[{long:.12,shape:'v',tune:[1.3,1.25]},{at:.18,long:.28,shape:'o o u',tune:[1,.95,.8]}],
  tada:[{long:.11,shape:'a',tune:[1,1],start:'t'},{at:.17,long:.5,shape:'a',tune:[1.5,1.52,1.45],start:'t'}],
  yay:[{long:.8,shape:'i e e e i',tune:[1.05,1.6,1.65,1.45,1.1],rough:.25}],
  yeah:[{long:.75,shape:'i ae ae a',tune:[1,1.5,1.45,.95],rough:.35}],
  woo:[{long:.9,shape:'u o u u',tune:[.95,1.7,1.9,1.3],rough:.15}],
  hooray:[{long:.17,shape:'u',tune:[1,1.05],start:'h'},{at:.18,long:.7,shape:'r e e e i',tune:[1.35,1.65,1.6,1.1],rough:.25}],
  aww:[{long:1,shape:'o a o o u',tune:[1.1,1.2,1.05,.85,.7]}],
  hmm:[{long:.5,shape:'m',tune:[1,1.15,1,.85]}]
 };
 const moving={p:'hup',n:'neigh',b:'mhm',r:'hoh',q:'lala',k:'hum'},yelp={p:'eek',n:'neigh',b:'ow',r:'ow',q:'eek',k:'ow'};
 const cheers={p:['yay','yeah'],n:['woo','neigh'],b:['hooray','yeah'],r:['yeah','hooray'],q:['woo','yay'],k:['hooray','yeah']};

 // Reads a list of points as a smooth line; k runs from 0 to 1.
 function along(list,k,part){const x=Math.min(.9999,k)*(list.length-1),i=Math.floor(x),t=x-i,ease=t*t*(3-2*t),a=part===undefined?list[i]:list[i][part],b=list[i+1]===undefined?a:part===undefined?list[i+1]:list[i+1][part];return a+(b-a)*ease;}
 function sing(out,{at=0,long,shape,tune,start='',trill=0,rough=0},[pitch,small]){
  const shapes=shape.split(' ').map(s=>mouth[s]),first=Math.round(at*rate),count=Math.round(long*rate),lead=start==='h'?.035:start==='t'?.022:0,step=32,now=new Float32Array(26),next=new Float32Array(26);
  let turn=0,wobble=0,grain=0,shake=Math.random()*6,y1=0,y2=0,z1=0,z2=0;
  for(let from=0;from<count;from+=step){
   const k=from/count,t=from/rate;wobble+=.12*((Math.random()-.5)*.03-wobble);grain+=.35*((Math.random()*2-1)-grain);
   const hz=pitch*along(tune,k)*(1+wobble+.013*Math.sin(t*36+shake)+trill*Math.sin(t*78)*Math.min(1,k*3)),form=[0,1,2].map(j=>along(shapes,k,j)*small),loud=along(shapes,k,3);
   const voiced=Math.max(0,Math.min(1,(t-lead)/.018))*Math.min(1,(1-k)/.32)**1.3*loud*(1+rough*grain)*(1+trill*3*Math.sin(t*78+1)*Math.min(1,k*3)),air=(start==='h'?.5*Math.exp(-(((t-.02)/.025)**2)):start==='t'?.8*Math.exp(-t/.006):0)+.05*voiced;
   for(let h=1;h<now.length;h++){const f=h*hz;let amount=0;if(f<9000)for(let j=0;j<3;j++)amount+=[1,.62,.34][j]/Math.sqrt(1+((f-form[j])/[75,95,140][j]/small)**2);next[h]=voiced*(amount+.02)*h**-.85*(f<9000?1:0);}
   // Breath passes through the same mouth, so it is noise held around the two upper resonances.
   const w=2*Math.PI*form[1]/rate,u=2*Math.PI*Math.min(form[2],9500)/rate,keep=.9;
   for(let i=0;i<step&&from+i<count;i++){
    const m=i/step;turn+=hz/rate;let v=0;const angle=2*Math.PI*(turn%1);for(let h=1;h<now.length;h++){const g=now[h]+(next[h]-now[h])*m;if(g>1e-4)v+=g*Math.sin(h*angle);}
    const n=(Math.random()*2-1)*air,y=2*keep*Math.cos(w)*y1-keep*keep*y2+n,z=2*keep*Math.cos(u)*z1-keep*keep*z2+n;y2=y1;y1=y;z2=z1;z1=z;
    out[first+i+from]+=v+.12*(y+z);
   }
   now.set(next);
  }
 }
 const kept=new Map();
 function finish(key,out){let peak=0;for(const v of out)peak=Math.max(peak,Math.abs(v));for(let i=0;i<out.length;i++)out[i]*=(peak?1/peak:0)*Math.min(1,(out.length-i)/60);kept.set(key,out);return out;}
 function word(name,who){const key=name+who;if(kept.has(key))return kept.get(key);const parts=words[name],out=new Float32Array(Math.ceil(rate*(Math.max(...parts.map(p=>(p.at||0)+p.long))+.02)));for(const part of parts)sing(out,part,throats[who]);return finish(key,out);}
 // Small hands: every clap is a short burst of noise, and everyone keeps their own time.
 function claps(){
  if(kept.has('claps'))return kept.get('claps');const long=2.7,out=new Float32Array(Math.ceil(rate*(long+.1)));
  for(let who=0;who<8;who++){const gap=rand(.165,.235),tone=rand(1500,3000),loud=rand(.5,1);
   for(let t=rand(0,.3);t<long;t+=gap*rand(.88,1.12)){const first=Math.round(t*rate),w=2*Math.PI*tone*rand(.93,1.07)/rate,force=loud*rand(.7,1)*Math.min(1,.35+t/.5)*Math.min(1,(long-t)/1.1);let y1=0,y2=0;
    for(let i=0;i<700&&first+i<out.length;i++){const n=(Math.random()*2-1)*Math.exp(-i/75),y=1.72*Math.cos(w)*y1-.74*y2+n;y2=y1;y1=y;out[first+i]+=force*y;}}}
  return finish('claps',out);
 }
 function whistle(){
  if(kept.has('whistle'))return kept.get('whistle');const out=new Float32Array(Math.round(rate*.75));let turn=0;
  for(let i=0;i<out.length;i++){const t=i/rate,b=t-.3,up=t<.25,hz=up?1500+4200*t:b<.17?1650+4800*b:2466-3600*(b-.17);turn+=hz/rate;const loud=up?Math.min(1,t/.03,(.25-t)/.03):b<0?0:Math.min(1,b/.03,(.45-b)/.2);out[i]=Math.max(0,loud)*(Math.sin(2*Math.PI*turn)+.05*(Math.random()*2-1));}
  return finish('whistle',out);
 }

 /* ---------- Saying it ---------- */
 const buffers=new WeakMap();
 function sound(audio,data){let made=buffers.get(audio);if(!made)buffers.set(audio,made=new Map());if(!made.has(data)){const b=audio.createBuffer(1,data.length,rate);b.getChannelData(0).set(data);made.set(data,b);}return made.get(data);}
 const speak=(audio,at,name,who,square,loud,to)=>chessSounds.play(audio,sound(audio,word(name,who)),at,chessSounds.pan(square)*(to?2:1),{loud,speed:rand(.95,1.06),to});
 // Everyone in one group goes through one tap, so a new game can hush them.
 let groups=[];
 function group(audio,owner,ends){const tap=audio.createGain();tap.connect(audio.destination);tap.connect(chessSounds.room(audio));groups=groups.filter(g=>g.audio===audio&&g.ends>audio.currentTime);groups.push({audio,owner,tap,ends});return tap;}
 function hush(owner){if(!groups.length)return;groups=groups.filter(g=>{if(owner&&g.owner!==owner)return true;try{g.tap.gain.cancelScheduledValues(0);g.tap.gain.setTargetAtTime(0,g.audio.currentTime,.04);}catch{}return false;});}
 function team(board,side,most){const all=board.map((p,i)=>({p,i})).filter(x=>x.p&&color(x.p)===side).map(x=>({who:x.p.toLowerCase(),square:x.i})).sort(()=>Math.random()-.5).slice(0,most);return all;}
 // Few survivors still deserve a proper cheer, so friends join in from the side of the board.
 function cheer(audio,start,board,side,{owner='game',size=1,loud=1}={}){
  const cast=team(board,side,12);while(cast.length<8)cast.push({who:pick(['p','p','n','b','q']),square:Math.floor(rand(0,64))});
  const long=size<1?1.5:3.2,to=group(audio,owner,start+long+.3),each=.52*loud/Math.sqrt(cast.length);
  for(const {who,square} of cast){const at=start+square%8*.06+rand(0,.16);speak(audio,at,cheers[who][0],who,square,each*rand(.75,1.1),to);if(size===1&&Math.random()<.8)speak(audio,at+rand(.85,1.25),pick(cheers[who]),who,square,each*rand(.5,.8),to);}
  chessSounds.play(audio,sound(audio,claps()),start+.12,0,{loud:.3*loud,to});if(size===1)chessSounds.play(audio,sound(audio,whistle()),start+rand(.9,1.3),.35,{loud:.045*loud,to});
  if(size<1){to.gain.setValueAtTime(1,start+.75);to.gain.linearRampToValueAtTime(0,start+long);}
 }
 function groan(audio,start,board,side,owner='game'){const cast=team(board,side,6),to=group(audio,owner,start+1.8);while(cast.length<4)cast.push({who:pick(['p','n','b']),square:Math.floor(rand(0,64))});for(const {who,square} of cast)speak(audio,start+rand(0,.22),'aww',who,square,.27/Math.sqrt(cast.length)*rand(.8,1.1),to);}
 // The end of a game: winners cheer. When that is not the person playing, their own side sighs first and the cheer is further away.
 function finale(audio,start,board,winner,mine){
  if(!winner){const to=group(audio,'game',start+2);[...team(board,'w',2),...team(board,'b',2)].forEach(({who,square},i)=>speak(audio,start+i*.13,'hmm',who,square,.17,to));chessSounds.play(audio,sound(audio,claps()),start+.5,0,{loud:.09,to});to.gain.setValueAtTime(1,start+1.3);to.gain.linearRampToValueAtTime(0,start+2);}
  else if(mine&&mine!==winner){groan(audio,start,board,mine);cheer(audio,start+.75,board,winner,{size:.5,loud:.38});}
  else cheer(audio,start,board,winner);
 }
 // One move. The live game's ending is left to finale(); a checkmate in a puzzle or in "Show me" is cheered from here.
 function move(audio,start,f){
  if(f.mate){if(!f.live)cheer(audio,start+.75,f.board,f.side,{owner:'aside'});return;}if(f.draw)return;const all=level==='all',t=start+.05;
  if(f.taken&&all)speak(audio,t,yelp[f.taken],f.taken,f.to,.24);
  if(f.promoted)speak(audio,t+.3,'tada',f.promoted,f.to,.3);
  else if(f.check)speak(audio,t+(f.taken?.42:.28),'uhoh','k',f.king,.27);
  else if(f.taken&&all)speak(audio,t+.3,'ha',f.type,f.to,.19);
  else if(all){speak(audio,t+.03,moving[f.type],f.type,f.to,{p:.21,n:.14,b:.12,r:.17,q:.15,k:.11}[f.type]);if(f.castle)speak(audio,t+.24,'hoh','r',(f.from+f.to)/2,.14);}
 }
 // Never let a voice get in the way of the game.
 const safely=run=>{if(level==='off')return;try{const audio=chessSounds.live();if(audio)run(audio,audio.currentTime);}catch(error){console.warn('Voice skipped',error);}};

 // Works the crowd out ahead of time, a word at a time, so the end of a game never has to wait for it.
 let preparing=false;
 function prepare(){if(preparing||level==='off'||!chessSounds.live())return;preparing=true;const jobs=[claps,whistle];for(const who in throats){for(const name of new Set([...cheers[who],moving[who],yelp[who],'ha','aww']))jobs.push(()=>word(name,who));}const next=()=>{if(busy){setTimeout(next,150);return;}jobs.shift()?.();if(jobs.length)setTimeout(next,40);};setTimeout(next,300);}
 for(const type of ['pointerup','touchend','keydown'])document.addEventListener(type,()=>{if(!preparing)setTimeout(prepare,400);},true);

 globalThis.pieceVoices={
  get level(){return level;},hush,move,finale,cheer,words:Object.keys(words),who:Object.keys(throats),word,
  onMove(f){safely((audio,now)=>move(audio,now,f));},
  // The cheer starts as the beaten king hits the board and the winners begin to jump.
  onEnd(board,winner,mine){safely((audio,now)=>finale(audio,now+(winner?.8:.45),board,winner,mine));},
  onSolved(board,side){safely((audio,now)=>cheer(audio,now+.35,board,side,{owner:'aside',size:.5,loud:.7}));},
  choose(name){level=name;try{localStorage.setItem('chess-voices',JSON.stringify(name));}catch{}hush();if(name!=='off')chessSounds.ready(audio=>{if(level!==name)return;const t=audio.currentTime+.02;if(name==='all')speak(audio,t,'hup','p',35,.2);cheer(audio,t+(name==='all'?.35:0),fromFen('4k3/8/8/8/8/8/PPPPPPPP/RNBQKBNR w - - 0 1').b,'w',{owner:'sample',size:.5});});}
 };
})();
