import { bundledCatalog, resolveBaseType, type BaseCatalog } from '../../market-api/base-catalog';
import type { Lang } from '../../../../shared/types';

export type ItemModGroupKind = 'prefix' | 'suffix';

export type ItemModGroup = {
  kind: ItemModGroupKind;
  /** Название аффикса в кавычках: «Выслеживающий», "Reinforced". */
  affix: string;
  /** Ярус аффикса. В RU подписан «Уровень», в EN — «Tier»; это одно и то же число. */
  tier: number | null;
  /** Теги после тире: «Уклонение, Энергетический щит». */
  tags: string[];
  /** Строка заголовка как есть. */
  header: string;
};

export type ItemMod = {
  text: string;
  /** Число до скобки: +5 в «+5(4-14) к уклонению». */
  value: number | null;
  min: number | null;
  max: number | null;
  /** Текст после значения: «к уклонению». */
  suffix: string;
  group: ItemModGroup | null;
};

export type ItemProperty = {
  label: string;
  value: string;
  /** Пометки в скобках после значения: augmented, unmet. */
  flags: string[];
};

export type PriceNote = {
  raw: string;
  amount: number | null;
  currency: string | null;
};

export type ParsedItem = {
  locale: Lang;
  itemClass: string;
  rarity: string;
  /** Имя редкого/уникального предмета; у валюты и камней его нет. */
  name: string | null;
  /** Базовый тип: у волшебного предмета известные аффиксы удаляются из строки шапки. */
  baseType: string;
  ilvl: number | null;
  stackSize: { current: number | null; max: number | null } | null;
  properties: ItemProperty[];
  mods: ItemMod[];
  groups: ItemModGroup[];
  /** Секции без известной структуры: описания, «Сведения о приспешнике» и т. п. */
  freeText: string[];
  price: PriceNote | null;
  warnings: string[];
  raw: string;
};

const SEPARATOR = /^-{4,}$/;
const CLASS_LINE = /^(Класс предмета|Item Class)\s*:\s*(.+)$/;
const RARITY_LINE = /^(Редкость|Rarity)\s*:\s*(.+)$/;
const NOTE_LINE = /^(Note|Примечание)\s*:\s*(.+)$/;
const PRICE_PATTERN = /~price\s+(\d+(?:[.,]\d+)?)\s+(\S+)/i;
const GROUP_LINE =
  /^\{\s*(Префикс|Суффикс|Prefix Modifier|Suffix Modifier)\s+"([^"]+)"\s*(?:\((?:Уровень|Tier)\s*:\s*(\d+)\s*\))?\s*(?:—\s*(.+?))?\s*\}$/;
const PROPERTY_LINE = /^([^:()]{2,44}):\s*(.+)$/;
const MOD_VALUE = /^([+-]?)(\d+(?:[.,]\d+)?)(?:\(\s*(\d+(?:[.,]\d+)?)\s*-\s*(\d+(?:[.,]\d+)?)\s*\))?\s*(.*)$/;

function num(value: string | undefined): number | null {
  if (value === undefined) return null;
  const parsed = Number.parseFloat(value.replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : null;
}

function splitSections(lines: string[]): string[][] {
  const sections: string[][] = [[]];
  for (const line of lines) {
    if (SEPARATOR.test(line.trim())) {
      sections.push([]);
      continue;
    }
    const last = sections[sections.length - 1];
    if (last && line.trim() !== '') last.push(line.trim());
  }
  return sections.filter((section) => section.length > 0);
}

/** Strip only affixes explicitly identified by advanced item text, at name boundaries. */
function magicBaseType(title: string, groups: ItemModGroup[]): string {
  let base = title;
  for (const kind of ['prefix', 'suffix'] as const) {
    const candidates = [...new Set(groups.filter(group => group.kind === kind).map(group => group.affix.trim()).filter(Boolean))]
      .sort((a, b) => b.length - a.length);
    for (const affix of candidates) {
      const marker = kind === 'prefix' ? affix + ' ' : ' ' + affix;
      const matches = kind === 'prefix' ? base.toLowerCase().startsWith(marker.toLowerCase()) : base.toLowerCase().endsWith(marker.toLowerCase());
      if (!matches) continue;
      const remaining = (kind === 'prefix' ? base.slice(marker.length) : base.slice(0, -marker.length)).trim();
      if (remaining) base = remaining;
      break;
    }
  }
  return base;
}

/**
 * Разбор строки предмета из буфера обмена клиента POE2 1.0.
 *
 * Грамматика подтверждена 31 живым образцом (13 RU и 18 EN в `fixtures/clipboard/`):
 * шапка `Класс предмета|Item Class` и `Редкость|Rarity`, блоки разделены `--------`,
 * группы аффиксов в фигурных скобках с ярусом, значения с диапазоном `+5(4-14) …`.
 */
export function parseItemString(raw: string, catalog?: BaseCatalog): ParsedItem {
  const warnings: string[] = [];
  const lines = raw.split(/\r?\n/);

  const classLine = lines.find((line) => CLASS_LINE.test(line.trim()));
  const rarityLine = lines.find((line) => RARITY_LINE.test(line.trim()));

  if (!classLine || !rarityLine) {
    warnings.push('нет строк класса или редкости — это не строка предмета?');
  }

  const classMatch = classLine ? CLASS_LINE.exec(classLine.trim()) : null;
  const rarityMatch = rarityLine ? RARITY_LINE.exec(rarityLine.trim()) : null;
  const locale: Lang = classMatch?.[1] === 'Item Class' ? 'en' : 'ru';

  const sections = splitSections(lines);
  const header = sections.shift() ?? [];
  const identity = header.filter((line) => !CLASS_LINE.test(line) && !RARITY_LINE.test(line));

  const properties: ItemProperty[] = [];
  const mods: ItemMod[] = [];
  const groups: ItemModGroup[] = [];
  const freeText: string[] = [];
  let price: PriceNote | null = null;
  let ilvl: number | null = null;
  let stackSize: ParsedItem['stackSize'] = null;
  let currentGroup: ItemModGroup | null = null;

  for (const section of sections) {
    currentGroup = null;
    for (const line of section) {
      const note = NOTE_LINE.exec(line);
      if (note?.[2] !== undefined) {
        const priceMatch = PRICE_PATTERN.exec(note[2]);
        price = {
          raw: note[2],
          amount: num(priceMatch?.[1]),
          currency: priceMatch?.[2] ?? null,
        };
        if (!priceMatch) {
          warnings.push(`примечание без "~price N валюта": ${note[2]}`);
        }
        continue;
      }

      const groupMatch = GROUP_LINE.exec(line);
      if (groupMatch?.[1] !== undefined && groupMatch[2] !== undefined) {
        currentGroup = {
          kind: groupMatch[1].toLowerCase().startsWith('префикс') || groupMatch[1] === 'Prefix Modifier' ? 'prefix' : 'suffix',
          affix: groupMatch[2],
          tier: num(groupMatch[3]),
          tags: groupMatch[4] ? groupMatch[4].split(',').map((tag) => tag.trim()).filter(Boolean) : [],
          header: line,
        };
        groups.push(currentGroup);
        continue;
      }

      const propertyMatch = PROPERTY_LINE.exec(line);
      if (propertyMatch?.[1] !== undefined && propertyMatch[2] !== undefined && !currentGroup) {
        const label = propertyMatch[1].trim();
        const value = propertyMatch[2].trim();
        const flags = [...value.matchAll(/\(([^)]+)\)/g)].map((match) => match[1]!.toLowerCase());
        properties.push({ label, value: value.replace(/\s*\([^)]*\)\s*$/, '').trim(), flags });

        if (/^(Уровень предмета|Item Level)$/.test(label)) ilvl = num(value);
        if (/^(Размер стопки|Stack Size)$/.test(label)) {
          const [current, max] = value.split('/');
          stackSize = { current: num(current), max: num(max) };
        }
        continue;
      }

      const modMatch = MOD_VALUE.exec(line) ?? (currentGroup ? MOD_VALUE.exec(line.replace(/^[^0-9+\-]+/, '')) : null);
      if (currentGroup || (modMatch && (modMatch[1] || modMatch[3]))) {
        mods.push({
          text: line,
          value: num(modMatch?.[2]),
          min: num(modMatch?.[3]),
          max: num(modMatch?.[4]),
          suffix: (modMatch?.[5] ?? line).trim(),
          group: currentGroup,
        });
        continue;
      }

      freeText.push(line);
    }
  }

  return {
    locale,
    itemClass: classMatch?.[2]?.trim() ?? 'unknown',
    rarity: rarityMatch?.[2]?.trim() ?? 'unknown',
    name: identity.length > 1 ? identity[0]! : null,
    baseType: normalizeRarity(rarityMatch?.[2]?.trim() ?? '') === 'magic' && identity.length === 1
      ? (resolveBaseType(identity[0]!, catalog?.locale === locale ? catalog : bundledCatalog(locale), classMatch?.[2]?.trim()) ?? magicBaseType(identity[0]!, groups))
      : identity.at(-1) ?? 'unknown',
    ilvl,
    stackSize,
    properties,
    mods,
    groups,
    freeText,
    price,
    warnings,
    raw,
  };
}

/** Ключ локализации для заголовков: RU и EN пишут одно и то же разными словами. */
export function normalizeRarity(rarity: string): string {
  const map: Record<string, string> = {
    Редкий: 'rare',
    Обычный: 'normal',
    Волшебный: 'magic',
    Уникальный: 'unique',
    Валюта: 'currency',
    Камень: 'gem',
    'Камень умения': 'gem',
    'Камень поддержки': 'gem',
    'Skill Gem': 'gem',
    'Support Gem': 'gem',
    Rare: 'rare',
    Normal: 'normal',
    Magic: 'magic',
    Unique: 'unique',
    Currency: 'currency',
    Quest: 'quest', 'Quest Item':'quest', 'Предмет задания':'quest', 'Вещи для заданий':'quest',
    Gem: 'gem',
  };
  return map[rarity] ?? rarity.toLowerCase();
}
