export type PackingPiece = { index: number; width: number; height: number; score: number };
export type PackedRelic = PackingPiece & { x: number; y: number };
export type PackingPlan = { pieces: PackedRelic[]; score: number };
export type RelicBoard={width:number;height:number;blocked:number[];target:string;target2:string;weight:number};
export function validRelicBoard(value:unknown):value is RelicBoard{
 if(!value||typeof value!=='object')return false;const b=value as RelicBoard;
 return Number.isInteger(b.width)&&b.width>=1&&b.width<=8&&Number.isInteger(b.height)&&b.height>=1&&b.height<=5&&Array.isArray(b.blocked)&&b.blocked.length<=40&&b.blocked.every(n=>Number.isInteger(n)&&n>=0&&n<b.width*b.height)&&[b.target,b.target2].every(t=>typeof t==='string'&&t.length<=1000)&&Number.isFinite(b.weight)&&b.weight>0&&b.weight<=100;
}
/** Bounded beam search: valid placements, no rotation; best result found, not a proof of optimality. */
export function packRelics(width:number,height:number,blocked:number[],pieces:PackingPiece[],beam=128):PackingPlan[] {
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||width>8||height<1||height>5||blocked.some(n=>!Number.isInteger(n)||n<0||n>=width*height)||pieces.length>100||new Set(pieces.map(p=>p.index)).size!==pieces.length||pieces.some(p=>![p.index,p.width,p.height].every(Number.isInteger)||p.width<1||p.height<1||p.width>8||p.height>5||!Number.isFinite(p.score))||!Number.isInteger(beam)||beam<1||beam>512)throw Error('relicPack.invalid');
  type State=PackingPlan&{mask:bigint};
  let states:State[]=[{pieces:[],score:0,mask:blocked.reduce((m,n)=>m|(1n<<BigInt(n)),0n)}];
  for(const piece of [...pieces].filter(p=>p.score>0).sort((a,b)=>b.score-a.score||a.index-b.index)){
    const candidates=[...states];
    for(const state of states)for(let y=0;y<=height-piece.height;y++)for(let x=0;x<=width-piece.width;x++){
      let mask=0n;for(let dy=0;dy<piece.height;dy++)for(let dx=0;dx<piece.width;dx++)mask|=1n<<BigInt((y+dy)*width+x+dx);
      if(!(state.mask&mask))candidates.push({mask:state.mask|mask,pieces:[...state.pieces,{...piece,x,y}],score:state.score+piece.score});
    }
    const unique=new Map<string,State>();
    for(const candidate of candidates.sort((a,b)=>b.score-a.score||a.pieces.length-b.pieces.length)){const key=String(candidate.mask);if(!unique.has(key))unique.set(key,candidate);if(unique.size>=beam)break;}
    states=[...unique.values()];
  }
  return states.slice(0,3).map(({pieces,score})=>({pieces,score}));
}
