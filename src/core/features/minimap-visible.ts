import {mapLineMask,type MapImage} from './campaign-mosaic';
/** Conservative confidence check for the regular dark minimap panel. */
export function visibleMinimap(image:MapImage,colors:{boundary:number[];frontier:number[]}):boolean {
 const {width,height,data}=image;if(width<100||height<100||width/height<.6||width/height>1.8)return false;
 let dark=0,total=0,gold=0;
 for(let y=0;y<height;y+=2)for(let x=0;x<width;x+=2){const i=(y*width+x)*4,r=data[i]!,g=data[i+1]!,b=data[i+2]!;if(x<width*.1||x>width*.9||y<height*.1||y>height*.9){total++;if((r+g+b)/3<130)dark++;}if(Math.abs(x-width/2)<width*.2&&Math.abs(y-height/2)<height*.2&&r>150&&g>70&&g<235&&b<130&&r-g>10&&g-b>20)gold++;}
 if(!total||dark/total<.6||gold<2)return false;
 const walls=mapLineMask(image,colors.boundary,colors.frontier),frontier=mapLineMask(image,colors.frontier,colors.boundary),points=[...walls.points,...frontier.points];
 if(points.length<60||points.length>walls.width*walls.height*.15)return false;
 let minX=walls.width,minY=walls.height,maxX=0,maxY=0;for(const p of points){minX=Math.min(minX,p%walls.width);minY=Math.min(minY,Math.floor(p/walls.width));maxX=Math.max(maxX,p%walls.width);maxY=Math.max(maxY,Math.floor(p/walls.width));}
 return maxX-minX>walls.width*.25&&maxY-minY>walls.height*.25;
}
