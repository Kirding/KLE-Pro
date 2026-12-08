const D65 = { x: 0.9504, y: 1, z: 1.0888 }
const XYZ_TO_RGB = [
  [3.240479, -1.53715, -0.498535],
  [-0.969256, 1.875992, 0.041556],
  [0.055648, -0.204043, 1.057311],
]
const RGB_TO_XYZ = [
  [0.412453, 0.35758, 0.180423],
  [0.212671, 0.71516, 0.072169],
  [0.019334, 0.119193, 0.950227],
]
const ALPHA = 0.055

export interface RGB {
  r: number
  g: number
  b: number
}

export function parseHex(color: string): RGB | null {
  if (!color || color[0] !== '#') return null
  let hex = color.slice(1)
  if (hex.length === 3) hex = hex.split('').map((channel) => channel + channel).join('')
  if (hex.length !== 6 || /[^0-9a-f]/i.test(hex)) return null
  const value = Number.parseInt(hex, 16)
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 }
}

export function formatHex(color: RGB): string {
  const channel = (value: number) => (Math.min(value, 0xff) & 0xff).toString(16).padStart(2, '0')
  return `#${channel(color.r)}${channel(color.g)}${channel(color.b)}`
}

function xyzToLab(x: number, y: number, z: number) {
  const f = (t: number) => (t > 0.008856 ? Math.pow(t, 1 / 3) : 7.787 * t + 16 / 116)
  const fx = f(x / D65.x)
  const fy = f(y / D65.y)
  const fz = f(z / D65.z)
  const yn = y / D65.y
  return {
    l: yn > 0.008856 ? 116.8 * Math.pow(yn, 1 / 3) - 16 : 903.3 * yn,
    a: 500 * (fx - fy),
    b: 200 * (fy - fz),
  }
}

function labToXyz(l: number, a: number, b: number) {
  const p = (l + 16) / 116
  const xPart = p + a / 500
  const zPart = p - b / 200
  return {
    x: D65.x * xPart ** 3,
    y: D65.y * p ** 3,
    z: D65.z * zPart ** 3,
  }
}

function linearToSrgb(channel: number) {
  if (channel <= 0.0031308) return 12.92 * channel
  return (1 + ALPHA) * channel ** (1 / 2.4) - ALPHA
}

function srgbToLinear(channel: number) {
  if (channel <= 0.04045) return channel / 12.92
  return ((channel + ALPHA) / (1 + ALPHA)) ** 2.4
}

function rgbToXyz(color: RGB) {
  const r = srgbToLinear(color.r / 255)
  const g = srgbToLinear(color.g / 255)
  const b = srgbToLinear(color.b / 255)
  return {
    x: r * RGB_TO_XYZ[0][0] + g * RGB_TO_XYZ[0][1] + b * RGB_TO_XYZ[0][2],
    y: r * RGB_TO_XYZ[1][0] + g * RGB_TO_XYZ[1][1] + b * RGB_TO_XYZ[1][2],
    z: r * RGB_TO_XYZ[2][0] + g * RGB_TO_XYZ[2][1] + b * RGB_TO_XYZ[2][2],
  }
}

function xyzToRgb(x: number, y: number, z: number): RGB {
  const r = x * XYZ_TO_RGB[0][0] + y * XYZ_TO_RGB[0][1] + z * XYZ_TO_RGB[0][2]
  const g = x * XYZ_TO_RGB[1][0] + y * XYZ_TO_RGB[1][1] + z * XYZ_TO_RGB[1][2]
  const b = x * XYZ_TO_RGB[2][0] + y * XYZ_TO_RGB[2][1] + z * XYZ_TO_RGB[2][2]
  return { r: linearToSrgb(r) * 255, g: linearToSrgb(g) * 255, b: linearToSrgb(b) * 255 }
}

/** Match the original keycap highlight: scale CIELAB lightness. */
export function lightenHex(color: string, amount: number): string {
  const rgb = parseHex(color)
  if (!rgb) return color
  const xyz = rgbToXyz(rgb)
  const lab = xyzToLab(xyz.x, xyz.y, xyz.z)
  lab.l = Math.min(100, lab.l * amount)
  const next = labToXyz(lab.l, lab.a, lab.b)
  return formatHex(xyzToRgb(next.x, next.y, next.z))
}
