'use strict';
// The crowd that cheers a win: the winning side's surviving pieces, each heard from its own square.
// Each shout adds up the overtones a throat makes and shapes them the way a mouth shapes vowels, so no recording is needed.
// Only used in a crowd, when a game is won. One calculated voice on its own sounds eerie.
(()=>{
 const rate=22050,rand=(a,b)=>a+Math.random()*(b-a),pick=list=>list[Math.floor(Math.random()*list.length)];
 // Mouth shapes: the three strongest resonances of each sound in Hz, and how loud it is.
 const mouth={a:[850,1220,2810,1],ae:[800,1950,2800,1],e:[560,2250,2950,.95],i:[330,2700,3250,.8],o:[560,860,2600,1],u:[380,900,2500,.85],r:[380,1150,1650,.6]};
 // Who is shouting: throat pitch, and how small the mouth is.
 const throats={p:[540,1.42],n:[410,1.25],b:[350,1.18],r:[265,1.06],q:[480,1.32],k:[235,1.02]};
 // shape: mouth shapes over time. tune: pitch over time, 1 being the speaker's own. start: a breath (h).
 const words={
  yay:[{long:.8,shape:'i e e e i',tune:[1.05,1.6,1.65,1.45,1.1],rough:.25}],
  yeah:[{long:.75,shape:'i ae ae a',tune:[1,1.5,1.45,.95],rough:.35}],
  woo:[{long:.9,shape:'u o u u',tune:[.95,1.7,1.9,1.3],rough:.15}],
  hooray:[{long:.17,shape:'u',tune:[1,1.05],start:'h'},{at:.18,long:.7,shape:'r e e e i',tune:[1.35,1.65,1.6,1.1],rough:.25}]
 };
 const cheers={p:['yay','yeah'],n:['woo','yeah'],b:['hooray','yeah'],r:['yeah','hooray'],q:['woo','yay'],k:['hooray','yeah']};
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
 function word(name,who){
  const key=name+who;if(kept.has(key))return kept.get(key);const parts=words[name],out=new Float32Array(Math.ceil(rate*(Math.max(...parts.map(p=>(p.at||0)+p.long))+.02)));for(const part of parts)sing(out,part,throats[who]);
  let peak=0;for(const v of out)peak=Math.max(peak,Math.abs(v));for(let i=0;i<out.length;i++)out[i]*=(peak?1/peak:0)*Math.min(1,(out.length-i)/60);kept.set(key,out);return out;
 }
 // Few survivors still deserve a proper cheer, so friends join in from the side of the board.
 function cast(board,side){const all=board.map((p,i)=>({p,i})).filter(x=>x.p&&color(x.p)===side).map(x=>({who:x.p.toLowerCase(),square:x.i})).sort(()=>Math.random()-.5).slice(0,12);while(all.length<10)all.push({who:pick(['p','p','n','b','q']),square:Math.floor(rand(0,64))});return all;}
 // Calls shout(sound, seconds from the start, square, loudness) for everyone in the crowd.
 function cheer(board,side,shout){const all=cast(board,side),each=.46/Math.sqrt(all.length);for(const {who,square} of all){const at=square%8*.06+rand(0,.16);shout(word(cheers[who][0],who),at,square,each*rand(.75,1.1));if(Math.random()<.8)shout(word(pick(cheers[who]),who),at+rand(.85,1.25),square,each*rand(.5,.8));}}
 // Works the shouts out ahead of time, one at a time, so the end of a game never has to wait for them.
 let begun=false;function prepare(){if(begun)return;begun=true;const jobs=Object.entries(cheers).flatMap(([who,names])=>names.map(name=>()=>word(name,who))),next=()=>{if(!busy)jobs.shift()?.();if(jobs.length)setTimeout(next,80);};setTimeout(next,1500);}
 for(const type of ['pointerup','keydown'])document.addEventListener(type,prepare,{capture:true,once:true});
 globalThis.crowd={cheer,word,cheers};
})();
