/** Точность, с которой приложение знает, где лежит предмет. См. PRODUCT.md §2.3.1. */
export type LocationAccuracy = 'confirmed' | 'inferred' | 'unknown';

/** Логическое положение предмета в тайнике: вкладка плюс ячейка сетки. */
export type StashLocation = {
  /** Порядковый номер вкладки в ленте, начиная с 1. */
  tabIndex: number;
  tabName: string;
  /** Тип вкладки из data/tab-grids.json: currency, quad, maps и т. д. */
  tabKind: string;
  /** Колонка и строка внутри сетки, отсчёт от 1. */
  column: number;
  row: number;
  accuracy: LocationAccuracy;
};

export type TabGrid = {
  kind: string;
  columns: number | null;
  rows: number | null;
  /** true — значения подтверждены на живом клиенте; false — заглушка из спецификации. */
  verified: boolean;
  note?: string;
};
