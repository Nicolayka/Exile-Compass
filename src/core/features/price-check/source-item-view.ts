import { highlightRequirements, type CharacterStats } from './requirements';
import { copiedGemSockets } from './gem-sockets';
import { itemSourceHeader, itemSourceKinds, type ItemSourceKind } from './item-sources';
import { itemTextSegments, type ItemTextSegment } from './item-text';
import { normalizeRarity, type ParsedItem, type ItemProperty } from './item-parser';
import {questItemHint,type QuestItemHint} from '../quest-items';
export type SourceItemLine = { text: string; lineIndex: number; separator: boolean; segments?: ItemTextSegment[]; sourceKind?: ItemSourceKind };
export type SourceItemView = { title: string[]; itemClass: string; rarity: string; properties: ItemProperty[]; sockets?: number; dangerMods?: string[]; lines?: SourceItemLine[];questHint?:QuestItemHint };
/** Presentation of the copied item, retaining its original magic title and rolled property values. */
export function sourceItemView(item: ParsedItem, character?: CharacterStats): SourceItemView {
  const header: string[] = [];
  for (const raw of item.raw.split(/\r?\n/)) {
    const line = raw.trim();
    if (/^-{4,}$/.test(line)) break;
    if (line && !/^(Класс предмета|Item Class|Редкость|Rarity)\s*:/.test(line)) header.push(line);
  }
  const lines: SourceItemLine[] = []; let body = false;
  const sourceKinds = itemSourceKinds(item.raw);
  item.raw.split(/\r?\n/).forEach((raw, lineIndex) => {
    const text = raw.trim();
    if (!body) { if (/^-{4,}$/.test(text)) body = true; return; }
    if (!text || itemSourceHeader(text)) return;
    const original = itemTextSegments(text);
    const segments = /^(Требуется|Requires)\s*:/u.test(text) ? highlightRequirements(original, character) : original;
    lines.push({ text: segments.map(segment => segment.text).join(''), segments, lineIndex, sourceKind: sourceKinds.get(lineIndex), separator: /^-{4,}$/.test(text) });
  });
  const hint=questItemHint(item);
  return { lines, ...(hint?{questHint:hint}:{}), ...(normalizeRarity(item.rarity) === 'gem' ? { sockets: copiedGemSockets(item.raw) } : {}), title: header.length ? header : [item.name, item.baseType].filter((value): value is string => !!value), itemClass: item.itemClass, rarity: normalizeRarity(item.rarity), properties: item.properties.map(property => ({ ...property, flags: [...property.flags] })) };
}
