import { describe, expect, it } from 'vitest'
import { presets } from './presets'
import { deserialize, serialize, sortKeys } from './serial'

function sparse(value: unknown) {
  return JSON.stringify(value)
}

function labelsOf(align: number, text: string) {
  return deserialize([[{ a: align }, text]]).keys[0]?.labels
}

describe('keyboard serialization', () => {
  it('handles an empty keyboard', () => {
    const original: unknown[] = []
    expect(serialize(deserialize(original))).toEqual(original)
  })

  it('maps alignment 0 labels', () => {
    const original = [[{ a: 0 }, '1\n2\n3\n4\n5\n6\n7\n8\n9\n10\n11\n12']]
    const keyboard = deserialize(original)
    expect(keyboard.keys[0]?.labels).toEqual(['1', '9', '3', '7', '10', '8', '2', '11', '4', '5', '12', '6'])
    expect(serialize(keyboard)).toEqual(original)
  })

  it('maps alignment 1 labels', () => {
    const original = [[{ a: 1 }, '1\n2\n\n\n5\n6\n7\n\n\n\n\n12']]
    const keyboard = deserialize(original)
    expect(sparse(keyboard.keys[0]?.labels)).toBe(sparse([, '1', , , '7', , , '2', , '5', '12', '6']))
    expect(serialize(keyboard)).toEqual(original)
  })

  it('maps alignment 2 labels', () => {
    expect(sparse(labelsOf(2, '1\n\n3\n\n5\n6\n\n\n9\n\n\n12'))).toBe(sparse([, , , '1', '9', '3', , , , '5', '12', '6']))
  })

  it('maps alignment 3 labels', () => {
    const original = [[{ a: 3 }, '1\n\n\n\n5\n6\n\n\n\n\n\n12']]
    const keyboard = deserialize(original)
    expect(sparse(keyboard.keys[0]?.labels)).toBe(sparse([, , , , '1', , , , , '5', '12', '6']))
    expect(serialize(keyboard)).toEqual(original)
  })

  it('maps default alignment 4 labels', () => {
    const original = [['1\n2\n3\n4\n5\n\n7\n8\n9\n10\n11']]
    const keyboard = deserialize(original)
    expect(sparse(keyboard.keys[0]?.labels)).toBe(sparse(['1', '9', '3', '7', '10', '8', '2', '11', '4', , '5']))
    expect(serialize(keyboard)).toEqual(original)
  })

  it('applies a single font size', () => {
    for (let align = 0; align < 7; align += 1) {
      const keyboard = deserialize([[{ f: 1, a: align }, '1\n2\n3\n4\n5\n6\n7\n8\n9\n10\n11\n12']])
      const key = keyboard.keys[0]
      expect(key).toBeTruthy()
      for (let index = 0; index < 12; index += 1) {
        expect(key?.textSize[index] || key?.default.textSize).toBe(1)
      }
    }
  })

  it('applies a secondary font size', () => {
    for (let align = 0; align < 7; align += 1) {
      const keyboard = deserialize([[{ f: 1, f2: 2, a: align }, '1\n2\n3\n4\n5\n6\n7\n8\n9\n10\n11\n12']])
      const key = keyboard.keys[0]
      for (let index = 0; index < 12; index += 1) {
        if (key?.labels[index]) {
          const size = key.textSize[index] || key.default.textSize
          expect(size).toBe(key.labels[index] === '1' ? 1 : 2)
        }
      }
    }
  })

  it('keeps f2 when f is written', () => {
    const original = [[{ a: 7, f: 7 }, '←', { a: 5 }, '!\n1', { f: 9, f2: 7 }, '"\n2', { f: 5, f2: 7 }, '#\n3']]
    expect(serialize(deserialize(original))).toEqual(original)
  })

  it('writes f to reset a secondary size', () => {
    const original = [[{ f2: 5 }, 'X\nY', { f: 3 }, 'X\nY']]
    expect(serialize(deserialize(original))).toEqual(original)
  })

  it('round-trips per-legend font sizes', () => {
    for (let align = 0; align < 7; align += 1) {
      const keyboard = deserialize([[{ f: 1, fa: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], a: align }, '1\n2\n3\n4\n5\n6\n7\n8\n9\n10\n11\n12']])
      const key = keyboard.keys[0]
      for (let index = 0; index < 12; index += 1) {
        if (key?.labels[index]) {
          expect(String(key.textSize[index] || key.default.textSize)).toBe(key.labels[index])
        }
      }
    }
  })

  it('leaves blank fa entries on the default size', () => {
    for (let align = 0; align < 7; align += 1) {
      const keyboard = deserialize([[{ f: 1, fa: [, 2, , 4, , 6, , 8, 9, 10, , 12], a: align }, 'x\n2\nx\n4\nx\n6\nx\n8\n9\n10\nx\n12']])
      const key = keyboard.keys[0]
      for (let index = 0; index < 12; index += 1) {
        if (key?.labels[index] === 'x') expect(key.textSize[index]).toBeUndefined()
      }
    }
  })

  it('uses one text color for every legend', () => {
    const original = [[{ a: 0, t: '#444444' }, '1\n2\n3\n4\n5\n6\n7\n8\n9\n10\n11\n12']]
    const keyboard = deserialize(original)
    const key = keyboard.keys[0]
    for (let index = 0; index < 12; index += 1) {
      expect(key?.textColor[index] || key?.default.textColor).toBe('#444444')
    }
    expect(serialize(keyboard)).toEqual(original)
  })

  it('keeps a distinct color for every legend', () => {
    const colors = '#111111\n#222222\n#333333\n#444444\n#555555\n#666666\n#777777\n#888888\n#999999\n#aaaaaa\n#bbbbbb\n#cccccc'
    const original = [[{ a: 0, t: colors }, colors]]
    const keyboard = deserialize(original)
    const key = keyboard.keys[0]
    expect(key?.default.textColor).toBe('#111111')
    for (let index = 0; index < 12; index += 1) {
      expect(key?.textColor[index] || key?.default.textColor).toBe(key?.labels[index])
    }
    expect(serialize(keyboard)).toEqual(original)
  })

  it('fills blank text colors from the default', () => {
    const colors = '#111111\n\n#333333\n#444444\n\n#666666\n\n#888888\n#999999\n#aaaaaa\n#bbbbbb\n#cccccc'
    const labels = '#111111\nx\n#333333\n#444444\nx\n#666666\nx\n#888888\n#999999\n#aaaaaa\n#bbbbbb\n#cccccc'
    const original = [[{ a: 0, t: colors }, labels]]
    const keyboard = deserialize(original)
    const key = keyboard.keys[0]
    for (let index = 0; index < 12; index += 1) {
      const expected = key?.labels[index] === 'x' ? '#111111' : key?.labels[index]
      expect(key?.textColor[index] || key?.default.textColor).toBe(expected)
    }
    expect(serialize(keyboard)).toEqual(original)
  })

  it('round-trips every bundled preset', () => {
    for (const preset of presets) {
      const once = deserialize(preset.data)
      const twice = deserialize(serialize(once))
      expect(twice.keys, preset.name).toHaveLength(once.keys.length)
      const left = sortKeys(once.keys.slice())
      const right = sortKeys(twice.keys.slice())
      left.forEach((key, index) => {
        const other = right[index]
        expect(other?.x, preset.name).toBeCloseTo(key.x, 4)
        expect(other?.y, preset.name).toBeCloseTo(key.y, 4)
        expect(other?.width, preset.name).toBeCloseTo(key.width, 4)
        expect(other?.height, preset.name).toBeCloseTo(key.height, 4)
        expect(other?.width2, preset.name).toBeCloseTo(key.width2, 4)
        expect(other?.height2, preset.name).toBeCloseTo(key.height2, 4)
        expect(other?.x2, preset.name).toBeCloseTo(key.x2, 4)
        expect(other?.y2, preset.name).toBeCloseTo(key.y2, 4)
        expect(other?.rotation_angle, preset.name).toBeCloseTo(key.rotation_angle, 4)
        expect(other?.rotation_x, preset.name).toBeCloseTo(key.rotation_x, 4)
        expect(other?.rotation_y, preset.name).toBeCloseTo(key.rotation_y, 4)
        expect(other?.color, preset.name).toBe(key.color)
        expect(other?.stepped, preset.name).toBe(key.stepped)
        expect(other?.decal, preset.name).toBe(key.decal)
        for (let slot = 0; slot < 12; slot += 1) {
          expect(other?.labels[slot] || '', `${preset.name} label ${slot}`).toBe(key.labels[slot] || '')
        }
      })
    }
  })
})
