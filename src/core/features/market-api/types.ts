import type { ParsedItem } from '../price-check/item-parser';
import type { ItemTooltip } from '../price-check/tooltip';
import type { ComparisonItem } from '../price-check/comparison';

/** Ответ поиска: `id` нужен как параметр query для fetch. */
export type SearchResult = {
  id: string;
  complexity: number | null;
  total: number | null;
  result: string[];
};

/** Объявление из ответа fetch. Поля взяты из живого ответа 13.12.2026. */
export type TradeListing = {
  id: string;
  whisper?: string | null;
  /** listing.stash.name — имя секции у продавца, а не номер вкладки. */
  tabName: string | null;
  /** Перевод 0-based координат API в 1-based, как в логе клиента и в UI. */
  column: number | null;
  row: number | null;
  price: { amount: number; currency: string } | null;
  account: { name: string; online: boolean; language?: import('../../platform/client-log/trade-languages').TradeLanguage } | null;
  indexed: string | null;
  method: string | null;
  item: {
    name: string | null;
    typeLine: string | null;
    baseType: string | null;
    rarity: string | null;
    ilvl: number | null;
    width: number | null;
    height: number | null;
    league: string | null;
    /** Готов к отрисовке в виде, близком к игровому окну предмета. */
    tooltip: ItemTooltip;
    comparison?: ComparisonItem;
  };
};

export type ListingResponse = { result: TradeListing[] };

/** Тело POST на `/api/trade2/search/poe2/<Лига>` — подтверждено живым запросом. */
export type SearchBody = {
  query: {
    status: { option: 'any' | 'online' | 'onlineleague' };
    type?: string;
    name?: string;
    stats?: Array<{
      type: 'and' | 'or' | 'count';
      value?: { min?: number; max?: number };
      filters: Array<{ id: string; value?: { min?: number; max?: number }; disabled: boolean }>;
      disabled: boolean;
    }>;
    filters?: Record<string, unknown>;
  };
  sort: Record<string, 'asc' | 'desc'>;
};

export type QueryBuildResult = {
  body: SearchBody;
  /** Тексты модификаторов, для которых нет id: они не попали в запрос. */
  unresolved: string[];
  /** Части запроса, форма которых не подтверждена живым обращением к API. */
  assumptions: string[];
};

export type { ParsedItem };
