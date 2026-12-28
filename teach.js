'use strict';
// Teach me: turns the engine's best move into short reasons a beginner can follow.
// Every reason is checked on the board (what can be taken, what is threatened, what changed) or read off the engine's line.

/* ---------- What can be won ---------- */
const sameBoardOtherTurn=(s,side)=>({...s,turn:side,ep:null});
// Points gained by a capture (or promotion) after the best run of recaptures on that square.
function captureGain(s,m){const promotes=s.b[m.from].toLowerCase()==='p'&&(m.to<8||m.to>=56);return (m.ep?1:worthAt(s,m.to))+(promotes?pieceWorth[m.promotion||'q']-1:0)-takeBackGain(apply(s,m,m.promotion||'q'),m.to);}
function takeBackGain(s,square){const takes=attackers(s,square,s.turn).flatMap(i=>legal(s,i).filter(m=>m.to===square)).sort((a,b)=>worthAt(s,a.from)-worthAt(s,b.from));return takes.length?Math.max(0,captureGain(s,takes[0])):0;}
// Everything the side to move could do right away: checkmate, or win material on a square.
function threatsFor(s){
  let mate=null;const wins=new Map();
  for(const m of allLegal(s)){
    const after=apply(s,m);if(!mate&&inCheck(after,after.turn)&&!allLegal(after).length)mate={m,mate:true};
    if(s.b[m.to]||m.ep){const target=m.ep?m.to+(s.turn==='w'?8:-8):m.to,gain=captureGain(s,m);if(gain>0&&gain>(wins.get(target)?.gain||0))wins.set(target,{m,target,gain});}
  }
  return [...(mate?[mate]:[]),...[...wins.values()].sort((a,b)=>b.gain-a.gain)];
}

// Material change along the engine's line. A line that stops halfway through a trade is finished off first.
function lineGain(position,pv,side,plies){
  let s=position,m=null,taken=false;for(const uci of pv.slice(0,plies)){const next=reviewUciMove(s,uci);if(!next)break;m=next;taken=!!(s.b[m.to]||m.ep);s=apply(s,m,m.promotion);}
  const open=m&&taken?takeBackGain(s,m.to):0;return materialFor(s,side)-materialFor(position,side)+(s.turn===side?open:-open);
}

const matesNow=s=>allLegal(s).some(m=>{const a=apply(s,m);return inCheck(a,a.turn)&&!allLegal(a).length;});
// Checkmate in two using checks only, so it stays quick.
const matesInTwo=s=>allLegal(s).some(m=>{const a=apply(s,m);if(!inCheck(a,a.turn))return false;const answers=allLegal(a);return answers.length>0&&answers.every(x=>matesNow(apply(a,x)));});

/* ---------- Words ---------- */
function moveWords(s,m,promotion='q'){
  if(m.castle)return m.castle===1?'castle kingside':'castle queenside';
  const taken=m.ep?'pawn':s.b[m.to]&&wordAt(s,m.to),promotes=s.b[m.from].toLowerCase()==='p'&&(m.to<8||m.to>=56);
  return wordAt(s,m.from)+(taken?' takes the '+taken+' on ':' to ')+name(m.to)+(promotes?', making a '+pieceWords[promotion]:'');
}
function moveOrder(s,m,promotion='q'){
  if(m.castle)return m.castle===1?'Castle kingside.':'Castle queenside.';
  const taken=m.ep?'pawn':s.b[m.to]&&wordAt(s,m.to),piece=wordAt(s,m.from),promotes=piece==='pawn'&&(m.to<8||m.to>=56);
  return (taken?'Take the '+taken+' on '+name(m.to)+' with your '+piece:'Move your '+piece+' to '+name(m.to))+(promotes?' and make a '+pieceWords[promotion]:'')+'.';
}
const aPiece=word=>'a '+word,pointWords=n=>n+(n===1?' point':' points');
const teachRules={'Looks risky':'A piece left hanging can be a trap. Ask what happens after it’s taken.',
  Checkmate:'Before every move, look at all your checks first.',Check:'A check limits their choices, so look at checks before anything else.','Free piece':'Always ask: is anything undefended?','Free pawn':'Small gains count. One extra pawn can win an endgame.','Takes material':'After you win something, expect them to try to win it back.','On the way':'A move can be good because of where the piece goes next.','Guards a square':'Pawns are great at telling enemy pieces where they can’t go.',Teamwork:'Pieces that protect each other are hard to attack.','Good trade':'Give up less than you get: pawn 1, knight and bishop 3, rook 5, queen 9.','Even trade':'Trade when it helps you: when you’re ahead, or to remove their best piece.','Double attack':'One move that attacks two things is the most common way to win material.',
  'Stops a threat':'Before you move, ask what they want to do next.',Safety:'Before you move, check which of your pieces can be taken.','New threat':'A move that threatens something keeps them busy.','Wins material':'Look two or three moves ahead when pieces are in contact.','A gift with a catch':'Giving up a piece is fine when you can see what you get for it.','King safety':'Castle early, usually in the first ten moves.',Development:'Get your knights and bishops out before moving the same piece twice.',
  'Opens lines':'Pawn moves should help your other pieces get out.',Center:'Pieces in the middle reach more squares.','Open file':'Rooks belong on files with no pawns in the way.','Passed pawn':'A pawn with no enemy pawns in its way must be watched all game.','More active':'Find your laziest piece and give it a better job.','Active king':'Once the queens are gone, the king becomes a strong piece.','Damage control':'When you’re in trouble, pick the move that loses the least.','Out of check':'You have three ways out of check: move, block or capture.','Small improvement':'When nothing is happening, improve one piece.'
};

/* ---------- Reasons ---------- */
function explainBest(before,lines){
  const best=lines[0],m=reviewUciMove(before,best?.pv[0]);if(!m)return null;
  const side=before.turn,enemy=opponent(side),f=moveFacts(before,m,m.promotion),after=f.after,piece=wordAt(before,m.from),there=wordAt(after,m.to),start=side==='w'?7:0,checked=inCheck(before,side),reasons=[],warnings=[];
  const add=(kind,weight,text)=>{if(!reasons.some(r=>r.kind===kind))reasons.push({kind,weight,text});};
  const theirs=checked?[]:threatsFor(sameBoardOtherTurn(before,enemy)),theirsNow=f.mate?[]:threatsFor(after),mine=threatsFor(before),mineNow=f.check?[]:threatsFor(sameBoardOtherTurn(after,side));
  const swing=lineGain(before,best.pv,side,10),score=reviewScoreValue(best),winningMate=best.kind==='mate'&&best.value>0,onlyMove=allLegal(before).length===1,gain=f.captured?captureGain(before,m):0,hangs=theirsNow.find(t=>!t.mate&&t.target===m.to&&t.gain>=2),stays=f.captured?f.free:!theirsNow.some(t=>t.target===m.to);

  if(f.mate)add('Checkmate',200,'Their king is attacked and has nowhere to go. You win.');
  else if(winningMate)add('Checkmate',190,'This starts a forced checkmate in '+best.value+' moves. Whatever they answer, the king gets caught.');
  if(onlyMove)add('Out of check',170,checked?'You’re in check and this is your only legal move.':'This is your only legal move.');
  else if(checked)add('Out of check',120,'You’re in check, so that comes first. '+(piece==='king'?'Your king steps away':f.captured?'This takes the piece giving check':'This blocks the check')+'.');

  const theirMoves=checked?[]:allLegal(sameBoardOtherTurn(before,enemy));
  // Taking things
  const given=f.captured?gain<0:!!hangs;
  if(!f.mate&&given)add('A gift with a catch',150,(f.captured?'You give up your '+piece+' for a '+pieceWords[f.captured]+' on purpose. ':'You let them take your '+there+' on purpose. ')+(winningMate?'It doesn’t save them: the best line still ends in checkmate.':swing>0?'Play it out and you end up '+pointWords(swing)+' ahead.':score<=-150?'You’re behind, and this is still the best try.':'Stockfish checked their replies and this still came out best.'));
  else if(f.captured&&!f.mate){
    const taken=pieceWords[f.captured],worth=pieceWorth[f.captured],own=worthAt(before,m.from);
    if(f.free&&swing<worth&&!winningMate)add('Takes material',taken==='pawn'?74:115,'You take a '+taken+' and nothing can take back on '+name(m.to)+'. Expect them to hit back somewhere else.');
    else if(f.free)add(taken==='pawn'?'Free pawn':'Free piece',taken==='pawn'?100:140,'Their '+taken+(taken==='pawn'?' is':' (worth '+worth+') is')+' yours for nothing. Nothing can take back on '+name(m.to)+'.');
    else if(gain>0)add('Good trade',130,'You win '+aPiece(taken)+' (worth '+worth+'). '+(own<worth?'If they take back, you only lose '+aPiece(piece)+' (worth '+own+').':'If they take back, you take again and still come out ahead.'));
    else if(gain===0&&piece!=='king')add('Even trade',78,(own===worth?'You swap your '+piece+' for their '+taken+'.':'After all the captures on '+name(m.to)+', it comes out even.')+(materialFor(before,side)>=2?' You’re ahead, and fewer pieces makes that lead easier to win with.':''));
  }
  if(f.promotes&&!hangs)add('Passed pawn',145,'Your pawn becomes a '+pieceWords[m.promotion]+'.');
  if(f.fork.length&&!f.mate)add('Double attack',148,'Your '+there+' attacks the '+joinWords(f.fork.map(i=>wordAt(after,i)))+' at the same time. '+(swing>=2?'They can’t comfortably save both.':'That gives them two things to deal with.'));
  if(f.check&&!f.mate)add('Check',60,'It attacks the king, so they have to answer that before doing anything else.');
  if(swing>=2&&!f.mate&&!winningMate&&!given&&!f.free&&gain<=0)add('Wins material',138,'It isn’t obvious yet, but a few moves later you come out '+pointWords(swing)+' ahead.');

  // The question every beginner asks: “but doesn’t that leave something to be taken?”
  const bait=f.mate||score<=-50?null:theirsNow.find(t=>!t.mate&&t.gain>=3&&t.target!==m.to);
  if(bait){const lost=apply(after,bait.m),mates=matesNow(lost)?1:matesInTwo(lost)?2:0;add('Looks risky',mates?155:108,'If their '+wordAt(after,bait.m.from)+' takes your '+wordAt(after,bait.target)+' on '+name(bait.target)+', '+(mates===1?'you have checkmate on the next move.':mates?'you have checkmate in two moves.':score>=100?'you still stand better. Stockfish checked it.':'you’re still fine. Stockfish checked it.'));}

  // What they wanted to do, and whether this stops it
  const remains=t=>t.mate?theirsNow.some(x=>x.mate):theirsNow.some(x=>x.target===t.target&&x.gain>=t.gain),stopped=theirs.find(t=>!remains(t)&&(t.mate||t.target===m.from||before.b[t.target]===after.b[t.target]));
  if(f.mate){}
  else if(stopped?.mate)add('Stops a threat',160,'They were threatening checkmate with '+moveWords(sameBoardOtherTurn(before,enemy),stopped.m)+'. This stops it.');
  else if(stopped){
    const target=wordAt(before,stopped.target),big=stopped.gain>=2;
    if(stopped.target===m.from){if(stays)add('Safety',big?128:70,'Your '+target+' on '+name(m.from)+' could be taken by their '+wordAt(before,stopped.m.from)+'. '+(m.castle?'':'On '+name(m.to)+' it’s safe.'));}
    else{const sure=stopped.m.from===m.to||attackers(after,stopped.target,side).length>attackers(before,stopped.target,side).length||!f.check,how=stopped.m.from===m.to?'This removes the '+wordAt(before,stopped.m.from)+' that was attacking it.':attackers(after,stopped.target,side).length>attackers(before,stopped.target,side).length?'Now it’s protected.':'After this, taking it no longer works.';if(sure)add('Stops a threat',big?126:92,'Their '+wordAt(before,stopped.m.from)+' was going to take your '+target+' on '+name(stopped.target)+'. '+how);}
    if(stopped)warnings.push({from:stopped.m.from,to:stopped.m.to});
  }
  // What this prepares
  const fresh=mineNow.find(t=>t.mate?!mine.some(x=>x.mate):!mine.some(x=>x.target===t.target&&x.gain>=t.gain)&&!f.fork.includes(t.target)&&after.b[t.target]);
  if(fresh&&!winningMate&&stays){const next=moveWords(sameBoardOtherTurn(after,side),fresh.m);if(fresh.mate)add('New threat',125,'Next you’d threaten checkmate with '+next+'.');else add('New threat',fresh.gain>=2?112:58,'It threatens their '+wordAt(after,fresh.target)+' on '+name(fresh.target)+' next.');}

  // Slower reasons
  const queens=before.b.filter(p=>p&&/q/i.test(p)).length,pieces=before.b.filter(p=>p&&/[rnb]/i.test(p)).length,file=m.to%8,pawnOn=(s,x,who)=>s.b.some((p,i)=>i%8===x&&p&&p.toLowerCase()==='p'&&color(p)===who);
  if(m.castle)add('King safety',118,'Your king tucks into the corner behind its pawns, and your rook comes toward the middle.');
  if(f.develops)add('Development',90,'Your '+piece+' leaves its starting square and joins the game.');
  if(piece==='pawn'){
    const reach=(s,i)=>pseudo(s,i).length,freed=before.b.findIndex((p,i)=>p&&i!==m.from&&after.b[i]===p&&color(p)===side&&/[bq]/i.test(p)&&reach(before,i)===0&&reach(after,i)>=2);
    const middle=[27,28,35,36],aims=middle.find(i=>hits(after,m.to,i)&&after.b[i]?.toLowerCase()==='p'&&color(after.b[i])===enemy),backs=middle.find(i=>i!==m.from&&hits(after,m.to,i)&&after.b[i]?.toLowerCase()==='p'&&color(after.b[i])===side);
    if(f.center&&stays&&(!f.captured||f.captured==='p'))add('Center',88,'Your pawn holds the middle of the board and gives your pieces more room.');
    else if(aims!==undefined&&!f.captured)add('Center',85,'It challenges their pawn on '+name(aims)+' and fights for the middle.');
    const push=[1,-1].map(x=>file+x>=0&&file+x<8?m.to+(side==='w'?-8:8)+x:-1).find(i=>i>=0&&i<64&&after.b[i]?.toLowerCase()==='p'&&color(after.b[i])===enemy),nest=m.to+(side==='w'?8:-8);
    if(push!==undefined&&!f.captured&&!middle.includes(push))add('Opens lines',65,'It pushes against their pawn on '+name(push)+' to open things up for your pieces.');
    if([1,6].includes(m.from%8)&&!after.b[nest]&&/b/i.test(after.b[nest+(file===1?1:-1)+(side==='w'?8:-8)]||'')&&nest===m.from)add('Opens lines',70,'It makes room for your bishop on '+name(nest)+', where it looks down the long diagonal.');
    if(backs!==undefined&&aims===undefined&&!f.center&&stays)add('Center',68,'It backs up your pawn on '+name(backs)+', so the middle stays yours.');
    if(freed>=0)add('Opens lines',86,'It opens the way for your '+wordAt(before,freed)+' on '+name(freed)+'.');
    const ahead=side==='w'?i=>Math.floor(i/8)<Math.floor(m.to/8):i=>Math.floor(i/8)>Math.floor(m.to/8);
    if(!f.promotes&&stays&&!after.b.some((p,i)=>p&&p.toLowerCase()==='p'&&color(p)===enemy&&Math.abs(i%8-file)<=1&&ahead(i)))add('Passed pawn',(side==='w'?Math.floor(m.to/8)<=3:Math.floor(m.to/8)>=4)?96:66,'No enemy pawn can stop this one, so it’s on its way to becoming a queen.');
  }
  if(piece==='rook'&&!m.castle&&m.from%8!==file&&!pawnOn(after,file,side))add('Open file',84,pawnOn(after,file,enemy)?'None of your own pawns block the '+'abcdefgh'[file]+'-file, so your rook presses all the way down it.':'There are no pawns on the '+'abcdefgh'[file]+'-file, so your rook controls the whole line.');
  if(/^(knight|bishop|queen|rook)$/.test(piece)&&!f.develops&&stays){const was=pseudo(before,m.from).length,now=pseudo(after,m.to).length;if(now>=was+3)add('More active',64,'From '+name(m.to)+' your '+piece+' reaches '+now+' squares instead of '+was+'.');}
  if(piece==='king'&&!checked&&!m.castle&&!queens&&pieces<=4){const mid=i=>Math.max(Math.abs(i%8-3.5),Math.abs(Math.floor(i/8)-3.5));if(mid(m.to)<mid(m.from))add('Active king',82,'With few pieces left your king is safe in the open, and it helps most near the middle.');}
  if(piece==='king'&&!checked&&!m.castle&&queens){const home=side==='w'?i=>7-Math.floor(i/8):i=>Math.floor(i/8);if(home(m.to)<home(m.from)||home(m.to)===0&&Math.abs(m.to%8-3.5)>Math.abs(m.from%8-3.5))add('King safety',76,home(m.to)<home(m.from)?'Your king steps back behind its own pieces.':'Your king moves further into the corner, away from the fight.');}
  if(piece==='pawn'&&stays){const blocked=[1,-1].map(x=>file+x>=0&&file+x<8?m.to+(side==='w'?-8:8)+x:-1).find(i=>i>=0&&i<64&&!after.b[i]&&theirMoves.some(x=>x.to===i&&/[nbq]/i.test(before.b[x.from])&&!attackers(before,i,side).some(j=>/p/i.test(before.b[j]))));if(blocked!==undefined)add('Guards a square',62,'Your pawn now covers '+name(blocked)+', so their pieces can’t settle there.');}
  if(piece==='rook'&&!m.castle&&m.from%8!==file&&[3,4].includes(file))add('More active',56,'Your rook moves to a middle file, where it has more to do.');
  const helped=after.b.findIndex((p,i)=>i!==m.to&&p&&color(p)===side&&!/k/i.test(p)&&hits(after,m.to,i)&&!hits(before,m.from,i)&&!attackers(before,i,side).length&&attackers(before,i,enemy).length);
  if(helped>=0&&stays&&helped!==stopped?.target)add('Teamwork',60,'It protects your '+wordAt(after,helped)+' on '+name(helped)+', which had no protection.');
  const lane=s=>[1,-1].some(d=>{const king=side==='w'?60:4,key=side==='w'?(d===1?'K':'Q'):(d===1?'k':'q');return s.rights.includes(key)&&(d===1?[1,2]:[-1,-2,-3]).every(x=>!s.b[king+x]);});
  if(!lane(before)&&lane(after))add('King safety',80,'It clears the way for you to castle.');
  const later=reviewUciMove(after,best.pv[1]),then=later&&reviewUciMove(apply(after,later,later.promotion),best.pv[2]);
  if(then&&then.from===m.to&&then.to!==m.from&&!f.captured&&stays&&!f.check&&/^(knight|bishop|rook|queen)$/.test(piece)&&!winningMate)add('On the way',57,'It’s heading for '+name(then.to)+' next, where it does a better job.');
  if(best.kind==='mate'&&best.value<0)add('Damage control',165,'They can force checkmate from here. This move holds out the longest.');
  else if(swing<=-2&&score<=-150&&!given)add('Damage control',135,'You lose something here even with the best play. This keeps the damage smallest.');
  if(!reasons.length)add('Small improvement',10,score<=-150?'You’re behind, and nothing can be won back right now. This keeps you in the game.':'Nothing can be won right away, so this quietly makes your position a little better.');
  if(f.mate)reasons.length=1;
  reasons.sort((a,b)=>b.weight-a.weight);

  // How it compares with the runner-up
  let compare='';const second=lines[1],other=second&&reviewUciMove(before,second.pv[0]);
  if(other&&!f.mate&&other.to+'/'+other.from!==m.to+'/'+m.from){const gap=score-reviewScoreValue(second),words=moveWords(before,other,other.promotion);
    if(second.kind==='mate'&&second.value<0&&!(best.kind==='mate'&&best.value<0))compare='The next best move, '+words+', lets them force checkmate.';
    else if(best.kind==='mate'||second.kind==='mate')compare='';
    else if(gap>=300)compare='The next best move, '+words+', is much weaker, so this one really matters.';
    else if(gap>=100)compare='The next best move, '+words+', is clearly weaker.';
    else if(gap<=20)compare='Also good: '+words+'.';}
  return {move:m,title:moveOrder(before,m,m.promotion),reasons:reasons.slice(0,3),rule:teachRules[reasons[0].kind],compare,warnings:warnings.slice(0,1),score,mate:best.kind==='mate'};
}
function standing(score,mate){const v=Math.abs(score),who=score>0?'You’re':'They’re';if(mate)return score>0?'You have a forced checkmate.':'They have a forced checkmate.';return v<50?'The position is about level.':who+(v<150?' a little better.':v<400?' clearly better.':' winning.');}

/* ---------- Playing the idea out on the board ---------- */
// "preview" (core.js) shows positions that have not been played. The real game waits underneath.
function ideaFrames(before,best,lastMove){
  const you=before.turn,frames=[{state:before,last:lastMove}],count=best.kind==='mate'&&best.value>0?Math.min(11,best.value*2-1):5;let s=before;
  for(const uci of best.pv.slice(0,count)){
    const m=reviewUciMove(s,uci);if(!m)break;const mine=s.turn===you,words=moveWords(s,m,m.promotion),after=apply(s,m,m.promotion),mate=inCheck(after,after.turn)&&!allLegal(after).length;let why=describeMove(s,m,m.promotion);
    if(!why){const was=s,next=!mine||inCheck(after,after.turn)?null:threatsFor(sameBoardOtherTurn(after,you)).find(t=>!t.mate&&t.gain>=2&&!threatsFor(was).some(x=>x.target===t.target));why=next?'It threatens the '+wordAt(after,next.target)+' on '+name(next.target)+'.':mine?'A calm follow-up move.':'This is their best reply.';}
    frames.push({state:after,last:m,before:s,mine,title:(mine?'You: ':'They: ')+words+(mate?', checkmate':'')+'.',text:why});s=after;
  }
  return frames;
}
function startPreview(before,best,lastMove,back){
  const frames=ideaFrames(before,best,lastMove);if(frames.length<2||busy)return;
  preview={frames,at:0,state:before,last:lastMove,base:state,index:reviewIndex,back,score:reviewScoreValue(best),mate:best.kind==='mate',swing:lineGain(before,best.pv,before.turn,frames.length-1)};selected=null;stepPreview(1);
}
async function stepPreview(direction){
  const p=preview;if(!p||busy)return;const at=p.at+direction;if(at<0||at>=p.frames.length)return;
  const frame=p.frames[at];p.at=at;p.state=frame.state;p.last=frame.last;busy=direction>0;render();captionPreview();
  if(direction>0){try{await animateMove(frame.last,frame.before);}finally{busy=false;}if(preview!==p){render();return;}render();chessSounds?.playMove(frame.before,frame.last,frame.last.promotion);}
  captionPreview();
}
function captionPreview(){
  const p=preview;if(!p)return;const frame=p.frames[p.at],end=p.at===p.frames.length-1,actions=[];
  if(!end)actions.push(['Next move',()=>stepPreview(1),'primary']);if(p.at>1)actions.push(['Back',()=>stepPreview(-1)]);if(end&&p.at>1)actions.push(['Watch again',()=>{p.at=0;p.state=p.frames[0].state;p.last=p.frames[0].last;stepPreview(1);}]);actions.push(['Return to game',endPreview,end?'primary':'']);
  const over=end&&/checkmate\.$/.test(frame.title);talk(frame.mine===false?'thinking':'happy',frame.title||'Here’s the idea.',(frame.text||'')+(end&&!over?' '+(p.swing>0?'You’re '+pointWords(p.swing)+' up from where you started. ':'')+standing(p.score,p.mate):''),{actions,step:p.at?'Move '+p.at+' of '+(p.frames.length-1):''});
}
function endPreview(){const back=preview?.back;preview=null;globalThis.pieceVoices?.hush('aside');render();back?.();}
