import type { RawKey } from './types'
import { UNIT } from './types'
import { lightenHex } from './color'
import { legendHtml } from './legend'

export interface Box {
  x: number
  y: number
  w: number
  h: number
  x2: number
  y2: number
}

export interface KeycapLayer {
  className: string
  style: Record<string, string>
}

export interface LabelView {
  index: number
  html: string
  color: string
  size: number
}

export interface KeycapModel {
  className: string
  style: Record<string, string>
  layers: KeycapLayer[]
  labelsStyle: Record<string, string>
  labelWidth: number
  labelHeight: number
  labels: LabelView[]
}

interface ProfileSize {
  unit: number
  strokeWidth: number
  keySpacing: number
  bevelMargin: number
  bevelOffsetTop: number
  bevelOffsetBottom: number
  padding: number
  roundOuter: number
  roundInner: number
}

const profiles: Record<string, ProfileSize> = {
  '': { unit: UNIT, strokeWidth: 1, keySpacing: 0, bevelMargin: 6, bevelOffsetTop: 3, bevelOffsetBottom: 3, padding: 3, roundOuter: 5, roundInner: 3 },
  DCS: { unit: UNIT, strokeWidth: 1, keySpacing: 0, bevelMargin: 6, bevelOffsetTop: 3, bevelOffsetBottom: 3, padding: 3, roundOuter: 5, roundInner: 3 },
  DSA: { unit: UNIT, strokeWidth: 1, keySpacing: 0, bevelMargin: 6, bevelOffsetTop: 0, bevelOffsetBottom: 0, padding: 3, roundOuter: 5, roundInner: 8 },
  SA: { unit: UNIT, strokeWidth: 1, keySpacing: 0, bevelMargin: 6, bevelOffsetTop: 2, bevelOffsetBottom: 2, padding: 3, roundOuter: 5, roundInner: 5 },
  OEM: { unit: UNIT, strokeWidth: 1, keySpacing: 0, bevelMargin: 6, bevelOffsetTop: 3, bevelOffsetBottom: 3, padding: 3, roundOuter: 5, roundInner: 3 },
  CHICKLET: { unit: UNIT, strokeWidth: 1, keySpacing: 3, bevelMargin: 1, bevelOffsetTop: 0, bevelOffsetBottom: 2, padding: 4, roundOuter: 4, roundInner: 4 },
  FLAT: { unit: UNIT, strokeWidth: 1, keySpacing: 1, bevelMargin: 1, bevelOffsetTop: 0, bevelOffsetBottom: 0, padding: 4, roundOuter: 5, roundInner: 3 },
}

export function profileToken(profile: string) {
  return /\b(SA|DSA|DCS|OEM|CHICKLET|FLAT)\b/.exec(profile)?.[1] ?? ''
}

function sizesFor(profile: string) {
  return profiles[profileToken(profile)] ?? profiles['']
}

function px(value: number) {
  return `${value}px`
}

export function keyBox(key: Pick<RawKey, 'x' | 'y' | 'width' | 'height' | 'x2' | 'y2' | 'width2' | 'height2' | 'rotation_angle' | 'rotation_x' | 'rotation_y'>): Box {
  const sizes = sizesFor('')
  const rect = {
    x: sizes.unit * key.x,
    y: sizes.unit * key.y,
    w: sizes.unit * key.width,
    h: sizes.unit * key.height,
    x2: 0,
    y2: 0,
  }
  rect.x2 = rect.x + rect.w
  rect.y2 = rect.y + rect.h
  const shaped = key.width !== key.width2 || key.height !== key.height2 || key.x2 || key.y2
  const rect2 = shaped
    ? {
        x: sizes.unit * (key.x + key.x2),
        y: sizes.unit * (key.y + key.y2),
        w: sizes.unit * key.width2,
        h: sizes.unit * key.height2,
        x2: 0,
        y2: 0,
      }
    : rect
  rect2.x2 = rect2.x + rect2.w
  rect2.y2 = rect2.y + rect2.h
  const originX = sizes.unit * key.rotation_x
  const originY = sizes.unit * key.rotation_y
  const corners = [
    { x: rect.x, y: rect.y },
    { x: rect.x, y: rect.y2 },
    { x: rect.x2, y: rect.y },
    { x: rect.x2, y: rect.y2 },
  ]
  if (shaped) {
    corners.push(
      { x: rect2.x, y: rect2.y },
      { x: rect2.x, y: rect2.y2 },
      { x: rect2.x2, y: rect2.y },
      { x: rect2.x2, y: rect2.y2 },
    )
  }
  const box = { x: Number.POSITIVE_INFINITY, y: Number.POSITIVE_INFINITY, x2: Number.NEGATIVE_INFINITY, y2: Number.NEGATIVE_INFINITY, w: 0, h: 0 }
  for (const corner of corners) {
    const point = rotatePoint(corner, originX, originY, key.rotation_angle)
    box.x = Math.min(box.x, point.x)
    box.y = Math.min(box.y, point.y)
    box.x2 = Math.max(box.x2, point.x)
    box.y2 = Math.max(box.y2, point.y)
  }
  box.w = box.x2 - box.x
  box.h = box.y2 - box.y
  return box
}

function rotatePoint(point: { x: number; y: number }, originX: number, originY: number, angle: number) {
  const rad = (angle * Math.PI) / 180
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  const x = point.x - originX
  const y = point.y - originY
  return { x: originX + x * cos - y * sin, y: originY + x * sin + y * cos }
}

export function screenToLocal(dx: number, dy: number, angle: number) {
  const rad = (angle * Math.PI) / 180
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  return { x: dx * cos + dy * sin, y: -dx * sin + dy * cos }
}

export function renderKeycap(key: RawKey): KeycapModel {
  const sizes = sizesFor(key.profile)
  const shaped = key.width !== key.width2 || key.height !== key.height2 || !!key.x2 || !!key.y2
  const capX = sizes.unit * key.x
  const capY = sizes.unit * key.y
  const capW = sizes.unit * key.width
  const capH = sizes.unit * key.height
  const outerX = capX + sizes.keySpacing
  const outerY = capY + sizes.keySpacing
  const outerW = capW - sizes.keySpacing * 2
  const outerH = capH - sizes.keySpacing * 2
  const innerX = outerX + sizes.bevelMargin
  const innerY = outerY + sizes.bevelMargin - sizes.bevelOffsetTop
  const innerW = outerW - sizes.bevelMargin * 2
  const innerH = outerH - sizes.bevelMargin * 2 - (sizes.bevelOffsetBottom - sizes.bevelOffsetTop)
  const textW = innerW - sizes.padding * 2
  const textH = innerH - sizes.padding * 2
  const dark = key.color
  const light = lightenHex(key.color, 1.2)
  const originX = sizes.unit * key.rotation_x
  const originY = sizes.unit * key.rotation_y

  const box = (x: number, y: number, w: number, h: number, extra: Record<string, string> = {}) => ({
    left: px(x),
    top: px(y),
    width: px(w),
    height: px(h),
    ...extra,
  })

  const border = (x: number, y: number, w: number, h: number) => box(x, y, w, h, {
    borderWidth: px(sizes.strokeWidth),
    borderStyle: 'solid',
    borderRadius: px(sizes.roundOuter),
    backgroundColor: dark,
  })

  const layers: KeycapLayer[] = [{ className: 'keyborder', style: border(outerX, outerY, outerW, outerH) }]
  let secondInner: { x: number; y: number; w: number; h: number } | null = null
  if (shaped) {
    const x2 = sizes.unit * (key.x + key.x2) + sizes.keySpacing
    const y2 = sizes.unit * (key.y + key.y2) + sizes.keySpacing
    const w2 = sizes.unit * key.width2 - sizes.keySpacing * 2
    const h2 = sizes.unit * key.height2 - sizes.keySpacing * 2
    layers.push({ className: 'keyborder', style: border(x2, y2, w2, h2) })
    layers.push({
      className: 'keyseam',
      style: box(outerX + sizes.strokeWidth, outerY + sizes.strokeWidth, outerW - sizes.strokeWidth * 2, outerH - sizes.strokeWidth * 2, {
        backgroundColor: dark,
        borderRadius: px(sizes.roundOuter),
      }),
    })
    secondInner = {
      x: x2 + sizes.bevelMargin,
      y: y2 + sizes.bevelMargin - sizes.bevelOffsetTop,
      w: w2 - sizes.bevelMargin * 2,
      h: h2 - sizes.bevelMargin * 2,
    }
  }

  if (!key.ghost && !key.decal) {
    const top = (x: number, y: number, w: number, h: number, extra: Record<string, string> = {}) => box(x, y, w, h, {
      borderStyle: 'solid',
      borderWidth: px(sizes.strokeWidth),
      borderColor: 'rgba(0, 0, 0, 0.1)',
      backgroundColor: light,
      borderRadius: px(sizes.roundInner),
      ...extra,
    })
    layers.push({ className: 'keytop', style: top(innerX, innerY, innerW, innerH) })
    if (secondInner && !key.stepped) {
      const coverW = Math.max(innerW, secondInner.w)
      const coverH = Math.max(innerH, secondInner.h)
      layers.push({
        className: 'keytop',
        style: top(secondInner.x, secondInner.y, secondInner.w, secondInner.h, {
          backgroundPosition: `${px(Math.min(innerX - secondInner.x, 0))} ${px(Math.min(innerY - secondInner.y, 0))}`,
          backgroundSize: `${px(coverW)} ${px(coverH)}`,
        }),
      })
      layers.push({
        className: 'keytop',
        style: box(innerX + sizes.strokeWidth, innerY + sizes.strokeWidth, innerW - sizes.strokeWidth * 2, innerH - sizes.strokeWidth * 2, {
          backgroundColor: light,
          borderRadius: px(sizes.roundInner),
          backgroundPosition: `${px(Math.min(secondInner.x - innerX, 0))} ${px(Math.min(secondInner.y - innerY, 0))}`,
          backgroundSize: `${px(coverW)} ${px(coverH)}`,
        }),
      })
    }
  }

  const labels: LabelView[] = []
  if (!key.ghost) {
    for (let index = 0; index < key.labels.length; index += 1) {
      const label = key.labels[index]
      if (!label) continue
      const size = key.textSize[index] || key.default.textSize
      let color = key.textColor[index] || key.default.textColor
      if (index < 9) color = lightenHex(color, 1.2)
      labels.push({ index, html: legendHtml(label), color, size })
    }
  }

  const tokens = key.profile.split(/\s+/).filter(Boolean)
  return {
    className: ['key', ...tokens, key.ghost ? 'ghosted' : '', key.decal ? 'decal' : '', key.nub ? 'HOMING' : ''].filter(Boolean).join(' '),
    style: key.rotation_angle
      ? { transform: `rotate(${key.rotation_angle}deg)`, transformOrigin: `${px(originX)} ${px(originY)}` }
      : {},
    layers,
    labelsStyle: box(innerX, innerY, innerW, innerH, { padding: px(sizes.padding) }),
    labelWidth: textW,
    labelHeight: textH,
    labels,
  }
}

export function plateSize(keys: Array<Pick<RawKey, 'x' | 'y' | 'width' | 'height' | 'x2' | 'y2' | 'width2' | 'height2' | 'rotation_angle' | 'rotation_x' | 'rotation_y'>>) {
  let width = UNIT
  let height = UNIT
  for (const key of keys) {
    const box = keyBox(key)
    width = Math.max(width, box.x2)
    height = Math.max(height, box.y2)
  }
  return { width: Math.ceil(width + 18), height: Math.ceil(height + 18) }
}
