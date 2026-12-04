export function normalizeSearch(value: string | number | null | undefined): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

export function matchesSearch(
  query: string,
  values: (string | number | null | undefined)[],
): boolean {
  const normalizedQuery = normalizeSearch(query);

  if (!normalizedQuery) {
    return true;
  }

  const searchableText = values.map((value) => normalizeSearch(value)).join(' ');

  return normalizedQuery.split(' ').every((word) => searchableText.includes(word));
}
