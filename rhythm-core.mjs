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
  constructor(sr,onHit){this.sr=sr;this.onHit=onHit;this.floor=.0008;this.lastRms=0;this.coolUntil=0;this.capture=null;this.size=Math.round(sr*.044);this.sensitivity=1}
  push(block,t){
    let sum=0,peak=0;for(const x of block){sum+=x*x;peak=Math.max(peak,Math.abs(x))}
    const rms=Math.sqrt(sum/block.length),threshold=Math.max(.0018,this.floor*4.3)/this.sensitivity;
    if(!this.capture&&t>=this.coolUntil&&rms>threshold&&peak>threshold*1.7&&rms>this.lastRms*1.45){
      this.capture={data:new Float32Array(this.size),offset:0,t,peak:0};this.coolUntil=t+.086;
    }
    if(this.capture){
      const c=this.capture,n=Math.min(block.length,c.data.length-c.offset);
      c.data.set(block.subarray(0,n),c.offset);c.offset+=n;c.peak=Math.max(c.peak,peak);
      if(c.offset>=c.data.length){this.capture=null;this.onHit({time:c.t,features:features(c.data,this.sr),peak:c.peak});}
    }else if(t>=this.coolUntil){
      this.floor+=(Math.min(rms,this.floor*2.5)-this.floor)*(rms<this.floor?.05:.012);
      this.floor=clamp(this.floor,.00015,.07);
    }
    this.lastRms=rms;return rms;
  }
}
export const songs=[
 {name:'Opening Act',bpm:92,bars:16,level:0},
 {name:'Backbeat Brawl',bpm:112,bars:20,level:1},
 {name:'Final Encore',bpm:132,bars:24,level:2}
];
export function chart(song){
  const notes=[],beat=60/song.bpm;
  const add=(b,kind)=>notes.push({time:b*beat,kind,state:'pending'});
  for(let bar=0;bar<song.bars;bar++){
    const b=bar*4;
    add(b,'kick');add(b+1,'snare');add(b+2,'kick');add(b+3,'snare');
    if(song.level>=1&&bar%2===1)add(b+2.5,'kick');
    if(song.level>=1&&bar%4===3)add(b+3.5,'snare');
    if(song.level>=2&&bar%2===0){add(b+.5,'kick');add(b+1.5,'snare')}
    if(song.level>=2&&bar%4===3)add(b+3.75,'kick');
  }
  return notes.sort((a,b)=>a.time-b.time);
}
export function judge(notes,kind,t,window=.16){
  let best=null,delta=Infinity;for(const n of notes){if(n.state!=='pending'||n.kind!==kind)continue;const d=Math.abs(n.time-t);if(d<=window&&d<delta){best=n;delta=d}}
  if(!best)return {grade:'MISS',points:0,delta:null};
  const grade=delta<=.055?'PERFECT':delta<=.105?'GREAT':'GOOD';best.state='hit';
  return {grade,points:grade==='PERFECT'?100:grade==='GREAT'?70:40,delta:t-best.time,note:best};
}
