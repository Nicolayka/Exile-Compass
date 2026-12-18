import { predecessors, trialRoute, type TrialRoom } from './endgame';
import { sekhemaScores } from './sekhema-catalog';
export type TrialLiveState = { current: number; target?: number; avoided: number[]; passed: number[]; opacity: number; labels: boolean };
export const initialTrialLiveState = (): TrialLiveState => ({ current: 0, avoided: [], passed: [], opacity: 70, labels: true });
export function trialProjectionReady(rooms: readonly TrialRoom[], viewport: {width:number;height:number}): boolean {
  return rooms.length > 0 && viewport.width > 0 && viewport.height > 0 && rooms.every(room => room.projection &&
    [room.projection.x, room.projection.y, room.projection.aspect].every(Number.isFinite) && room.projection.x >= 0 && room.projection.x <= 1 && room.projection.y >= 0 && room.projection.y <= 1 && room.projection.aspect > 0 && Math.abs(viewport.width / viewport.height / room.projection.aspect - 1) <= .02);
}
export function trialProjectionModel(rooms: readonly TrialRoom[], state: TrialLiveState, viewport: {width:number;height:number}) {
  if (!trialProjectionReady(rooms, viewport)) return { rooms: [], links: [] };
  const available = rooms.map(room => ({ ...room, from: predecessors(room).map(id => id === state.current ? 0 : id).join(', '), blocked: room.blocked || state.avoided.includes(room.id) || room.id <= state.current }));
  const route = state.target ? trialRoute(available, state.target).route?.ids ?? [] : [];
  const nodes = rooms.map(room => {
    const scores = room.effects === undefined ? room : sekhemaScores(room.effects);
    const tone = room.blocked || state.avoided.includes(room.id) ? 'avoid' : state.current === room.id ? 'current' : state.passed.includes(room.id) ? 'passed' : state.target === room.id ? 'target' : scores.risk > 0 ? 'danger' : scores.reward > 0 ? 'good' : 'neutral';
    return { ...room, x: room.projection!.x * viewport.width, y: room.projection!.y * viewport.height, radius: Math.max(8, Math.min(100, (room.projection!.radius ?? 19 / viewport.width) * viewport.width)), tone };
  });
  const path = [state.current, ...route];
  const links = nodes.flatMap(to => predecessors(to).flatMap(id => {
    const from = nodes.find(room => room.id === id);
    return from ? [{ from, to, route: path.some((room, index) => room === id && path[index + 1] === to.id) }] : [];
  }));
  return { rooms: nodes, links };
}
