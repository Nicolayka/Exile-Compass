export const campaignMarkerKinds=['checkpoint','exit','boss','portal','altar','waypoint','note'] as const;
export type CampaignMarkerKind=typeof campaignMarkerKinds[number];
export type CampaignMarker={id:string;fragmentId:number;x:number;y:number;kind:CampaignMarkerKind;label:string};
export const campaignMarkerSymbols:Record<CampaignMarkerKind,string>={checkpoint:'◆',exit:'➜',boss:'☠',portal:'◎',altar:'✦',waypoint:'◇',note:'●'};
export function validCampaignMarkers(raw:unknown):raw is CampaignMarker[]{return Array.isArray(raw)&&raw.length<=300&&raw.every(m=>m&&typeof m.id==='string'&&/^[a-zA-Z0-9-]{1,60}$/u.test(m.id)&&Number.isInteger(m.fragmentId)&&m.fragmentId>=1&&m.fragmentId<=64&&[m.x,m.y].every(n=>Number.isFinite(n)&&Math.abs(n)<10000)&&campaignMarkerKinds.includes(m.kind)&&typeof m.label==='string'&&m.label.length<=80)&&new Set(raw.map(m=>m.id)).size===raw.length;}

export function moveJoinedMarkers(markers:CampaignMarker[],joins:import('./campaign-mosaic').FragmentJoin[]=[]){let result=markers;for(const join of joins)result=result.map(m=>m.fragmentId===join.from?{...m,fragmentId:join.to,x:m.x+join.dx,y:m.y+join.dy}:m);return result;}
