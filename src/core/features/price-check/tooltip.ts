import type { Lang } from '../../../shared/types';
import { socketCountText } from './item-text';

/**
 * Ответ сайта торговли выдаёт имена свойств и тексты модификаторов с двуязычной разметкой:
 * `[Spirit|Дух]`, `15% увеличение [Spirit|духа]`. Живой ответ 13.12.2026 подтверждает формат
 * `[English|Русское]` в обеих локалях запроса.
 */
export function stripBilingual(text: string, lang: Lang): string {
  return text.replace(/\[([^\[\]|]+)\|([^\[\]|]+)\]/g, (_whole, en: string, ru: string) =>
    lang === 'ru' ? ru : en,
  );
}

/**
 * Рамка тултипа. В живом ответе 13.12.2026 пришло `frameType: 2` и `frameTypeId: "Rare"`,
 * то есть строка лежит в frameTypeId. Числовая таблица ниже подтверждена только для 2 → Rare;
 * остальные значения предположены по порядку и помечены как неподтверждённые — если строка есть,
 * число не используется вовсе.
 */
const FRAME_BY_ID: Record<number, string> = {
  0: 'Normal',
  1: 'Magic',
  2: 'Rare',
  3: 'Unique',
  4: 'Gem',
  5: 'Currency',
  6: 'Divination',
  7: 'Divination',
  8: 'Quest',
};

function resolveFrameType(item: Record<string, any>): string | null {
  if (typeof item.frameTypeId === 'string' && item.frameTypeId !== '') return item.frameTypeId;
  return typeof item.frameType === 'number' ? (FRAME_BY_ID[item.frameType] ?? null) : null;
}

export type TooltipSegment = { text: string; tone: 'label' | 'value' | 'augmented' | 'unmet' };
export type TooltipLine = { text: string; kind: 'name' | 'type' | 'property' | 'requirement' | 'mod' | 'skill' | 'meta' | 'note'; segments?: TooltipSegment[]; affix?: 'prefix' | 'suffix' | 'implicit' };

export function listingAffix(parts: readonly { tier?: unknown }[]): { kind: 'prefix' | 'suffix'; tier?: number } | undefined {
  const tiers = parts.map(part => typeof part?.tier === 'string' ? /^([PS])(\d+)$/iu.exec(part.tier) : null);
  const first = tiers[0];
  if (!first || !tiers.every(tier => tier?.[1]?.toUpperCase() === first[1]?.toUpperCase())) return undefined;
  const kind = first[1]?.toUpperCase() === 'P' ? 'prefix' : 'suffix';
  const tier = tiers.every(part => part?.[2] === first[2]) ? Number(first[2]) : undefined;
  return { kind, tier };
}

export type ItemTooltip = {
  lines: TooltipLine[];
  /** Тип рамки из ответа сайта: Rare, Magic, Unique… — по нему подбирается цвет имени. */
  frameType: string | null;
  width: number | null;
  height: number | null;
  sockets?: number;
};

function valuesToString(values: unknown): string {
  if (!Array.isArray(values)) return '';
  return values
    .map((pair) => (Array.isArray(pair) ? String(pair[0]) : String(pair)))
    .filter((value) => value !== '')
    .join(', ');
}

/**
 * Сбор тултипа предмета из ответа `fetch` в виде, близком к игровому окну предмета:
 * имя, базовый тип, свойства, требования, уровень предмета, модификаторы, даруемые умения, примечание.
 */
export function buildTooltip(item: Record<string, any>, note: string | null, lang: Lang): ItemTooltip {
  const lines: TooltipLine[] = [];

  const name = typeof item.name === 'string' ? item.name.trim() : '';
  if (name !== '') lines.push({ text: stripBilingual(name, lang), kind: 'name' });

  const typeLine = typeof item.typeLine === 'string' ? item.typeLine.trim() : '';
  if (typeLine !== '') lines.push({ text: stripBilingual(typeLine, lang), kind: 'type' });

  for (const property of item.properties ?? []) {
    const label = stripBilingual(String(property.name ?? ''), lang);
    const rawValues = stripBilingual(valuesToString(property.values), lang);
    const socketText = socketCountText(`${label}: ${rawValues}`);
    const values = socketText.slice(label.length + 2);
    const segments: TooltipSegment[] | undefined = values === '' ? undefined : socketText !== `${label}: ${rawValues}` ? [
      { text: `${label}: `, tone: 'label' }, { text: values, tone: 'value' },
    ] : [
      { text: `${label}: `, tone: 'label' },
      ...(Array.isArray(property.values) ? property.values : []).flatMap((pair: unknown, index: number) => {
        const value = Array.isArray(pair) ? String(pair[0]) : String(pair);
        const tone: TooltipSegment['tone'] = Array.isArray(pair) && pair[1] === 1 ? 'augmented' : 'value';
        return [{ text: (index > 0 ? ', ' : '') + stripBilingual(value, lang), tone }];
      }),
    ];
    lines.push({ text: values === '' ? label : `${label}: ${values}`, kind: 'property', segments });
  }

  const requirements = (item.requirements ?? [])
    .map((requirement: Record<string, any>) => `${stripBilingual(String(requirement.name ?? ''), lang)} ${valuesToString(requirement.values)}`.trim())
    .filter((text: string) => text !== '');
  if (requirements.length > 0) {
    const label = `${lang === 'ru' ? 'Требуется' : 'Requires'}: `;
    const value = stripBilingual(requirements.join(', '), lang);
    lines.push({ text: label + value, kind: 'requirement', segments: [{ text: label, tone: 'label' }, { text: value, tone: 'value' }] });
  }

  if (Number.isFinite(item.ilvl)) {
    lines.push({ text: `${lang === 'ru' ? 'Уровень предмета' : 'Item Level'}: ${item.ilvl}`, kind: 'meta' });
  }

  for (const mod of Array.isArray(item.implicitMods) ? item.implicitMods : []) {
    const description = typeof mod === 'string' ? mod : typeof mod?.description === 'string' ? mod.description : '';
    if (description.trim()) lines.push({ text: stripBilingual(description, lang), kind: 'mod', affix: 'implicit' });
  }
  for (const field of ['explicitMods', 'craftedMods', 'fracturedMods', 'desecratedMods', 'enchantMods']) {
    for (const mod of Array.isArray(item[field]) ? item[field] : []) {
      const description = typeof mod === 'string' ? mod : typeof mod?.description === 'string' ? mod.description : '';
      if (!description.trim()) continue;
      const affix = listingAffix(Array.isArray(mod?.mods) ? mod.mods : [])?.kind;
      lines.push({ text: stripBilingual(description, lang), kind: 'mod', ...(affix ? { affix } : {}) });
    }
  }

  const skills = (item.grantedSkills ?? [])
    .map((skill: Record<string, any>) => valuesToString(skill.values))
    .filter((text: string) => text !== '');
  if (skills.length > 0) {
    lines.push({ text: lang === 'ru' ? 'Даруемые умения' : 'Granted Skills', kind: 'meta' });
    for (const skill of skills) lines.push({ text: skill, kind: 'skill' });
  }

  if (note) lines.push({ text: stripBilingual(note, lang), kind: 'note' });

  return {
    lines,
    frameType: resolveFrameType(item),
    ...(resolveFrameType(item) === 'Gem' && Array.isArray(item.sockets) && item.sockets.length <= 5 ? { sockets: item.sockets.length } : {}),
    width: Number.isFinite(item.w) ? item.w : null,
    height: Number.isFinite(item.h) ? item.h : null,
  };
}

/** Цвет имени по типу рамки — как в игре: редкий жёлтый, волшебный синий, уникальный золотой. */
export function nameColorClass(frameType: string | null): string {
  const map: Record<string, string> = {
    Unique: 'tone-unique',
    Rare: 'tone-rare',
    Magic: 'tone-magic',
    Normal: 'tone-normal',
    Currency: 'tone-currency',
    Gem: 'tone-gem',
    Divination: 'tone-divination',
    Quest: 'tone-quest',
  };
  return map[frameType ?? ''] ?? 'tone-normal';
}
