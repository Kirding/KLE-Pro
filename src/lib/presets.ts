import layoutsFile from '../data/layouts.json'
import palettesFile from '../data/colors.json'

export interface Preset {
  name: string
  data: unknown[]
}

export interface PaletteColor {
  name: string
  r: number
  g: number
  b: number
}

export interface Palette {
  name: string
  description?: string
  colors: PaletteColor[]
}

export const presets = (layoutsFile as { presets: Preset[] }).presets
export const palettes = palettesFile as Palette[]

export function swatchHex(color: PaletteColor) {
  const channel = (value: number) => Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, '0')
  return `#${channel(color.r)}${channel(color.g)}${channel(color.b)}`
}

export function colorLabel(hex: string) {
  const normalized = hex.trim().toLowerCase()
  for (const palette of palettes) {
    for (const color of palette.colors) {
      if (swatchHex(color).toLowerCase() === normalized) return `${palette.name} ${color.name}`
    }
  }
  return ''
}

export const defaultPreset = presets.find((preset) => preset.name === 'ANSI 104')?.data ?? []
