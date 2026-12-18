import {it,expect} from 'vitest';
import {automaticCampaignArea,resolveCampaignArea} from '../../src/core/features/campaign-minimap-area';
import {trialCaptureBounds} from '../../src/core/features/trial-capture-area';
it('matches the observed 1920x993 minimap and stays right/top anchored across resolutions',()=>{
 for(const [width,height] of [[1920,993],[1920,1080],[2560,1440],[3440,1440],[1280,720]]){const area=automaticCampaignArea(width!,height!),rect=trialCaptureBounds({x:0,y:0,width:width!,height:height!},area);expect(rect.width).toBe(rect.height);expect(width!-rect.x-rect.width).toBe(rect.y);expect(rect.width/height!).toBeCloseTo(249/993,2);}
 expect(trialCaptureBounds({x:0,y:0,width:1920,height:993},automaticCampaignArea(1920,993))).toEqual({x:1665,y:6,width:249,height:249});
});
it('recomputes automatic areas but preserves explicit calibration',()=>{
 const automatic=automaticCampaignArea(1920,993),bounds={width:2560,height:1440};expect(resolveCampaignArea(automatic,bounds)).toEqual(automaticCampaignArea(2560,1440));const calibrated={...automatic,automatic:undefined};expect(resolveCampaignArea(calibrated,bounds)).toBe(calibrated);expect(resolveCampaignArea(undefined,bounds)).toEqual(automaticCampaignArea(2560,1440));
});
