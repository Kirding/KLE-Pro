import backgroundsFile from '../data/backgrounds.json'

export interface Texture {
  name: string
  style: string
}

export interface TextureGroup {
  category: string
  content: Texture[]
}

export const textureGroups = backgroundsFile as TextureGroup[]
