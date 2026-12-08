const modules = import.meta.glob('../data/samples/*.json', { eager: true }) as Record<string, { default: unknown[] }>

export const samples = Object.entries(modules)
  .map(([path, module]) => ({
    name: path.split('/').pop()?.replace(/\.json$/, '') ?? path,
    data: module.default,
  }))
  .sort((a, b) => a.name.localeCompare(b.name))
