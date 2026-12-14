import type { ItemStatRow } from '../market-api/stat-catalog';
import type { SourceItemView } from '../price-check/source-item-view';
import type { ItemTooltip, TooltipLine } from '../price-check/tooltip';

const itemName = (name: string) => name.normalize('NFC').trim().replace(/\s+/gu, ' ').toLowerCase();

export function capturedOfferTooltip(offerName: string, item: SourceItemView, rows: ItemStatRow[]): ItemTooltip | undefined {
  const expected = itemName(offerName);
  if (!expected || !item.title.length || ![item.title[0]!, item.title.join(' ')].some(name => itemName(name) === expected)) return undefined;
  const lines: TooltipLine[] = item.title.map((text, index) => ({ text, kind: index === 0 ? 'name' : 'type' }));
  const rowsByLine = new Map(rows.map(row => [row.lineIndex, row]));
  for (const line of item.lines ?? []) {
    if (line.separator) continue;
    const row = rowsByLine.get(line.lineIndex);
    const kind = /^(Требуется|Requires)\s*:/iu.test(line.text) ? 'requirement'
      : /^(Дарует умение|Grants Skill)\s*:/iu.test(line.text) ? 'skill'
      : line.sourceKind || row?.sourceKind === 'explicit' ? 'mod' : 'property';
    const affix = row?.affix?.kind ?? (line.sourceKind === 'implicit' ? 'implicit' : undefined);
    lines.push({ text: line.text, kind, affix, segments: line.segments?.map(segment => ({
      text: segment.text, tone: segment.tone === 'normal' ? 'value' : segment.tone,
    })) });
  }
  return {
    lines,
    frameType: item.rarity ? item.rarity.charAt(0).toUpperCase() + item.rarity.slice(1) : null,
    width: null,
    height: null,
    sockets: item.sockets,
  };
}
