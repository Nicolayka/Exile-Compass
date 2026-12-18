export type TrialCaptureArea={left:number;top:number;width:number;height:number;aspect:number;automatic?:boolean};
export function validTrialCaptureArea(raw:unknown):raw is TrialCaptureArea {
 if(!raw||typeof raw!=='object')return false;const a=raw as TrialCaptureArea;
 return [a.left,a.top,a.width,a.height,a.aspect].every(Number.isFinite)&&a.left>=0&&a.top>=0&&a.width>0&&a.height>0&&a.left+a.width<=1.000001&&a.top+a.height<=1.000001&&a.aspect>=.3&&a.aspect<=6;
}
export function trialAreaFromPoints(width:number,height:number,a:{x:number;y:number},b:{x:number;y:number}):TrialCaptureArea|null {
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<1||height<1)return null;
 const left=Math.max(0,Math.min(a.x,b.x)),top=Math.max(0,Math.min(a.y,b.y)),right=Math.min(width,Math.max(a.x,b.x)),bottom=Math.min(height,Math.max(a.y,b.y));
 if(right-left<50||bottom-top<50)return null;
 const area={left:left/width,top:top/height,width:(right-left)/width,height:(bottom-top)/height,aspect:width/height};return validTrialCaptureArea(area)?area:null;
}
export function trialCaptureBounds(bounds:{x:number;y:number;width:number;height:number},area?:TrialCaptureArea){
 if(!area)return {...bounds};
 if(!validTrialCaptureArea(area)||Math.abs(bounds.width/bounds.height/area.aspect-1)>.02)throw Error('Trial capture area needs reselection');
 const left=Math.round(area.left*bounds.width),top=Math.round(area.top*bounds.height);
 const width=Math.min(Math.round(area.width*bounds.width),bounds.width-left),height=Math.min(Math.round(area.height*bounds.height),bounds.height-top);
 if(width<100||height<100)throw Error('Trial capture area too small');
 return {x:bounds.x+left,y:bounds.y+top,width,height};
}

/** JSON IPC turns an omitted array argument into null on older preload builds. */
export function optionalTrialCaptureArea(raw:unknown):TrialCaptureArea|undefined {
 if(raw===undefined||raw===null)return undefined;
 if(!validTrialCaptureArea(raw))throw Error('Invalid trial capture area');
 return {...raw};
}
