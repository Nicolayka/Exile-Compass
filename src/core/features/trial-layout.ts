import { predecessors, type TrialRoom } from './endgame';

/** Use captured geometry whenever available; links do not define room positions. */
export function trialRoomLayout(rooms: readonly TrialRoom[]) {
  const captured=rooms.filter(room=>room.position);
  if(captured.length){
    const minX=Math.min(...captured.map(r=>r.position!.x)),minY=Math.min(...captured.map(r=>r.position!.y));
    const maxX=Math.max(...captured.map(r=>r.position!.x)),maxY=Math.max(...captured.map(r=>r.position!.y));
    const scale=480/Math.max(120,maxX-minX,maxY-minY);
    let extra=0;
    return rooms.map(room=>({ ...room,
      x:room.position?28+(room.position.x-minX)*scale:28+(maxX-minX)*scale+68,
      y:room.position?25+(room.position.y-minY)*scale:25+extra++*48,
    }));
  }
  // Legacy/manual plans have no screenshot coordinates. Keep their old layout
  // until they are scanned again, rather than fabricating original positions.
  const depths=new Map<number,number>([[0,-1]]),columns=new Map<number,number>();
  for(const room of [...rooms].sort((a,b)=>a.id-b.id))depths.set(room.id,1+Math.max(...predecessors(room).map(id=>depths.get(id)??-1)));
  return rooms.map(room=>{
    const col=depths.get(room.id)!,row=columns.get(col)??0;columns.set(col,row+1);
    return {...room,x:28+col*68,y:25+row*48};
  });
}
