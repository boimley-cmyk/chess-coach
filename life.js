'use strict';
// The living board: every kind of piece moves in its own way, captures knock pieces off,
// and pieces blink, look around and react. Levels: calm (plain slides), lively, arcade (adds points and shouts).
(()=>{
  const stillness=matchMedia('(prefers-reduced-motion: reduce)'),main=document.getElementById('board'),puzzleGrid=document.getElementById('puzzleBoard');
  let level='lively';try{const kept=JSON.parse(localStorage.getItem('chess-life'));if(['calm','lively','arcade'].includes(kept))level=kept;}catch{}
  document.body.dataset.life=level;
  const alive=()=>level!=='calm'&&!stillness.matches,rand=(a,b)=>a+Math.random()*(b-a),pick=list=>list[Math.floor(Math.random()*list.length)];
  const cellAt=(grid,i)=>grid.querySelector('[data-square="'+i+'"],[data-puzzle-square="'+i+'"]'),pieceAt=(grid,i)=>{const p=cellAt(grid,i)?.querySelector('.piece');return p?.classList.contains('pc')?p:null;};
  const position=grid=>grid===main?preview?.state||state:puzzleState,visible=el=>!!el?.offsetParent,wait=ms=>new Promise(r=>setTimeout(r,ms));
  const values={p:1,n:3,b:3,r:5,q:9,k:9};

  /* ---------- Reactions that outlive a redraw ---------- */
  // A redraw resets the pieces, so moods are put back and unfinished reactions carry on where they were.
  let acts=[],moods=[];const away=new Map([[main,new Set()],[puzzleGrid,new Set()]]),faces={w:null,b:null};
  function start(act){const piece=pieceAt(act.grid,act.i),gone=performance.now()-act.begun;if(!piece||gone>=act.end||act.motion?.effect?.target===piece&&act.motion.playState==='running')return;act.motion=piece.animate(act.frames,{fill:'backwards',...act.timing});act.motion.currentTime=gone;}
  function drop(grid){for(const act of acts)if(act.grid===grid)act.motion?.cancel();acts=acts.filter(a=>a.grid!==grid);}
  function react(grid,i,frames,timing){const act={grid,i,frames,timing,begun:performance.now(),end:(timing.delay||0)+timing.duration*(timing.iterations||1)};acts.push(act);start(act);}
  function feel(grid,i,mood,time=1500){moods=moods.filter(m=>m.grid!==grid||m.i!==i);moods.push({grid,i,mood,until:performance.now()+time});pieceAt(grid,i)?.classList.add(mood);setTimeout(()=>{moods=moods.filter(m=>m.until>performance.now());if(!moods.some(m=>m.grid===grid&&m.i===i)&&!ending(grid))pieceAt(grid,i)?.classList.remove(mood);},time+30);}
  function face(side,mood,time=2200){faces[side]={mood,until:performance.now()+time};const show=()=>document.querySelectorAll('.strip-face[data-face="'+side+'"]').forEach(f=>{f.classList.remove('glad','scared');const now=faceMood(side);if(now)f.classList.add(now);});show();setTimeout(show,time+30);}
  function faceMood(side){if(level==='calm')return '';const end=ending(main);if(end)return end.loser===side?'scared':'glad';const f=faces[side];return f&&f.until>performance.now()?f.mood:'';}
  // Who lost, when a board shows a finished win.
  function ending(grid){
    if(grid===main&&reviewIndex!==null&&!preview)return null;const s=position(grid);if(!s)return null;if(s.resigned)return {loser:s.resigned,s};
    return inCheck(s,s.turn)&&!allLegal(s).length?{loser:s.turn,s}:null;
  }

  /* ---------- Eyes ---------- */
  const looking=new Map();
  function gaze(grid){
    const squares=grid.keptSquares;if(!squares||level==='calm')return;let spot=looking.get(grid);
    if(!spot){const to=grid===main?(preview?preview.last:reviewIndex===null?last:snapshots[reviewIndex]?.last)?.to:puzzleLast?.to;if(to!==undefined){const n=squares.indexOf(cellAt(grid,to));spot={x:n%8+.5,y:Math.floor(n/8)+.5};}}
    squares.forEach((cell,n)=>{const piece=cell.firstElementChild;if(!piece?.classList.contains('pc'))return;const dx=spot?spot.x-n%8-.5:0,dy=spot?spot.y-Math.floor(n/8)-.5:0,far=Math.hypot(dx,dy)||1,much=Math.min(1,far/1.2);piece.style.setProperty('--gx',(dx/far*much).toFixed(2));piece.style.setProperty('--gy',(dy/far*much).toFixed(2));});
  }
  // Pieces watch the pointer, or the piece being dragged, then go back to the last move.
  let watching=0,forget=0,point=null;
  addEventListener('pointermove',e=>{
    swing(e);if(!alive())return;point=e;if(watching)return;watching=requestAnimationFrame(()=>{watching=0;const grid=[main,puzzleGrid].find(visible);if(!grid)return;const box=grid.getBoundingClientRect(),x=(point.clientX-box.left)/box.width*8,y=(point.clientY-box.top)/box.height*8;
      if(x<-1||y<-1||x>9||y>9){if(looking.delete(grid))gaze(grid);return;}
      looking.set(grid,{x,y});gaze(grid);clearTimeout(forget);forget=setTimeout(()=>{looking.delete(grid);gaze(grid);},1600);});
  },{passive:true});
  // A piece held in the air swings behind the finger.
  let swung=null,settle=0;
  function swing(e){const held=document.querySelector('.dragging-piece');if(!held||!alive()){swung=null;return;}const moved=swung?e.clientX-swung:0;swung=e.clientX;held.style.rotate=Math.max(-22,Math.min(22,moved*2.2))+'deg';clearTimeout(settle);settle=setTimeout(()=>{held.style.rotate='0deg';},70);}

  /* ---------- Flying pieces, chips and dust ---------- */
  const flying=new Map([[main,new Set()],[puzzleGrid,new Set()]]);
  function lift(grid,i,p,faint=0){
    const cell=cellAt(grid,i),box=cell.getBoundingClientRect(),outer=document.createElement('div'),body=document.createElement('span');outer.className='mover';outer.setAttribute('aria-hidden','true');
    body.className='moving-piece'+(color(p)==='w'?' white-piece':'')+pieceClass(p);body.textContent=glyph[p];outer.append(body);
    Object.assign(outer.style,{left:box.left+'px',top:box.top+'px',width:box.width+'px',height:box.height+'px',fontSize:getComputedStyle(cell).fontSize});if(faint)outer.style.opacity=faint;
    document.body.append(outer);flying.get(grid).add(outer);return {outer,body,box,drop(){outer.remove();flying.get(grid).delete(outer);}};
  }
  const chips={walnut:['#6b3f22','#a5713f','#d9ae76'],marble:['#ffffff','#cfd6d2','#8d9995'],glass:['#d8fbffcc','#8fdfe9cc','#ffffffdd'],steel:['#ffe9a8','#ffb347','#dfe7ee'],mat:['#2f7047','#7fb08c','#f1efe0'],neon:['#ff48ce','#46f0ff','#fff36b']};
  function layerAt(x,y,cell,name){const layer=document.createElement('div');layer.className=name;layer.setAttribute('aria-hidden','true');layer.style.cssText=`left:${x}px;top:${y}px;--cell:${cell}px`;document.body.append(layer);setTimeout(()=>layer.remove(),950);return layer;}
  function shatter(box,victim,ux){
    const layer=layerAt(box.left+box.width/2,box.top+box.height/2,box.width,'shards'),own=color(victim)==='w'?['#fffdf4','#fbf1dd','#d9bf97']:['#6b6480','#3b3548','#1d1926'],stuff=chips[document.body.dataset.board]||own,count=9+Math.round(values[victim.toLowerCase()]*1.3);
    for(let i=0;i<count;i++){
      const bit=document.createElement('i'),size=rand(.13,.27)*box.width,x=(ux*.7+rand(-1.1,1.1))*box.width,up=rand(.3,1.25)*box.width,down=rand(.3,1.1)*box.width,turn=rand(-540,540);bit.style.cssText=`width:${size}px;height:${size*rand(.6,1.2)}px;background:${pick(i%2?own:stuff)};clip-path:polygon(${rand(0,40)}% 0,100% ${rand(10,60)}%,${rand(40,90)}% 100%,0 ${rand(50,100)}%)`;layer.append(bit);
      bit.animate([{transform:'translate(-50%,-50%)',easing:'cubic-bezier(.1,.6,.5,1)'},{offset:.38,transform:`translate(${x*.55}px,${-up}px) rotate(${turn*.5}deg)`,opacity:1,easing:'cubic-bezier(.5,0,.9,.6)'},{transform:`translate(${x}px,${down}px) rotate(${turn}deg)`,opacity:0}],{duration:rand(520,860),fill:'both'});
    }
  }
  function dust(box,amount){const layer=layerAt(box.left+box.width/2,box.top+box.height*.86,box.width,'dust');for(let i=0;i<amount;i++){const bit=document.createElement('i'),side=i%2?1:-1,far=rand(.35,.8)*box.width*side;layer.append(bit);bit.animate([{transform:'translate(-50%,-50%) scale(.4)',opacity:.75},{transform:`translate(calc(-50% + ${far}px),calc(-50% - ${rand(.02,.22)*box.width}px)) scale(${rand(1,1.7)})`,opacity:0}],{duration:rand(320,520),easing:'cubic-bezier(.1,.7,.4,1)',fill:'both'});}}
  function knockOff(victim,ux,uy){
    const {outer,body,box}=victim,spin=(ux||pick([-1,1]))>0?1:-1,frames=[];body.classList.add('scared');outer.style.zIndex=12;
    for(let k=0;k<=1.001;k+=.125){const x=(ux*1.9+spin*.35)*k*box.width,y=(uy*1.1*k-4*.75*k*(1-k)+.7*k*k)*box.width;frames.push({transform:`translate(${x}px,${y}px) rotate(${spin*430*k}deg) scale(${1-.45*k})`,opacity:k<.6?1:1-(k-.6)/.4});}
    outer.animate(frames,{duration:620,fill:'forwards'});setTimeout(victim.drop,620);
  }

  /* ---------- How each piece travels ---------- */
  // Heights are in hundredths of a square. "path" is the way across the board, "body" what the piece does meanwhile.
  function gait(type,lean,far){
    const at=(up,turn=0,wide=1,tall=1)=>`translateY(${-up}%) rotate(${turn}deg) scale(${wide},${tall})`,rest=at(0);
    return {
      p:{time:290,path:'cubic-bezier(.45,.1,.5,1)',body:[rest,at(0,0,1.12,.84),at(24,lean*7,.94,1.1),rest],when:[0,.16,.58,1]},
      n:{time:440,path:'cubic-bezier(.5,.05,.5,.95)',body:[rest,at(0,-lean*4,1.16,.78),at(82,-lean*13,.95,1.12),at(52,lean*9,1,1.04),rest],when:[0,.18,.55,.8,1],dust:4},
      b:{time:300+far*22,path:'cubic-bezier(.6,0,.2,1)',body:[rest,at(3,-lean*9),at(5,lean*15,.98,1.04),rest],when:[0,.22,.6,1],trail:2},
      r:{time:300+far*24,path:'cubic-bezier(.72,-.28,.9,.62)',body:[rest,at(0,-lean*7,1.05,.94),at(0,lean*8,.97,1.03),at(0,-lean*4,1.04,.96)],when:[0,.3,.85,1],dust:8},
      q:{time:340+far*22,path:'cubic-bezier(.65,0,.2,1)',body:[rest,at(15,-lean*6,.97,1.06),at(17,lean*7,.97,1.06),rest],when:[0,.3,.7,1],trail:4},
      k:{time:430,path:'cubic-bezier(.4,.1,.6,.9)',body:[rest,at(7,-8),at(0,0,1.03,.97),at(7,8),rest],when:[0,.25,.5,.75,1],dust:4},
      hop:{time:380,path:'cubic-bezier(.4,.05,.6,.95)',body:[rest,at(0,0,1.12,.82),at(70,lean*6,.96,1.08),rest],when:[0,.18,.58,1],dust:6}
    }[type];
  }
  // Moves the pieces and finishes at the moment of landing, so the sound falls on the hit.
  async function travel(grid,m,before,dropped=false){
    const p=before.b[m.from],type=p.toLowerCase(),gone=away.get(grid),parts=[{from:m.from,to:m.to,p,way:type}];
    if(m.castle)parts.push({from:m.from+(m.castle===1?3:-4),to:m.from+m.castle,p:before.b[m.from+(m.castle===1?3:-4)],way:'hop',delay:dropped?0:130});
    drop(grid);looking.delete(grid);
    const struck=m.ep?m.to+(color(p)==='w'?8:-8):m.to,victim=before.b[struck]?lift(grid,struck,before.b[struck]):null,go=dropped?parts.slice(1):parts;let ux=0,uy=0;
    if(victim){const a=cellAt(grid,m.from).getBoundingClientRect(),b=cellAt(grid,m.to).getBoundingClientRect(),d=Math.hypot(b.left-a.left,b.top-a.top);ux=(b.left-a.left)/d;uy=(b.top-a.top)/d;victim.body.classList.add('scared');if(!dropped)victim.body.animate([0,-4,4,-4,4,0].map(x=>({transform:`translateX(${x}%)`})),{duration:150,iterations:4});}
    for(const part of go)gone.add(part.to);hide(grid);
    try{
      await Promise.all(go.map(async part=>{
        const mover=lift(grid,part.from,part.p),b=cellAt(grid,part.to).getBoundingClientRect(),x=b.left-mover.box.left,y=b.top-mover.box.top,far=Math.hypot(x,y)/mover.box.width,way=gait(part.way,Math.abs(x)<2?0:Math.sign(x),far),timing={duration:way.time,delay:part.delay||0,fill:'both'};
        const path=[{transform:'translate(0,0)'},{transform:`translate(${x}px,${y}px)`}],body=way.body.map((transform,i)=>({transform,offset:way.when[i]})),echoes=[];
        for(let i=way.trail||0;i>0;i--){const echo=lift(grid,part.from,part.p,.34-i*.06);echo.outer.style.zIndex=9;echo.outer.animate(path,{...timing,delay:i*38,easing:way.path});echo.body.animate(body,{...timing,delay:i*38});echoes.push(echo);}
        mover.body.animate(body,timing);const done=mover.outer.animate(path,{...timing,easing:way.path}).finished.catch(()=>{});
        await Promise.race([done,wait(way.time+(part.delay||0)+350)]);for(const echo of echoes)setTimeout(echo.drop,150);
        gone.delete(part.to);hide(grid);mover.drop();if(way.dust&&!victim)dust(b,way.dust);
      }));
    }finally{for(const part of go)gone.delete(part.to);hide(grid);}
    if(victim){const box=victim.box;knockOff(victim,ux,uy);shatter(box,before.b[struck],ux);}
    landed(grid,m,before,!!victim);
  }
  function hide(grid){for(const cell of grid.keptSquares||[]){const piece=cell.firstElementChild,i=Number(cell.dataset.square??cell.dataset.puzzleSquare);if(piece&&(away.get(grid).has(i)||piece.dataset.away)){piece.style.visibility=away.get(grid).has(i)?'hidden':'';if(away.get(grid).has(i))piece.dataset.away='on';else delete piece.dataset.away;}}}
  const jump=(up,turn=0)=>[{transform:'none'},{offset:.4,transform:`translateY(${-up}%) rotate(${turn}deg)`,easing:'ease-in'},{offset:.75,transform:'scale(1.05,.94)'},{transform:'none'}];
  function landed(grid,m,before,hit){
    const p=before.b[m.from],type=p.toLowerCase(),side=color(p),heavy=hit||type==='r'||type==='q',s=position(grid),reach=heavy?2.3:1.5;
    react(grid,m.to,[{transform:hit?'scale(1.24,.72)':'scale(1.16,.8)'},{offset:.4,transform:'scale(.94,1.09)'},{offset:.72,transform:'scale(1.03,.97)'},{transform:'none'}],{duration:hit?360:300,easing:'ease-out'});
    for(let i=0;i<64;i++){const d=Math.hypot(i%8-m.to%8,Math.floor(i/8)-Math.floor(m.to/8));if(i!==m.to&&s.b[i]&&d<=reach)react(grid,i,jump((heavy?17:9)/d,(i%8-m.to%8)*(heavy?5:2)),{duration:280,delay:d*42,easing:'ease-out'});}
    if(hit){feel(grid,m.to,'glad');if(grid===main){face(side,'glad');face(opponent(side),'scared');}}
    if(type==='p'&&(m.to<8||m.to>=56)){feel(grid,m.to,'glad',2200);react(grid,m.to,[{transform:'scale(.2) rotate(-200deg)'},{offset:.6,transform:'scale(1.3) rotate(12deg)'},{transform:'none'}],{duration:560,easing:'cubic-bezier(.2,.8,.3,1)'});}
    if(ending(grid))finale(grid);else if(inCheck(s,s.turn))react(grid,s.b.indexOf(s.turn==='w'?'K':'k'),jump(34),{duration:330,delay:90,easing:'ease-out'});
  }
  // The beaten king falls over while the winners take turns to jump.
  function finale(grid){
    const {loser,s}=ending(grid)||{};if(!loser)return;const king=s.b.indexOf(loser==='w'?'K':'k');
    react(grid,king,[{transform:'none'},{offset:.2,transform:'rotate(-9deg)'},{offset:.36,transform:'rotate(7deg)',easing:'cubic-bezier(.6,0,.9,.5)'},{offset:.76,transform:'translate(-40%,-24%) rotate(94deg)'},{offset:.88,transform:'translate(-40%,-24%) rotate(81deg)'},{transform:'translate(-40%,-24%) rotate(88deg)'}],{duration:950,delay:160});
    s.b.forEach((p,i)=>{if(p&&color(p)!==loser)react(grid,i,jump(38),{duration:430,delay:900+i%8*75,iterations:3,easing:'ease-out'});});
  }
  function cheer(grid,side){if(alive()&&!ending(grid))position(grid).b.forEach((p,i)=>{if(p&&color(p)===side){react(grid,i,jump(26),{duration:360,delay:420+i%8*55,easing:'ease-out'});feel(grid,i,'glad',1700);}});}

  /* ---------- Setting up and waiting ---------- */
  const greeted=new WeakSet();let opened=false;
  function entrance(grid){
    const s=position(grid);if(!s||preview||!visible(grid)||greeted.has(s))return;const fresh=grid===main?!moves.length||!opened:!puzzleLast;greeted.add(s);if(grid===main)opened=true;if(!fresh||!alive())return;
    grid.keptSquares?.forEach((cell,n)=>{const i=Number(cell.dataset.square??cell.dataset.puzzleSquare);if(s.b[i])react(grid,i,[{transform:'translateY(-75%) scale(.9,1.12)',opacity:0},{offset:.55,transform:'none',opacity:1,easing:'ease-out'},{offset:.7,transform:'scale(1.15,.82)'},{offset:.87,transform:'scale(.97,1.05)'},{transform:'none'}],{duration:430,delay:n%8*34+(n<32?0:90)+Math.random()*30,easing:'cubic-bezier(.5,0,.9,.6)'});});
  }
  const habits={
    p:jump(13),n:[{transform:'none'},{offset:.25,transform:'rotate(-11deg)'},{offset:.5,transform:'rotate(6deg)'},{offset:.75,transform:'rotate(-6deg)'},{transform:'none'}],
    b:[{transform:'none'},{offset:.45,transform:'rotate(9deg)'},{transform:'none'}],r:[{transform:'none'},{offset:.25,transform:'translateX(-4%) rotate(-3deg)'},{offset:.75,transform:'translateX(4%) rotate(3deg)'},{transform:'none'}],
    q:[{transform:'none'},{offset:.3,transform:'translateY(-4%) rotate(-6deg) scale(1.04)'},{offset:.7,transform:'translateY(-4%) rotate(6deg) scale(1.04)'},{transform:'none'}],k:[{transform:'none'},{offset:.4,transform:'scale(.95,1.09)'},{offset:.7,transform:'scale(1.05,.95)'},{transform:'none'}]
  };
  const typeOf=el=>/pc-[wb]([pnbrqk])/.exec(el.className)?.[1];
  function idle(){
    setTimeout(idle,rand(500,1500));if(!alive()||document.hidden||busy||typeof drag!=='undefined'&&drag||document.querySelector('dialog[open]'))return;
    const crowd=[...document.querySelectorAll('.square .piece.pc:not(.fallen,.glad),.opponent .pc,.strip-face')].filter(visible);if(!crowd.length)return;
    for(let i=0;i<3;i++){const one=pick(crowd);one.classList.add('blink');setTimeout(()=>one.classList.remove('blink'),190);}
    const mover=pick(crowd),habit=habits[typeOf(mover)];if(habit&&Math.random()<.6&&!mover.getAnimations().length)mover.animate(habit,{duration:rand(380,620),easing:'ease-in-out'});
  }
  setTimeout(idle,1500);

  /* ---------- Joining the game ---------- */
  function revive(grid){
    if(level==='calm')return;hide(grid);gaze(grid);const now=performance.now();acts=acts.filter(a=>now-a.begun<a.end);if(alive())for(const act of acts)if(act.grid===grid)start(act);
    for(const m of moods)if(m.grid===grid&&m.until>now)pieceAt(grid,m.i)?.classList.add(m.mood);
    const end=ending(grid);if(end)end.s.b.forEach((p,i)=>{const piece=p&&pieceAt(grid,i);if(!piece)return;if(color(p)!==end.loser)piece.classList.add('glad');else if(p.toLowerCase()==='k'){piece.classList.add('fallen');piece.parentElement.style.zIndex=4;}});
    entrance(grid);
  }
  const plainMove=animateMove;
  animateMove=async function(m,before){if(!alive())return plainMove(m,before);if(reviewIndex!==null&&!preview||!visible(main))return;return travel(main,m,before,typeof suppressClick!=='undefined'&&suppressClick);};
  globalThis.life={
    get level(){return level;},get still(){return stillness.matches;},alive,revive,faceMood,cheer,finale,
    choose(name){level=name;document.body.dataset.life=name;try{localStorage.setItem('chess-life',JSON.stringify(name));}catch{}},
    puzzleMove:(m,before,dropped)=>alive()&&visible(puzzleGrid)?travel(puzzleGrid,m,before,dropped):Promise.resolve(),
    clear(grid){drop(grid);moods=moods.filter(m=>m.grid!==grid);away.get(grid).clear();for(const el of flying.get(grid))el.remove();flying.get(grid).clear();}
  };
})();
