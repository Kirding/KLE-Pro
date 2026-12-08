import { plateSize, renderKeycap } from './render'
import type { KeyboardMeta, RawKey } from './types'

function xml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function pixels(style: Record<string, string>, name: string) {
  return Number.parseFloat(style[name] ?? '0') || 0
}

function legendLines(html: string) {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&')
    .split('\n')
}

function textAnchor(index: number) {
  const column = index % 3
  if (column === 1 || index === 10) return 'middle'
  if (column === 2 || index === 11) return 'end'
  return 'start'
}

function textX(index: number, x: number, width: number) {
  const anchor = textAnchor(index)
  if (anchor === 'middle') return x + width / 2
  if (anchor === 'end') return x + width - 2
  return x + 2
}

function textY(index: number, y: number, height: number) {
  if (index >= 9) return y + height + 12
  const row = Math.floor(index / 3)
  if (row === 0) return y + 12
  if (row === 1) return y + height / 2
  return y + height - 4
}

export function layoutSvg(keys: RawKey[], meta: Pick<KeyboardMeta, 'backcolor' | 'radii'>) {
  const size = plateSize(keys)
  const margin = 8
  const width = size.width + margin * 2
  const height = size.height + margin * 2
  const radius = (meta.radii || '6px').replace(/[^\d.]/g, '') || '6'
  const groups = keys.map((key) => {
    const model = renderKeycap(key)
    const shapes = model.layers.map((layer) => {
      const x = pixels(layer.style, 'left')
      const y = pixels(layer.style, 'top')
      const boxWidth = pixels(layer.style, 'width')
      const boxHeight = pixels(layer.style, 'height')
      const fill = layer.className === 'keyborder' && key.decal ? 'none' : layer.style.backgroundColor || 'none'
      const stroke = layer.className === 'keytop' ? 'rgba(0,0,0,0.1)' : layer.className === 'keyborder' ? '#111' : 'none'
      const dash = key.decal && layer.className === 'keyborder' ? ' stroke-dasharray="3 2"' : ''
      return `<rect x="${x}" y="${y}" width="${boxWidth}" height="${boxHeight}" rx="${pixels(layer.style, 'borderRadius')}" fill="${xml(fill)}" stroke="${stroke}" stroke-width="${layer.className === 'keyseam' ? 0 : 1}"${dash}/>`
    })
    const labelBoxX = pixels(model.labelsStyle, 'left') + pixels(model.labelsStyle, 'padding')
    const labelBoxY = pixels(model.labelsStyle, 'top') + pixels(model.labelsStyle, 'padding')
    const texts = model.labels.flatMap((label) => {
      const lines = legendLines(label.html)
      const size = label.index >= 9 ? 10 : 6 + 2 * label.size
      const anchor = textAnchor(label.index)
      const x = textX(label.index, labelBoxX, model.labelWidth)
      const y = textY(label.index, labelBoxY, model.labelHeight)
      return lines.map((line, lineIndex) => (
        `<text x="${x}" y="${y + lineIndex * size}" fill="${xml(label.color)}" font-size="${size}" font-family="Helvetica, Arial, sans-serif" text-anchor="${anchor}" dominant-baseline="${label.index >= 3 && label.index <= 8 ? 'middle' : 'auto'}">${xml(line)}</text>`
      ))
    })
    const opacity = key.ghost ? ' opacity="0.5"' : ''
    const origin = (model.style.transformOrigin ?? '0px 0px').split(' ').map((value) => Number.parseFloat(value) || 0)
    const transform = key.rotation_angle ? ` transform="rotate(${key.rotation_angle} ${origin[0]} ${origin[1]})"` : ''
    return `<g class="${xml(model.className)}"${opacity}${transform}>${shapes.join('')}${texts.join('')}</g>`
  })
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" rx="${radius}" fill="${xml(meta.backcolor || '#eeeeee')}"/><g transform="translate(${margin},${margin})">${groups.join('')}</g></svg>`
}

export function layoutFileBase(name: string) {
  const cleaned = name.toLowerCase().replace(/[/?<>\\:*|":\t]+/g, '-').replace(/^(con|prn|aux|nul|com\d|lpt\d)$/i, '')
  return cleaned || 'keyboard-layout'
}
