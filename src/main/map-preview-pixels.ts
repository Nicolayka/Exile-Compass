import {inflateSync} from 'node:zlib';
import type {MapImage} from '../core/features/campaign-mosaic';
export function decodeMapPreview(source:string):MapImage {
 const bytes=Buffer.from(source.split(',')[1]??'','base64');if(bytes.length>6_000_000||bytes.length<33||bytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a')throw Error('Invalid PNG');
 let width=0,height=0,channels=0;const chunks:Buffer[]=[];
 for(let offset=8;offset+12<=bytes.length;){const length=bytes.readUInt32BE(offset),type=bytes.toString('ascii',offset+4,offset+8);if(length>bytes.length-offset-12)throw Error('Invalid chunk');const chunk=bytes.subarray(offset+8,offset+8+length);if(type==='IHDR'){if(chunk.length!==13)throw Error('Invalid header');width=chunk.readUInt32BE(0);height=chunk.readUInt32BE(4);channels=chunk[9]===6?4:chunk[9]===2?3:0;if(chunk[8]!==8||chunk[12]!==0)throw Error('Unsupported PNG');}if(type==='IDAT')chunks.push(chunk);offset+=length+12;if(type==='IEND')break;}
 if(!channels||width<1||height<1||width>1200||height>800)throw Error('Invalid preview size');
 const stride=width*channels,raw=inflateSync(Buffer.concat(chunks),{maxOutputLength:(stride+1)*height});if(raw.length!==(stride+1)*height)throw Error('Invalid pixels');
 const unpacked=new Uint8Array(stride*height),data=new Uint8Array(width*height*4);
 const paeth=(a:number,b:number,c:number)=>{const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);return pa<=pb&&pa<=pc?a:pb<=pc?b:c;};
 for(let y=0;y<height;y++){const filter=raw[y*(stride+1)]!;if(filter>4)throw Error('Invalid filter');for(let x=0;x<stride;x++){const i=y*stride+x,a=x>=channels?unpacked[i-channels]!:0,b=y?unpacked[i-stride]!:0,c=y&&x>=channels?unpacked[i-stride-channels]!:0;unpacked[i]=(raw[y*(stride+1)+x+1]!+(filter===1?a:filter===2?b:filter===3?Math.floor((a+b)/2):filter===4?paeth(a,b,c):0))&255;}}
 for(let i=0;i<width*height;i++){data[i*4]=unpacked[i*channels]!;data[i*4+1]=unpacked[i*channels+1]!;data[i*4+2]=unpacked[i*channels+2]!;data[i*4+3]=channels===4?unpacked[i*channels+3]!:255;}return{width,height,data};
}
