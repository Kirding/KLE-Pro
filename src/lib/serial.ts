import JSON5 from 'json5'
import { deepCopy } from './copy'
import type { KeyboardMeta, RawKey, RawKeyboard } from './types'

const labelMap = [
  [0, 6, 2, 8, 9, 11, 3, 5, 1, 4, 7, 10],
  [1, 7, -1, -1, 9, 11, 4, -1, -1, -1, -1, 10],
  [3, -1, 5, -1, 9, 11, -1, -1, 4, -1, -1, 10],
  [4, -1, -1, -1, 9, 11, -1, -1, -1, -1, -1, 10],
  [0, 6, 2, 8, 10, -1, 3, 5, 1, 4, 7, -1],
  [1, 7, -1, -1, 10, -1, 4, -1, -1, -1, -1, -1],
  [3, -1, 5, -1, 10, -1, -1, -1, 4, -1, -1, -1],
  [4, -1, -1, -1, 10, -1, -1, -1, -1, -1, -1, -1],
]

const disallowedAlignment = [
  [1, 2, 3, 5, 6, 7],
  [2, 3, 6, 7],
  [1, 2, 3, 5, 6, 7],
  [1, 3, 5, 7],
  [],
  [1, 3, 5, 7],
  [1, 2, 3, 5, 6, 7],
  [2, 3, 6, 7],
  [1, 2, 3, 5, 6, 7],
  [4, 5, 6, 7],
  [],
  [4, 5, 6, 7],
]

interface WorkingKey extends Omit<RawKey, 'textColor'> {
  align: number
  textColor: Array<string | undefined> | string
  f2?: number
}

function defaultKey(): WorkingKey {
  return {
    x: 0,
    y: 0,
    x2: 0,
    y2: 0,
    width: 1,
    height: 1,
    width2: 1,
    height2: 1,
    rotation_angle: 0,
    rotation_x: 0,
    rotation_y: 0,
    labels: [],
    textColor: [],
    textSize: [],
    default: { textColor: '#000000', textSize: 3 },
    color: '#cccccc',
    profile: '',
    nub: false,
    ghost: false,
    stepped: false,
    decal: false,
    sm: '',
    sb: '',
    st: '',
    align: 4,
  }
}

export function defaultMeta(): KeyboardMeta {
  return {
    backcolor: '#eeeeee',
    name: '',
    author: '',
    notes: '',
    background: undefined,
    radii: '',
    switchMount: '',
    switchBrand: '',
    switchType: '',
  }
}

function isEmpty(record: Record<string, unknown>) {
  return Object.keys(record).length === 0
}

function removeValues(list: number[], banned: readonly number[]) {
  for (const value of banned) {
    let index = list.indexOf(value)
    while (index !== -1) {
      list.splice(index, 1)
      index = list.indexOf(value)
    }
  }
}

function extend(target: Record<string, unknown>, source: Record<string, unknown>) {
  for (const prop of Object.keys(source)) {
    const value = source[prop]
    if (typeof value === 'object' && value !== null) {
      const current = target[prop]
      const base = typeof current === 'object' && current !== null ? (current as Record<string, unknown>) : {}
      target[prop] = extend(base, value as Record<string, unknown>)
    } else {
      target[prop] = value
    }
  }
  return target
}

export function sortKeys<T extends { rotation_angle: number; rotation_x: number; rotation_y: number; y: number; x: number }>(keys: T[]) {
  keys.sort((a, b) =>
    (((a.rotation_angle + 360) % 360) - ((b.rotation_angle + 360) % 360))
    || (a.rotation_x - b.rotation_x)
    || (a.rotation_y - b.rotation_y)
    || (a.y - b.y)
    || (a.x - b.x),
  )
  return keys
}

function reorderLabels(key: RawKey, current: WorkingKey) {
  const align = [7, 5, 6, 4, 3, 1, 2, 0]
  for (let index = 0; index < key.labels.length; index += 1) {
    if (key.labels[index]) removeValues(align, disallowedAlignment[index] ?? [])
  }
  const chosen = align[0] ?? 0
  const labels = Array.from({ length: 12 }, () => '')
  const textColor = Array.from({ length: 12 }, () => '')
  const textSize: number[] = []
  for (let index = 0; index < 12; index += 1) {
    const slot = labelMap[chosen].indexOf(index)
    if (slot >= 0) {
      if (key.labels[index]) labels[slot] = key.labels[index]
      if (key.textColor[index]) textColor[slot] = key.textColor[index] ?? ''
      if (key.textSize[index]) textSize[slot] = key.textSize[index] ?? 0
    }
  }
  const currentSizes = Array.isArray(current.textSize) ? current.textSize : [current.textSize]
  for (let index = 0; index < textSize.length; index += 1) {
    if (!labels[index]) textSize[index] = currentSizes[index] ?? 0
    if (!textSize[index] || textSize[index] === key.default.textSize) textSize[index] = 0
  }
  return { align: chosen, labels, textColor, textSize }
}

function compareTextSizes(current: Array<number | undefined> | number, key: number[], labels: string[]) {
  const sizes = typeof current === 'number' ? [current] : current
  for (let index = 0; index < 12; index += 1) {
    if (labels[index] && ((!!sizes[index] !== !!key[index]) || (sizes[index] && sizes[index] !== key[index]))) {
      return false
    }
  }
  return true
}

function writeProp(props: Record<string, unknown>, name: string, value: unknown, fallback: unknown) {
  if (value !== fallback) props[name] = value
  return value
}

export function serialize(keyboard: RawKeyboard): unknown[] {
  const rows: unknown[] = []
  const row: unknown[] = []
  const current = defaultKey()
  current.textColor = current.default.textColor
  const cluster = { r: 0, rx: 0, ry: 0 }
  const meta: Record<string, unknown> = {}
  const source = keyboard.meta as unknown as Record<string, unknown>
  const defaults = defaultMeta() as unknown as Record<string, unknown>
  for (const key of Object.keys(source)) {
    writeProp(meta, key, source[key], defaults[key])
  }
  if (!isEmpty(meta)) rows.push(meta)

  let newRow = true
  current.y -= 1
  const keys = keyboard.keys.slice()
  sortKeys(keys)

  const pushRow = () => {
    if (row.length > 0) rows.push(row.splice(0, row.length))
  }

  for (const key of keys) {
    const props: Record<string, unknown> = {}
    const ordered = reorderLabels(key, current)
    const clusterChanged = key.rotation_angle !== cluster.r || key.rotation_x !== cluster.rx || key.rotation_y !== cluster.ry
    const rowChanged = key.y !== current.y
    if (row.length > 0 && (rowChanged || clusterChanged)) {
      pushRow()
      newRow = true
    }
    if (newRow) {
      current.y += 1
      if (key.rotation_y !== cluster.ry || key.rotation_x !== cluster.rx) current.y = key.rotation_y
      current.x = key.rotation_x
      cluster.r = key.rotation_angle
      cluster.rx = key.rotation_x
      cluster.ry = key.rotation_y
      newRow = false
    }

    current.rotation_angle = writeProp(props, 'r', key.rotation_angle, current.rotation_angle) as number
    current.rotation_x = writeProp(props, 'rx', key.rotation_x, current.rotation_x) as number
    current.rotation_y = writeProp(props, 'ry', key.rotation_y, current.rotation_y) as number
    current.y += writeProp(props, 'y', key.y - current.y, 0) as number
    current.x += (writeProp(props, 'x', key.x - current.x, 0) as number) + key.width
    current.color = writeProp(props, 'c', key.color, current.color) as string

    if (!ordered.textColor[0]) ordered.textColor[0] = key.default.textColor
    const textColor = ordered.textColor.join('\n').trimEnd()
    current.textColor = writeProp(props, 't', textColor, current.textColor) as string
    current.ghost = writeProp(props, 'g', key.ghost, current.ghost) as boolean
    current.profile = writeProp(props, 'p', key.profile, current.profile) as string
    current.sm = writeProp(props, 'sm', key.sm, current.sm) as string
    current.sb = writeProp(props, 'sb', key.sb, current.sb) as string
    current.st = writeProp(props, 'st', key.st, current.st) as string
    current.align = writeProp(props, 'a', ordered.align, current.align) as number
    current.default.textSize = writeProp(props, 'f', key.default.textSize, current.default.textSize) as number
    if (props.f) current.textSize = []
    if (!compareTextSizes(current.textSize, ordered.textSize, ordered.labels)) {
      if (ordered.textSize.length === 0) {
        writeProp(props, 'f', key.default.textSize, -1)
      } else {
        let optimize = !ordered.textSize[0]
        for (let index = 2; index < ordered.textSize.length && optimize; index += 1) {
          optimize = ordered.textSize[index] === ordered.textSize[1]
        }
        if (optimize) {
          const secondary = ordered.textSize[1] ?? 0
          current.f2 = writeProp(props, 'f2', secondary, -1) as number
          current.textSize = [0, secondary, secondary, secondary, secondary, secondary, secondary, secondary, secondary, secondary, secondary, secondary]
        } else {
          current.f2 = undefined
          current.textSize = writeProp(props, 'fa', ordered.textSize, []) as number[]
        }
      }
    }
    writeProp(props, 'w', key.width, 1)
    writeProp(props, 'h', key.height, 1)
    writeProp(props, 'w2', key.width2, key.width)
    writeProp(props, 'h2', key.height2, key.height)
    writeProp(props, 'x2', key.x2, 0)
    writeProp(props, 'y2', key.y2, 0)
    writeProp(props, 'n', key.nub || false, false)
    writeProp(props, 'l', key.stepped || false, false)
    writeProp(props, 'd', key.decal || false, false)
    if (!isEmpty(props)) row.push(props)
    current.labels = ordered.labels
    row.push(ordered.labels.join('\n').trimEnd())
  }
  pushRow()
  return rows
}

function reorderLabelsIn(labels: string[], align: number, skipDefault = false) {
  const result: string[] = []
  for (let index = skipDefault ? 1 : 0; index < labels.length; index += 1) {
    const slot = labelMap[align]?.[index]
    if (slot === undefined) continue
    result[slot] = labels[index] ?? ''
  }
  return result
}

function fail(message: string, data?: unknown): never {
  throw new Error(message + (data ? `:\n  ${JSON.stringify(data)}` : ''))
}

export function deserialize(rows: unknown[]): RawKeyboard {
  if (!Array.isArray(rows)) fail('Layout must be an array', rows)
  const current = defaultKey()
  const meta = defaultMeta()
  const keys: RawKey[] = []
  const cluster = { x: 0, y: 0 }
  let align = 4

  for (let rowIndex = 0; rowIndex < rows.length; rowIndex += 1) {
    const row = rows[rowIndex]
    if (Array.isArray(row)) {
      for (let keyIndex = 0; keyIndex < row.length; keyIndex += 1) {
        const item = row[keyIndex]
        if (typeof item === 'string') {
          const created = deepCopy(current) as WorkingKey
          created.width2 = created.width2 === 0 ? current.width : current.width2
          created.height2 = created.height2 === 0 ? current.height : current.height2
          created.labels = reorderLabelsIn(item.split('\n'), align)
          created.textSize = reorderLabelsIn(
            (Array.isArray(current.textSize) ? current.textSize : []).map((size) => (size == null ? '' : String(size))),
            align,
          ).map((size) => (size === '' || size == null ? undefined : Number(size)))
          const legendColors: Array<string | undefined> = Array.isArray(created.textColor) ? created.textColor.slice() : []
          for (let index = 0; index < 12; index += 1) {
            if (!created.labels[index]) {
              created.textSize[index] = undefined
              legendColors[index] = undefined
            }
            if (created.textSize[index] === created.default.textSize) created.textSize[index] = undefined
            if (legendColors[index] === created.default.textColor) legendColors[index] = undefined
          }
          created.textColor = legendColors
          const raw: RawKey = {
            x: created.x,
            y: created.y,
            x2: created.x2,
            y2: created.y2,
            width: created.width,
            height: created.height,
            width2: created.width2,
            height2: created.height2,
            rotation_angle: created.rotation_angle,
            rotation_x: created.rotation_x,
            rotation_y: created.rotation_y,
            labels: created.labels,
            textColor: legendColors,
            textSize: created.textSize,
            default: created.default,
            color: created.color,
            profile: created.profile,
            nub: created.nub,
            ghost: created.ghost,
            stepped: created.stepped,
            decal: created.decal,
            sm: created.sm,
            sb: created.sb,
            st: created.st,
          }
          keys.push(raw)
          current.x += current.width
          current.width = 1
          current.height = 1
          current.x2 = 0
          current.y2 = 0
          current.width2 = 0
          current.height2 = 0
          current.nub = false
          current.stepped = false
          current.decal = false
        } else if (item && typeof item === 'object') {
          const props = item as Record<string, unknown>
          if (props.r != null) {
            if (keyIndex !== 0) fail("'r' can only be used on the first key in a row", props)
            current.rotation_angle = Number(props.r)
          }
          if (props.rx != null) {
            if (keyIndex !== 0) fail("'rx' can only be used on the first key in a row", props)
            cluster.x = Number(props.rx)
            current.rotation_x = cluster.x
            current.x = cluster.x
            current.y = cluster.y
          }
          if (props.ry != null) {
            if (keyIndex !== 0) fail("'ry' can only be used on the first key in a row", props)
            cluster.y = Number(props.ry)
            current.rotation_y = cluster.y
            current.x = cluster.x
            current.y = cluster.y
          }
          if (props.a != null) align = Number(props.a)
          if (props.f) {
            current.default.textSize = Number(props.f)
            current.textSize = []
          }
          if (props.f2) {
            for (let index = 1; index < 12; index += 1) current.textSize[index] = Number(props.f2)
          }
          if (props.fa) current.textSize = (props.fa as Array<number | undefined>).slice()
          if (props.p) current.profile = String(props.p)
          if (props.c) current.color = String(props.c)
          if (props.t) {
            const split = String(props.t).split('\n')
            current.default.textColor = split[0] ?? '#000000'
            current.textColor = reorderLabelsIn(split, align)
          }
          if (props.x) current.x += Number(props.x)
          if (props.y) current.y += Number(props.y)
          if (props.w) {
            current.width = Number(props.w)
            current.width2 = current.width
          }
          if (props.h) {
            current.height = Number(props.h)
            current.height2 = current.height
          }
          if (props.x2) current.x2 = Number(props.x2)
          if (props.y2) current.y2 = Number(props.y2)
          if (props.w2) current.width2 = Number(props.w2)
          if (props.h2) current.height2 = Number(props.h2)
          if (props.n) current.nub = Boolean(props.n)
          if (props.l) current.stepped = Boolean(props.l)
          if (props.d) current.decal = Boolean(props.d)
          if (props.g != null) current.ghost = Boolean(props.g)
          if (props.sm) current.sm = String(props.sm)
          if (props.sb) current.sb = String(props.sb)
          if (props.st) current.st = String(props.st)
        }
      }
      current.y += 1
    } else if (row && typeof row === 'object') {
      if (rowIndex !== 0) fail('Keyboard metadata must be the first element', row)
      extend(meta as unknown as Record<string, unknown>, row as Record<string, unknown>)
    }
    current.x = current.rotation_x
  }

  return { meta, keys }
}

export function parseLayoutText(text: string): unknown[] {
  const value = JSON5.parse(text) as unknown
  if (!Array.isArray(value)) fail('Layout must be a JSON array', value)
  return value
}

export function formatLayout(keyboard: RawKeyboard) {
  return JSON.stringify(serialize(keyboard), null, 2)
}

let nextId = 1

export function resetIds(start = 1) {
  nextId = start
}

export function withIds(keyboard: RawKeyboard) {
  return {
    meta: keyboard.meta,
    keys: keyboard.keys.map((key) => ({
      ...deepCopy(key),
      id: `k${nextId++}`,
    })),
  }
}
