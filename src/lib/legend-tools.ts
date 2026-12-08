import type { Key } from './types'

const align = {
  hmask: 0x0f,
  hcenter: 0x00,
  left: 0x01,
  right: 0x02,
  vmask: 0xf0,
  vcenter: 0x00,
  top: 0x10,
  bottom: 0x20,
}

export const alignButtons = [
  { icon: '↖', flags: align.left | align.top },
  { icon: '↑', flags: align.hcenter | align.top },
  { icon: '↗', flags: align.right | align.top },
  { icon: '←', flags: align.left | align.vcenter },
  { icon: '●', flags: align.hcenter | align.vcenter },
  { icon: '→', flags: align.right | align.vcenter },
  { icon: '↙', flags: align.left | align.bottom },
  { icon: '↓', flags: align.hcenter | align.bottom },
  { icon: '↘', flags: align.right | align.bottom },
]

export const legendWipes = [
  { id: 'all', re: /.*/, decals: false },
  { id: 'alphas', re: /^[A-Za-z]$/, decals: false },
  { id: 'numbers', re: /^[0-9]*$/, decals: false },
  { id: 'punctuation', re: /^[`~!@#$%^&*()_=\-+[\]{};:'",.<>/?\\|]$/, decals: false },
  { id: 'function', re: /F\d\d?/, decals: false },
  { id: 'specials', re: /<.*>/, decals: false },
  { id: 'others', re: /^[^A-Za-z0-9`~!@#$%^&*()_=\-+[\]{};:'",.<>/?\\|]$|^[A-Za-z\s][A-Za-z\s]+$|&#.*|&.*?;/, decals: false },
  { id: 'decals', re: /.*/, decals: true },
] as const

export type LegendWipeId = (typeof legendWipes)[number]['id']

function replaceLabel(key: Key, index: number, value: string) {
  const labels = key.labels.slice()
  labels[index] = value
  key.labels = labels
}

function moveLabel(key: Key, from: number, to: number) {
  const labels = key.labels.slice()
  const colors = key.textColor.slice()
  const sizes = key.textSize.slice()
  labels[to] = labels[from] ?? ''
  labels[from] = ''
  colors[to] = colors[from]
  colors[from] = undefined
  sizes[to] = sizes[from]
  sizes[from] = undefined
  key.labels = labels
  key.textColor = colors
  key.textSize = sizes
}

function alignRow(key: Key, flags: number, left: number, middle: number, right: number) {
  if (flags === align.left) {
    if (!key.labels[left]) {
      moveLabel(key, middle, left)
      moveLabel(key, right, middle)
    }
    if (!key.labels[left]) moveLabel(key, middle, left)
  } else if (flags === align.right) {
    if (!key.labels[right]) {
      moveLabel(key, middle, right)
      moveLabel(key, left, middle)
    }
    if (!key.labels[right]) moveLabel(key, middle, right)
  } else if (flags === align.hcenter) {
    if (key.labels[left] && !key.labels[middle] && !key.labels[right]) moveLabel(key, left, middle)
    if (key.labels[right] && !key.labels[middle] && !key.labels[left]) moveLabel(key, right, middle)
  }
}

export function wipeLegends(keys: Key[], id: LegendWipeId) {
  const wipe = legendWipes.find((item) => item.id === id)
  if (!wipe) return
  for (const key of keys) {
    if (key.decal !== wipe.decals) continue
    for (let index = 0; index < 12; index += 1) {
      const label = key.labels[index]
      if (!label) continue
      replaceLabel(key, index, label.replace(wipe.re, ''))
    }
  }
}

export function alignLegends(keys: Key[], flags: number) {
  for (const key of keys) {
    if (key.decal) continue
    for (let index = 0; index < 12; index += 3) {
      alignRow(key, flags & align.hmask, index, index + 1, index + 2)
    }
    for (let index = 0; index < 3; index += 1) {
      alignRow(key, (flags & align.vmask) >> 4, index, index + 3, index + 6)
    }
  }
}

export function unhideDecals(keys: Key[]) {
  for (const key of keys) {
    if (!key.decal) continue
    key.decal = false
  }
}

export function moveLegends(keys: Key[], from: number, to: number) {
  if (from < 0 || to < 0 || from === to) return
  for (const key of keys) {
    if (key.decal || !key.labels[from] || key.labels[to]) continue
    moveLabel(key, from, to)
  }
}

export function swapColors(keys: Key[]) {
  for (const key of keys) {
    const color = key.color
    key.color = key.default.textColor
    key.default = { ...key.default, textColor: color }
    key.textColor = []
  }
}

export function swapSizes(keys: Key[]) {
  for (const key of keys) {
    const width = key.width
    key.width = key.width2
    key.width2 = width
    const height = key.height
    key.height = key.height2
    key.height2 = height
    key.x += key.x2
    key.y += key.y2
    key.x2 = -key.x2
    key.y2 = -key.y2
  }
}
