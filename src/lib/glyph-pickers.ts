import pickersFile from '../data/pickers.json'
import { glyphsFromCss } from './glyphs'
import type { Glyph } from './glyphs'

export interface GlyphPicker {
  name: string
  glyphs: Glyph[]
}

const bundled = pickersFile as GlyphPicker[]

export function glyphPickers(customCss: string): GlyphPicker[] {
  const custom = glyphsFromCss(customCss)
  return custom.length > 0 ? [...bundled, { name: 'Custom CSS', glyphs: custom }] : bundled
}
