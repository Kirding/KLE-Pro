export interface PlateOptions {
  switchType: number
  stabType: number
  connectedStabs: boolean
  kerf: number
  keyUnit: number
  fillet: number
  lineWeight: number
  lineColor: string
  top: number
  left: number
  right: number
  bottom: number
  caseType: '' | 'sandwich' | 'poker'
  holes: number
  holeDiameter: number
  edgeWidth: number
  usbWidth: number
  usbLocation: number
}

export const defaultPlateOptions: PlateOptions = {
  switchType: 1,
  stabType: 2,
  connectedStabs: true,
  kerf: 0,
  keyUnit: 19.05,
  fillet: 3,
  lineWeight: 0.05,
  lineColor: '#000000',
  top: 9,
  left: 9,
  right: 9,
  bottom: 9,
  caseType: 'sandwich',
  holes: 4,
  holeDiameter: 3,
  edgeWidth: 6,
  usbWidth: 12,
  usbLocation: 0,
}

/** Settings JSON consumed by github.com/swill/kad and builder.swillkb.com. */
export function kadSettings(layoutText: string, options: PlateOptions) {
  const layout = JSON.parse(layoutText) as unknown
  if (!Array.isArray(layout)) throw new Error('Layout must be a JSON array')
  return {
    'switch-type': options.switchType,
    'stab-type': options.stabType,
    'connected-stabs': options.connectedStabs,
    kerf: options.kerf,
    'key-unit': options.keyUnit,
    fillet: options.fillet,
    'line-weight': options.lineWeight,
    'line-color': options.lineColor,
    'top-padding': options.top,
    'left-padding': options.left,
    'right-padding': options.right,
    'bottom-padding': options.bottom,
    layout,
    case: {
      'case-type': options.caseType,
      'mount-holes-num': options.holes,
      'mount-holes-size': options.holeDiameter,
      'mount-holes-edge': options.edgeWidth,
      'usb-width': options.usbWidth,
      'usb-location': options.usbLocation,
    },
  }
}
