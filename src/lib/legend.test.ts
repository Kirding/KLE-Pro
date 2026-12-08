import { describe, expect, it } from 'vitest'
import { legendHtml } from './legend'
import { colorLabel } from './presets'

describe('legend icons', () => {
  it('keeps Font Awesome classes on legend icons', () => {
    expect(legendHtml("<i class='fa fa-circle'></i>")).toBe('<i class="fa fa-circle"></i>')
    expect(legendHtml('<i class="evil" onclick="alert(1)"></i>')).toBe('<i></i>')
  })
})

describe('summary color names', () => {
  it('names a known palette color and leaves unknown colors blank', () => {
    expect(colorLabel('#171718')).toBe('GMK / Uniqey Colors CR')
    expect(colorLabel('#ff00ee')).toBe('')
  })
})
