// Pure DSP and rhythm rules shared by the audio worklet, game and tests.
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function features(samples,sr){
  // Coarse log-band ratios are less sensitive to strike strength than raw amplitude.
  let lo=0,mid=0,hi=0,e0=0,e1=0,e2=0,e3=0,total=0,early=0,late=0,cross=0,last=0;
  const a=1-Math.exp(-2*Math.PI*180/sr),b=1-Math.exp(-2*Math.PI*900/sr),c=1-Math.exp(-2*Math.PI*3200/sr);
  for(let i=0;i<samples.length;i++){
    const x=samples[i];lo+=a*(x-lo);mid+=b*(x-mid);hi+=c*(x-hi);
    e0+=lo*lo;e1+=(mid-lo)**2;e2+=(hi-mid)**2;e3+=(x-hi)**2;total+=x*x;
    if(i<samples.length/3)early+=x*x;if(i>=samples.length*2/3)late+=x*x;
    if(i&&x*last<0)cross++;last=x;
  }
  const eps=1e-10+total*1e-5;
  return [Math.log((e1+eps)/(e0+eps)),Math.log((e2+eps)/(e0+eps)),Math.log((e3+eps)/(e0+eps)),Math.log((early+eps)/(late+eps)),cross/samples.length*12];
}
const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
export function train(kick,snare){
  if(kick.length<3||snare.length<3)throw Error('Need at least 3 examples of each hit');
  const all=[...kick,...snare],n=all[0].length;
  const centers=[kick,snare].map(g=>Array.from({length:n},(_,i)=>mean(g.map(v=>v[i]))));
  // Pooled within-class variation: stable dimensions count more than noisy ones.
  const scale=Array.from({length:n},(_,i)=>Math.max(i===4?.12:.35,Math.sqrt(mean(all.map((v,j)=>(v[i]-centers[j<kick.length?0:1][i])**2)))));
  const distance=(a,b)=>Math.sqrt(mean(a.map((v,i)=>((v-b[i])/scale[i])**2)));
  const separation=distance(centers[0],centers[1]);
  const radius= Math.max(1.3, ...all.map((v,j)=>distance(v,centers[j<kick.length?0:1])))*1.8;
  return {centers,scale,separation,radius};
}
export function classify(f,model){
  if(!model)return {kind:null,confidence:0};
  const d=model.centers.map(c=>Math.sqrt(mean(f.map((v,i)=>((v-c[i])/model.scale[i])**2))));
  const i=d[0]<=d[1]?0:1,confidence=clamp((d[1-i]-d[i])/(d[1-i]+.2),0,1);
  return {kind:confidence>=.14&&d[i]<=model.radius?(i?'snare':'kick'):null,confidence,distance:d[i]};
}
// Streaming transient detector. Timestamps refer to attack start, not the end of analysis.
export class TransientDetector{
  constructor(sr,onHit){
    this.sr=sr;this.onHit=onHit;this.floor=.0008;this.lastRms=0;this.coolUntil=0;this.capture=null;
    this.size=Math.round(sr*.044);this.sensitivity=1;this.ringGuard=.18;
    this.envelope=0;this.quietFor=1;this.lastAttack=-Infinity;this.attackPeak=0;
  }
  push(block,t){
    let sum=0,peak=0;for(const x of block){sum+=x*x;peak=Math.max(peak,Math.abs(x))}
    const dt=block.length/this.sr,rms=Math.sqrt(sum/block.length),threshold=Math.max(.0018,this.floor*4.3)/this.sensitivity;
    const priorEnvelope=this.envelope;
    // A peak-following envelope bridges the zero crossings of a resonant kick.
    this.envelope=Math.max(rms,priorEnvelope*Math.exp(-dt/.035));
    const released=this.quietFor>=.012;
    const recent=t-this.lastAttack<this.ringGuard;
    const freshRise=rms>Math.max(threshold,priorEnvelope*1.65,this.lastRms*1.25);
    // A quiet gap alone is insufficient inside the reflection window: weak echoes
    // are ignored, but a deliberate, substantial second attack can still pass.
    const strongNewHit=peak>=this.attackPeak*.48&&rms>priorEnvelope*2.1;
    const gate=!recent||(released&&peak>=this.attackPeak*.32)||strongNewHit;
    if(!this.capture&&t>=this.coolUntil&&freshRise&&peak>threshold*1.7&&gate){
      this.capture={data:new Float32Array(this.size),offset:0,t,peak:0};
      this.coolUntil=t+.086;this.lastAttack=t;this.attackPeak=peak;this.quietFor=0;
    }
    if(this.capture){
      const c=this.capture,n=Math.min(block.length,c.data.length-c.offset);
      c.data.set(block.subarray(0,n),c.offset);c.offset+=n;c.peak=Math.max(c.peak,peak);this.attackPeak=Math.max(this.attackPeak,peak);
      if(c.offset>=c.data.length){this.capture=null;this.onHit({time:c.t,features:features(c.data,this.sr),peak:c.peak});}
    }else if(!recent&&t>=this.coolUntil){
      this.floor+=(Math.min(rms,this.floor*2.5)-this.floor)*(rms<this.floor?.05:.012);
      this.floor=clamp(this.floor,.00015,.07);
    }
    if(rms<threshold*1.15)this.quietFor+=dt;else this.quietFor=0;
    this.lastRms=rms;return rms;
  }
}
// Original arcade compositions. Steps are sixteenth notes (16 per bar).
export const songs=[
 {name:'Neon Strut',style:'Disco / funk',bpm:100,bars:24,level:0,roots:[45,45,48,43],minor:true},
 {name:'Velvet Voltage',style:'New jack swing',bpm:116,bars:32,level:1,roots:[41,44,46,43],minor:true},
 {name:'Final Encore',style:'Eurodance / breakbeat',bpm:136,bars:32,level:2,roots:[45,41,48,43],minor:true}
];
const grooves=[
 [[0,8],[4,12]],[[0,6,10],[4,12]],[[0,8,14],[4,12]],[[0,10],[4,8,12]],
 [[0,3,8,10],[4,12]],[[0,6,9,14],[4,12]],[[0,7,10],[4,12,15]],
 [[0,6,8,14],[4,11,12]],[[0,2,6,10],[4,8,12,14]],[[0,3,7,10],[4,8,12,15]],
 [[0,8],[4]],[[0,6,8,10],[4,12,14,15]]
];
export function section(song,bar){
 if(bar<4)return 'INTRO';
 if(bar<12)return 'VERSE';
 if(bar<16)return 'BREAKDOWN';
 if(bar<song.bars-4)return 'CHORUS';
 return 'FINALE';
}
export function barPattern(song,bar){
 const part=section(song,bar),i=bar%4,L=song.level;
 if(part==='INTRO')return grooves[i===3?2:0];
 if(part==='BREAKDOWN')return grooves[i===3?L===2?11:2:10];
 if(part==='FINALE'&&i===3)return grooves[L===2?11:L===1?6:3];
 if(part==='VERSE')return grooves[[0,1,2,3][i]+(L===0?0:L===1?4:4)];
 if(L===0)return grooves[[1,3,2,1][i]];
 if(L===1)return grooves[[4,5,6,4][i]];
 return grooves[[7,8,9,11][i]];
}
export function stepTime(song,step){
 const beat=60/song.bpm;
 // New jack swing delays odd sixteenths by a small, consistent amount.
 return (step/4+(song.level===1&&step%2!==0?.065:0))*beat;
}
export function chart(song){
 const notes=[];
 for(let bar=0;bar<song.bars;bar++){
  const [k,s]=barPattern(song,bar);
  for(const [kind,steps] of [['kick',k],['snare',s]])for(const step of steps)notes.push({time:stepTime(song,bar*16+step),kind,state:'pending'});
 }
 return notes.sort((a,b)=>a.time-b.time);
}
const event=(step,kind,midi=0,length=1,velocity=1)=>({step,kind,midi,length,velocity});
export function arrangement(song){
 const out=[],L=song.level;
 for(let bar=0;bar<song.bars;bar++){
  const base=bar*16,part=section(song,bar),root=song.roots[bar%4],chorus=part==='CHORUS'||part==='FINALE',breakdown=part==='BREAKDOWN';
  const [ks,ss]=barPattern(song,bar);
  for(const step of ks)out.push(event(base+step,'kick',0,1,1));
  for(const step of ss)out.push(event(base+step,'snare',0,1,step%4===0?1:.65));
  // Open hats, syncopated closed hats and percussion accents.
  for(let step=0;step<16;step+=breakdown?4:2)out.push(event(base+step,step%4===2?'openhat':'hat',0,1,step%4===0?.62:.48));
  if(chorus&&L>0)for(let step of [3,7,11,15])out.push(event(base+step,'hat',0,1,.32));
  if(bar%4===0)out.push(event(base,'crash',0,4,.6));
  const bassSteps=breakdown?[0,8]:L===0?[0,3,6,8,11,14]:L===1?[0,3,6,9,12,14]:[0,2,4,6,8,10,12,14];
  const bassOffsets=L===0?[0,0,7,12,7,3]:L===1?[0,7,0,12,7,3]:[0,12,0,7,0,12,7,3];
  bassSteps.forEach((step,i)=>out.push(event(base+step,'bass',root-12+bassOffsets[i%bassOffsets.length],breakdown?6:L===2?1.4:2.2,.82)));
  const minorChord=(root%12===9||root%12===5||root%12===10),third=minorChord?3:4;
  const chord= [root+12,root+12+third,root+19];
  const stabs=breakdown?[0]:chorus?[2,6,10,14]:L===1?[3,10,14]:[2,10];
  for(let step of stabs)for(let midi of chord)out.push(event(base+step,breakdown?'pad':'stab',midi,breakdown?15:1.5,breakdown?.38:.65));
  // Distinct original hooks, repeated in four-bar phrases with call-and-response.
  if(chorus||part==='VERSE'&&bar%2===1){
   const hooks=[[[0,12],[3,15],[6,19],[10,17],[14,15]],[[0,19],[2,17],[5,15],[8,12],[11,15],[14,17]],[[0,12],[2,19],[4,24],[7,22],[8,19],[11,15],[14,17]]];
   const hook=hooks[L];for(let [step,interval] of hook){let n=root+12+interval-12;if(bar%4===3)n-=step>8?5:0;out.push(event(base+step,'lead',n,step===14?1.7:2,chorus?1:.55))}
  }
 }
 return out.map(e=>({...e,time:stepTime(song,e.step),duration:e.length*60/song.bpm/4})).sort((a,b)=>a.time-b.time);
}
export function judge(notes,kind,t,window=.16){
  let best=null,delta=Infinity;for(const n of notes){if(n.state!=='pending'||n.kind!==kind)continue;const d=Math.abs(n.time-t);if(d<=window&&d<delta){best=n;delta=d}}
  if(!best)return {grade:'MISS',points:0,delta:null};
  const grade=delta<=.055?'PERFECT':delta<=.105?'GREAT':'GOOD';best.state='hit';
  return {grade,points:grade==='PERFECT'?100:grade==='GREAT'?70:40,delta:t-best.time,note:best};
}

// Versioned, validated browser-local calibration profile. No raw microphone samples.
export function parseProfile(raw){
 try{
  const p=typeof raw==='string'?JSON.parse(raw):raw;
  if(!p||p.version!==1)return null;
  const m=p.model;
  const vector=v=>Array.isArray(v)&&v.length===5&&v.every(Number.isFinite);
  const validModel=m&&Array.isArray(m.centers)&&m.centers.length===2&&m.centers.every(vector)&&vector(m.scale)&&m.scale.every(x=>x>0)&&Number.isFinite(m.radius)&&m.radius>0&&Number.isFinite(m.separation)&&m.separation>=0;
  const val=(x,lo,hi,fallback)=>Number.isFinite(x)?clamp(x,lo,hi):fallback;
  return {version:1,model:validModel?m:null,deviceId:typeof p.deviceId==='string'?p.deviceId:'',sampleRate:Number.isFinite(p.sampleRate)?p.sampleRate:0,settings:{
   sensitivity:val(p.settings?.sensitivity,.5,3,1),ringGuard:val(p.settings?.ringGuard,90,350,180),offset:val(p.settings?.offset,-150,150,0),song:Math.round(val(p.settings?.song,0,songs.length-1,0)),music:typeof p.settings?.music==='boolean'?p.settings.music:true
  }};
 }catch{return null}
}
