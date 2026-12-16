/** Synthetic room rings and three connections; no screenshot or personal game data. */
export function trialFloorFixture(){
 const width=222,height=140,data=new Uint8ClampedArray(width*height*4);
 const centers=[[34,70],[104,35],[104,105],[181,35],[181,105]] as const,segments=[[0,1],[0,2],[1,3]] as const;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const offset=(y*width+x)*4;
  for(const [a,b] of segments){const [ax,ay]=centers[a],[bx,by]=centers[b],fraction=(x-ax)/(bx-ax);if(fraction>=0&&fraction<=1&&Math.abs(y-(ay+fraction*(by-ay)))<1.5)data.set([164,87,30,255],offset);}
  for(const [cx,cy] of centers){const radius=Math.hypot(x-cx,y-cy);if(radius<8)data.set([25,30,25,255],offset);else if(radius<=12)data.set([215,187,108,255],offset);}
 }
 return {width,height,data};
}
