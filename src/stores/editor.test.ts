import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { mount } from '@vue/test-utils'
import { setLocale } from '../i18n'
import App from '../App.vue'
import { useEditorStore } from '../stores/editor'

describe('editor', () => {
  beforeEach(() => {
    localStorage.clear()
    location.hash = ''
    setLocale('en')
    setActivePinia(createPinia())
  })

  it('starts from the ANSI 104 preset and edits a legend', () => {
    const store = useEditorStore()
    expect(store.keyCount).toBeGreaterThan(80)
    const escape = store.keyboard.keys[0]
    expect(escape?.labels.join('')).toContain('Esc')
    if (!escape) return
    store.selectOne(escape.id)
    store.edit('label-0', 'labels', 'ZZ', 0)
    expect(store.primary?.labels[0]).toBe('ZZ')
    store.undo()
    expect(store.primary?.labels[0]).toBe('Esc')
  })

  it('moves, deletes, and restores a key', () => {
    const store = useEditorStore()
    const before = store.keyCount
    const key = store.keyboard.keys[0]
    if (!key) return
    const start = key.x
    store.selectOne(key.id)
    store.nudge(1, 0)
    expect(store.primary?.x).toBeCloseTo(start + 0.25, 4)
    store.removeSelected()
    expect(store.keyCount).toBe(before - 1)
    store.undo()
    expect(store.keyCount).toBe(before)
  })

  it('adds a key and copies it', () => {
    const store = useEditorStore()
    const before = store.keyCount
    store.insertKeys()
    expect(store.keyCount).toBe(before + 1)
    store.copy()
    store.paste()
    expect(store.keyCount).toBe(before + 2)
    store.undo()
    expect(store.keyCount).toBe(before + 1)
  })
})

describe('app shell', () => {
  beforeEach(() => {
    localStorage.clear()
    location.hash = ''
    setLocale('en')
  })

  it('selects a key and edits its legend', async () => {
    const wrapper = mount(App, { attachTo: document.body, global: { plugins: [createPinia()] } })
    await wrapper.get('[aria-label="Esc"]').trigger('pointerdown', { button: 0, clientX: 0, clientY: 0 })
    window.dispatchEvent(new PointerEvent('pointerup', { button: 0 }))
    const legend = wrapper.get<HTMLInputElement>('[aria-label="Legend 1"]')
    expect(legend.element.value).toBe('Esc')
    await legend.setValue('QQ')
    wrapper.get('[aria-label="QQ"]')
    const undo = wrapper.findAll('button').find((button) => button.text() === 'Undo')
    await undo?.trigger('click')
    wrapper.get('[aria-label="Esc"]')
    wrapper.unmount()
  })

  it('scopes custom css onto the plate and offers image export', async () => {
    const wrapper = mount(App, { attachTo: document.body, global: { plugins: [createPinia()] } })
    expect(wrapper.text()).toContain('SVG')
    expect(wrapper.text()).toContain('Thumbnail')
    const cssTab = wrapper.findAll('button').find((button) => button.text() === 'CSS')
    await cssTab?.trigger('click')
    await wrapper.get('[aria-label="Custom CSS"]').setValue('.keylabel4 { font-weight: 700; }')
    expect(wrapper.get('style').text()).toContain('.plate .key .keylabel4')
    wrapper.unmount()
  })

  it('translates the controls and leaves key legends unchanged', async () => {
    setLocale('zh')
    const wrapper = mount(App, { attachTo: document.body, global: { plugins: [createPinia()] } })
    expect(wrapper.text()).toContain('添加键')
    expect(wrapper.text()).toContain('预设')
    wrapper.get('[aria-label="Esc"]')
    expect(wrapper.text()).not.toContain('Add key')
    setLocale('ja')
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('キーを追加')
    wrapper.get('[aria-label="Esc"]')
    wrapper.unmount()
  })
})
