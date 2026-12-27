'use strict';
// Plain-language chess facts. Everything here is read off the board or an engine line; nothing is guessed.
const pieceWords={p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'},pieceWorth={p:1,n:3,b:3,r:5,q:9,k:100};
const wordAt=(s,i)=>pieceWords[s.b[i]?.toLowerCase()]||'piece';
const worthAt=(s,i)=>pieceWorth[s.b[i]?.toLowerCase()]||0;
function joinWords(list){return list.length<2?list.join(''):list.slice(0,-1).join(', ')+' and '+list[list.length-1];}
function moveFacts(before,m,promotion='q'){
  const side=color(before.b[m.from]),enemy=opponent(side),after=apply(before,m,promotion),replies=allLegal(after),check=inCheck(after,enemy),captured=m.ep?'p':before.b[m.to]?.toLowerCase()||null,safe=!replies.some(r=>r.to===m.to);
  const targets=[];for(let i=0;i<64;i++)if(color(after.b[i])===enemy&&hits(after,m.to,i)&&(worthAt(after,i)>worthAt(after,m.to)||worthAt(after,i)>=3&&!attackers(after,i,enemy).length))targets.push(i);
  return {after,side,check,mate:check&&!replies.length,captured,free:!!captured&&safe,fork:safe&&targets.length>1?targets:[],castle:!!m.castle,promotes:before.b[m.from].toLowerCase()==='p'&&(m.to<8||m.to>=56),
    develops:/[nb]/i.test(before.b[m.from])&&Math.floor(m.from/8)===(side==='w'?7:0)&&Math.floor(m.to/8)!==(side==='w'?7:0),center:before.b[m.from].toLowerCase()==='p'&&[27,28,35,36].includes(m.to)};
}
function describeMove(before,m,promotion='q'){
  const f=moveFacts(before,m,promotion);
  if(f.mate)return 'It is checkmate: the king is attacked and has no way out.';
  if(f.fork.length)return 'It attacks the '+joinWords(f.fork.map(i=>wordAt(f.after,i)))+' at the same time, and only one can be saved.';
  if(f.promotes)return 'The pawn becomes a '+pieceWords[promotion]+'.';
  if(f.free)return 'It takes the '+pieceWords[f.captured]+' on '+name(m.to)+', and nothing can take back.';
  if(f.captured)return 'It captures the '+pieceWords[f.captured]+' on '+name(m.to)+(f.check?' with check.':'.');
  if(f.check)return 'It gives check, so the king has to be dealt with first.';
  if(f.castle)return 'Castling tucks the king away and brings the rook into play.';
  if(f.develops)return 'It brings the '+wordAt(before,m.from)+' off its starting square and into the game.';
  if(f.center)return 'It claims space in the center.';
  return '';
}
function materialFor(s,side){return s.b.reduce((sum,p)=>sum+(p&&p.toLowerCase()!=='k'?pieceWorth[p.toLowerCase()]*(color(p)===side?1:-1):0),0);}
// Material change for `side` along an engine line, measured where the captures stop.
function lineSwing(position,pv,side,plies=6){
  const start=materialFor(position,side);let s=position,swing=0;
  for(let i=0;i<Math.min(pv.length,plies);i++){const m=reviewUciMove(s,pv[i]);if(!m)break;s=apply(s,m,m.promotion);const next=reviewUciMove(s,pv[i+1]);if(!next||!s.b[next.to]&&!next.ep)swing=materialFor(s,side)-start;}
  return swing;
}
// Pieces the other side could win right now: undefended, or attacked by something cheaper.
function loosePieces(s,side){
  const out=[],enemy=opponent(side);
  for(let i=0;i<64;i++){if(color(s.b[i])!==side||/k/i.test(s.b[i]))continue;const by=attackers(s,i,enemy);if(!by.length)continue;const cheapest=Math.min(...by.map(j=>worthAt(s,j))),defended=attackers(s,i,side).length;if(!defended&&(cheapest<100||by.length)||cheapest<worthAt(s,i))out.push(i);}
  return out;
}
