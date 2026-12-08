import { describe, expect, it } from 'vitest'
import { prepareCustomCss, sanitizeCustomCss } from './css'
import { layoutFileBase, layoutSvg } from './export'
import { deserialize } from './serial'

describe('custom css', () => {
  it('scopes selectors to the key plate', () => {
    const css = sanitizeCustomCss('.keylabel4 { font-weight: 700; } #keyboard-bg { background: #fff; }')
    expect(css).toContain('.plate .key .keylabel4')
    expect(css).toContain('.plate { background: #fff; }')
    expect(css).not.toContain('#keyboard-bg')
  })

  it('keeps a Google Fonts import and blocks other urls', () => {
    expect(sanitizeCustomCss("@import url('https://fonts.googleapis.com/css?family=Roboto');")).toContain('fonts.googleapis.com')
    expect(() => sanitizeCustomCss("@import url('https://example.com/x.css');")).toThrow(/Google Fonts/)
    expect(() => sanitizeCustomCss(".key { background: url('http://example.com/a.png'); }")).toThrow(/https/)
    expect(() => sanitizeCustomCss('body { background: expression(alert(1)); }')).toThrow(/blocked/)
  })

  it('reports invalid css without throwing from the editor helper', () => {
    expect(prepareCustomCss('div {').error).toMatch(/unclosed/)
    expect(prepareCustomCss('div {').css).toBe('')
  })
})

describe('svg export', () => {
  it('draws the key label, color, and plate', () => {
    const keyboard = deserialize([[{ c: '#ff0000', t: '#111111' }, 'A\nB']])
    const svg = layoutSvg(keyboard.keys, keyboard.meta)
    expect(svg).toContain('<svg')
    expect(svg).toContain('>A<')
    expect(svg).toContain('>B<')
    expect(svg).toContain('#ff0000')
    expect(svg).toContain(keyboard.meta.backcolor)
  })

  it('exports a stepped key', () => {
    const keyboard = deserialize([[{ w: 1.5, h: 2, w2: 2.25, h2: 1, x2: -0.75, y2: 1 }, 'Enter']])
    expect(layoutSvg(keyboard.keys, keyboard.meta)).toContain('Enter')
  })

  it('cleans a layout name for a filename', () => {
    expect(layoutFileBase('My Board: v1')).toBe('my board- v1')
    expect(layoutFileBase('')).toBe('keyboard-layout')
  })
})
