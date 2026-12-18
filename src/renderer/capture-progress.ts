export function captureProgressKey(state:{kind?:'trial'|'campaign'|'chaos'|'temple';phase:string;error?:string}):string {
 const phase=['countdown','reading','done','error','cancelled'].includes(state.phase)?state.phase:'error';
 if(state.kind==='temple')return 'temple.progress.'+phase;
 if(state.kind==='chaos')return 'chaos.progress.'+phase;
 if(state.kind==='campaign')return 'campaignSamples.progress.'+phase;
 if(state.kind==='trial')return 'endgame.scan.progress.'+phase;
 if(phase==='countdown')return 'tools.captureCountdown';
 if(phase==='error')return state.error?'price.capture.'+state.error:'capture.error';
 return 'capture.'+phase;
}
