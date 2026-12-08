/** Deep copy that preserves array holes the same way the original editor did. */
export function deepCopy<T>(value: T): T {
  return copyValue(value) as T
}

function copyValue(value: unknown): unknown {
  if (typeof value !== 'object' || value === null) return value
  if (Array.isArray(value)) {
    const result = new Array<unknown>(value.length)
    for (let index = 0; index < value.length; index += 1) {
      result[index] = copyValue(value[index])
    }
    return result
  }
  const result: Record<string, unknown> = {}
  for (const key of Object.keys(value as Record<string, unknown>)) {
    result[key] = copyValue((value as Record<string, unknown>)[key])
  }
  return result
}

export function round10(value: number, exp: number): number {
  if (exp === 0) return Math.round(value)
  const numeric = +value
  const exponent = +exp
  if (Number.isNaN(numeric) || exponent % 1 !== 0) return Number.NaN
  const shifted = numeric.toString().split('e')
  const rounded = Math.round(+(shifted[0] + 'e' + (shifted[1] ? +shifted[1] - exponent : -exponent)))
  const parts = rounded.toString().split('e')
  return +(parts[0] + 'e' + (parts[1] ? +parts[1] + exponent : exponent))
}
