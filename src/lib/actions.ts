import { round10 } from './copy'
import { keyBox, type Box } from './render'
import { sortKeys, withIds, deserialize } from './serial'
import type { Key, Keyboard, KeyboardMeta, RawKey } from './types'

export interface EditorState {
  keyboard: Keyboard
  selectedIds: string[]
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value))
}

function round2(value: number) {
  return round10(value, -2)
}

export function selectedKeys(state: EditorState) {
  const ids = new Set(state.selectedIds)
  return state.keyboard.keys.filter((key) => ids.has(key.id))
}

export function primaryKey(state: EditorState) {
  const id = state.selectedIds[state.selectedIds.length - 1]
  return state.keyboard.keys.find((key) => key.id === id)
}

function blankKey(): Key {
  const key = withIds({
    meta: {
      backcolor: '#eeeeee', name: '', author: '', notes: '', radii: '',
      switchMount: '', switchBrand: '', switchType: '',
    },
    keys: [{
      x: 0, y: 0, x2: 0, y2: 0, width: 1, height: 1, width2: 1, height2: 1,
      rotation_angle: 0, rotation_x: 0, rotation_y: 0,
      labels: [], textColor: [], textSize: [],
      default: { textColor: '#000000', textSize: 3 },
      color: '#cccccc', profile: '', nub: false, ghost: false, stepped: false, decal: false,
      sm: '', sb: '', st: '',
    }],
  }).keys[0]
  if (!key) throw new Error('Failed to create a key')
  return key
}

function whereToAdd(state: EditorState, nextLine: boolean) {
  const primary = primaryKey(state)
  const keys = state.keyboard.keys
  if (!nextLine && primary && keys.length > 0) {
    const ordered = sortKeys(keys.slice())
    const last = ordered[ordered.length - 1]
    if (last && primary.x === last.x) {
      let x = primary.x + Math.max(primary.width, primary.width2 || 0)
      let y = primary.y
      if (x >= 23) {
        x = 0
        y += 1
      }
      return { x, y }
    }
  }
  let y = -1
  for (const key of keys) {
    if (!primary || (key.rotation_angle === primary.rotation_angle && key.rotation_x === primary.rotation_x && key.rotation_y === primary.rotation_y)) {
      y = Math.max(y, key.y)
    }
  }
  return { x: 0, y: y + 1 }
}

export function addKey(state: EditorState, partial?: Partial<RawKey>) {
  const pos = whereToAdd(state, false)
  const key = blankKey()
  const primary = primaryKey(state)
  if (primary) {
    key.color = primary.color
    key.textColor = primary.textColor.slice()
    key.textSize = primary.textSize.slice()
    key.default = { ...primary.default }
    key.profile = primary.profile
    key.rotation_angle = primary.rotation_angle
    key.rotation_x = primary.rotation_x
    key.rotation_y = primary.rotation_y
  }
  if (partial) {
    const { labels, textColor, textSize, default: defaults, x, y, ...rest } = partial
    Object.assign(key, rest)
    if (labels) key.labels = Array.from({ length: 12 }, (_, index) => labels[index] ?? '')
    if (textColor) key.textColor = textColor.slice()
    if (textSize) key.textSize = textSize.slice()
    if (defaults) key.default = { ...key.default, ...defaults }
    key.x = (x ?? 0)
    key.y = (y ?? 0)
  }
  key.x += pos.x
  key.y += pos.y
  if (partial?.width2 == null) key.width2 = key.width
  if (partial?.height2 == null) key.height2 = key.height
  state.keyboard.keys.push(key)
  state.selectedIds = [key.id]
  return key
}

export function addPrototypes(state: EditorState, prototypes: Partial<RawKey> | Partial<RawKey>[]) {
  const list = Array.isArray(prototypes) ? prototypes : [prototypes]
  const added: string[] = []
  for (const prototype of list) {
    added.push(addKey(state, prototype).id)
  }
  state.selectedIds = added
}

export function addKeys(state: EditorState, count: number) {
  const added: string[] = []
  const total = Math.max(1, Math.min(100, Math.round(count)))
  for (let index = 0; index < total; index += 1) {
    const key = addKey(state)
    added.push(key.id)
  }
  state.selectedIds = added
}

export function deleteSelected(state: EditorState) {
  if (state.selectedIds.length === 0) return
  const keys = sortKeys(state.keyboard.keys)
  const indexes = state.selectedIds
    .map((id) => keys.findIndex((key) => key.id === id))
    .filter((index) => index >= 0)
    .sort((a, b) => a - b)
  if (indexes.length === 0) return
  const next = keys[(indexes[indexes.length - 1] ?? 0) + 1]
  for (let index = indexes.length - 1; index >= 0; index -= 1) {
    keys.splice(indexes[index] ?? 0, 1)
  }
  state.keyboard.keys = keys
  let fallback = next
  if (!fallback || !keys.includes(fallback)) fallback = keys[Math.max(0, (indexes[0] ?? 1) - 1)]
  state.selectedIds = fallback ? [fallback.id] : []
}

export function moveKeys(state: EditorState, dx: number, dy: number) {
  const keys = selectedKeys(state)
  if (keys.length === 0 || (dx === 0 && dy === 0)) return
  if (dx < 0 || dy < 0) {
    for (const key of keys) {
      if (key.x + dx < 0 || key.y + dy < 0 || key.x + key.x2 + dx < 0 || key.y + key.y2 + dy < 0) return
    }
  }
  for (const key of keys) {
    key.x = round2(Math.max(0, key.x + dx))
    key.y = round2(Math.max(0, key.y + dy))
  }
}

export function resizeKeys(state: EditorState, dx: number, dy: number) {
  for (const key of selectedKeys(state)) {
    applyKey(key, key, 'width', round2(Math.max(1, key.width + dx)))
    applyKey(key, key, 'height', round2(Math.max(1, key.height + dy)))
  }
}

export function rotateKeys(state: EditorState, delta: number) {
  for (const key of selectedKeys(state)) {
    let angle = (key.rotation_angle + delta + 360) % 360
    while (angle > 180) angle -= 360
    key.rotation_angle = Math.round(angle)
  }
}

export function moveRotationCenter(state: EditorState, dx: number, dy: number) {
  const primary = primaryKey(state)
  if (!primary) return
  const x = round2(clamp(primary.rotation_x + dx, 0, 36))
  const y = round2(clamp(primary.rotation_y + dy, 0, 36))
  for (const key of selectedKeys(state)) {
    key.rotation_x = x
    key.rotation_y = y
  }
}

function applyKey(key: Key, primary: Key, prop: string, value: unknown, index?: number) {
  if (prop === 'labels' && index !== undefined) {
    const labels = key.labels.slice()
    labels[index] = String(value)
    key.labels = labels
    return
  }
  if (prop === 'textColor') {
    if (index === undefined || index < 0) {
      key.default = { ...key.default, textColor: String(value) }
      key.textColor = []
    } else {
      const colors = key.textColor.slice()
      colors[index] = String(value)
      key.textColor = colors
    }
    return
  }
  if (prop === 'textSize') {
    const size = clamp(Number(value), 1, 9)
    if (index === undefined || index < 0) {
      key.default = { ...key.default, textSize: size }
      key.textSize = []
    } else {
      const sizes = key.textSize.slice()
      sizes[index] = size
      key.textSize = sizes
    }
    return
  }
  if (prop === 'width' || prop === 'height' || prop === 'width2' || prop === 'height2') {
    const numeric = clamp(Number(value), 0.5, 24)
    if (prop === 'width') {
      key.width = numeric
      if (!key.stepped || key.width > key.width2) key.width2 = numeric
    } else if (prop === 'height') {
      key.height = numeric
      if (!key.stepped || key.height > key.height2) key.height2 = numeric
    } else if (prop === 'width2') key.width2 = numeric
    else key.height2 = numeric
    return
  }
  if (prop === 'x' || prop === 'y' || prop === 'rotation_x' || prop === 'rotation_y') {
    key[prop] = round2(clamp(Number(value), 0, 36))
    return
  }
  if (prop === 'x2') {
    const limit = Math.abs(key.width - key.width2)
    key.x2 = round2(clamp(Number(value), -limit, limit))
    return
  }
  if (prop === 'y2') {
    const limit = Math.abs(key.height - key.height2)
    key.y2 = round2(clamp(Number(value), -limit, limit))
    return
  }
  if (prop === 'rotation_angle') {
    key.rotation_angle = Math.round(clamp(Number(value), -180, 180))
    key.rotation_x = primary.rotation_x
    key.rotation_y = primary.rotation_y
    return
  }
  if (prop === 'sm' || prop === 'sb' || prop === 'st') {
    const next = String(value)
    if (prop === 'sm' && next !== key.sm) {
      key.sm = next
      key.sb = ''
      key.st = ''
    } else if (prop === 'sb' && next !== key.sb) {
      key.sb = next
      key.st = ''
    } else if (prop === 'st') {
      key.st = next
    }
    return
  }
  if (prop === 'color' || prop === 'profile') {
    key[prop] = String(value)
    return
  }
  if (prop === 'stepped') {
    if (key.decal) return
    key.stepped = Boolean(value)
    if (key.stepped && key.width === key.width2) {
      if (key.width > 1) key.width = Math.max(1, key.width - 0.5)
      else key.width2 = key.width + 0.5
    }
    return
  }
  if (prop === 'nub' || prop === 'ghost') {
    if (!key.decal) key[prop] = Boolean(value)
    return
  }
  if (prop === 'decal') {
    key.decal = Boolean(value)
    key.x2 = 0
    key.y2 = 0
    key.width2 = key.width
    key.height2 = key.height
    key.nub = false
    key.stepped = false
    key.ghost = false
  }
}

export function updateSelected(state: EditorState, prop: string, value: unknown, index?: number) {
  const keys = selectedKeys(state)
  const primary = keys[keys.length - 1]
  if (!primary) return
  for (const key of keys) applyKey(key, primary, prop, value, index)
}

export function updateMeta(state: EditorState, prop: keyof KeyboardMeta, value: string) {
  const meta = state.keyboard.meta
  if (prop === 'radii') {
    const split = value.indexOf(';')
    meta.radii = split >= 0 ? value.slice(0, split) : value
    return
  }
  if (prop === 'css') {
    meta.css = value
    return
  }
  if (prop === 'name' || prop === 'author' || prop === 'notes' || prop === 'backcolor' || prop === 'switchMount' || prop === 'switchBrand' || prop === 'switchType') {
    meta[prop] = value
  }
  if (prop === 'switchMount') {
    meta.switchBrand = ''
    meta.switchType = ''
  } else if (prop === 'switchBrand') {
    meta.switchType = ''
  }
}

export function replaceLayout(state: EditorState, rows: unknown[]) {
  state.keyboard = withIds(deserialize(rows))
  state.selectedIds = []
}

export function selectOnly(state: EditorState, id: string) {
  state.selectedIds = [id]
}

export function toggleSelect(state: EditorState, id: string) {
  const index = state.selectedIds.indexOf(id)
  if (index >= 0) state.selectedIds = state.selectedIds.filter((item) => item !== id)
  else state.selectedIds = [...state.selectedIds, id]
}

export function selectAll(state: EditorState) {
  state.selectedIds = state.keyboard.keys.map((key) => key.id)
}

export function clearSelection(state: EditorState) {
  state.selectedIds = []
}

export function selectInside(state: EditorState, rect: Pick<Box, 'x' | 'y' | 'w' | 'h'>, additive: boolean) {
  const hits = state.keyboard.keys.filter((key) => {
    const box = keyBox(key)
    return box.x >= rect.x && box.x + box.w <= rect.x + rect.w && box.y >= rect.y && box.y + box.h <= rect.y + rect.h
  })
  const ids = additive ? state.selectedIds.slice() : []
  for (const key of hits) {
    if (!ids.includes(key.id)) ids.push(key.id)
  }
  state.selectedIds = ids
}

export function stepSelection(state: EditorState, direction: 1 | -1) {
  if (state.keyboard.keys.length === 0) return
  const ordered = sortKeys(state.keyboard.keys.slice())
  const current = state.selectedIds[state.selectedIds.length - 1]
  let index = ordered.findIndex((key) => key.id === current)
  if (index < 0) index = direction > 0 ? -1 : ordered.length
  index = Math.min(ordered.length - 1, Math.max(0, index + direction))
  const next = ordered[index]
  if (next) state.selectedIds = [next.id]
}

export function pasteClipboard(state: EditorState, clipboard: RawKey[]) {
  if (clipboard.length === 0) return
  const copies = withIds({ meta: state.keyboard.meta, keys: clipboard }).keys
  sortKeys(copies)
  const origin = copies[0]
  if (!origin) return
  const originX = origin.x
  const originY = origin.y
  let minX = 0
  let minY = 0
  let singleRow = true
  for (const key of copies) {
    key.x -= originX
    key.y -= originY
    minX = Math.min(minX, key.x)
    minY = Math.min(minY, key.y)
  }
  for (const key of copies) {
    key.x -= minX
    key.y -= minY
    if (key.y > 0) singleRow = false
  }
  const pos = whereToAdd(state, !singleRow)
  for (const key of copies) {
    key.x += pos.x
    key.y += pos.y
    state.keyboard.keys.push(key)
  }
  state.selectedIds = copies.map((key) => key.id)
}

export function loadKeyboard(rows: unknown[]): Keyboard {
  return withIds(deserialize(rows))
}
