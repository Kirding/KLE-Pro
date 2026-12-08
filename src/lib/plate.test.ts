import { describe, expect, it } from 'vitest'
import { defaultPlateOptions, kadSettings } from './plate'

describe('kad settings', () => {
  it('embeds the current raw layout', () => {
    const settings = kadSettings('[["A"]]', { ...defaultPlateOptions, connectedStabs: false })
    expect(settings.layout).toEqual([['A']])
    expect(settings['switch-type']).toBe(1)
    expect(settings['connected-stabs']).toBe(false)
    expect(settings.case['case-type']).toBe('sandwich')
    expect(settings['key-unit']).toBe(19.05)
  })

  it('rejects a layout that is not an array', () => {
    expect(() => kadSettings('{"name":"x"}', defaultPlateOptions)).toThrow(/array/)
  })
})
