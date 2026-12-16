import { expect, it } from 'vitest';
import { calibrateFloor, floorPlan, scanTrialFloor, scanTrialFloorAuto } from '../../../src/core/features/trial-scan';

it('detects room frames and visible branches without connecting an unlinked room', () => {
  const width = 222, height = 140;
  const data = new Uint8ClampedArray(width * height * 4);
  const centers = [[34, 70], [104, 35], [104, 105], [181, 35], [181, 105]] as const;
  const segments = [[0, 1], [0, 2], [1, 3]] as const;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const offset = (y * width + x) * 4;
      for (const [a, b] of segments) {
        const [ax, ay] = centers[a], [bx, by] = centers[b];
        const fraction = (x - ax) / (bx - ax);
        if (fraction >= 0 && fraction <= 1 && Math.abs(y - (ay + fraction * (by - ay))) < 1.5) data.set([164, 87, 30, 255], offset);
      }
      for (const [cx, cy] of centers) {
        const radius = Math.hypot(x - cx, y - cy);
        if (radius < 8) data.set([25, 30, 25, 255], offset);
        else if (radius <= 12) data.set([215, 187, 108, 255], offset);
      }
    }
  }
  const image = { width, height, data };
  const points = [{ x: 2, y: 2 }, { x: 218, y: 136 }, { x: 34, y: 70 }, { x: 44, y: 70 }, { x: 68, y: 53 }];
  const calibration = calibrateFloor(image, points, 'right');
  expect(calibration).not.toBeNull();
  const rooms = floorPlan(scanTrialFloor(image, calibration!));
  expect(rooms.map(room => room.from)).toEqual(['0', '1', '1', '2', '?']);
  expect(scanTrialFloor({ ...image, width: width - 1 }, calibration!)).toEqual([]);
});

it('rejects decorative diagonals across two rows and interrupted gold traces', () => {
  const width=260,height=220,data=new Uint8ClampedArray(width*height*4);
  const centers=[[40,50],[40,150],[120,50],[120,150],[200,50],[200,150]];
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const offset=(y*width+x)*4;
    data.set([140,115,80,255],offset);
    const straight=(x>=40&&x<=120&&Math.abs(y-50)<1.5)||(x>=120&&x<=200&&Math.abs(y-150)<1.5);
    const interrupted=x>=120&&x<=200&&Math.abs(y-50)<1.5&&x%8<5;
    const diagonal=x>=120&&x<=200&&Math.abs(y-(50+(x-120)*1.25))<1.5;
    if(straight||interrupted||diagonal)data.set([190,150,55,255],offset);
    for(const [cx,cy] of centers){
      const r=Math.hypot(x-cx!,y-cy!);
      if(r<8)data.set([25,28,30,255],offset);
      else if(r<=12)data.set([115,110,105,255],offset);
    }
  }
  const rooms=scanTrialFloorAuto({width,height,data});
  expect(rooms).toHaveLength(6);
  const near=(x:number,y:number)=>rooms.find(p=>Math.hypot(p.x-x,p.y-y)<4)!;
  expect(near(120,50).parents).toContain(near(40,50).id);
  expect(near(200,150).parents).toEqual([near(120,150).id]);
  expect(near(200,50).parents).toEqual([]);
});

it('keeps short dim gold connectors in the original pixels without connecting an absent branch', () => {
  const width=960,height=400,data=new Uint8ClampedArray(width*height*4);
  const centers=[[100,180],[230,180],[360,260],[490,260]];
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const offset=(y*width+x)*4;
    data.set([140,115,80,255],offset);
    for(let i=0;i<2;i++){
      const [ax,ay]=centers[i]!,[bx,by]=centers[i+1]!,t=(x-ax!)/(bx!-ax!);
      if(t>=0&&t<=1&&Math.abs(y-(ay!+t*(by!-ay!)))<(i===0?2:1.1))data.set(i===0?[190,150,55,255]:[90,68,25,255],offset);
    }
    for(const [cx,cy] of centers){
      const r=Math.hypot(x-cx!,y-cy!);
      if(r<34)data.set([25,28,30,255],offset);
      else if(r<=41)data.set([100,100,105,255],offset);
    }
  }
  const rooms=scanTrialFloorAuto({width,height,data});
  expect(rooms).toHaveLength(4);
  expect(rooms.map(p=>p.parents.length)).toEqual([0,1,1,0]);
});

it('automatically finds gold, purple and gray rooms on textured parchment without background markers', () => {
  const width=480,height=300,data=new Uint8ClampedArray(width*height*4);
  const centers=[[70,150],[170,90],[170,210],[280,90],[280,210],[390,150]];
  const colors=[[190,155,65],[115,75,145],[90,93,96]];
  const links=[[0,1],[0,2],[1,3],[2,4],[3,5]];
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const noise=((x*17+y*31)%23)-11,offset=(y*width+x)*4;
    data.set([130+noise,105+noise,70+noise,255],offset);
    for(const [a,b] of links){
      const [ax,ay]=centers[a!]!,[bx,by]=centers[b!]!,t=(x-ax!)/(bx!-ax!);
      if(t>=0&&t<=1&&Math.abs(y-(ay!+t*(by!-ay!)))<2)data.set([190,150,55,255],offset);
    }
    for(const [i,center] of centers.entries()){
      const r=Math.hypot(x-center[0]!,y-center[1]!);
      if(r<16)data.set([28,30,31,255],offset);
      else if(r<=20)data.set([...colors[i%3]!,255],offset);
    }
  }
  const rooms=scanTrialFloorAuto({width,height,data});
  expect(rooms).toHaveLength(6);
  for(const [x,y] of centers)expect(rooms.some(p=>Math.hypot(p.x-x!,p.y-y!)<4)).toBe(true);
  expect(rooms.reduce((sum,p)=>sum+p.parents.length,0)).toBe(5);
  const enlarged=new Uint8ClampedArray(width*height*16);
  for(let y=0;y<height*2;y++)for(let x=0;x<width*2;x++){
    const source=(Math.floor(y/2)*width+Math.floor(x/2))*4;
    enlarged.set(data.subarray(source,source+4),(y*width*2+x)*4);
  }
  const largeRooms=scanTrialFloorAuto({width:width*2,height:height*2,data:enlarged});
  expect(largeRooms).toHaveLength(6);
  for(const [x,y] of centers)expect(largeRooms.some(p=>Math.hypot(p.x-x!*2,p.y-y!*2)<8)).toBe(true);
  const shadowed = new Uint8ClampedArray(data);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++)for(let channel=0;channel<3;channel++){
    const i=(y*width+x)*4+channel;
    shadowed[i]=Math.round(data[i]!*(0.25+0.75*x/width));
  }
  const before = new Uint8ClampedArray(shadowed);
  const shadowRooms=scanTrialFloorAuto({width,height,data:shadowed});
  expect(shadowRooms).toHaveLength(6);
  for(const [x,y] of centers)expect(shadowRooms.some(p=>Math.hypot(p.x-x!,p.y-y!)<4)).toBe(true);
  expect(shadowRooms.reduce((sum,p)=>sum+p.parents.length,0)).toBe(5);
  expect(shadowed).toEqual(before);
  // Separate ink/gold flecks on an existing column must not become a room,
  // even when sixteen coarse radial samples happen to match all of them.
  for(let y=18;y<=72;y++)for(let x=253;x<=307;x++){
    for(let k=0;k<16;k++){
      const angle=k*Math.PI/8,dx=Math.cos(angle),dy=Math.sin(angle);
      if(Math.hypot(x-(280+dx*18),y-(45+dy*18))<1.6)data.set([200,170,75,255],(y*width+x)*4);
      if(Math.hypot(x-(280+dx*12.6),y-(45+dy*12.6))<1.6)data.set([30,30,30,255],(y*width+x)*4);
    }
  }
  expect(scanTrialFloorAuto({width,height,data})).toHaveLength(6);
  // A circular decoration between established columns is not a new column.
  for(let y=125;y<=175;y++)for(let x=200;x<=250;x++){
    const r=Math.hypot(x-225,y-150),i=(y*width+x)*4;
    if(r<16)data.set([28,30,31,255],i);
    else if(r<=20)data.set([100,100,105,255],i);
  }
  expect(scanTrialFloorAuto({width,height,data})).toHaveLength(6);
  expect(scanTrialFloorAuto({width,height,data:new Uint8ClampedArray(width*height*4)})).toEqual([]);
},20_000); // Several full pixel fixtures run together, including under CI CPU contention.
