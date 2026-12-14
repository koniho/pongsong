import assert from 'node:assert/strict';
import {features,train,classify,TransientDetector,songs,chart,judge,arrangement,section,stepTime,parseProfile} from '../rhythm-core.mjs';
const synth=(kind,sr=48000,variant=0)=>Float32Array.from({length:Math.round(sr*.044)},(_,i)=>{let t=i/sr, f=(kind==='kick'?105:2100)*(1+variant*.025);return .19*Math.exp(-t*(kind==='kick'?65:100))*(Math.sin(2*Math.PI*f*t)+.12*Math.sin(2*Math.PI*f*2.7*t));});
for(let sr of [44100,48000]){
 const k=Array.from({length:6},(_,i)=>features(synth('kick',sr,i),sr)),s=Array.from({length:6},(_,i)=>features(synth('snare',sr,i),sr)),m=train(k,s);
 assert.ok(m.separation>1.5);assert.equal(classify(features(synth('kick',sr,2.5),sr),m).kind,'kick');assert.equal(classify(features(synth('snare',sr,2.5),sr),m).kind,'snare');
 let hits=[],det=new TransientDetector(sr,x=>hits.push(x)),block=128,a=synth('kick',sr),b=synth('snare',sr);
 for(let i=0;i<sr*.7;i+=block){let x=new Float32Array(block);for(let j=0;j<block;j++){let n=i+j,ka=n-Math.floor(sr*.15),sa=n-Math.floor(sr*.4);x[j]=(a[ka]||0)+(b[sa]||0)}det.push(x,i/sr)}
 assert.equal(hits.length,2);assert.ok(Math.abs(hits[0].time-.15)<.01);assert.equal(classify(hits[0].features,m).kind,'kick');assert.equal(classify(hits[1].features,m).kind,'snare');
}
for(const song of songs){const n=chart(song);assert.ok(n.length>=song.bars*4);assert.ok(n.every((x,i)=>!i||x.time>n[i-1].time));assert.equal(judge(n,'snare',0).grade,'MISS');assert.equal(judge(n,'kick',.025).grade,'PERFECT');assert.equal(judge(n,'kick',.025).grade,'MISS');assert.equal(judge(n,'snare',60/song.bpm+.09).grade,'GREAT');}
console.log('PASS: kick/snare classifier, 44.1/48 kHz streaming onset timing, three charts, grading and duplicate rejection');

for(const s of songs){
 const notes=chart(s),music=arrangement(s),drums=music.filter(e=>e.kind==='kick'||e.kind==='snare');
 assert.equal(notes.length,drums.length);
 for(let i=0;i<notes.length;i++){
  assert.equal(notes[i].time,drums[i].time);assert.equal(notes[i].kind,drums[i].kind);
  if(i)assert.ok(notes[i].time-notes[i-1].time>=.086,'drum spacing shorter than detector cooldown');
 }
 assert.ok(music.every((e,i)=>!i||e.time>=music[i-1].time));
 for(let k of ['bass','lead','stab','pad','hat'])assert.ok(music.some(e=>e.kind===k));
 assert.equal(section(s,0),'INTRO');assert.equal(section(s,12),'BREAKDOWN');assert.equal(section(s,s.bars-1),'FINALE');
 assert.ok(music.every(e=>e.time>=0&&e.time<s.bars*4*60/s.bpm&&e.duration>0));
}
console.log('PASS: all original arrangements, exact chart-to-drum synchronization, section transitions and playable strike spacing');

for(const sr of [44100,48000]){
 const drum=(t)=>t<0?0:.24*Math.exp(-t*36)*Math.sin(2*Math.PI*72*t);
 const run=(signal,guard=.18)=>{const hits=[],det=new TransientDetector(sr,h=>hits.push(h));det.ringGuard=guard;for(let i=0;i<sr*.65;i+=128){let x=Float32Array.from({length:128},(_,j)=>signal((i+j)/sr));det.push(x,i/sr)}return hits};
 assert.equal(run(t=>drum(t-.12)+.22*drum(t-.23)+.14*drum(t-.275)).length,1);
 assert.equal(run(t=>drum(t-.12)+.92*drum(t-.23)).length,2);
 assert.equal(run(t=>drum(t-.12)+.8*drum(t-.216)).length,2);
 assert.equal(run(t=>drum(t-.12)+.16*drum(t-.255)).length,1);
}
console.log('PASS: resonant kick echo rejection, intentional 96/110 ms doubles preserved');

const storedModel=train([[1,2,3,4,.2],[1.1,2,3,4,.2],[.9,2,3,4,.2]],[[5,6,7,8,.8],[5.1,6,7,8,.8],[4.9,6,7,8,.8]]);
const saved={version:1,model:storedModel,deviceId:'test-device',sampleRate:48000,settings:{sensitivity:1.8,ringGuard:250,offset:-35,song:2,music:false}};
const restored=parseProfile(JSON.stringify(saved));
assert.equal(JSON.stringify(restored),JSON.stringify(saved));
assert.equal(classify([1,2,3,4,.2],restored.model).kind,'kick');
assert.equal(parseProfile('bad json'),null);assert.equal(parseProfile({version:2}),null);
assert.equal(parseProfile({...saved,model:{...storedModel,scale:[0,1,1,1,1]}}).model,null);
assert.equal(parseProfile({...saved,settings:{ringGuard:900}}).settings.ringGuard,350);
assert.equal(parseProfile({...saved,model:null}).model,null);
console.log('PASS: calibration round-trip, saved classification, settings bounds, corrupt profile recovery and forgetting calibration');
