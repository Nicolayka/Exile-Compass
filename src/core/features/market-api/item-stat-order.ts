import type {ItemStatRow} from './stat-catalog';
/** Common item tooltip order, not affix tier/header order. Unknown stats stay stable. */
export function itemStatPriority(row:ItemStatRow):number{
 const ids=row.candidates.flatMap(c=>c.alternativeIds??[c.id]).map(id=>id.split('.').at(-1));
 const order=['stat_809229260','stat_2144192055','stat_3489782002','stat_4015621042','stat_3299347043','stat_1050105434','stat_4080418644','stat_3261801346','stat_328541901','stat_587431675','stat_2375316951','stat_3372524247','stat_4220027924','stat_1671376347','stat_2923486259'];
 const ranks=ids.map(id=>order.indexOf(id!)).filter(n=>n>=0);if(ranks.length)return Math.min(...ranks)*10;
 if(/^(?:[\d.,()%+–— -]+(?:повышение|увеличение) (?:брони|уклонения)|[\d.,()%+–— -]+increased (?:Armour|Evasion|Energy Shield))/iu.test(row.text)&&!/(?:также|also|от |against|отклон)/iu.test(row.text))return 35;
 return 1000;
}
