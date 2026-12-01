/** "Uso de inteligência artificial" → "uso-de-inteligencia-artificial" (ASCII, for heading ids/anchors). */
export function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/** Slugs for a list of titles, unique within the list ("privacidade", "privacidade-2"). */
export function uniqueSlugs(titles: string[]): string[] {
  const seen = new Map<string, number>()
  return titles.map(t => {
    const base = slugify(t) || 'secao'
    const n = (seen.get(base) ?? 0) + 1
    seen.set(base, n)
    return n === 1 ? base : `${base}-${n}`
  })
}
