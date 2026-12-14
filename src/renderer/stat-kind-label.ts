export function statKindLabel(kind: string, t: (key: string) => string): string {
  const key = 'price.filters.kind.' + kind;
  const label = t(key);
  return label === key ? t('price.filters.kind.unknown') : label;
}
