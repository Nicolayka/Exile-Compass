import type {TrialCaptureArea} from './trial-capture-area';
/** Regular minimap: right/top anchored; measured at 249px on a 993px-high game client. */
export function automaticCampaignArea(width=1920,height=1080):TrialCaptureArea {
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<100||height<100)throw Error('Invalid game bounds');
 const side=Math.min(Math.round(height*249/993),width-12,height-12),margin=Math.max(1,Math.round(height*6/993));
 return{left:(width-margin-side)/width,top:margin/height,width:side/width,height:side/height,aspect:width/height,automatic:true};
}
export function resolveCampaignArea(area:TrialCaptureArea|undefined,bounds:{width:number;height:number}){
 return !area||area.automatic===true?automaticCampaignArea(bounds.width,bounds.height):area;
}
