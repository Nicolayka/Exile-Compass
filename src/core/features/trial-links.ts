export type TrialLink = { from: number; to: number };
type Node = { id: number; x: number; y: number; parents: number[]; entry: boolean };
export function nearestTrialRoom<T extends Node>(nodes: readonly T[], x: number, y: number, tolerance: number): T | undefined {
  return nodes.filter(node => Math.hypot(node.x-x,node.y-y)<=tolerance)
    .sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0];
}
export function trialLink(a: number, b: number): TrialLink | undefined {
  return a===b ? undefined : {from:Math.min(a,b),to:Math.max(a,b)};
}
export function editTrialLink<T extends Node>(nodes: readonly T[], link: TrialLink, action: 'add'|'remove'|'toggle', previous?: TrialLink): T[] {
  if(link.from>=link.to || !nodes.some(n=>n.id===link.from)||!nodes.some(n=>n.id===link.to))return [...nodes];
  return nodes.map(node=>{
    let parents=[...node.parents];
    if(previous&&node.id===previous.to)parents=parents.filter(id=>id!==previous.from);
    if(node.id===link.to){
      const exists=parents.includes(link.from);
      parents=action==='remove'||(action==='toggle'&&exists)?parents.filter(id=>id!==link.from):[...new Set([...parents,link.from])].sort((a,b)=>a-b);
    }
    return {...node,parents,entry:parents.length?false:node.entry};
  });
}
