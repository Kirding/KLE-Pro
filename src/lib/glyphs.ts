export interface Glyph {
  name: string
  html: string
}

/** Pull :before/:after content rules out of author CSS for the glyph picker. */
export function glyphsFromCss(css: string): Glyph[] {
  const glyphs: Glyph[] = []
  const pattern = /\.([A-Za-z0-9_-]+)\s*:(?:before|after)\s*\{([^}]*)\}/g
  for (const match of css.matchAll(pattern)) {
    const name = match[1] ?? ''
    const body = match[2] ?? ''
    const content = /content:\s*(?:"((?:\\.|[^"])*)"|'((?:\\.|[^'])*)')/.exec(body)
    const text = (content?.[1] ?? content?.[2] ?? '').replace(/\\(["'])/g, '$1')
    glyphs.push({ name, html: text || `<i class="${name}"></i>` })
  }
  return glyphs
}
