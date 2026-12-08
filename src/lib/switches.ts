import switchesFile from '../data/switches.json'

export interface SwitchItem {
  part: string
  name: string
  feel?: string
  weight?: number
}

export interface SwitchBrand {
  brand: string
  name: string
  switches: Record<string, SwitchItem>
}

export interface SwitchMount {
  mount: string
  name: string
  brands: Record<string, SwitchBrand>
}

export const switchCatalog = switchesFile as Record<string, SwitchMount>

export function switchCaption(item: SwitchItem) {
  return [item.name, item.feel, item.weight ? `${item.weight} cN` : ''].filter(Boolean).join(', ')
}
