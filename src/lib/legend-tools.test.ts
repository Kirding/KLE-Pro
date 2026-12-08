import { describe, expect, it } from 'vitest'
import { alignButtons, alignLegends, moveLegends, swapColors, swapSizes, unhideDecals, wipeLegends } from './legend-tools'
import { deserialize, withIds } from './serial'

function keysFrom(rows: unknown[]) {
  return withIds(deserialize(rows)).keys
}

describe('legend tools', () => {
  it('removes only alphabetical legends', () => {
    const keys = keysFrom([['A', '1', 'F1']])
    wipeLegends(keys, 'alphas')
    expect(keys.map((key) => key.labels.find(Boolean) ?? '')).toEqual(['', '1', 'F1'])
  })

  it('centers a single top-left legend', () => {
    const keys = keysFrom([[{ a: 0 }, 'Q']])
    alignLegends(keys, alignButtons[4]?.flags ?? 0)
    expect(keys[0]?.labels[4]).toBe('Q')
    expect(keys[0]?.labels[0]).toBeFalsy()
  })

  it('moves a legend into an empty slot and swaps colors', () => {
    const keys = keysFrom([[{ c: '#112233', t: '#abcdef' }, 'A']])
    moveLegends(keys, 0, 4)
    expect(keys[0]?.labels[4]).toBe('A')
    swapColors(keys)
    expect(keys[0]?.color.toLowerCase()).toBe('#abcdef')
    expect(keys[0]?.default.textColor.toLowerCase()).toBe('#112233')
  })

  it('turns decals back into keys and swaps stepped sizes', () => {
    const keys = keysFrom([[{ d: true, w: 2, w2: 1, h: 1, h2: 2, x2: 0.5 }, 'X']])
    unhideDecals(keys)
    expect(keys[0]?.decal).toBe(false)
    const before = keys[0]?.width
    swapSizes(keys)
    expect(keys[0]?.width2).toBe(before)
  })
})
