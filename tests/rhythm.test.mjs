import assert from 'node:assert/strict';
import {features,train,classify,TransientDetector,songs,chart,judge} from '../rhythm-core.mjs';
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
