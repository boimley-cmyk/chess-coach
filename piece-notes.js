'use strict';
// Soft wooden-chime notes for the pieces: a note or two on each move, a little tune for the big moments, and a cheering, clapping crowd for a win.
// Every note is calculated, so there are no files and it works offline. All notes belong to one five-note scale, so any two sound well together.
// There are deliberately no voices during play: they sounded eerie. Only the crowd in cheer.js shouts, when a game is won.
(()=>{
 const rate=22050,rand=(a,b)=>a+Math.random()*(b-a);
 let level='all';try{const kept=JSON.parse(localStorage.getItem('chess-voices'));if(['off','big','all'].includes(kept))level=kept;}catch{}
 const hz=note=>440*2**(({C:-9,D:-7,E:-5,G:-2,A:0}[note[0]]+(note[1]-4)*12)/12);
 // Tunes: "note@seconds". Taller pieces are lower; the knight hops, the bishop leans, the queen does a little run.
 const tunes={p:'G5@0',n:'E5@0 A5@.09',b:'D5@0 G5@.07',r:'C4@0 G4@.02',q:'C5@0 E5@.07 G5@.14',k:'C4@0 E4@.13',
  taken:'G5@0 D5@.09',check:'A5@0 C6@.11 A5@.22',promote:'C5@0 E5@.09 G5@.18 C6@.27 E6@.36',
  win:'C5@0 E5@.12 G5@.24 C6@.36 G5@.54 C6@.68 E6@.68 G6@.68',loss:'E5@0 D5@.24 C5@.48 A4@.78 E4@.78',draw:'G4@0 D5@0 G4@.32 D5@.32',solved:'G5@0 C6@.1 E6@.2'};

 const kept=new Map();
 function finish(key,out){let peak=0;for(const v of out)peak=Math.max(peak,Math.abs(v));for(let i=0;i<out.length;i++)out[i]*=(peak?1/peak:0)*Math.min(1,(out.length-i)/400);kept.set(key,out);return out;}
 // A wooden bar over a hollow tube: a round low tone, with a woody tap that is gone almost at once.
 function chime(note){
  if(kept.has(note))return kept.get(note);const f=hz(note),fade=4.2+f/260,out=new Float32Array(Math.ceil(rate*Math.min(1.3,5.5/fade)));
  for(const [ratio,loud,quick] of [[1,1,1],[2,.06,1.6],[3.93,.2,4.5],[9.1,.05,11]]){if(f*ratio>rate*.42)continue;const w=2*Math.PI*f*ratio/rate;for(let i=0;i<out.length;i++)out[i]+=loud*Math.exp(-fade*quick*i/rate)*Math.sin(w*i);}
  for(let i=0;i<60;i++)out[i]*=i/60;return finish(note,out);
 }
 // Everyone claps in their own time; every clap is a short burst of noise.
 function claps(){
  if(kept.has('claps'))return kept.get('claps');const long=2.7,out=new Float32Array(Math.ceil(rate*(long+.1)));
  for(let who=0;who<14;who++){const gap=rand(.17,.26),tone=rand(900,2300),loud=rand(.4,1);
   for(let t=rand(0,.35);t<long;t+=gap*rand(.88,1.12)){const first=Math.round(t*rate),w=2*Math.PI*tone*rand(.93,1.07)/rate,force=loud*rand(.7,1)*Math.min(1,.3+t/.5)*Math.min(1,(long-t)/1.2);let y1=0,y2=0;
    for(let i=0;i<700&&first+i<out.length;i++){const n=(Math.random()*2-1)*Math.exp(-i/75),y=1.6*Math.cos(w)*y1-.64*y2+n;y2=y1;y1=y;out[first+i]+=force*y;}}}
  return finish('claps',out);
 }

 /* ---------- Playing ---------- */
 const buffers=new WeakMap();
 function sound(audio,data){let made=buffers.get(audio);if(!made)buffers.set(audio,made=new Map());if(!made.has(data)){const b=audio.createBuffer(1,data.length,rate);b.getChannelData(0).set(data);made.set(data,b);}return made.get(data);}
 function tune(audio,start,name,loud,square=null,to=null){for(const part of tunes[name].split(' ')){const [note,at]=part.split('@');chessSounds.play(audio,sound(audio,chime(note)),start+Number(at),square===null?0:chessSounds.pan(square),{loud:loud*rand(.9,1.05),to});}}
 // The tunes that end a game share one tap, so a new game can hush them.
 let groups=[];
 function group(audio,owner,ends){const tap=audio.createGain();tap.connect(audio.destination);tap.connect(chessSounds.room(audio));groups=groups.filter(g=>g.audio===audio&&g.ends>audio.currentTime);groups.push({audio,owner,tap,ends});return tap;}
 function hush(owner){groups=groups.filter(g=>{if(owner&&g.owner!==owner)return true;try{g.tap.gain.cancelScheduledValues(0);g.tap.gain.setTargetAtTime(0,g.audio.currentTime,.04);}catch{}return false;});}
 // The arcade sounds already play their own tunes.
 const arcade=()=>['8bit','laser','bubble'].includes(chessSounds.pack());
 function win(audio,start,board,side,{owner='game',music=true}={}){
  const to=group(audio,owner,start+3.2);if(music)tune(audio,start,'win',.16,null,to);
  crowd.cheer(board,side,(data,at,square,loud)=>chessSounds.play(audio,sound(audio,data),start+at,chessSounds.pan(square)*2,{loud,speed:rand(.95,1.06),to}));
  chessSounds.play(audio,sound(audio,claps()),start+.12,0,{loud:.34,to});
 }
 function finale(audio,start,board,winner,mine,music=!arcade()){
  if(winner&&(!mine||mine===winner)){win(audio,start,board,winner,{music});return;}
  if(music)tune(audio,start,winner?'loss':'draw',.2,null,group(audio,'game',start+2));
 }
 // One move. The live game's ending is left to finale(); a checkmate in a puzzle or in "Show me" is celebrated from here.
 function move(audio,start,f,music=!arcade()){
  if(f.mate){if(!f.live)win(audio,start+.75,f.board,f.side,{owner:'aside',music});return;}if(f.draw||!music)return;const t=start+.05,all=level==='all';
  if(f.promoted)tune(audio,t+.25,'promote',.17,f.to);else if(f.check)tune(audio,t+.24,'check',.17,f.king);else if(f.taken&&all)tune(audio,t+.08,'taken',.14,f.to);else if(all)tune(audio,t,f.type,.12,f.to);
 }
 // Never let a note get in the way of the game.
 const safely=run=>{if(level==='off')return;try{const audio=chessSounds.live();if(audio)run(audio,audio.currentTime);}catch(error){console.warn('Note skipped',error);}};
 globalThis.pieceNotes={
  get level(){return level;},hush,move,finale,tune,tunes,chime,hz,
  onMove(f){safely((audio,now)=>move(audio,now,f));},
  // The tune starts as the beaten king hits the board and the winners begin to jump.
  onEnd(board,winner,mine){safely((audio,now)=>finale(audio,now+(winner?.8:.45),board,winner,mine));},
  onSolved(){safely((audio,now)=>tune(audio,now+.3,'solved',.2,null,group(audio,'aside',now+1.6)));},
  choose(name){level=name;try{localStorage.setItem('chess-voices',JSON.stringify(name));}catch{}hush();if(name!=='off')chessSounds.ready(audio=>{if(level!==name)return;const t=audio.currentTime+.02,to=group(audio,'sample',t+3);if(name==='all')['p','n','q'].forEach((who,i)=>tune(audio,t+i*.38,who,.14,null,to));else win(audio,t,fromFen('4k3/8/8/8/8/8/PPPPPPPP/RNBQKBNR w - - 0 1').b,'w',{owner:'sample'});});}
 };
})();
