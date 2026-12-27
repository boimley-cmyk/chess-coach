'use strict';
(()=>{
 let context=null,enabled=true;
 try{enabled=localStorage.getItem('chess-sound')!=='off';}catch{}
 const button=document.getElementById('sound');
 function label(){button.textContent=enabled?'Sound: On':'Sound: Off';button.setAttribute('aria-pressed',String(enabled));}
 function unlock(){if(!enabled)return;try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;if(!context)context=new Audio();if(context.state!=='running')context.resume().catch(()=>{});}catch{}}
 document.addEventListener('pointerdown',unlock,true);document.addEventListener('pointerup',unlock,true);document.addEventListener('touchend',unlock,true); // iPhones only allow sound once a finger lifts.
 document.addEventListener('keydown',unlock,true);
 // A short, damped impact: contact noise, wooden resonances, and a soft felt base.
 // Render each impact into a buffer so there are no sustained electronic tones.
 function woodenTap(start,weight=1,strength=1){const rate=context.sampleRate,length=Math.floor(rate*.19),buffer=context.createBuffer(1,length,rate),data=buffer.getChannelData(0),pitch=(.96+Math.random()*.08)/Math.sqrt(weight);let filtered=0;const phase=Math.random()*6.28;for(let i=0;i<length;i++){const t=i/rate,noise=Math.random()*2-1;filtered=.68*filtered+.32*noise;const contact=noise*.23*Math.exp(-t*420),wood=(Math.sin(t*2*Math.PI*430*pitch+phase)*.2*Math.exp(-t*70)+Math.sin(t*2*Math.PI*970*pitch)*.13*Math.exp(-t*100)+Math.sin(t*2*Math.PI*1810*pitch)*.065*Math.exp(-t*160)),base=filtered*.28*Math.exp(-t*95),attack=Math.min(1,t/.0008);data[i]=(contact+wood+base)*attack*strength*.6;}const source=context.createBufferSource(),gain=context.createGain();source.buffer=buffer;gain.gain.value=.85;source.connect(gain);gain.connect(context.destination);source.start(start);source.onended=()=>{source.disconnect();gain.disconnect();};}
 function playMove(before,move){if(!enabled||!context||context.state!=='running')return;try{const t=context.currentTime,capture=!!before.b[move.to]||move.ep,weight=({p:.75,n:1,b:.95,r:1.2,q:1.3,k:1.4})[before.b[move.from]?.toLowerCase()]||1;if(capture){woodenTap(t,.65,.55);woodenTap(t+.055,weight,1.15);}else woodenTap(t,weight,.95);if(move.castle)woodenTap(t+.095,1.2,.85);if(result()){woodenTap(t+.25,.8,.5);woodenTap(t+.37,1.2,.4);}else if(inCheck(state,state.turn))woodenTap(t+.18,.6,.35);}catch{}}
 globalThis.chessSounds={playMove};
 const originalCommit=commit;commit=async function(move,promotion='q'){const before=state;await originalCommit(move,promotion);playMove(before,move);};
 button.onclick=()=>{enabled=!enabled;try{localStorage.setItem('chess-sound',enabled?'on':'off');}catch{}unlock();label();};label();
})();
