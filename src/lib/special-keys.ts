import type { RawKey } from './types'

export interface SpecialKey {
  id: 'specialIso' | 'specialBigEnter' | 'specialSteppedCaps' | 'specialCenterStep' | 'specialLeds'
  prototypes: Partial<RawKey>[]
}

const led = (color: string, label: string): Partial<RawKey> => ({
  decal: true,
  labels: ['', "<i class='fa fa-circle'></i>", '', '', '', '', '', label],
  textColor: [undefined, color, undefined, undefined, undefined, undefined, undefined, '#000000'],
  textSize: [undefined, 3, undefined, undefined, undefined, undefined, undefined, 1],
})

export const specialKeys: SpecialKey[] = [
  { id: 'specialIso', prototypes: [{ width: 1.25, width2: 1.5, height: 2, height2: 1, x: 0.25, x2: -0.25, y2: 0 }] },
  { id: 'specialBigEnter', prototypes: [{ width: 1.5, width2: 2.25, height: 2, height2: 1, x: 0.75, x2: -0.75, y2: 1 }] },
  { id: 'specialSteppedCaps', prototypes: [{ width: 1.25, width2: 1.75, stepped: true }] },
  { id: 'specialCenterStep', prototypes: [{ width: 1, width2: 1.5, x: 0.25, x2: -0.25, stepped: true }] },
  { id: 'specialLeds', prototypes: [led('#ff0000', 'NUM LOCK'), led('#800000', 'CAPS LOCK'), led('#800000', 'SCROLL LOCK')] },
]
