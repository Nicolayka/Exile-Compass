export type MapImage={width:number;height:number;data:Uint8Array|Uint8ClampedArray};
export type MosaicFragment={id:number;frames:number;path:string;frontierPath?:string;viewBox:string;points:number};
export type FragmentJoin={from:number;to:number;dx:number;dy:number};
export type MosaicState={processedFrames?:number;markerRebase?:FragmentJoin[];joins?:FragmentJoin[];version?:number;sourceSampleId?:string;areaId:string;instanceKey:string;frames:number;fragments:{id:number;frames:number;width:number;height:number;last:number[];offset:{x:number;y:number};points:string[];frontier:string[]}[]};
export type CampaignMosaic={joins?:FragmentJoin[];offsets?:import('./campaign-map-document').FragmentOffsets;markers?:import('./campaign-markers').CampaignMarker[];state?:MosaicState;sourceSampleId?:string;areaId:string;instanceKey:string;frames:number;status:'first'|'merged'|'separate'|'empty'|'limit';selected:number;colors?:{boundary:number[];frontier:number[]};fragments:MosaicFragment[]};
type Mask={width:number;height:number;bits:Uint8Array;points:number[]};
type Fragment={id:number;frames:number;last:Mask;offset:{x:number;y:number};points:Set<string>;frontier:Set<string>};
export function mapLineMask(image:MapImage,color:readonly number[]=[184,178,239],exclude?:readonly number[]):Mask {
 const width=Math.floor(image.width/2),height=Math.floor(image.height/2),bits=new Uint8Array(width*height),points:number[]=[];
 const targetChroma=Math.max(...color)-Math.min(...color);
 const hue=(r:number,g:number,b:number,c:readonly number[])=>{const mean=(r+g+b)/3,cm=(c[0]!+c[1]!+c[2]!)/3,rr=r-mean,gg=g-mean,bb=b-mean,cr=c[0]!-cm,cg=c[1]!-cm,cb=c[2]!-cm,norm=Math.hypot(rr,gg,bb);return norm<10?-1:(rr*cr+gg*cg+bb*cb)/(norm*Math.max(1,Math.hypot(cr,cg,cb)));};
 const distance=(r:number,g:number,b:number,c:readonly number[])=>Math.hypot(r-c[0]!,g-c[1]!,b-c[2]!);
 for(let y=2;y<image.height-2;y++)for(let x=2;x<image.width-2;x++){const i=(y*image.width+x)*4,r=image.data[i]!,g=image.data[i+1]!,b=image.data[i+2]!;
  if(image.data[i+3]!<128||Math.max(Math.abs(r-color[0]!),Math.abs(g-color[1]!),Math.abs(b-color[2]!))>90)continue;
  if(targetChroma>=20&&hue(r,g,b,color)<.96)continue;
  if(exclude&&(targetChroma>=20?hue(r,g,b,exclude)>=hue(r,g,b,color)-.03:distance(r,g,b,exclude)<=distance(r,g,b,color)+8))continue;
  const value=(r+g+b)/3;let ridge=false;
  const light=(j:number)=>(image.data[j]!+image.data[j+1]!+image.data[j+2]!)/3;
  for(const delta of [8,image.width*8,image.width*8+8,image.width*8-8])if(value-light(i-delta)>10&&value-light(i+delta)>10){ridge=true;break;}
  if(targetChroma<20&&!ridge)continue;
  bits[Math.floor(y/2)*width+Math.floor(x/2)]=1;
 }
 // Short isolated patches and filled surfaces are not treated as map strokes.
 const seen=new Uint8Array(bits.length);for(let i=0;i<bits.length;i++){if(!bits[i]||seen[i])continue;const component=[i];seen[i]=1;let minX=i%width,maxX=minX,minY=Math.floor(i/width),maxY=minY;
  for(let n=0;n<component.length;n++){const q=component[n]!,x=q%width,y=Math.floor(q/width);minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=width||yy>=height)continue;const next=yy*width+xx;if(bits[next]&&!seen[next]){seen[next]=1;component.push(next);}}}
  const w=maxX-minX+1,h=maxY-minY+1;if(component.length<8||Math.max(w,h)<8||(w>6&&h>6&&component.length/(w*h)>.7))for(const q of component)bits[q]=0;
 }
 for(let i=0;i<bits.length;i++)if(bits[i])points.push(i);return{width,height,bits,points};
}
export function matchMapFrames(previous:Mask,current:Mask):{x:number;y:number;score:number}|null {
 if(previous.width!==current.width||previous.height!==current.height||previous.points.length<80||current.points.length<80)return null;
 if(previous.bits.every((value,i)=>value===current.bits[i]))return{x:0,y:0,score:1};
 const {width,height}=current,points=current.points.filter((_,i)=>i%Math.max(1,Math.ceil(current.points.length/240))===0);
 const score=(dx:number,dy:number)=>{let hit=0,valid=0;for(const i of points){const x=i%width+dx,y=Math.floor(i/width)+dy;if(x<1||y<1||x>=width-1||y>=height-1)continue;valid++;if(previous.bits[y*width+x])hit++;else if(previous.bits[y*width+x-1]||previous.bits[y*width+x+1]||previous.bits[(y-1)*width+x]||previous.bits[(y+1)*width+x])hit+=.45;}if(valid<points.length*.6)return 0;let previousVisible=0;for(const p of previousSample){const x=p%width-dx,y=Math.floor(p/width)-dy;if(x>=1&&y>=1&&x<width-1&&y<height-1)previousVisible++;}if(previousVisible<previousSample.length*.4)return 0;const denominator=Math.min(valid,previousVisible/previousSample.length*previous.points.length*points.length/current.points.length);return denominator>=40?Math.min(1,hit/denominator):0;};
 // Vote on translations from observed line points, then verify the strongest peaks.
 const previousSample=previous.points.filter((_,i)=>i%Math.max(1,Math.ceil(previous.points.length/400))===0),currentSample=current.points.filter((_,i)=>i%Math.max(1,Math.ceil(current.points.length/180))===0),votes=new Uint32Array(81*81);
 for(const a of previousSample){const ax=a%width,ay=Math.floor(a/width);for(const b of currentSample){const dx=ax-b%width,dy=ay-Math.floor(b/width);if(Math.abs(dx)>80||Math.abs(dy)>80)continue;const index=(Math.round(dy/2)+40)*81+Math.round(dx/2)+40;votes[index]=(votes[index]??0)+1;}}
 const peaks=Array.from(votes,(_,i)=>i).filter(i=>votes[i]!>0).sort((a,b)=>votes[b]!-votes[a]!).slice(0,32);let best={x:0,y:0,score:0};const candidates:{x:number;y:number;score:number}[]=[],checked=new Set<string>();
 for(const peak of peaks){const cx=(peak%81-40)*2,cy=(Math.floor(peak/81)-40)*2;for(let y=cy-2;y<=cy+2;y++)for(let x=cx-2;x<=cx+2;x++){const candidateKey=`${x},${y}`;if(checked.has(candidateKey))continue;checked.add(candidateKey);const s=score(x,y);candidates.push({x,y,score:s});if(s>best.score)best={x,y,score:s};}}
 const rival=Math.max(0,...candidates.filter(c=>Math.hypot(c.x-best.x,c.y-best.y)>9).map(c=>c.score));
 return best.score>=.78&&best.score-rival>=.07?best:null;
}
function render(fragment:Fragment):MosaicFragment {
 const coordinates=[...new Set([...fragment.points,...fragment.frontier])].map(key=>key.split(',').map(Number) as [number,number]);
 let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;for(const [x,y]of coordinates){minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);}const strokes=(points:Set<string>)=>{let path='';for(const key of points){const [x,y]=key.split(',').map(Number) as [number,number];const right=points.has(`${x+1},${y}`),down=[0,-1,1].find(dx=>points.has(`${x+dx},${y+1}`));if(right)path+=`M${x} ${y}h1 `;if(down!==undefined)path+=`M${x} ${y}l${down} 1 `;if(!right&&down===undefined)path+=`M${x} ${y}h.5 `;}return path;};
 return{id:fragment.id,frames:fragment.frames,path:strokes(fragment.points),frontierPath:strokes(fragment.frontier),viewBox:`${minX-4} ${minY-4} ${maxX-minX+8} ${maxY-minY+8}`,points:fragment.points.size};
}
/** Consumes captured images only; this class has no screen, timer or input ports. */
export class CampaignMosaicBuilder {
 private fragments:Fragment[]=[];private frames=0;private processedFrames=0;private areaId='';private instanceKey='';
 reset(){this.fragments=[];this.frames=0;this.processedFrames=0;this.areaId='';this.instanceKey='';}
 private join(target:Fragment,other:Fragment,dx:number,dy:number):FragmentJoin|null{
  if(Math.abs(dx)>4000||Math.abs(dy)>4000||target.points.size+other.points.size>90000)return null;
  const moved=[...other.points].map(p=>{const [x,y]=p.split(',').map(Number) as [number,number];return{x:x+dx,y:y+dy};});if(moved.some(p=>Math.abs(p.x)>5000||Math.abs(p.y)>5000))return null;
  for(const p of moved)target.points.add(`${p.x},${p.y}`);target.frames+=other.frames;this.fragments=this.fragments.filter(f=>f!==other);return{from:other.id,to:target.id,dx,dy};
 }
 /** Merge only a unique high-confidence translation. Never stretch or interpolate outlines. */
 stitchFragments():FragmentJoin[]{const joins:FragmentJoin[]=[];let changed=true;while(changed){changed=false;outer:for(let i=0;i<this.fragments.length;i++)for(let j=i+1;j<this.fragments.length;j++){const target=this.fragments[i]!,other=this.fragments[j]!,match=matchMapFrames(target.last,other.last);if(!match)continue;const joined=this.join(target,other,target.offset.x+match.x-other.offset.x,target.offset.y+match.y-other.offset.y);if(joined){joins.push(joined);changed=true;break outer;}}}return joins;}

 view(colors:{boundary:number[];frontier:number[]}):CampaignMosaic{return{areaId:this.areaId,instanceKey:this.instanceKey,frames:this.frames,status:'merged',selected:this.fragments.at(-1)?.id??0,colors,state:this.snapshot(),fragments:this.fragments.filter(f=>f.points.size).map(render)};}
 snapshot():MosaicState{return{version:5,processedFrames:this.processedFrames,areaId:this.areaId,instanceKey:this.instanceKey,frames:this.frames,fragments:this.fragments.map(f=>({id:f.id,frames:f.frames,width:f.last.width,height:f.last.height,last:[...f.last.points],offset:{...f.offset},points:[...f.points],frontier:[...f.frontier]}))};}
 retain(fragment:MosaicState['fragments'][number]){const state=this.snapshot(),id=Array.from({length:64},(_,i)=>i+1).find(n=>!state.fragments.some(f=>f.id===n));if(!id)throw Error('Map fragment limit while retaining markers');this.restore({...state,fragments:[...state.fragments,{...fragment,id}]});return id;}
 restore(state:MosaicState){
  if(state?.processedFrames!==undefined&&(!Number.isSafeInteger(state.processedFrames)||state.processedFrames<0))throw Error('Invalid processed frame count');
  if(!state||typeof state.areaId!=='string'||typeof state.instanceKey!=='string'||!Number.isSafeInteger(state.frames)||state.frames<0||!Array.isArray(state.fragments)||state.fragments.length>64)throw Error('Invalid mosaic state');
  const fragments:Fragment[]=state.fragments.map(f=>{
   if(!Number.isInteger(f.id)||f.id<1||f.id>64||!Number.isSafeInteger(f.frames)||f.frames<1||!Number.isInteger(f.width)||!Number.isInteger(f.height)||f.width<1||f.height<1||f.width>600||f.height>400||!f.offset||![f.offset.x,f.offset.y].every(n=>Number.isInteger(n)&&Math.abs(n)<=4000)||!Array.isArray(f.last)||f.last.length>f.width*f.height||!f.last.every(n=>Number.isInteger(n)&&n>=0&&n<f.width*f.height)||![f.points,f.frontier].every(points=>Array.isArray(points)&&points.length<=90000&&points.every(p=>typeof p==='string'&&/^-?\d+,-?\d+$/u.test(p)&&p.split(',').every(n=>Math.abs(Number(n))<=5000))))throw Error('Invalid mosaic fragment state');
   const bits=new Uint8Array(f.width*f.height);for(const n of f.last)bits[n]=1;return{id:f.id,frames:f.frames,last:{width:f.width,height:f.height,bits,points:[...f.last]},offset:{...f.offset},points:new Set(f.points),frontier:new Set(f.frontier)};
  });
  if(new Set(fragments.map(f=>f.id)).size!==fragments.length)throw Error('Duplicate mosaic state');this.areaId=state.areaId;this.instanceKey=state.instanceKey;this.frames=state.frames;this.processedFrames=state.processedFrames??state.frames;this.fragments=fragments;
 }

 add(image:MapImage,areaId:string,instanceKey:string,color?:readonly number[],frontierColor:readonly number[]=[108,176,224]):CampaignMosaic {
  if(this.areaId!==areaId||this.instanceKey!==instanceKey){this.reset();this.areaId=areaId;this.instanceKey=instanceKey;}
  this.processedFrames++;const mask=mapLineMask(image,color,frontierColor),frontier=mapLineMask(image,frontierColor,color??[184,178,239]);const joins:FragmentJoin[]=[];let status:CampaignMosaic['status']='empty',selected=this.fragments.at(-1)?.id??0;
  if(mask.points.length>=80&&mask.points.length<mask.width*mask.height*.2){
   let target:Fragment|undefined,offset:{x:number;y:number}|undefined;
   const matches=this.fragments.flatMap(f=>{const match=matchMapFrames(f.last,mask);return match?[{fragment:f,match}]:[];}).sort((a,b)=>b.match.score-a.match.score);
   if(matches[0]){const anchor=[...matches].sort((a,b)=>a.fragment.id-b.fragment.id)[0]!;target=anchor.fragment;offset={x:target.offset.x+anchor.match.x,y:target.offset.y+anchor.match.y};for(const candidate of matches){if(candidate.fragment===target)continue;const dx=offset.x-candidate.fragment.offset.x-candidate.match.x,dy=offset.y-candidate.fragment.offset.y-candidate.match.y;const direct=matchMapFrames(target.last,candidate.fragment.last);if(direct&&(Math.abs(target.offset.x+direct.x-candidate.fragment.offset.x-dx)>2||Math.abs(target.offset.y+direct.y-candidate.fragment.offset.y-dy)>2))continue;const joined=this.join(target,candidate.fragment,dx,dy);if(joined)joins.push(joined);}}
   if(!target){if(this.fragments.length>=64)status='limit';else{target={id:Array.from({length:64},(_,i)=>i+1).find(id=>!this.fragments.some(f=>f.id===id))!,frames:0,last:mask,offset:{x:0,y:0},points:new Set(),frontier:new Set()};this.fragments.push(target);status=this.frames?'separate':'first';offset={x:0,y:0};}}
   else status='merged';
   if(target&&offset){if(target.points.size+mask.points.length>90000||Math.abs(offset.x)>4000||Math.abs(offset.y)>4000)status='limit';else{target.offset=offset;target.last=mask;target.frontier=new Set(frontier.points.map(i=>`${i%frontier.width+offset!.x},${Math.floor(i/frontier.width)+offset!.y}`));target.frames++;this.frames++;for(const i of mask.points)target.points.add(`${i%mask.width+offset.x},${Math.floor(i/mask.width)+offset.y}`);selected=target.id;}}
  }
  return{joins,state:this.snapshot(),areaId,instanceKey,frames:this.frames,status,selected,colors:{boundary:[...(color??[184,178,239])],frontier:[...frontierColor]},fragments:this.fragments.filter(f=>f.points.size).map(render)};
 }
}
