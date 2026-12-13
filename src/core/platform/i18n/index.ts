import type { Lang } from '../../../shared/types';

export type PluralForms = { one: string; few: string; many: string; other: string };
export type Dictionary = Record<string, string | PluralForms>;
export type Dictionaries = Partial<Record<Lang, Dictionary>>;
export type Vars = Record<string, string | number>;

const FALLBACK_LANG: Lang = 'ru';

function isPlural(value: string | PluralForms): value is PluralForms {
  return typeof value !== 'string';
}

function interpolate(template: string, vars: Vars): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : whole,
  );
}

/**
 * Переводчик строк интерфейса (F-80…F-87).
 * Плюрализация через Intl.PluralRules: для русского нужны формы one/few/many/other.
 */
export class I18n {
  private readonly pluralRules: Partial<Record<Lang, Intl.PluralRules>> = {};
  private missing = new Set<string>();

  constructor(
    private readonly dictionaries: Dictionaries,
    private lang: Lang = FALLBACK_LANG,
  ) {}

  get language(): Lang {
    return this.lang;
  }

  setLang(lang: Lang): void {
    this.lang = lang;
  }

  /**
   * Строка по ключу. При отсутствии строки в активном языке берётся резервный и пропуск запоминается:
   * молчаливый фолбэк прячет непереведённую строку, а требование F-81 — чтобы таких не было.
   */
  t(key: string, vars: Vars = {}, count?: number): string {
    const inActive = this.dictionaries[this.lang]?.[key];
    const inFallback = this.dictionaries[FALLBACK_LANG]?.[key];
    const entry = inActive ?? inFallback;

    if (entry === undefined) {
      this.missing.add(`${this.lang}:${key}`);
      return key;
    }
    if (inActive === undefined) {
      this.missing.add(`${this.lang}:${key}`);
    }

    // Плюрализацию считаем по языку, из которого взята строка: формы «один/много» у ru и en разные.
    const sourceLang = inActive !== undefined ? this.lang : FALLBACK_LANG;
    const template = isPlural(entry) ? this.pickPlural(entry, sourceLang, count) : entry;
    return interpolate(template, vars);
  }

  private pickPlural(forms: PluralForms, lang: Lang, count: number | undefined): string {
    if (count === undefined) {
      return forms.other;
    }
    const rules = (this.pluralRules[lang] ??= new Intl.PluralRules(lang));
    const category = rules.select(count);
    return forms[category as keyof PluralForms] ?? forms.other;
  }

  /** Ключи, которые не нашлись при предыдущих вызовах — используется тестами и диагностикой. */
  get missingKeys(): string[] {
    return [...this.missing].sort();
  }

  /** Ключи active-языка, которых нет в другом языке, и наоборот (F-81: ни одной непереведённой строки). */
  diff(a: Lang, b: Lang): { onlyInA: string[]; onlyInB: string[] } {
    const keysA = new Set(Object.keys(this.dictionaries[a] ?? {}));
    const keysB = new Set(Object.keys(this.dictionaries[b] ?? {}));
    return {
      onlyInA: [...keysA].filter((key) => !keysB.has(key)).sort(),
      onlyInB: [...keysB].filter((key) => !keysA.has(key)).sort(),
    };
  }
}
