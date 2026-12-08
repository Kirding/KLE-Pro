export interface KeyDefault {
  textColor: string
  textSize: number
}

export interface RawKey {
  x: number
  y: number
  x2: number
  y2: number
  width: number
  height: number
  width2: number
  height2: number
  rotation_angle: number
  rotation_x: number
  rotation_y: number
  labels: string[]
  textColor: Array<string | undefined>
  textSize: Array<number | undefined>
  default: KeyDefault
  color: string
  profile: string
  nub: boolean
  ghost: boolean
  stepped: boolean
  decal: boolean
  sm: string
  sb: string
  st: string
}

export interface Key extends RawKey {
  id: string
}

export interface KeyboardMeta {
  backcolor: string
  name: string
  author: string
  notes: string
  background?: unknown
  radii: string
  switchMount: string
  switchBrand: string
  switchType: string
  css?: string
}

export interface Keyboard {
  meta: KeyboardMeta
  keys: Key[]
}

export interface RawKeyboard {
  meta: KeyboardMeta
  keys: RawKey[]
}

export const UNIT = 54
