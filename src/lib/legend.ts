const ALLOWED = new Set(['br', 'b', 'i', 'span', 'hr'])

function escapeHtml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
}

function iconTag(tag: string) {
  const match = /class\s*=\s*['"]([^'"]+)['"]/i.exec(tag)
  const classes = (match?.[1] ?? '')
    .split(/\s+/)
    .filter((name) => name === 'fa' || name === 'fas' || name === 'far' || name === 'fab' || name.startsWith('fa-'))
  return classes.length > 0 ? `<i class="${classes.join(' ')}">` : '<i>'
}

/** Keep the small set of legend tags KLE layouts actually use. */
export function legendHtml(value: string) {
  const pattern = /<\/?\s*(br|b|i|span|hr)\b[^<>]*?\/?>/gi
  let cursor = 0
  let html = ''
  for (const match of value.matchAll(pattern)) {
    const index = match.index ?? 0
    html += escapeHtml(value.slice(cursor, index))
    const name = (match[1] ?? '').toLowerCase()
    if (ALLOWED.has(name)) {
      if (match[0].startsWith('</')) html += `</${name}>`
      else if (name === 'br' || name === 'hr') html += `<${name}>`
      else if (name === 'i') html += iconTag(match[0])
      else html += `<${name}>`
    }
    cursor = index + match[0].length
  }
  html += escapeHtml(value.slice(cursor))
  return html
}
