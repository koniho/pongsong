import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const code=html.split('<script type="module">')[1].split('</script>')[0].replace(/^import .*;$/m,'');
new Function(code);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const pitchSource=code.slice(code.indexOf('function detectPitch('),code.indexOf('async function enableMic'));
const pitch=new Function('clamp',pitchSource+';return detectPitch;')(clamp);
for (const sr of [44100,48000]) {
  for (const hz of [82,110,165,220,330,440,660]) {
    const samples=Float32Array.from({length:4096},(_,i)=>.09*Math.sin(2*Math.PI*hz*i/sr)+.035*Math.sin(4*Math.PI*hz*i/sr)+.01*Math.sin(6*Math.PI*hz*i/sr));
    assert.ok(Math.abs(pitch(samples,sr)/hz-1)<.015,'pitch '+hz+' at '+sr);
  }
}
assert.equal(pitch(new Float32Array(4096),48000),0);
const physics=code.slice(code.indexOf('function bounceWall('),code.indexOf('function render('));
const sim=new Function('scenario',`const H=4.05,R=.19,W=8.7,PX=7.7,BASE=6.4,MAX=17,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),lerp=(a,b,t)=>a+(b-a)*t;
const state={mode:'play',input:'voice',level:0,difficulty:1,score:[0,0],rally:0,best:0,serve:0,stun:0,shake:0,hitStop:0,armed:{slide:0,belt:0,onset:0},cool:{slide:0,belt:0,onset:0}};
const p={y:0,half:.82,v:0},ai={y:0,half:.83,v:0},ball={x:0,y:0,vx:-6.4,vy:0,spin:0,power:null};const COLORS={slide:1,belt:2,onset:3},rivals=[['VEX','',4]],keys=new Set();let time=0,target=0,pointerUntil=0;const burst=()=>{},sound=()=>{},banner=()=>{};function score(i){state.score[i]++;state.mode='result'};`+physics+`;return scenario({state,p,ai,ball,hit,move,bounceWall,reflectY,crossing,step:()=>{time+=1/120;move(1/120)}})`);
sim(({bounceWall,reflectY,crossing})=>{
  for(let i=-500;i<=500;i++){assert.ok(Math.abs(reflectY(i*.73))<=3.86000001);assert.ok(Math.abs(crossing(-5,i, -7,i+1,-6)-(i+.5))<1e-9)}
  assert.equal(bounceWall(3.9,4).vy,-4);assert.equal(bounceWall(-3.9,-4).vy,4);
});
for(const k of ['slide','belt','onset']) sim(({state,ball,hit})=>{
  state.armed[k]=1;hit(true,0);assert.equal(ball.power,k);assert.equal(state.armed[k],0);assert.ok(ball.vx>0);
  if(k==='slide')assert.ok(Math.abs(ball.spin)>=2.2);
  if(k==='belt')assert.ok(ball.vx>8);
  if(k==='onset')assert.ok(state.stun>.5);
});
sim(({state,step})=>{for(let i=0;i<1000&&state.mode==='play';i++)step();assert.ok(state.rally>=1)});
sim(({state,ball,step})=>{ball.y=3.5;for(let i=0;i<400&&state.mode==='play';i++)step();assert.equal(state.score[1],1)});
console.log('PASS: syntax, pitch (44.1/48 kHz), silence, 1001 wall/crossing cases, powers, rally and scoring');
