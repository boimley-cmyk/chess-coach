'use strict';
// App shell: navigation, live coach, puzzles, PGN import, progress and settings.
// Loaded last, so it can wrap the render() chain built by the other modules.
const $=id=>document.getElementById(id);
function load(key,fallback){try{const value=JSON.parse(localStorage.getItem(key));return value??fallback;}catch{return fallback;}}
function save(key,value){try{localStorage.setItem(key,JSON.stringify(value));}catch{}}
function make(tag,className='',text=''){const el=document.createElement(tag);if(className)el.className=className;if(text)el.textContent=text;return el;}
function pressButton(text,handler,className=''){const b=make('button',className,text);b.onclick=handler;return b;}
function pickRadio(group,match){for(const b of group.querySelectorAll('[role=radio]'))b.setAttribute('aria-checked',String(match(b)));}

/* ---------- Navigation ---------- */
const views=['play','learn','puzzles','review','squares','progress'];
let currentView='play';
const topOfPanel=()=>{document.querySelector('.panel').scrollTop=0;};
function showView(view){
  if(!views.includes(view))return;
  currentView=view;document.body.dataset.view=view;
  for(const b of document.querySelectorAll('.rail [data-go]'))b.dataset.go===view?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current');
  $('menuTitle').textContent=document.querySelector('.rail [data-go="'+view+'"]').textContent.trim();topOfPanel();
  if(view!=='learn')leaveLesson();
  if(view!=='learn'&&previewPlaying){previewStop();renderOpeningPreview();}
  if(preview&&view!=='play'){dropPreview();render();}
  if(view==='play')teachTurn();
  if(view==='puzzles'&&!puzzle)nextPuzzle();
  if(view==='progress')renderProgress();
  if(view==='review')renderReviewResults();
}
// Lessons borrow the game board, so leaving the section gives the player their game back.
function leaveLesson(){if(!coach)return;if(busy){setTimeout(()=>{if(currentView!=='learn')leaveLesson();},120);return;}coachExit();}
// In the installed app, the phone's back button returns to Play before it closes the app.
const installed=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
function goTo(view){
  if(installed()){if(view==='play'&&history.state?.section){history.back();return;}if(view!=='play')history[history.state?.section?'replaceState':'pushState']({section:view},'');}
  showView(view);
}
addEventListener('popstate',e=>{if(installed())showView(e.state?.section||'play');});
for(const b of document.querySelectorAll('.rail [data-go]'))b.onclick=()=>goTo(b.dataset.go);
// The sections sit in a drawer behind the menu button.
function setMenu(open){
  const had=$('rail').contains(document.activeElement);
  document.body.classList.toggle('menu-open',open);$('menuOpen').setAttribute('aria-expanded',String(open));
  for(const part of document.querySelectorAll('.topbar,.stage,.panel,.progress-page'))part.inert=open;
  if(open)$('rail').querySelector('[aria-current]')?.focus({preventScroll:true});else if(had)$('menuOpen').focus({preventScroll:true});
}
const closeMenu=()=>{if(document.body.classList.contains('menu-open'))setMenu(false);};
$('menuOpen').onclick=()=>setMenu(true);$('menuShade').onclick=closeMenu;$('rail').addEventListener('click',e=>{if(e.target.closest('button'))closeMenu();},true);
addEventListener('resize',closeMenu);addEventListener('popstate',closeMenu);addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu();});
let menuSwipe=null;$('rail').addEventListener('touchstart',e=>{menuSwipe=e.touches[0].clientX;},{passive:true});$('rail').addEventListener('touchend',e=>{if(menuSwipe!==null&&e.changedTouches[0].clientX-menuSwipe<-60)closeMenu();menuSwipe=null;},{passive:true});

/* ---------- Opponents and new games ---------- */
const opponents=[
  {level:'starter',piece:'p',name:'Pip',about:'Still learning. Slips up often.'},
  {level:'easy',piece:'n',name:'Hop',about:'Plays fast, misses plans.'},
  {level:'medium',piece:'b',name:'Bea',about:'Steady. Punishes loose pieces.'},
  {level:'strong',piece:'r',name:'Rocco',about:'Strong club-style play.'},
  {level:'hard',piece:'q',name:'Quill',about:'Sees tactics coming.'},
  {level:'max',piece:'k',name:'Otto',about:'Stockfish at full strength.'}
];
const opponentFor=level=>opponents.find(o=>o.level===level)||opponents[2];
let sideChoice=load('chess-side','w');
for(const o of opponents){
  const b=make('button','opponent');b.setAttribute('role','radio');b.dataset.level=o.level;
  b.append(make('span','pc pc-w'+o.piece),make('strong','',o.name),make('small','',o.about));
  b.onclick=()=>{$('aiDifficulty').value=o.level;save('chess-level',o.level);showOpponent();render();};$('opponents').append(b);
}
function showOpponent(){pickRadio($('opponents'),b=>b.dataset.level===$('aiDifficulty').value);$('aiStart').textContent='Play '+opponentFor($('aiDifficulty').value).name;}
function showSide(){pickRadio($('sidePick'),b=>b.dataset.side===sideChoice);}
for(const b of $('sidePick').children)b.onclick=()=>{sideChoice=b.dataset.side;save('chess-side',sideChoice);showSide();};
$('aiDifficulty').value=opponentFor(load('chess-level','easy')).level;showOpponent();showSide();
const startAI=$('aiStart').onclick,startLocal=$('aiLocal').onclick;
$('aiStart').onclick=()=>{$('aiColor').value=sideChoice==='r'?(Math.random()<.5?'w':'b'):sideChoice;startAI();if(aiMode){$('setup').open=false;topOfPanel();if(currentView!=='play')showView('play');}};
$('aiLocal').onclick=()=>{startLocal();notice='';$('setup').open=false;localTable=true;topOfPanel();render();if(!result()&&!(teachOn&&moves.length))talk('happy','Two players, one board.','You move both sides, or take turns with a friend. To play the computer instead, tap “Let '+opponentFor($('aiDifficulty').value).name+' play” above the board.');};
let localTable=false;
// Resign and New game stay at the top of the screen. New game borrows the opponent picker from the panel while it is open.
$('gameTop').prepend($('resign'));$('resign').title='Resign';$('resign').setAttribute('aria-label','Resign');$('resign').innerHTML='<svg aria-hidden="true"><use href="#i-flag"/></svg><span>Resign</span>';
{
  const box=$('newGameDialog'),setup=$('setup'),after=setup.nextElementSibling;
  $('newGame').onclick=()=>{if(net){$('restart').onclick();return;}$('newGameNote').hidden=!moves.length||!!result();setup.open=true;$('newGameCancel').before(setup);box.showModal();box.scrollTop=0;};
  $('newGameCancel').onclick=()=>box.close();box.onclick=e=>{if(e.target===box)box.close();};
  box.addEventListener('close',()=>{after.before(setup);setup.open=false;});
  for(const [id,started] of [['aiStart',()=>aiMode],['aiLocal',()=>localTable]]){const go=$(id).onclick;$(id).onclick=()=>{go();if(box.open&&started())box.close();};}
}

/* ---------- Coach's voice ---------- */
let engineWaiting=false;
function talk(mood,title,text,{badge=null,actions=[],why=[],step=''}={}){
  engineWaiting=false;  $('coachTalk').dataset.mood=mood;$('coachTalkTitle').replaceChildren(...(badge?[experienceBadge(badge)]:[]),document.createTextNode(title));
  $('coachTalkText').textContent=text;$('coachWhy').replaceChildren(...why.map(([label,line,className])=>{const item=make('li',className||'');if(label)item.append(make('b','',label));item.append(line);return item;}));
  $('coachTalk').classList.toggle('teaching',why.length>0);$('coachTalkActions').replaceChildren(...actions.map(([label,handler,className])=>pressButton(label,handler,className||'')),...(step?[make('span','step',step)]:[]));
}
function greet(){
  const live=liveOn&&location.protocol!=='file:';
  talk('happy',aiMode?'Good luck against '+opponentFor($('aiDifficulty').value).name+'.':'Ready for a game?',live?'I’ll comment on each of your moves and warn you when one goes wrong. Ask for a hint whenever you’re stuck.':'Pick an opponent, or share the board with a friend. Turn on move comments in Settings if you want me to follow along.');
}

/* ---------- Live coach: judges each move while the game goes on ---------- */
let teachOn=load('chess-teach',false),liveOn=load('chess-live-coach',true),evalOn=load('chess-eval-bar',true),liveEngine=null,livePumping=false,liveBroken=false,spokenFor='',arrows=[],arrowKey='';
const livePre=new Map(),liveJudged=new Map(),liveBudget={depth:14,time:450};
// Never analyse a networked game: that would be engine help against a person.
const liveAllowed=()=>(liveOn||evalOn||teachOn)&&!liveBroken&&!net&&!coach&&!reviewRunning&&location.protocol!=='file:'&&(moves.length>0||aiMode||teachOn&&localTable);
function liveTask(){
  if(!liveAllowed())return null;
  const uci=currentReviewUci(),n=uci.length,prefix=c=>uci.slice(0,c).join(' ');
  let k=n-1;if(aiMode&&k>=0&&snapshots[k].state.turn!==aiHuman)k--;
  if(liveOn&&k>=0&&!liveJudged.has(prefix(k+1)))return livePre.has(prefix(k))?{type:'judge',k,uci,key:prefix(k+1),preKey:prefix(k),before:snapshots[k].state,after:snapshots[k+1]?.state||state}:{type:'look',count:k,uci,key:prefix(k)};
  return !result()&&!livePre.has(prefix(n))?{type:'look',count:n,uci,key:prefix(n)}:null;
}
async function livePump(){
  if(livePumping)return;livePumping=true;
  try{
    let task;while((task=liveTask())){
      if(!liveEngine){liveEngine=new GameReviewEngine();await liveEngine.ready;}
      if(task.type==='look'){livePre.set(task.key,await liveEngine.search(reviewCommand(task.uci,task.count),teachOn?teachBudget:liveBudget));}
      else{const lines=livePre.get(task.preKey),actual=task.uci[task.k],best=lines[0],played=lines.find(l=>l.pv[0]===actual)||(await liveEngine.search(reviewCommand(task.uci,task.k),liveBudget,1,[actual]))[0];
        liveJudged.set(task.key,{...task,actual,best,played,...reviewQuality(best,played,actual)});}
      showLive();
    }
  }catch{liveEngine?.close();liveEngine=null;liveBroken=true;engineTrouble();}
  finally{livePumping=false;}
}
// The engine is one big download. Say so while it is slow, and never leave a dead end when it fails.
let engineWait=0;
const opponentName=()=>opponentFor($('aiDifficulty').value).name;
function engineTrouble(){talk('worried',aiMode&&!aiWorker?opponentName()+' can’t move yet.':'I can’t explain moves yet.','The chess engine didn’t load. Your game is safe. Check your connection, then try again.',{actions:[['Try again',retryEngine,'primary']]});}
function retryEngine(){talk('thinking','Trying again…','Loading the chess engine.');liveBroken=false;taughtFor='';if(aiMode&&!aiWorker&&!result())loadAI();else waitForEngine();render();}
function waitForEngine(){clearTimeout(engineWait);engineWaiting=false;engineWait=setTimeout(()=>{if(aiMode?!aiWorker||aiReady||result():!livePumping||livePre.size)return;talk('thinking',aiMode?'Getting '+opponentName()+' ready…':'Getting ready…','The chess engine is downloading. That happens the first time and can take a minute on a slow connection.');engineWaiting=true;checkEngineFile();},4000);}
// A worker can't report that its file never arrived, so ask for the file directly and stop at the first answer.
async function checkEngineFile(){
  const stop=new AbortController();try{const reply=await fetch('engine/stockfish-19-lite-single.wasm',{signal:stop.signal});if(!reply.ok)throw new Error(String(reply.status));stop.abort();}
  catch{if(aiMode?!aiWorker||aiReady:!livePumping||livePre.size)return;liveEngine?.fail('Stockfish did not load.');if(aiMode&&aiWorker&&!aiReady)aiFailure('The chess engine did not load.');}
}
function engineArrived(){if(!engineWaiting||(aiMode?!aiReady:!livePre.size))return;talk('happy',aiMode?opponentName()+' is ready.':'Ready.',aiMode&&state.turn!==aiHuman?'Here comes the reply.':'Your move.');}
const loadOpponent=loadAI,opponentFailed=aiFailure;
loadAI=function(){loadOpponent();if(aiMode&&aiWorker&&!aiReady)waitForEngine();};
aiFailure=function(message){opponentFailed(message);engineTrouble();};
addEventListener('online',()=>{if(liveBroken||aiMode&&!aiWorker&&!result())retryEngine();});
const praise=['Exactly right.','That’s the move.','Spot on.','Well seen.'];
function punishment(row){
  const reply=reviewUciMove(row.after,row.played.pv[1]);if(!reply)return '';
  const san=sanOf(row.after,reply,reply.promotion),swing=lineSwing(row.before,row.played.pv,row.before.turn,14);
  if(row.played.kind==='mate'&&row.played.value<0)return 'It lets the other side force checkmate, starting with '+san+'.';
  return 'The strongest reply is '+san+'. '+describeMove(row.after,reply,reply.promotion)+(swing<0?' That line costs you about '+-swing+(swing===-1?' point':' points')+' of material.':'');
}
function judgement(row){
  const m=reviewUciMove(row.before,row.actual),better=reviewUciMove(row.before,row.best.pv[0]),san=sanOf(row.before,m,m.promotion),fact=describeMove(row.before,m,m.promotion);
  if(row.label==='Best')return ['happy',praise[row.k%praise.length],(san+'. '+(fact||'The engine would play the same.'))];
  if(row.label==='Excellent'||row.label==='Good')return ['happy',san+' is a '+(row.label==='Good'?'good':'strong')+' move.',fact||'It keeps your position healthy.'];
  if(row.label==='Missed mate')return ['worried','There was a forced checkmate.','It started with '+sanOf(row.before,better,better.promotion)+'. Look for every check before you settle on a move.'];
  if(row.label==='Inaccuracy')return ['thinking',san+' is playable, but you had better.',sanOf(row.before,better,better.promotion)+' was stronger. '+describeMove(row.before,better,better.promotion)];
  return ['worried',row.label==='Blunder'?san+' is a serious mistake.':san+' gives something away.',punishment(row)||'The engine much prefers another move.'];
}
/* ---------- Teach me: the best move and why, on every turn ---------- */
const teachBudget={depth:16,time:900};let taughtFor='';
const myTurn=()=>!busy&&!preview&&reviewIndex===null&&!queueMode&&!result()&&(!aiMode||state.turn===aiHuman);
function teach(position,lines,{prefix=[],lastMove=last}={}){
  const lesson=explainBest(position,lines);if(!lesson)return false;const live=reviewIndex===null,m=lesson.move,again=()=>teach(position,lines,{prefix,lastMove});
  showArrows([...lesson.warnings.map(w=>({...w,color:'#ff4d5e'})),{from:m.from,to:m.to,color:'#7ed957'}]);
  const actions=[['Show me',()=>startPreview(position,lines[0],lastMove,again),'primary']];
  if(live)actions.push(['Play it',()=>{if(!myTurn()||state!==position)return;selected=null;choose(m.from,null);choose(m.to,null);}]);else actions.push(['Return to game',()=>{talk('happy','Your move.','');jumpToMove(moves.length);}]);
  talk('happy',lesson.title,'',{actions,why:[...lesson.reasons.map(r=>[r.kind,r.text]),...(lesson.compare?[['',lesson.compare,'aside']]:[]),['Remember',lesson.rule,'rule'],...prefix]});topOfPanel();render();return true;
}
function teachTurn(){
  if(!teachOn||!liveAllowed()||!myTurn()||currentView!=='play')return;const uci=currentReviewUci(),key='#'+uci.join(' ');if(taughtFor===key)return;const lines=livePre.get(uci.join(' '));if(!lines)return;taughtFor=key;
  const k=uci.length-(aiMode?2:1),row=liveOn&&k>=0?liveJudged.get(uci.slice(0,k+1).join(' ')):null,prefix=[];if(row&&['Mistake','Blunder','Missed mate'].includes(row.label)){const reply=reviewUciMove(row.after,row.played.pv[1]);prefix.push([aiMode?'About your last move':'About the last move',judgement(row)[1]+(reply?' It allowed '+moveWords(row.after,reply,reply.promotion)+'.':''),'aside']);}
  spokenFor=uci.slice(0,k+1).join(' ');teach(state,lines,{prefix});
}
// Leaving half-way through an idea: the coach goes back to the real position.
function dropPreview(){preview=null;pieceVoices.hush('aside');taughtFor='';talk('happy','Your move.','');}
function setTeach(on){teachOn=on;save('chess-teach',on);taughtFor='';if(preview)dropPreview();if(!on){arrows=[];if(moves.length)talk('happy','Your move.','Tap the lightbulb whenever you want one move explained.');else greet();}else if(!moves.length&&!aiMode&&!localTable)talk('happy','Teach me is on.','Start a game. On each of your turns I’ll show the best move and explain why it works.');else if(myTurn())talk('thinking','Let me look at this position…','I’ll show you the best move and explain why it works.');applyLook();render();teachTurn();if(on&&!aiMode)waitForEngine();}
globalThis.teachHint=(position,lines)=>{if(hintPosition()===position&&currentView==='play')teach(position,lines,{lastMove:reviewIndex===null?last:snapshots[reviewIndex].last});};
function showArrows(list){arrows=list;arrowKey=hintKey();}
function showLive(){
  if(!liveAllowed()){return;}
  const uci=currentReviewUci();let k=uci.length-1;if(aiMode&&k>=0&&snapshots[k].state.turn!==aiHuman)k--;
  const key=uci.slice(0,k+1).join(' '),row=k>=0&&liveOn?liveJudged.get(key):null;
  if(row&&spokenFor!==key&&!result()){
    spokenFor=key;const [mood,title,text]=judgement(row),slip=['Inaccuracy','Mistake','Blunder','Missed mate'].includes(row.label),actions=[];if(slip&&currentView==='play')topOfPanel();
    if(slip){
      if(row.played.pv[1]&&row.label!=='Inaccuracy')actions.push(['Show why',()=>{jumpToMove(row.k+1);const m=reviewUciMove(row.after,row.played.pv[1]);showArrows([{...m,color:'#ff4d5e'}]);render();}]);
      actions.push(['Better move',()=>{jumpToMove(row.k);teach(row.before,[row.best],{lastMove:snapshots[row.k]?.last});}]);
      actions.push(['Take it back',()=>{if(reviewIndex!==null)jumpToMove(moves.length);$('undo').onclick();}]);
    }
    talk(mood,title,text,{badge:row.label,actions});
  }
  renderEval();teachTurn();
}
function renderEval(){
  const bar=$('evalBar'),position=hintPosition(),count=reviewIndex===null?moves.length:reviewIndex,visible=evalOn&&!net&&!coach&&location.protocol!=='file:'&&(moves.length>0||aiMode);
  bar.hidden=!visible;if(!visible||preview)return;
  bar.classList.toggle('turned',flipped);
  const line=livePre.get(currentReviewUci().slice(0,count).join(' '))?.[0],over=reviewIndex===null&&/^(White|Black) wins/.exec(result()||'')?.[1];
  if(!line&&!over)return;
  const value=over?(over==='White'?1e5:-1e5):reviewScoreValue(line)*(position.turn==='w'?1:-1),mate=over||line.kind==='mate',share=mate?(value>0?100:0):50+46*Math.tanh(value/420);
  bar.firstElementChild.style.height=share+'%';bar.classList.toggle('black-ahead',value<0);
  bar.lastElementChild.textContent=over?'':mate?'M'+Math.abs(line.value):Math.abs(value/100).toFixed(1);
  bar.setAttribute('aria-label','Evaluation: '+(over?over+' has won':reviewScoreText(line,position.turn)));bar.title=bar.getAttribute('aria-label');
}

/* ---------- Board extras: arrows, threats, player strips ---------- */
function arrowSvg(list,turned){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 800 800');svg.setAttribute('class','board-arrows');svg.setAttribute('aria-hidden','true');
  for(const {from,to,color:tint} of list){
    const at=i=>{const n=turned?63-i:i;return [n%8*100+50,Math.floor(n/8)*100+50];},[x1,y1]=at(from),[x2,y2]=at(to),d=Math.hypot(x2-x1,y2-y1),ux=(x2-x1)/d,uy=(y2-y1)/d,ex=x2-ux*42,ey=y2-uy*42;
    const path=document.createElementNS(ns,'path');path.setAttribute('d',`M${x1+ux*28-uy*9} ${y1+uy*28+ux*9}L${ex-uy*9} ${ey+ux*9}L${ex-uy*27} ${ey+ux*27}L${x2} ${y2}L${ex+uy*27} ${ey-ux*27}L${ex+uy*9} ${ey-ux*9}L${x1+ux*28+uy*9} ${y1+uy*28-ux*9}Z`);
    path.setAttribute('fill',tint);path.setAttribute('stroke','#0008');path.setAttribute('stroke-width','3');path.setAttribute('opacity','.9');svg.append(path);
  }
  return svg;
}
let dangerOn=load('chess-threats',false);
$('dangerToggle').onclick=()=>{dangerOn=!dangerOn;save('chess-threats',dangerOn);render();};
// A two-player game can be handed to the computer at any point: it takes the side at the top of the board.
const handOver=make('button','hand-over'),canHandOver=()=>!aiMode&&!net&&!coach&&!preview&&reviewIndex===null&&!result()&&location.protocol!=='file:'&&(moves.length>0||localTable);
function giveToComputer(side){aiMode=true;aiHuman=opponent(side);$('aiColor').value=aiHuman;localTable=false;queues={w:[],b:[]};queueMode='';$('queueMode').value='';selected=null;arrows=[];taughtFor='';savedLength=-1;$('setup').open=false;loadAI();}
handOver.onclick=()=>{if(busy||!canHandOver())return;const side=flipped?'w':'b',who=opponentFor($('aiDifficulty').value).name;giveToComputer(side);talk('happy',who+' plays '+(side==='w'?'White':'Black')+' now.','You only move the '+(side==='w'?'black':'white')+' pieces from here.');spokenFor=currentReviewUci().join(' ');render();};
// Moving a piece before pressing Play starts the game against the chosen opponent, not a two-player game.
const chooseBeforeStart=choose;
choose=function(i,end){if(!moves.length&&!aiMode&&!localTable&&!net&&!coach&&!queueMode&&!busy&&reviewIndex===null&&!preview&&location.protocol!=='file:'&&selected!==null&&legal(state,selected).some(m=>m.to===i)){const from=selected;giveToComputer('b');selected=from;}return chooseBeforeStart(i,end);};
function renderStrips(){
  const position=hintPosition(),names=net?{[net.color]:'You',[opponent(net.color)]:'Opponent'}:coach?{[coach.lesson.side]:'You',[opponent(coach.lesson.side)]:'Coach'}:aiMode?{[aiHuman]:'You',[opponent(aiHuman)]:opponentFor($('aiDifficulty').value).name}:{w:'White',b:'Black'};
  const balance=materialFor(position,'w');
  for(const [id,side] of [['stripTop',flipped?'w':'b'],['stripBottom',flipped?'b':'w']]){
    const strip=$(id),feeling=life.faceMood(side),face=make('span','strip-face pc-'+side+(aiMode&&!net&&!coach&&side!==aiHuman?opponentFor($('aiDifficulty').value).piece:'k')+(feeling?' '+feeling:'')),taken=make('span','taken'),enemy=opponent(side);
    for(const [t,full] of [['q',1],['r',2],['b',2],['n',2],['p',8]]){const left=position.b.filter(p=>p&&p.toLowerCase()===t&&color(p)===enemy).length;for(let i=left;i<full;i++)taken.append(make('span','pc pc-'+enemy+t));}
    face.dataset.face=side;
    const lead=side==='w'?balance:-balance;if(lead>0)taken.append(make('b','','+'+lead));
    for(const child of [...strip.children])if(child!==handOver)child.remove();strip.prepend(face,make('span','',names[side]),taken);
    if(id==='stripTop'){handOver.hidden=!canHandOver();handOver.textContent='Let '+opponentFor($('aiDifficulty').value).name+' play';if(handOver.parentNode!==strip)strip.append(handOver);}strip.classList.toggle('to-move',position.turn===side&&!(reviewIndex===null&&result()));
  }
}

/* ---------- Opening names ---------- */
const openingBook=[['e2e4 e7e5','King’s Pawn Game'],['e2e4 e7e5 g1f3 b8c6 f1b5','Ruy Lopez'],['e2e4 e7e5 g1f3 b8c6 f1c4','Italian Game','italian'],['e2e4 e7e5 g1f3 b8c6 f1c4 g8f6','Two Knights Defense','italian'],['e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 b2b4','Evans Gambit','evans'],['e2e4 e7e5 g1f3 b8c6 d2d4','Scotch Game','scotch'],['e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f1c4','Scotch Gambit','scotch-gambit'],['e2e4 e7e5 g1f3 b8c6 b1c3 g8f6','Four Knights Game'],['e2e4 e7e5 g1f3 g8f6','Petrov’s Defense'],['e2e4 e7e5 g1f3 d7d6','Philidor Defense'],['e2e4 e7e5 b1c3','Vienna Game','vienna'],['e2e4 e7e5 b1c3 g8f6 f2f4','Vienna Gambit','vienna'],['e2e4 e7e5 f2f4','King’s Gambit','kings'],['e2e4 e7e5 f1c4','Bishop’s Opening'],['e2e4 e7e5 d2d4','Center Game'],['e2e4 e7e5 d1h5','Wayward Queen Attack'],
  ['e2e4 c7c5','Sicilian Defense','sicilian'],['e2e4 c7c5 b1c3','Closed Sicilian'],['e2e4 c7c5 c2c3','Alapin Sicilian'],['e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 a7a6','Sicilian Najdorf','sicilian'],['e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 g7g6','Sicilian Dragon'],['e2e4 e7e6','French Defense'],['e2e4 c7c6','Caro-Kann Defense','caro'],['e2e4 d7d5','Scandinavian Defense'],['e2e4 g8f6','Alekhine’s Defense'],['e2e4 d7d6','Pirc Defense'],['e2e4 g7g6','Modern Defense'],
  ['d2d4 d7d5','Queen’s Pawn Game'],['d2d4 d7d5 c2c4','Queen’s Gambit','queens'],['d2d4 d7d5 c2c4 e7e6','Queen’s Gambit Declined','queens'],['d2d4 d7d5 c2c4 d5c4','Queen’s Gambit Accepted'],['d2d4 d7d5 c2c4 c7c6','Slav Defense','slav'],['d2d4 d7d5 c1f4','London System','london'],['d2d4 g8f6 c1f4','London System','london'],['d2d4 d7d5 g1f3 g8f6 c1f4','London System','london'],['d2d4 g8f6 c1g5','Trompowsky Attack'],['d2d4 g8f6 c2c4 e7e6 b1c3 f8b4','Nimzo-Indian Defense'],['d2d4 g8f6 c2c4 e7e6 g1f3 b7b6','Queen’s Indian Defense'],['d2d4 g8f6 c2c4 g7g6','King’s Indian setup'],['d2d4 g8f6 c2c4 g7g6 b1c3 d7d5','Grünfeld Defense'],['d2d4 g8f6 c2c4 c7c5 d4d5 b7b5','Benko Gambit'],['d2d4 f7f5','Dutch Defense'],['c2c4','English Opening'],['g1f3','Réti Opening'],['b2b3','Nimzowitsch-Larsen Attack'],['f2f4','Bird’s Opening']];
function openingOf(uci){const line=uci.slice(0,12).join(' ')+' ';return openingBook.filter(([m])=>line.startsWith(m+' ')).sort((a,b)=>b[0].length-a[0].length)[0];}
let namedOpening=null;
function renderOpeningName(){
  const found=coach||!moves.length?null:openingOf(currentReviewUci());if(found===namedOpening)return;namedOpening=found;
  const box=$('openingName');box.replaceChildren();if(!found)return;box.append(make('span','',found[1]));
  if(found[2])box.append(pressButton('Study it',()=>{showView('learn');$('coachSide').value='';$('coachType').value='';$('coachSide').onchange();$('coachOpening').value=found[2];render();}));
}

/* ---------- Saved game, PGN ---------- */
function setGame(line){ // line: [{from,to,promotion}] already checked for legality
  reviewIndex=null;state=initial();snapshots=[];moves=[];last=null;selected=null;queues={w:[],b:[]};queueMode='';$('queueMode').value='';
  for(const m of line){snapshots.push({state,last});moves.push(moveLabel(state,m,m.promotion));state=apply(state,m,m.promotion);last=m;}
}
function readUci(list){let s=initial();const line=[];for(const u of list){const m=reviewUciMove(s,u);if(!m)return null;line.push(m);s=apply(s,m,m.promotion);}return line;}
function readPgn(text){
  if(/\[\s*FEN\s/i.test(text))throw new Error('This game starts from a custom position. Only games from the normal starting position can be loaded.');
  let body=text.replace(/^\s*\[[^\n]*\]\s*$/gm,' ').replace(/\{[^}]*\}/g,' ').replace(/;[^\n]*/g,' ');while(/\([^()]*\)/.test(body))body=body.replace(/\([^()]*\)/g,' ');
  const tokens=body.replace(/\$\d+/g,' ').replace(/\d+\.(\.\.)?/g,' ').split(/\s+/).filter(t=>t&&!/^(1-0|0-1|1\/2-1\/2|\*|\.+|[?!]+)$/.test(t)),tidy=t=>t.replace(/[+#?!]/g,'').replace(/0/g,'O').replace('=','');
  let s=initial();const line=[];
  for(const token of tokens){
    const wanted=tidy(token);let found=null;
    for(const m of allLegal(s)){const promotes=s.b[m.from].toLowerCase()==='p'&&(m.to<8||m.to>=56);for(const promotion of promotes?['q','r','b','n']:['q'])if(tidy(sanOf(s,m,promotion))===wanted)found={...m,promotion};if(found)break;}
    if(!found)throw new Error('I couldn’t read “'+token.slice(0,12)+'” at move '+(Math.floor(line.length/2)+1)+'. Check that the whole PGN was pasted.');
    line.push(found);s=apply(s,found,found.promotion);
  }
  if(!line.length)throw new Error('Paste a game’s moves first.');
  return line;
}
$('pgnLoad').onclick=()=>{
  if(net){$('pgnMessage').textContent='Leave the two-computer room before loading a game.';return;}if(busy||reviewRunning)return;
  try{const line=readPgn($('pgnText').value);if(coach)coachExit(false);cancelAI();aiMode=false;localTable=true;gameReview=null;reviewSide=$('pgnSide').value;setGame(line);flipped=reviewSide==='b';notice='';$('importBox').open=false;$('pgnMessage').textContent='';render();renderReviewResults();$('reviewProgress').textContent='Loaded '+line.length+' moves. Choose an analysis level and start the review.';}
  catch(e){$('pgnMessage').textContent=e.message;}
};
function pgn(){const end=result()||'',score=/^White wins/.test(end)?'1-0':/^Black wins/.test(end)?'0-1':/^Draw/.test(end)?'1/2-1/2':'*',day=new Date(),date=[day.getFullYear(),day.getMonth()+1,day.getDate()].map(n=>String(n).padStart(2,'0')).join('.');return '[Event "Local Chess"]\n[Date "'+date+'"]\n[Result "'+score+'"]\n\n'+moves.map((_,i)=>(i%2?'':i/2+1+'. ')+sanAt(i)).join(' ')+' '+score;}
$('copyPgn').onclick=async()=>{const text=pgn();try{await navigator.clipboard.writeText(text);notice='PGN copied.';}catch{$('pgnText').value=text;notice='Copying was blocked. The PGN is in Review, under Import a game.';}render();};
let savedLength=-1;
function keepGame(){if(coach||net||busy||savedLength===moves.length&&!result())return;savedLength=moves.length;if(!moves.length||result())save('chess-current',null);else save('chess-current',{uci:currentReviewUci(),ai:aiMode,human:aiHuman,level:$('aiDifficulty').value});}

/* ---------- Results and progress ---------- */
let recorded=false,wasOver=false;
function stats(){return {games:[],reviews:[],solved:[],streak:0,best:0,...load('chess-stats',{})};}
function watchResult(){
  if(!moves.length)recorded=false;
  const end=coach||reviewIndex!==null?null:result();if(!end){if(reviewIndex===null){wasOver=false;pieceVoices.hush('game');}return;}if(wasOver||busy)return;wasOver=true;
  const mine=net?net.color:aiMode?aiHuman:null,winner=/^White wins/.test(end)?'w':/^Black wins/.test(end)?'b':null;
  if(aiMode&&!recorded){recorded=true;const all=stats();all.games.push({level:$('aiDifficulty').value,result:winner?(winner===mine?'win':'loss'):'draw',at:Date.now()});save('chess-stats',all);}
  if(!moves.length&&!state.resigned)return;
  const won=mine&&winner===mine;
  talk(!mine||won||!winner?'happy':'thinking',won?'You won!':!winner?'A draw.':mine?'Tough one.':(winner==='w'?'White':'Black')+' wins.',won?'Well played. Review it to see which moves made the difference.':'Review the game and I’ll show you the moments that decided it.');
  pieceVoices.onEnd(state.b,winner,mine);
  if(state.resigned&&life.alive())life.finale($('board'));
  if((won||!mine&&winner)&&moves.length)confetti();
}
function confetti(){if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;const layer=make('div','confetti');for(let i=0;i<36;i++){const bit=make('i');bit.style.cssText=`left:${Math.random()*100}%;background:${['#ff7a59','#ffd166','#fff3da','#a6d866'][i%4]};animation-delay:${Math.random()*.9}s`;layer.append(bit);}document.body.append(layer);setTimeout(()=>layer.remove(),3600);}

/* ---------- Puzzles ---------- */
const puzzleThemes={all:'All',mate1:'Mate in 1',mate2:'Mate in 2',mate3:'Mate in 3',fork:'Forks',loose:'Loose pieces',combo:'Win material',mine:'Your mistakes'};
let puzzle=null,puzzleTheme='all',puzzleState=null,puzzleStep=0,puzzleDone=false,puzzleMissed=false,puzzlePick=null,puzzleLast=null,puzzleHints=0,puzzleBusy=false,puzzleRun=0,puzzleArrow=[];
const mistakes=()=>load('chess-mistakes',[]),puzzleDeck=theme=>theme==='mine'?mistakes():chessPuzzles.filter(p=>theme==='all'||p.theme===theme);
installBoardAxes('puzzleBoard');
function puzzleSay(title,text){$('puzzleTitle').textContent=title;$('puzzleText').textContent=text;}
function puzzleGoal(){return puzzle.theme==='mine'?'You played '+puzzle.played+' here. Find the stronger move.':{mate1:'Checkmate in one move.',mate2:'Force checkmate in two moves.',mate3:'Force checkmate in three moves.',fork:'Attack two things at once.',loose:'Something is undefended. Win it.',combo:'Find the move that wins material.'}[puzzle.theme];}
function startPuzzle(p){life.clear($('puzzleBoard'));pieceVoices.hush('aside');puzzleRun++;puzzle=p;puzzleState=fromFen(p.fen);puzzleStep=0;puzzleDone=false;puzzleMissed=false;puzzlePick=null;puzzleLast=null;puzzleHints=0;puzzleBusy=false;puzzleArrow=[];puzzleSay('Your move',puzzleGoal());renderPuzzle();}
function nextPuzzle(){
  const deck=puzzleDeck(puzzleTheme),solved=new Set(stats().solved);
  if(!deck.length){puzzleRun++;puzzle=null;puzzleState=initial();puzzleSay('No mistakes saved yet','Review one of your games. Your mistakes and blunders become puzzles here.');renderPuzzle();return;}
  let pool=deck.filter(p=>p.fen!==puzzle?.fen&&!solved.has(p.fen));if(!pool.length)pool=deck.filter(p=>p.fen!==puzzle?.fen);if(!pool.length)pool=deck;
  const easiest=Math.min(...pool.map(p=>p.level||1));pool=pool.filter(p=>(p.level||1)===easiest);startPuzzle(pool[Math.floor(Math.random()*pool.length)]);
}
function renderPuzzle(){
  const grid=$('puzzleBoard'),side=puzzle?fromFen(puzzle.fen).turn:'w',turned=side==='b',targets=puzzlePick===null?[]:legal(puzzleState,puzzlePick);
  clearBoardExtras(grid);
  for(let n=0;n<64;n++){const i=turned?63-n:n,p=puzzleState.b[i],cell=keptSquare(grid,n);cell.className='square'+((Math.floor(i/8)+i%8)%2?' dark':'')+(p?' occupied':'')+(i===puzzlePick?' selected':'')+(puzzleLast&&(i===puzzleLast.from||i===puzzleLast.to)?' last':'')+(targets.some(m=>m.to===i)?' legal':'')+(puzzleHints&&!puzzleDone&&puzzle&&i===uciSquare(puzzle.moves[puzzleStep].slice(0,2))?' hint-from':'')+(p&&/k/i.test(p)&&color(p)===puzzleState.turn&&inCheck(puzzleState,puzzleState.turn)?' check':'');
    cell.dataset.puzzleSquare=i;cell.setAttribute('aria-label',name(i)+(p?' '+(color(p)==='w'?'white ':'black ')+pieceWords[p.toLowerCase()]:' empty'));keptPiece(cell,'piece'+(color(p)==='w'?' white-piece':'')+pieceClass(p),p?glyph[p]:'');}
  if(puzzleArrow.length)grid.append(arrowSvg(puzzleArrow,turned));
  life.revive(grid);updateBoardAxes('puzzleBoard',turned);$('puzzleTurn').textContent=puzzle?(side==='w'?'White':'Black')+' to play':'Your mistakes';
  $('puzzleHint').disabled=$('puzzleSolution').disabled=!puzzle||puzzleDone||puzzleBusy;$('puzzleRetry').disabled=!puzzle;$('puzzleNext').disabled=!puzzle;
  const all=stats(),done=chessPuzzles.filter(p=>all.solved.includes(p.fen)).length;
  $('puzzleScore').replaceChildren(...[[done+'/'+chessPuzzles.length,'solved'],[all.streak,'in a row'],[all.best,'best run']].map(([v,l])=>{const d=make('div');d.append(make('b','',String(v)),make('span','',l));return d;}));
  $('puzzleThemes').replaceChildren(...Object.entries(puzzleThemes).filter(([k])=>k==="mine"||puzzleDeck(k).length>2).map(([k,label])=>{const b=pressButton(label,()=>{puzzleTheme=k;puzzle=null;nextPuzzle();});b.append(make('small','',String(puzzleDeck(k).length)));b.setAttribute('role','radio');b.setAttribute('aria-checked',String(k===puzzleTheme));b.dataset.theme=k;return b;}));
}
function puzzleResult(first){
  const all=stats();if(first&&!all.solved.includes(puzzle.fen))all.solved.push(puzzle.fen);all.streak=first?all.streak+1:0;all.best=Math.max(all.best,all.streak);save('chess-stats',all);
}
const pause=ms=>new Promise(r=>setTimeout(r,matchMedia('(prefers-reduced-motion: reduce)').matches?30:ms));
async function puzzleTry(from,to,dropped=false){
  const m=legal(puzzleState,from).find(m=>m.to===to);puzzlePick=null;if(!m||puzzleDone||puzzleBusy){renderPuzzle();return;}
  const pawnEnd=puzzleState.b[from].toLowerCase()==='p'&&(to<8||to>=56),expected=puzzle.moves[puzzleStep],base=name(from)+name(to),promotion=pawnEnd?(expected.slice(0,4)===base?expected[4]:'q'):'q',facts=moveFacts(puzzleState,m,promotion);
  const right=base===expected.slice(0,4)||puzzle.accept?.some(u=>u.slice(0,4)===base)&&puzzleStep===0||facts.mate;
  if(!right){if(!puzzleMissed){puzzleMissed=true;puzzleResult(false);}puzzleSay('Not that one',sanOf(puzzleState,m,promotion)+' is legal, but there is something stronger. '+(puzzle.theme.startsWith('mate')?'Look at every check first.':'Look at checks, then captures.'));renderPuzzle();return;}
  const run=puzzleRun,before=puzzleState,text=describeMove(before,m,promotion),san=sanOf(before,m,promotion);puzzleState=apply(before,m,promotion);puzzleLast=m;puzzleStep++;puzzleArrow=[];puzzleHints=0;
  const show=()=>life.puzzleMove(m,before,dropped).then(()=>{if(run===puzzleRun)chessSounds?.playMove(before,m,promotion);});
  if(facts.mate||base!==expected.slice(0,4)||puzzleStep>=puzzle.moves.length){puzzleDone=true;if(!puzzleMissed)puzzleResult(true);puzzleSay(puzzleMissed?'Got there':'Solved!',san+'. '+text);renderPuzzle();await show();if(run===puzzleRun){life.cheer($('puzzleBoard'),before.turn);if(!facts.mate)pieceVoices.onSolved(puzzleState.b,before.turn);}return;}
  puzzleBusy=true;puzzleSay('Good. Keep going',san+'. '+text);renderPuzzle();await show();await pause(420);if(run!==puzzleRun)return;
  const reply=reviewUciMove(puzzleState,puzzle.moves[puzzleStep]),was=puzzleState;puzzleState=apply(was,reply,reply.promotion);puzzleLast=reply;puzzleStep++;renderPuzzle();await life.puzzleMove(reply,was);if(run!==puzzleRun)return;puzzleBusy=false;chessSounds?.playMove(was,reply);renderPuzzle();
}
$('puzzleHint').onclick=()=>{if(!puzzle||puzzleDone)return;const u=puzzle.moves[puzzleStep],from=uciSquare(u.slice(0,2));puzzleHints++;if(!puzzleMissed){puzzleMissed=true;}puzzleSay('A nudge',puzzleHints===1?'Look at what your '+wordAt(puzzleState,from)+' on '+name(from)+' can do.':'It goes to '+u.slice(2,4)+'.');renderPuzzle();};
$('puzzleSolution').onclick=()=>{if(!puzzle||puzzleDone)return;if(!puzzleMissed||puzzleHints){puzzleResult(false);}puzzleMissed=true;const m=reviewUciMove(puzzleState,puzzle.moves[puzzleStep]);puzzleArrow=[{...m,color:'#7ed957'}];puzzleSay('It was '+sanOf(puzzleState,m,m.promotion),describeMove(puzzleState,m,m.promotion)+' Play it on the board to see what follows.');renderPuzzle();};
$('puzzleRetry').onclick=()=>{if(!puzzle)return;const missed=puzzleMissed||puzzleDone;startPuzzle(puzzle);puzzleMissed=missed;};$('puzzleNext').onclick=nextPuzzle;
{ // click to move, or drag
  const grid=$('puzzleBoard');let hold=null;const at=e=>{const cell=document.elementFromPoint(e.clientX,e.clientY)?.closest?.('[data-puzzle-square]');return cell?Number(cell.dataset.puzzleSquare):null;};
  const act=i=>{if(!puzzle||puzzleDone||puzzleBusy)return;if(puzzlePick!==null&&color(puzzleState.b[i])!==puzzleState.turn)puzzleTry(puzzlePick,i);else{puzzlePick=color(puzzleState.b[i])===puzzleState.turn&&puzzlePick!==i?i:null;renderPuzzle();}};
  grid.addEventListener('pointerdown',e=>{if(e.isPrimary===false)return;drop({type:'stale'});const i=at(e);if(e.button||i===null||!puzzle||puzzleDone||puzzleBusy||color(puzzleState.b[i])!==puzzleState.turn)return;hold={i,x:e.clientX,y:e.clientY,ghost:null,pointer:e.pointerId};});
  addEventListener('pointermove',e=>{if(!hold||e.pointerId!==hold.pointer)return;if(!hold.ghost&&Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>6){puzzlePick=hold.i;renderPuzzle();const cell=grid.querySelector('[data-puzzle-square="'+hold.i+'"]'),box=cell.getBoundingClientRect(),piece=cell.firstElementChild;hold.ghost=piece.cloneNode(true);hold.ghost.className='moving-piece dragging-piece'+pieceClass(puzzleState.b[hold.i]);hold.size=box.width;Object.assign(hold.ghost.style,{width:box.width+'px',height:box.height+'px',fontSize:getComputedStyle(cell).fontSize});piece.style.visibility='hidden';document.body.append(hold.ghost);}
    if(hold.ghost){hold.ghost.style.left=e.clientX-hold.size/2+'px';hold.ghost.style.top=e.clientY-hold.size/2+'px';}});
  let dragged=false;
  const drop=e=>{if(!hold||e.pointerId!==undefined&&e.pointerId!==hold.pointer)return;const was=hold;hold=null;if(!was.ghost)return;was.ghost.remove();dragged=true;setTimeout(()=>dragged=false,0);const i=e.type==='pointerup'?at(e):e.type==='touchend'?at(e.changedTouches[0]):null;if(i!==null&&i!==was.i)puzzleTry(was.i,i,true);else{puzzlePick=null;renderPuzzle();}};
  addEventListener('pointerup',drop);addEventListener('pointercancel',drop);addEventListener('touchend',e=>{if(!e.touches.length)drop(e);});for(const type of ['touchcancel','blur','pagehide'])addEventListener(type,drop);document.addEventListener('visibilitychange',()=>{if(document.hidden)drop({type:'hidden'});});
  grid.addEventListener('click',e=>{const cell=e.target.closest('[data-puzzle-square]');if(cell&&!dragged)act(Number(cell.dataset.puzzleSquare));});
}

/* ---------- Review: saved accuracy and mistakes ---------- */
let reviewSide=null;
const mistakeRows=()=>(gameReview?.rows||[]).filter(r=>['Mistake','Blunder','Missed mate'].includes(r.label)&&(!gameReview.side||r.before.turn===gameReview.side));
function rememberReview(){
  if(!gameReview?.done||gameReview.remembered)return;gameReview.remembered=true;
  const deck=mistakes();
  for(const row of mistakeRows()){const shown=fen(row.before);if(deck.some(p=>p.fen===shown))continue;const near=row.alternative&&reviewScoreValue(row.best)-reviewScoreValue(row.alternative)<=30?[row.alternative.pv[0]]:[];const m=reviewUciMove(row.before,row.actual);deck.push({fen:shown,moves:[row.best.pv[0]],accept:near,theme:'mine',level:1,played:sanOf(row.before,m,m.promotion)});}
  save('chess-mistakes',deck.slice(-60));
  if(gameReview.side){const all=stats(),accuracy=experienceAccuracy(gameReview.rows.filter(r=>r.before.turn===gameReview.side));if(accuracy!==null){all.reviews.push({accuracy,at:Date.now()});all.reviews=all.reviews.slice(-30);save('chess-stats',all);}}
}
const appReviewResults=renderReviewResults;renderReviewResults=function(){
  if(gameReview&&gameReview.side===undefined)gameReview.side=net?net.color:aiMode?aiHuman:reviewSide;
  appReviewResults();const rows=gameReview?.rows.length||0;document.querySelector('.game-review').classList.toggle('has-rows',!!rows);
  if(rows)document.body.dataset.reviewed='on';else delete document.body.dataset.reviewed;
  rememberReview();const count=mistakeRows().length;$('reviewPractice').hidden=!gameReview?.done||!count;$('reviewPractice').textContent='Practise '+(count===1?'this mistake':'these '+count+' mistakes');
};
$('reviewPractice').onclick=()=>{puzzleTheme='mine';puzzle=null;showView('puzzles');};

/* ---------- Progress page ---------- */
function renderProgress(){
  const all=stats(),lessons=openingLessons.filter(o=>coachCompleted(o.id)).length,solved=chessPuzzles.filter(p=>all.solved.includes(p.fen)).length,wins=all.games.filter(g=>g.result==='win'),beaten=new Set(wins.map(g=>g.level)),open=mistakes().filter(p=>!all.solved.includes(p.fen)).length,rival=opponents.find(o=>!beaten.has(o.level));
  const step=open?['Fix your own mistakes','You have '+open+(open===1?' position':' positions')+' from your games where a better move was waiting.','Practise them',()=>{puzzleTheme='mine';puzzle=null;showView('puzzles');}]:!lessons?['Learn one opening','The Italian Game teaches development and king safety in ten moves.','Open the lesson',()=>showView('learn')]:solved<10?['Sharpen your eye','Solve ten puzzles to start spotting checkmates and loose pieces faster.','Solve puzzles',()=>showView('puzzles')]:rival?['Take on '+rival.name,rival.about,'Play '+rival.name,()=>{$('aiDifficulty').value=rival.level;showOpponent();showView('play');$('setup').open=true;}]:['You’ve beaten everyone','Review your wins against Otto and look for the moves you nearly missed.','Open review',()=>showView('review')];
  const page=$('progressPage'),hero=make('div','next-step'),copy=make('div'),face=document.querySelector('.coach-talk .face').cloneNode(true),wrap=make('span');wrap.dataset.mood='happy';wrap.append(face);wrap.style.flex='none';copy.append(make('h2','',step[0]),make('p','',step[1]));hero.append(wrap,copy,pressButton(step[2],step[3]));
  const figures=make('div','figures');for(const [v,l] of [[wins.length,'wins against the engine'],[solved+'/'+chessPuzzles.length,'puzzles solved'],[lessons+'/'+openingLessons.length,'openings drilled'],[all.best,'best puzzle run']]){const d=make('div');d.append(make('b','',String(v)),make('span','',l));figures.append(d);}
  const cols=make('div','progress-cols'),left=make('div'),ladder=make('div','ladder');left.append(make('h3','','Opponents'),ladder);
  for(const o of opponents){const games=all.games.filter(g=>g.level===o.level),n=r=>games.filter(g=>g.result===r).length,line=make('div',beaten.has(o.level)?'won':'');line.append(make('span','pc pc-w'+o.piece),make('strong','',o.name),make('span','',games.length?n('win')+' won · '+n('draw')+' drawn · '+n('loss')+' lost':'Not played yet'));ladder.append(line);}
  const right=make('div');right.append(make('h3','','Accuracy in reviewed games'));
  if(!all.reviews.length)right.append(make('p','fine','Review a game against the engine, or import one, and its accuracy appears here.'));
  for(const r of all.reviews.slice(-8).reverse()){const line=make('div','acc-row'),bar=make('span'),fill=make('i');fill.style.width=r.accuracy+'%';bar.append(fill);line.append(make('span','',new Date(r.at).toLocaleDateString(undefined,{month:'short',day:'numeric'})),bar,make('b','',Math.round(r.accuracy)+'%'));line.firstChild.style.background='none';right.append(line);}
  cols.append(left,right);page.replaceChildren(hero,figures,cols);
}

/* ---------- Settings ---------- */
const boardThemes={walnut:'Walnut',marble:'Marble',glass:'Glass',steel:'Steel',mat:'Club mat',neon:'Neon',lagoon:['#f4ead3','#3f8f94','Lagoon'],berry:['#fce8e4','#c2587c','Berry'],slate:['#e2e8ef','#6c85a2','Slate'],meadow:['#f1f0d2','#6f9a4e','Meadow']};
const soundPacks={match:'Match board',wood:'Wood',marble:'Marble',glass:'Glass',steel:'Steel',mat:'Soft mat','8bit':'8-bit',laser:'Laser',bubble:'Bubble'};
const lifeAbout={calm:'Pieces slide quietly.',lively:'Pieces hop, look around, react and knock each other off the board.',arcade:'Lively, plus points, sparks and shouts on any board.'};
const voiceAbout={off:'The pieces keep quiet. The board still makes its sounds.',big:'They gasp at checks, sing out a promotion, and cheer or groan when a game ends.',all:'They speak up on every move and capture too.'};
function applyLook(){const theme=load('chess-board','lagoon'),pieces=load('chess-pieces','carved');document.body.dataset.board=theme;document.body.dataset.pieces=pieces;pickRadio($('boardThemes'),b=>b.dataset.theme===theme);pickRadio($('pieceStyle'),b=>b.dataset.pieces===pieces);pickRadio($('soundPacks'),b=>b.dataset.pack===chessSounds.choice);pickRadio($('lifeLevel'),b=>b.dataset.life===life.level);pickRadio($('voiceLevel'),b=>b.dataset.voice===pieceVoices.level);$('voiceAbout').textContent=voiceAbout[pieceVoices.level];$('lifeAbout').textContent=life.still&&life.level!=='calm'?'Your device’s Reduce Motion setting is on, so animation stays off here.':lifeAbout[life.level];$('liveToggle').setAttribute('aria-pressed',String(liveOn));for(const id of ['teachToggle','teachSetting','teachSetup'])$(id).setAttribute('aria-pressed',String(teachOn));$('evalToggle').setAttribute('aria-pressed',String(evalOn));}
for(const [id,look] of Object.entries(boardThemes)){
  const flat=Array.isArray(look),b=make('button'),swatch=make('i');b.dataset.theme=id;b.setAttribute('role','radio');
  if(flat){swatch.style.setProperty('--l',look[0]);swatch.style.setProperty('--d',look[1]);}else swatch.style.backgroundImage='url(boards/'+id+'.webp)',swatch.className='material';
  b.append(swatch,make('span','',flat?look[2]:look));b.onclick=()=>{save('chess-board',id);applyLook();if(chessSounds.choice==='match')chessSounds.preview();};$('boardThemes').append(b);
}
for(const [id,label] of Object.entries(soundPacks)){const b=make('button','',label);b.dataset.pack=id;b.setAttribute('role','radio');b.onclick=()=>{chessSounds.choose(id);applyLook();};$('soundPacks').append(b);}

/* ---------- Arcade effects: shown at the Arcade level, and with the 8-bit, Laser and Bubble sounds unless calm ---------- */
globalThis.arcadeEffect=(f,pack)=>{
  if(!life.alive()||!pack&&life.level!=='arcade')return;pack=pack||{neon:'laser',glass:'bubble'}[document.body.dataset.board]||'8bit';
  const cell=[...document.querySelectorAll('#board [data-square="'+f.to+'"],#puzzleBoard [data-puzzle-square="'+f.to+'"]')].find(x=>x.offsetParent),grid=cell?.parentElement;if(!cell)return;
  const box=cell.getBoundingClientRect(),layer=make('div','arcade '+{'8bit':'pixels',laser:'zaps',bubble:'pops'}[pack]);layer.setAttribute('aria-hidden','true');layer.style.cssText=`left:${box.left+box.width/2}px;top:${box.top+box.height/2}px;--cell:${box.width}px`;
  const colours=pack==='bubble'?['#8be9ff','#ffb3e6','#d9ff9e']:pack==='laser'?['#ff3df0','#46f0ff','#fff36b']:['#ff7a59','#ffd166','#7ed957','#46f0ff'],count=f.taken?10+f.value*2:f.promoted||f.mate?26:4;
  for(let i=0;i<count;i++){const bit=make('i'),turn=(i+Math.random()*.7)/count*Math.PI*2,far=(f.taken||f.promoted||f.mate?.9+Math.random()*1.3:.55)*box.width;bit.style.cssText=`--x:${Math.cos(turn)*far}px;--y:${Math.sin(turn)*far}px;--turn:${turn}rad;--c:${colours[i%colours.length]};animation-delay:${Math.random()*60}ms`;layer.append(bit);}
  const words=f.mate?'K.O.!':f.promoted?'Level up!':f.taken?'+'+f.value:f.check?'Check!':'';if(words)layer.append(make('b','',words));
  document.body.append(layer);setTimeout(()=>layer.remove(),1100);
  if(f.mate||f.check||f.value>=5)grid.animate([0,-5,5,-3,3,0].map(x=>({transform:`translateX(${x}px)`})),{duration:260});
};
for(const b of $('lifeLevel').children)b.onclick=()=>{life.choose(b.dataset.life);applyLook();render();if(puzzleState)renderPuzzle();};
for(const b of $('voiceLevel').children)b.onclick=()=>{pieceVoices.choose(b.dataset.voice);applyLook();};
for(const b of $('pieceStyle').children)b.onclick=()=>{save('chess-pieces',b.dataset.pieces);applyLook();};
for(const id of ['teachToggle','teachSetting','teachSetup'])$(id).onclick=()=>setTeach(!teachOn);
$('liveToggle').onclick=()=>{liveOn=!liveOn;save('chess-live-coach',liveOn);applyLook();spokenFor='';if(!liveOn||!moves.length)greet();render();};
$('evalToggle').onclick=()=>{evalOn=!evalOn;save('chess-eval-bar',evalOn);applyLook();render();};
$('openSettings').onclick=()=>$('settingsDialog').showModal();$('closeSettings').onclick=()=>$('settingsDialog').close();
$('settingsDialog').onclick=e=>{if(e.target===$('settingsDialog'))$('settingsDialog').close();};
document.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.target.isContentEditable||['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName)||document.querySelector('dialog[open]'))return;
  const n=Number(e.key);if(n>=1&&n<=views.length){showView(views[n-1]);return;}
  const target={h:currentView==='puzzles'?'puzzleHint':'gameHintAsk',e:'teachToggle',t:'dangerToggle',u:'undo',f:'flip'}[e.key.toLowerCase()];
  if(target&&!$(target).disabled&&$(target).offsetParent)$(target).click();
});

/* ---------- Installed app: install prompt, offline copy, updates ---------- */
// Some iPhones report a home-screen app as shorter than the screen, by the height of the status bar, leaving a gap below.
function fitScreen(){
  const short=screen.height-innerHeight,under=parseFloat(getComputedStyle(document.querySelector('.app')).paddingTop)>0;
  if(navigator.standalone===true&&under&&innerWidth===screen.width&&short>0&&short<=80)document.documentElement.style.setProperty('--app-height',screen.height+'px');else document.documentElement.style.removeProperty('--app-height');
}
for(const type of ['resize','orientationchange','pageshow'])addEventListener(type,fitScreen);fitScreen();
let installPrompt=null;
const appleTouch=/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;
function showInstall(){
  const can=!!installPrompt||appleTouch&&location.protocol==='https:';$('installCard').hidden=installed()||!can||load('chess-install-later',false);
  $('installApp').hidden=!installPrompt;$('installText').textContent=installPrompt?'Install Chess Coach for full screen and offline play.':'To install: tap Share in Safari (it may be under •••), then Add to Home Screen.';
}
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;showInstall();});
addEventListener('appinstalled',()=>{installPrompt=null;showInstall();});
$('installApp').onclick=async()=>{const prompt=installPrompt;installPrompt=null;await prompt?.prompt();showInstall();};
$('installLater').onclick=()=>{save('chess-install-later',true);showInstall();};
// Updates. The page compares its own version with the one online, so it can say so even when a download was cut short.
const appVersion='__VERSION__',offlineCopy='serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname.endsWith('.localhost')); // Other local addresses always send fresh files.
let newest=appVersion,updating=false,checked=0,updateNote='';
function showUpdate(){
  const old=newest!==appVersion;$('updateReady').hidden=!old;$('updateReady').textContent=updating?'Updating… keep this open.':updateNote||'A new version is ready. Tap to update.';$('updateReady').disabled=$('updateCheck').disabled=updating;
  $('updateCheck').textContent=updating?'Updating…':old?'Update now':'Check for updates';
}
async function checkUpdate(asked=false){
  if(updating||location.protocol==='file:'||!asked&&Date.now()-checked<20000)return;checked=Date.now();if(asked)$('updateText').textContent='Checking…';
  try{const reply=await fetch('sw.js',{cache:'no-store'}),found=reply.ok&&(await reply.text()).match(/version='([0-9a-f]{12})'/)?.[1];if(!found)throw new Error('No version found');newest=found;
    $('updateText').textContent=newest===appVersion?'You have the latest version.':'A newer version is ready.';if(newest!==appVersion&&offlineCopy)navigator.serviceWorker.getRegistration().then(r=>r?.update()).catch(()=>{});
  }catch{if(asked)$('updateText').textContent='Couldn’t check. Are you online?';}
  showUpdate();
}
// The new version has taken over once this page's own copy has been cleared away.
const replaced=async()=>!await caches.has('chess-coach-'+appVersion);
async function updateNow(){
  if(updating)return;updating=true;updateNote='';showUpdate();
  try{
    if(offlineCopy&&navigator.serviceWorker.controller){const kept=await navigator.serviceWorker.getRegistration(),end=Date.now()+90000;
      while(!await replaced()){if(!kept.installing&&!kept.waiting)await kept.update();if(Date.now()>end)throw new Error('Too slow');await new Promise(r=>setTimeout(r,700));}}
    location.reload();
  }catch{updating=false;updateNote='The update didn’t finish. Tap to try again.';$('updateText').textContent='The update didn’t finish. Check your connection and try again.';showUpdate();}
}
$('updateReady').onclick=updateNow;$('updateCheck').onclick=()=>newest===appVersion?checkUpdate(true):updateNow();
if(offlineCopy)navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).catch(()=>{});
for(const type of ['focus','pageshow','online'])addEventListener(type,()=>checkUpdate());document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkUpdate();});setInterval(()=>{if(!document.hidden)checkUpdate();},600000);setTimeout(()=>checkUpdate(),2500);
showInstall();

/* ---------- Tie it to the render chain ---------- */
let greetedFor='';
const appRender=render;render=function(){
  if(preview&&(preview.base!==state||preview.index!==reviewIndex||currentView!=='play'||coach||net))dropPreview();
  if(reviewIndex!==null)taughtFor='';
  appRender();$('teachToggle').disabled=!!net||!!coach||location.protocol==='file:';
  const inGame=moves.length>0||aiMode||!!net||localTable;document.body.classList.toggle('in-game',inGame&&!coach);
  if(coach)document.body.dataset.lesson='on';else delete document.body.dataset.lesson;
  $('setupSummary').textContent=inGame?'Start a new game':'Choose your opponent';
  $('dangerToggle').setAttribute('aria-pressed',String(dangerOn));$('copyPgn').disabled=!moves.length;$('restart').textContent=result()?'Play again':'Restart';$('aiStatus').hidden=$('aiStatus').textContent==='Two-player mode';
  for(const b of document.querySelectorAll('#coachCatalog .lesson-card'))b.dataset.lesson===$('coachOpening').value?b.setAttribute('aria-current','true'):b.removeAttribute('aria-current');
  $('gameTop').hidden=!inGame||!!coach;$('resign').hidden=!!result();$('newGame').classList.toggle('primary',!!result());$('newGame').disabled=!!net&&$('restart').disabled;
  renderStrips();renderOpeningName();renderEval();
  if(dangerOn&&!queueMode){const position=hintPosition();for(const i of loosePieces(position,net?net.color:aiMode?aiHuman:position.turn))document.querySelector('#board [data-square="'+i+'"]').classList.add('danger');}
  if(arrows.length&&arrowKey===hintKey())$('board').append(arrowSvg(arrows,flipped));else arrows=[];
  const mood=[aiMode,moves.length?1:0,$('aiDifficulty').value].join();if(!moves.length&&!result()&&greetedFor!==mood){greet();spokenFor='';}greetedFor=mood;
  life.revive($('board'));watchResult();keepGame();engineArrived();if(!busy){livePump();teachTurn();}
};
applyLook();greet();
// GitHub Pages only serves files, so rooms (which need server.cjs) are hidden there.
if(location.hostname.endsWith('.github.io'))$('networkBox').hidden=true;
const query=new URLSearchParams(location.search);
if(query.has('room'))$('networkBox').open=true;
else if(query.get('ai')==='1')$('setup').open=false;
else{const kept=load('chess-current',null),line=kept&&readUci(kept.uci||[]);if(line?.length){aiHuman=kept.human;aiMode=!!kept.ai&&location.protocol!=='file:';$('aiDifficulty').value=opponentFor(kept.level).level;showOpponent();setGame(line);flipped=aiMode&&aiHuman==='b';localTable=!aiMode;$('setup').open=false;notice='';talk('happy','Welcome back.',aiMode?'Your game is right where you left it.':'This is a two-player game, so you move both sides. On your own? Tap “Let '+opponentFor(kept.level).name+' play” above the board.');spokenFor=currentReviewUci().join(' ');greetedFor=[aiMode,1,$('aiDifficulty').value].join();if(aiMode)loadAI();}}
renderReviewResults();render();
