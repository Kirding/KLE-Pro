const BLOCKED = /<\/|<!|expression\s*\(|javascript\s*:|vbscript\s*:|behavior\s*:|-moz-binding|position\s*:\s*(fixed|sticky)/i
const GOOGLE_FONT = /^@import\s+url\(\s*['"]https:\/\/fonts\.googleapis\.com\/css2?\?[^)'"]+['"]\s*\)\s*;?$/i

export function prepareCustomCss(input: string) {
  try {
    return { css: sanitizeCustomCss(input), error: '' }
  } catch (error) {
    return { css: '', error: error instanceof Error ? error.message : 'Invalid CSS' }
  }
}

/** Scope author CSS to the key plate and drop rules that can leave the page. */
export function sanitizeCustomCss(input: string): string {
  const css = input.replace(/\/\*[\s\S]*?\*\//g, ' ')
  if (!css.trim()) return ''
  if (BLOCKED.test(css)) throw new Error('This CSS uses a blocked pattern')
  return splitTopLevel(css).map(sanitizeRule).filter(Boolean).join('\n')
}

function splitTopLevel(css: string) {
  const rules: string[] = []
  let current = ''
  let depth = 0
  let quote = ''
  for (let index = 0; index < css.length; index += 1) {
    const char = css[index] ?? ''
    if (quote) {
      current += char
      if (char === quote && css[index - 1] !== '\\') quote = ''
      continue
    }
    if (char === '"' || char === "'") {
      quote = char
      current += char
      continue
    }
    if (char === '{') depth += 1
    if (char === '}') depth = Math.max(0, depth - 1)
    current += char
    if (depth === 0 && (char === '}' || (char === ';' && !current.includes('{')))) {
      const trimmed = current.trim()
      if (trimmed) rules.push(trimmed)
      current = ''
    }
  }
  if (current.trim()) throw new Error('Custom CSS has an unclosed rule')
  return rules
}

function sanitizeRule(rule: string): string {
  if (/^@import\b/i.test(rule)) {
    if (!GOOGLE_FONT.test(rule)) throw new Error('Only Google Fonts imports are allowed')
    return rule.endsWith(';') ? rule : `${rule};`
  }
  const open = rule.indexOf('{')
  const close = rule.lastIndexOf('}')
  if (open < 0 || close < open) throw new Error('Custom CSS has an unclosed rule')
  const header = rule.slice(0, open).trim()
  const body = scrubUrls(rule.slice(open + 1, close))
  if (/^@font-face\b/i.test(header)) return `@font-face {${body}}`
  if (/^@media\b/i.test(header) || /^@supports\b/i.test(header)) {
    return `${header} {${sanitizeCustomCss(body)}}`
  }
  if (header.startsWith('@')) throw new Error(`Unsupported rule ${header.split(/\s/)[0] ?? '@'}`)
  const selectors = splitSelectors(header).map(prefixSelector)
  return `${selectors.join(', ')} {${body}}`
}

function splitSelectors(header: string) {
  const selectors: string[] = []
  let current = ''
  let depth = 0
  for (const char of header) {
    if (char === '(') depth += 1
    if (char === ')' && depth > 0) depth -= 1
    if (char === ',' && depth === 0) {
      if (current.trim()) selectors.push(current.trim())
      current = ''
    } else {
      current += char
    }
  }
  if (current.trim()) selectors.push(current.trim())
  if (selectors.length === 0) throw new Error('Custom CSS is missing a selector')
  return selectors
}

function prefixSelector(selector: string) {
  if (selector === '#keyboard-bg' || selector === '.plate') return '.plate'
  return `.plate .key ${selector}`
}

function scrubUrls(body: string) {
  return body.replace(/url\(\s*(['"]?)(.*?)\1\s*\)/gi, (match, _quote: string, url: string) => {
    const value = url.trim()
    if (/^https:\/\//i.test(value) || /^data:(?:font|image)\//i.test(value)) return match
    throw new Error('Only https and font or image data URLs are allowed')
  })
}
