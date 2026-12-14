import {TransientDetector} from './rhythm-core.mjs?v=24';
class TableProcessor extends AudioWorkletProcessor{
 constructor(){super();this.detector=new TransientDetector(sampleRate,hit=>this.port.postMessage({type:'hit',...hit}));this.i=0;this.port.onmessage=e=>{if(e.data.type==='sensitivity')this.detector.sensitivity=Math.max(.45,Math.min(3,e.data.value));if(e.data.type==='ringGuard')this.detector.ringGuard=Math.max(.086,Math.min(.35,e.data.value))}}
 process(inputs){const x=inputs[0]?.[0];if(x?.length){const rms=this.detector.push(x,currentFrame/sampleRate);if(++this.i%12===0)this.port.postMessage({type:'meter',rms,floor:this.detector.floor})}return true}
}
registerProcessor('table-drums',TableProcessor);
