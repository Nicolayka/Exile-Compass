export type ItemSourceKind = 'implicit' | 'explicit' | 'unique';
/** Advanced-copy group labels describe subsequent modifiers, not separate stats. */
export function itemSourceHeader(text: string): ItemSourceKind | undefined {
  if (/^\{\s*(Уникальное свойство|Уникальный модификатор|Unique Modifier)(?=\s|\})/iu.test(text)) return 'unique';
  if (/^\{\s*(Собственное свойство|Implicit Modifier)(?=\s|\})/iu.test(text)) return 'implicit';
  if (/^\{\s*(Префикс|Суффикс|Prefix Modifier|Suffix Modifier)(?=\s|\})/iu.test(text)) return 'explicit';
  return undefined;
}
export function itemSourceKinds(raw: string): Map<number, ItemSourceKind> {
  const result = new Map<number, ItemSourceKind>();
  let current: ItemSourceKind | undefined;
  raw.split(/\r?\n/).forEach((rawLine, index) => {
    const line = rawLine.trim();
    if (/^-{4,}$/.test(line)) { current = undefined; return; }
    const header = itemSourceHeader(line);
    if (header) { current = header; return; }
    if (current && line) result.set(index, current);
  });
  return result;
}
