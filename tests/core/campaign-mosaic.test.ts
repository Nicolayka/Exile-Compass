import {expect,it} from 'vitest';
import {CampaignMosaicBuilder,mapLineMask,matchMapFrames,type MapImage} from '../../src/core/features/campaign-mosaic';
function frame(seed=1,dx=0,dy=0):MapImage{const width=440,height=320,data=new Uint8Array(width*height*4);for(let i=3;i<data.length;i+=4)data[i]=255;let n=seed;const random=()=>{n=(n*1664525+1013904223)>>>0;return n/4294967296;};let x=70,y=70;for(let s=0;s<13;s++){const nx=50+Math.floor(random()*330),ny=40+Math.floor(random()*230),length=Math.max(Math.abs(nx-x),Math.abs(ny-y));for(let j=0;j<=length;j++){const px=Math.round(x+(nx-x)*j/length)+dx,py=Math.round(y+(ny-y)*j/length)+dy;for(let yy=py-1;yy<=py+1;yy++)for(let xx=px-1;xx<=px+1;xx++)if(xx>=0&&yy>=0&&xx<width&&yy<height){const i=(yy*width+xx)*4;data[i]=184;data[i+1]=178;data[i+2]=239;}}x=nx;y=ny;}return{width,height,data};}
it('aligns a translated irregular map without another screen read',()=>{
 const original=mapLineMask(frame()),shifted=mapLineMask(frame(1,24,-12));const match=matchMapFrames(original,shifted);expect(match).not.toBeNull();expect(match!.x).toBeCloseTo(-12,0);expect(match!.y).toBeCloseTo(6,0);
 const builder=new CampaignMosaicBuilder();expect(builder.add(frame(),'g1_2','seed1').status).toBe('first');const result=builder.add(frame(1,24,-12),'g1_2','seed1');expect(result.status).toBe('merged');expect(result.fragments).toHaveLength(1);expect(result.fragments[0]!.frames).toBe(2);expect(result.fragments[0]!.path.length).toBeGreaterThan(0);
});
it('keeps unmatched maps as separate fragments',()=>{const builder=new CampaignMosaicBuilder();builder.add(frame(1),'g1_2','seed1');const result=builder.add(frame(999),'g1_2','seed1');expect(result.status).toBe('separate');expect(result.fragments).toHaveLength(2);});
it('does not merge different locations or different instance seeds',()=>{const builder=new CampaignMosaicBuilder();builder.add(frame(),'g1_2','seed1');expect(builder.add(frame(),'g1_2','seed2').frames).toBe(1);expect(builder.add(frame(),'g2_1','seed2').fragments).toHaveLength(1);});
it('rejects blank frames and keeps existing fragments',()=>{const builder=new CampaignMosaicBuilder();builder.add(frame(),'g1_2','seed1');const blank={width:440,height:320,data:new Uint8Array(440*320*4)};const result=builder.add(blank,'g1_2','seed1');expect(result.status).toBe('empty');expect(result.frames).toBe(1);expect(result.fragments).toHaveLength(1);});

it('does not turn neutral ground texture into colored map boundaries',()=>{
 const width=220,height=160,data=new Uint8Array(width*height*4);for(let y=0;y<height;y++)for(let x=0;x<width;x++){const i=(y*width+x)*4,v=(x*17+y*31)%220;data[i]=data[i+1]=data[i+2]=v;data[i+3]=255;}
 expect(mapLineMask({width,height,data}).points).toHaveLength(0);
});
it('keeps the unexplored edge separate and removes its old position on the next frame',()=>{
 const img=frame(),plain=frame();for(let x=30;x<190;x++)for(let y=20;y<23;y++){const i=(y*img.width+x)*4;img.data[i]=108;img.data[i+1]=176;img.data[i+2]=224;}
 const builder=new CampaignMosaicBuilder(),first=builder.add(img,'g1_2','one');expect(first.fragments[0]!.frontierPath!.length).toBeGreaterThan(0);
 const next=builder.add(plain,'g1_2','one');expect(next.status).toBe('merged');expect(next.fragments[0]!.frontierPath).toBe('');expect(next.fragments[0]!.path.length).toBeGreaterThan(0);
});

it('resumes saved alignment state exactly like an uninterrupted builder',()=>{
 const original=new CampaignMosaicBuilder();original.add(frame(),'g1_2','seed1');original.add(frame(1,24,-12),'g1_2','seed1');const restored=new CampaignMosaicBuilder();restored.restore(JSON.parse(JSON.stringify(original.snapshot())));expect(restored.add(frame(1,30,-10),'g1_2','seed1')).toEqual(original.add(frame(1,30,-10),'g1_2','seed1'));expect(restored.add(frame(),'g1_2','different').frames).toBe(1);
});
it('rejects invalid persisted state without replacing a valid builder',()=>{const builder=new CampaignMosaicBuilder();builder.add(frame(),'g1_2','seed1');const before=builder.snapshot();expect(()=>builder.restore({...before,fragments:[{...before.fragments[0]!,width:99999}]})).toThrow();expect(builder.snapshot()).toEqual(before);});

it('uses a frame matching two pieces to stitch their translated borders without changing geometry',()=>{
 const builder=new CampaignMosaicBuilder();const first=builder.add(frame(),'g1_2','one');const state=builder.snapshot(),original=state.fragments[0]!;const duplicate={...original,id:2,offset:{x:original.offset.x+100,y:original.offset.y-30},points:original.points.map(p=>{const [x,y]=p.split(',').map(Number);return `${x!+100},${y!-30}`;}),frontier:[]};builder.restore({...state,frames:2,fragments:[original,duplicate]});const result=builder.add(frame(),'g1_2','one');expect(result.fragments).toHaveLength(1);expect(result.fragments[0]!.path).toBe(first.fragments[0]!.path);expect(result.joins).toEqual([{from:2,to:1,dx:-100,dy:30}]);expect(result.frames).toBe(3);
});
it('stitches a saved duplicate using translation only, without an extra screen frame',()=>{const builder=new CampaignMosaicBuilder();builder.add(frame(),'g1_2','one');const state=builder.snapshot(),original=state.fragments[0]!;builder.restore({...state,frames:2,fragments:[original,{...original,id:2}]});expect(builder.stitchFragments()).toEqual([{from:2,to:1,dx:0,dy:0}]);expect(builder.snapshot().frames).toBe(2);expect(builder.snapshot().fragments).toHaveLength(1);});

it('aligns existing borders when exploration reveals additional lines',()=>{const original=frame(),explored=frame();const draw=(x:number,y:number)=>{for(let yy=y-1;yy<=y+1;yy++)for(let xx=x-1;xx<=x+1;xx++){const i=(yy*explored.width+xx)*4;explored.data[i]=184;explored.data[i+1]=178;explored.data[i+2]=239;}};for(let x=15;x<425;x++){draw(x,15);draw(x,300);}for(let y=15;y<300;y++){draw(15,y);draw(425,y);}const match=matchMapFrames(mapLineMask(original),mapLineMask(explored));expect(match).not.toBeNull();expect(match!.x).toBe(0);expect(match!.y).toBe(0);const builder=new CampaignMosaicBuilder();builder.add(original,'g1_2','one');const result=builder.add(explored,'g1_2','one');expect(result.status).toBe('merged');expect(result.fragments).toHaveLength(1);});
