<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { prepareCustomCss } from '../lib/css'
import { t } from '../i18n'
import { plateSize } from '../lib/render'
import { UNIT } from '../lib/types'
import { useEditorStore } from '../stores/editor'
import KeycapView from './KeycapView.vue'

const store = useEditorStore()
const { keyboard } = storeToRefs(store)
const size = computed(() => plateSize(keyboard.value.keys))
const selected = computed(() => new Set(store.selectedIds))
const marquee = ref<{ left: number; top: number; width: number; height: number } | null>(null)
const plate = ref<HTMLElement | null>(null)
const stage = ref<HTMLElement | null>(null)

let drag: { x: number; y: number; angle: number; moved: boolean } | null = null
let band: { x: number; y: number; additive: boolean } | null = null

const caption = computed(() => {
  const { name, author } = keyboard.value.meta
  if (!name && !author) return ''
  return [name, author].filter(Boolean).join(' · ')
})

function platePoint(event: PointerEvent) {
  const rect = plate.value?.getBoundingClientRect()
  if (!rect) return { x: 0, y: 0 }
  return { x: event.clientX - rect.left, y: event.clientY - rect.top }
}

function trackPointer() {
  window.addEventListener('pointermove', onPointerMove)
  window.addEventListener('pointerup', onPointerUp)
}

function onPlatePointerDown(event: PointerEvent) {
  if (event.button !== 0) return
  const point = platePoint(event)
  band = { x: point.x, y: point.y, additive: event.shiftKey || event.metaKey || event.ctrlKey }
  marquee.value = null
  stage.value?.focus()
  trackPointer()
}

function onKeyPointerDown(event: PointerEvent, id: string) {
  if (event.button !== 0) return
  event.stopPropagation()
  const additive = event.shiftKey || event.metaKey || event.ctrlKey
  if (additive) store.toggle(id)
  else if (!selected.value.has(id)) store.selectOne(id)
  const key = keyboard.value.keys.find((item) => item.id === id)
  drag = { x: event.clientX, y: event.clientY, angle: key?.rotation_angle ?? 0, moved: false }
  store.beginDrag()
  stage.value?.focus()
  trackPointer()
}

function onPointerMove(event: PointerEvent) {
  if (drag) {
    const distance = Math.abs(event.clientX - drag.x) + Math.abs(event.clientY - drag.y)
    if (distance > 3) {
      drag.moved = true
      store.dragBy((event.clientX - drag.x) / UNIT, (event.clientY - drag.y) / UNIT, drag.angle)
    }
  }
  if (!band) return
  const point = platePoint(event)
  const left = Math.min(band.x, point.x)
  const top = Math.min(band.y, point.y)
  const width = Math.abs(point.x - band.x)
  const height = Math.abs(point.y - band.y)
  marquee.value = width + height > 4 ? { left, top, width, height } : null
}

function onPointerUp(event: PointerEvent) {
  if (marquee.value && band) {
    store.selectRect(
      { x: marquee.value.left, y: marquee.value.top, w: marquee.value.width, h: marquee.value.height },
      band.additive || event.shiftKey || event.metaKey || event.ctrlKey,
    )
  } else if (band && !drag) {
    store.unselect()
  }
  if (drag) store.endDrag()
  drag = null
  band = null
  marquee.value = null
  window.removeEventListener('pointermove', onPointerMove)
  window.removeEventListener('pointerup', onPointerUp)
}

function typingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable
}

function onKeyDown(event: KeyboardEvent) {
  if (typingTarget(event.target)) return
  const key = event.key.toLowerCase()
  const mod = event.metaKey || event.ctrlKey
  if (mod && key === 'z') {
    event.preventDefault()
    if (event.shiftKey) store.redo()
    else store.undo()
    return
  }
  if (mod && key === 'y') {
    event.preventDefault()
    store.redo()
    return
  }
  if (mod && key === 's') {
    event.preventDefault()
    store.download()
    return
  }
  if (mod && key === 'a') {
    event.preventDefault()
    store.selectEvery()
    return
  }
  if (mod && key === 'c') {
    event.preventDefault()
    store.copy()
    return
  }
  if (mod && key === 'x') {
    event.preventDefault()
    store.cut()
    return
  }
  if (mod && key === 'v') {
    event.preventDefault()
    store.paste()
    return
  }
  if (event.key === 'Escape') {
    store.unselect()
    return
  }
  if (event.key === 'Delete' || event.key === 'Backspace') {
    event.preventDefault()
    store.removeSelected()
    return
  }
  if (event.key === 'Insert') {
    store.insertKeys()
    return
  }
  if (key === 'j') {
    store.neighbor(-1)
    return
  }
  if (key === 'k') {
    store.neighbor(1)
    return
  }
  const stepX = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
  const stepY = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0
  if (stepX || stepY) {
    event.preventDefault()
    if (mod) store.nudgeCenter(stepX, stepY)
    else if (event.shiftKey) store.resize(stepX, stepY)
    else store.nudge(stepX, stepY)
    return
  }
  if (event.key === 'PageUp') {
    event.preventDefault()
    store.rotate(-store.rotateStep)
  } else if (event.key === 'PageDown') {
    event.preventDefault()
    store.rotate(store.rotateStep)
  }
}

async function onDrop(event: DragEvent) {
  const file = event.dataTransfer?.files[0]
  if (!file) return
  try {
    store.loadText(await file.text())
  } catch (error) {
    store.flash(error instanceof Error ? error.message : t('fileReadError'))
  }
}

const customCss = computed(() => prepareCustomCss(keyboard.value.meta.css ?? '').css)
const plateStyle = computed(() => {
  const meta = keyboard.value.meta
  const style: Record<string, string> = {
    width: `${size.value.width}px`,
    height: `${size.value.height}px`,
    backgroundColor: meta.backcolor || '#eeeeee',
    borderRadius: meta.radii || '6px',
  }
  const background = meta.background
  if (background && typeof background === 'object' && 'style' in background) {
    const image = /url\(([^)]+)\)/.exec(String(background.style))?.[1]?.replace(/['"]/g, '')
    if (image) {
      style.backgroundImage = `url("${image}")`
      style.backgroundSize = 'auto'
      style.backgroundRepeat = 'repeat'
    }
  }
  return style
})
const crosshair = computed(() => {
  const key = store.primary
  if (!key || !(key.rotation_angle || key.rotation_x || key.rotation_y)) return null
  return { left: `${key.rotation_x * UNIT}px`, top: `${key.rotation_y * UNIT}px` }
})

onMounted(() => window.addEventListener('keydown', onKeyDown))
onUnmounted(() => {
  window.removeEventListener('keydown', onKeyDown)
  window.removeEventListener('pointermove', onPointerMove)
  window.removeEventListener('pointerup', onPointerUp)
})
</script>

<template>
  <section
    ref="stage"
    class="min-h-0 min-w-0 flex-1 overflow-auto p-6 outline-none"
    tabindex="0"
    @dragover.prevent
    @drop.prevent="onDrop"
  >
    <component :is="'style'">{{ customCss }}</component>
    <div
      ref="plate"
      class="plate"
      :style="plateStyle"
      @pointerdown="onPlatePointerDown"
    >
      <KeycapView
        v-for="cap in keyboard.keys"
        :key="cap.id"
        :cap="cap"
        :selected="selected.has(cap.id)"
        @pointerdown="onKeyPointerDown($event, cap.id)"
      />
      <div v-if="crosshair" class="crosshair" :style="crosshair" />
      <div
        v-if="marquee"
        class="marquee"
        :style="{ left: `${marquee.left}px`, top: `${marquee.top}px`, width: `${marquee.width}px`, height: `${marquee.height}px` }"
      />
    </div>
    <p v-if="caption" class="mt-3 text-sm font-medium">{{ caption }}</p>
  </section>
</template>
