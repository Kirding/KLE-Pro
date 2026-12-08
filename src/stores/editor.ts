import { computed, ref, shallowRef, toRaw } from 'vue'
import { defineStore } from 'pinia'
import { deepCopy, round10 } from '../lib/copy'
import {
  addKeys,
  addPrototypes,
  clearSelection,
  deleteSelected,
  moveKeys,
  moveRotationCenter,
  pasteClipboard,
  replaceLayout,
  resizeKeys,
  rotateKeys,
  selectAll,
  selectInside,
  selectOnly,
  selectedKeys,
  stepSelection,
  toggleSelect,
  updateMeta,
  updateSelected,
  type EditorState,
} from '../lib/actions'
import { screenToLocal } from '../lib/render'
import { defaultPreset } from '../lib/presets'
import { layoutFileBase, layoutSvg } from '../lib/export'
import { alignLegends, moveLegends, swapColors, swapSizes, unhideDecals, wipeLegends, type LegendWipeId } from '../lib/legend-tools'
import { t } from '../i18n'
import { formatLayout, parseLayoutText, serialize } from '../lib/serial'
import type { Key, Keyboard, KeyboardMeta } from '../lib/types'

const STORAGE_KEY = 'keyboard-layout-editor'

interface Snapshot {
  keyboard: Keyboard
  selectedIds: string[]
}

function savedRows() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? parsed : null
  } catch {
    return null
  }
}

function linkedRows() {
  if (typeof location === 'undefined' || !location.hash.startsWith('#kle=')) return null
  try {
    return parseLayoutText(decodeURIComponent(location.hash.slice(5)))
  } catch {
    return null
  }
}

function createKeyboard() {
  const state: EditorState = {
    keyboard: { meta: { backcolor: '', name: '', author: '', notes: '', radii: '', switchMount: '', switchBrand: '', switchType: '' }, keys: [] },
    selectedIds: [],
  }
  for (const rows of [linkedRows(), savedRows(), defaultPreset]) {
    if (!rows) continue
    try {
      replaceLayout(state, rows)
      return state
    } catch {
      /* Try the next saved source. */
    }
  }
  replaceLayout(state, [])
  return state
}

export const useEditorStore = defineStore('editor', () => {
  const initial = createKeyboard()
  const keyboard = ref<Keyboard>(initial.keyboard)
  const selectedIds = ref<string[]>([])
  const past = ref<Snapshot[]>([])
  const future = ref<Snapshot[]>([])
  const clipboard = ref<Key[]>([])
  const moveStep = shallowRef(0.25)
  const sizeStep = shallowRef(0.25)
  const rotateStep = shallowRef(15)
  const notice = shallowRef('')
  let coalesce: string | null = null
  let dragOrigin: Snapshot | null = null
  let noticeTimer = 0

  const primary = computed(() => {
    const id = selectedIds.value[selectedIds.value.length - 1]
    return keyboard.value.keys.find((key) => key.id === id)
  })
  const keyCount = computed(() => keyboard.value.keys.length)
  const canUndo = computed(() => past.value.length > 0)
  const canRedo = computed(() => future.value.length > 0)
  const canCopy = computed(() => selectedIds.value.length > 0)
  const canPaste = computed(() => clipboard.value.length > 0)
  const serialized = computed(() => formatLayout(keyboard.value))

  function flash(message: string) {
    notice.value = message
    window.clearTimeout(noticeTimer)
    noticeTimer = window.setTimeout(() => {
      if (notice.value === message) notice.value = ''
    }, 2200)
  }

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(serialize(keyboard.value)))
    } catch {
      /* Ignore storage failures in private mode. */
    }
  }

  function snapshot(): Snapshot {
    return {
      keyboard: deepCopy(toRaw(keyboard.value)),
      selectedIds: selectedIds.value.slice(),
    }
  }

  function apply(state: EditorState) {
    keyboard.value = state.keyboard
    selectedIds.value = state.selectedIds
  }

  function current(): EditorState {
    return { keyboard: keyboard.value, selectedIds: selectedIds.value.slice() }
  }

  function mutate(kind: string | null, fn: (state: EditorState) => void) {
    if (kind === null || coalesce !== kind) {
      past.value.push(snapshot())
      if (past.value.length > 200) past.value.shift()
      future.value = []
      coalesce = kind
    }
    const state = current()
    fn(state)
    apply(state)
    persist()
  }

  function endGesture() {
    coalesce = null
  }

  function undo() {
    const previous = past.value.pop()
    if (!previous) return
    future.value.push(snapshot())
    apply(previous)
    endGesture()
    persist()
  }

  function redo() {
    const next = future.value.pop()
    if (!next) return
    past.value.push(snapshot())
    apply(next)
    endGesture()
    persist()
  }

  function selectOne(id: string) {
    endGesture()
    const state = current()
    selectOnly(state, id)
    selectedIds.value = state.selectedIds
  }

  function toggle(id: string) {
    endGesture()
    const state = current()
    toggleSelect(state, id)
    selectedIds.value = state.selectedIds
  }

  function selectEvery() {
    endGesture()
    const state = current()
    selectAll(state)
    selectedIds.value = state.selectedIds
  }

  function unselect() {
    endGesture()
    const state = current()
    clearSelection(state)
    selectedIds.value = state.selectedIds
  }

  function selectRect(rect: { x: number; y: number; w: number; h: number }, additive: boolean) {
    endGesture()
    const state = current()
    selectInside(state, rect, additive)
    selectedIds.value = state.selectedIds
  }

  function neighbor(direction: 1 | -1) {
    endGesture()
    const state = current()
    stepSelection(state, direction)
    selectedIds.value = state.selectedIds
  }

  function edit(kind: string | null, prop: string, value: unknown, index?: number) {
    mutate(kind, (state) => updateSelected(state, prop, value, index))
  }

  function setMeta(prop: keyof KeyboardMeta, value: string) {
    mutate(`meta-${prop}`, (state) => updateMeta(state, prop, value))
  }

  function loadRows(rows: unknown[]) {
    endGesture()
    mutate(null, (state) => replaceLayout(state, rows))
    flash(t('layoutLoaded'))
  }

  function loadText(text: string) {
    loadRows(parseLayoutText(text))
  }

  function loadPreset(rows: unknown[]) {
    loadRows(rows)
  }

  function snap(value: number, step: number) {
    if (step <= 0) return round10(value, -2)
    return round10(Math.round(value / step) * step, -2)
  }

  function nudge(dx: number, dy: number) {
    mutate(null, (state) => moveKeys(state, dx * moveStep.value, dy * moveStep.value))
  }

  function resize(dx: number, dy: number) {
    mutate(null, (state) => resizeKeys(state, dx * sizeStep.value, dy * sizeStep.value))
  }

  function rotate(delta: number) {
    mutate(null, (state) => rotateKeys(state, delta))
  }

  function nudgeCenter(dx: number, dy: number) {
    mutate(null, (state) => moveRotationCenter(state, dx * moveStep.value, dy * moveStep.value))
  }

  function insertKeys(count = 1) {
    mutate(null, (state) => addKeys(state, count))
  }

  function insertPrototype(prototype: Parameters<typeof addPrototypes>[1]) {
    mutate(null, (state) => addPrototypes(state, prototype))
  }

  function setTexture(texture: { name: string; style: string } | null) {
    mutate(null, (state) => {
      state.keyboard.meta.background = texture ?? undefined
    })
  }

  function keysForTool(state: EditorState, selectedOnly = false) {
    const selected = selectedKeys(state)
    if (selectedOnly) return selected
    return selected.length > 0 ? selected : state.keyboard.keys
  }

  function wipe(id: LegendWipeId) {
    mutate(null, (state) => wipeLegends(keysForTool(state), id))
  }

  function align(flags: number) {
    mutate(null, (state) => alignLegends(keysForTool(state), flags))
  }

  function restoreDecals() {
    mutate(null, (state) => unhideDecals(keysForTool(state)))
  }

  function relocateLegends(from: number, to: number) {
    mutate(null, (state) => moveLegends(keysForTool(state), from, to))
  }

  function exchangeColors() {
    mutate(null, (state) => swapColors(keysForTool(state, true)))
  }

  function exchangeSizes() {
    mutate(null, (state) => swapSizes(keysForTool(state, true)))
  }

  function removeSelected() {
    if (selectedIds.value.length === 0) return
    mutate(null, (state) => deleteSelected(state))
  }

  function copy() {
    clipboard.value = selectedKeys(current()).map((key) => deepCopy(toRaw(key)))
  }

  function cut() {
    copy()
    removeSelected()
  }

  function paste() {
    if (clipboard.value.length === 0) return
    const payload = clipboard.value.map((key) => deepCopy(key))
    mutate(null, (state) => pasteClipboard(state, payload))
  }

  function beginDrag() {
    if (dragOrigin) return
    dragOrigin = snapshot()
    endGesture()
  }

  function dragBy(dx: number, dy: number, angle: number) {
    if (!dragOrigin) return
    const local = screenToLocal(dx, dy, angle)
    const state: EditorState = {
      keyboard: deepCopy(dragOrigin.keyboard),
      selectedIds: dragOrigin.selectedIds.slice(),
    }
    moveKeys(state, snap(local.x, moveStep.value), snap(local.y, moveStep.value))
    apply(state)
  }

  function endDrag() {
    if (!dragOrigin) return
    const changed = JSON.stringify(serialize(keyboard.value)) !== JSON.stringify(serialize(dragOrigin.keyboard))
    if (changed) {
      past.value.push(dragOrigin)
      future.value = []
      persist()
    }
    dragOrigin = null
  }

  function saveBlob(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    link.click()
    URL.revokeObjectURL(url)
  }

  function download() {
    saveBlob(new Blob([serialized.value], { type: 'application/json' }), `${layoutFileBase(keyboard.value.meta.name)}.json`)
  }

  function rasterize(svg: string, kind: 'png' | 'jpg' | 'thumb') {
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
    const image = new Image()
    return new Promise<Blob>((resolve, reject) => {
      image.onload = () => {
        const scale = kind === 'thumb' ? 110 / image.width : 1
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round(image.width * scale))
        canvas.height = Math.max(1, Math.round(image.height * scale))
        const context = canvas.getContext('2d')
        if (!context) {
          URL.revokeObjectURL(url)
          reject(new Error('Could not export the image'))
          return
        }
        if (kind === 'jpg') {
          context.fillStyle = '#ffffff'
          context.fillRect(0, 0, canvas.width, canvas.height)
        }
        context.drawImage(image, 0, 0, canvas.width, canvas.height)
        canvas.toBlob((blob) => {
          URL.revokeObjectURL(url)
          if (blob) resolve(blob)
          else reject(new Error('Could not export the image'))
        }, kind === 'jpg' ? 'image/jpeg' : 'image/png', 0.92)
      }
      image.onerror = () => {
        URL.revokeObjectURL(url)
        reject(new Error('Could not render the layout'))
      }
      image.src = url
    })
  }

  async function exportImage(kind: 'svg' | 'png' | 'jpg' | 'thumb') {
    const base = layoutFileBase(keyboard.value.meta.name)
    const svg = layoutSvg(keyboard.value.keys, keyboard.value.meta)
    try {
      if (kind === 'svg') {
        saveBlob(new Blob([svg], { type: 'image/svg+xml' }), `${base}.svg`)
        return
      }
      const blob = await rasterize(svg, kind)
      const suffix = kind === 'jpg' ? 'jpg' : kind === 'thumb' ? 'thumb.png' : 'png'
      saveBlob(blob, `${base}.${suffix}`)
    } catch (error) {
      flash(error instanceof Error ? error.message : t('exportError'))
    }
  }

  async function copyLink() {
    const hash = `#kle=${encodeURIComponent(JSON.stringify(serialize(keyboard.value)))}`
    history.replaceState(null, '', hash)
    try {
      await navigator.clipboard.writeText(`${location.origin}${location.pathname}${location.search}${hash}`)
      flash(t('linkCopied'))
    } catch {
      flash(t('linkUpdated'))
    }
  }

  function setSteps(next: { move?: number; size?: number; rotate?: number }) {
    if (next.move !== undefined) moveStep.value = next.move
    if (next.size !== undefined) sizeStep.value = next.size
    if (next.rotate !== undefined) rotateStep.value = next.rotate
  }

  return {
    keyboard, selectedIds, clipboard, moveStep, sizeStep, rotateStep, notice,
    primary, keyCount, canUndo, canRedo, canCopy, canPaste, serialized,
    undo, redo, endGesture, selectOne, toggle, selectEvery, unselect, selectRect, neighbor,
    edit, setMeta, loadText, loadPreset, nudge, resize, rotate, nudgeCenter,
    insertKeys, insertPrototype, setTexture, wipe, align, restoreDecals, relocateLegends, exchangeColors, exchangeSizes, removeSelected, copy, cut, paste, beginDrag, dragBy, endDrag,
    download, exportImage, copyLink, setSteps, flash,
  }
})
