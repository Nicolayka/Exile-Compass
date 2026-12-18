import {it,expect} from 'vitest';
import {FarmJournal,farmActivity,type FarmVisit} from '../../src/core/features/farm-journal';
import {farmCsv} from '../../src/core/features/farm-report';
const enter=(area:string,seed=1,pid=42)=>`2026/12/18 02:00:00 1 ab12 [DEBUG Client ${pid}] Generating level 75 area "${area}" with seed ${seed}`;
it('classifies current Atlas area IDs without confusing a town or an unknown area with a map',()=>{
 for(const name of ['MapCabaret','MapCloister','MapDomicile','MapGhetto','MapMausoleum','MapMezzanine','MapPlaza','MapSeptic','MapWharf','MapBirdColony','MapCrypt'])expect(farmActivity(name,75),name).toBe('atlas');
 expect(farmActivity('Hideout',75)).toBe('other');expect(farmActivity('unknown',75)).toBe('other');
 const journal=new FarmJournal();journal.observe(enter('MapCabaret'),1000);expect(journal.snapshot(90).current?.activity).toBe('atlas');
});
it('resumes one instance through a hideout without counting idle time and separates a new seed',()=>{
 const journal=new FarmJournal();journal.observe(enter('MapWorldsBeach'),1000);journal.observe(enter('Hideout'),4000);
 expect(journal.snapshot(90).current).toBeNull();journal.observe(enter('MapWorldsBeach'),10000);journal.finish(12000);
 expect(journal.snapshot(90).history).toHaveLength(1);expect(journal.snapshot(90).history[0]!.durationMs).toBe(5000);
 journal.observe(enter('MapWorldsBeach',2),13000);expect(journal.snapshot(90).current!.id).not.toBe(journal.snapshot(90).history[0]!.id);
});
it('links a subarea and keeps its time separate from its parent',()=>{
 const journal=new FarmJournal();journal.observe(enter('MapWorldsBeach'),1000);const parent=journal.snapshot(90).current!.id;
 journal.observe(enter('ExpeditionLogbook',2),3000);expect(journal.snapshot(90).current).toMatchObject({activity:'expedition',parentId:parent});
 journal.observe(enter('MapWorldsBeach'),5000);journal.finish(7000);
 expect(journal.snapshot(90).history.reduce((sum,run)=>sum+run.durationMs,0)).toBe(6000);
 expect(farmActivity('G2_13',22)).toBe('sekhema');expect(farmActivity('Ultimatum',75)).toBe('chaos');
});
it('checkpoints current time and resumes without counting time while the overlay was closed',()=>{
 let saved:FarmVisit[]=[];const first=new FarmJournal([],history=>{saved=structuredClone(history);});first.observe(enter('MapWorldsBeach'),1000);first.checkpoint(4000,true);
 const second=new FarmJournal(saved);second.resumeFromRecent([enter('MapWorldsBeach')],42,100000);second.finish(102000);
 expect(second.snapshot(90).history[0]!.durationMs).toBe(5000);
});
it('keeps unavailable metrics absent, validates explicit observations and exports escaped CSV',()=>{
 const journal=new FarmJournal();journal.observe(enter('MapWorldsBeach'),1000);const id=journal.snapshot(90).current!.id!;
 expect(journal.snapshot(90).current!.kills).toBeUndefined();
 expect(journal.action({kind:'kills',id,start:100,end:90},2000)).toBe(false);
 expect(journal.action({kind:'kills',id,start:100,end:130},2000)).toBe(true);
 expect(journal.action({kind:'experience',id,start:1000,end:1600},2000)).toBe(true);
 expect(journal.action({kind:'currency',id,text:'Item Class: Stackable Currency\nRarity: Currency\nExalted Orb\n--------\nStack Size: 2/20'},2000)).toBe(true);
 expect(journal.snapshot(90).current!.currency?.[0]).toMatchObject({id:'exalted',amount:2,source:'manual'});
 expect(journal.action({kind:'note',id,text:'=1+1'},2000)).toBe(true);journal.finish(3000);
 const csv=farmCsv(journal.snapshot(90).history);expect(csv).toContain("\"'=1+1\"");expect(csv).toContain('Experience (manual)');expect(csv).toContain('2 exalted');
});
