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

/** Presentation-only metadata: retain the original line for parsing and search. */
export function corruptionUpgradeHeader(text:string):{title:string;tags:string[]}|undefined {
 const match=/^\{\s*(Улучшение от осквернения|Corruption Upgrade|Corruption (?:Implicit )?Modifier|Corrupted Implicit Modifier)\s*(?:[—–-]\s*(.*?))?\s*\}$/iu.exec(text.trim());
 if(!match)return undefined;
 return{title:match[1]!.trim(),tags:(match[2]??'').split(',').map(tag=>tag.trim()).filter(Boolean)};
}

/** Other advanced-copy headers describe a modifier and its flags, not another stat. */
export function itemMetadataHeader(text:string):{title:string;tags:string[]}|undefined{
 if(itemSourceHeader(text))return undefined;
 const match=/^\{\s*([^{}]+?)\s*\}$/u.exec(text.trim());if(!match)return undefined;
 const parts=match[1]!.split(/\s+[—–]\s+/u);
 return {title:parts.shift()!.trim(),tags:parts.flatMap(part=>part.split(',').map(s=>s.trim())).filter(Boolean)};
}
