<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { locale, locales, setLocale, t, type Locale } from './i18n'
import { presets } from './lib/presets'
import { samples } from './lib/samples'
import { specialKeys } from './lib/special-keys'
import { useEditorStore } from './stores/editor'
import KeyboardStage from './components/KeyboardStage.vue'
import InspectorPanel from './components/InspectorPanel.vue'
import OptionsDialog from './components/OptionsDialog.vue'

const store = useEditorStore()
const { keyCount, selectedIds, canUndo, canRedo, canCopy, canPaste, notice } = storeToRefs(store)
const file = ref<HTMLInputElement | null>(null)
const helpOpen = ref(false)
const workspace = useTemplateRef('workspace')

const panelWidthKey = 'keyboard-layout-panel-width'
const panelOpenKey = 'keyboard-layout-panel-open'
const panelMin = 280
const panelDefault = 352

function storedWidth() {
  const value = Number(localStorage.getItem(panelWidthKey))
  return Number.isFinite(value) && value > 0 ? value : panelDefault
}

function clampPanel(width: number, rowWidth: number) {
  const max = Math.max(0, rowWidth * 0.5)
  const min = Math.min(panelMin, max)
  return Math.round(Math.min(max, Math.max(min, width)))
}

const panelOpen = shallowRef(localStorage.getItem(panelOpenKey) !== '0')
const panelWidth = shallowRef(storedWidth())
const rowWidth = shallowRef(0)
const panelShare = computed(() => (rowWidth.value ? Math.round((panelWidth.value / rowWidth.value) * 100) : 0))

function fitPanel() {
  const row = workspace.value?.clientWidth ?? 0
  rowWidth.value = row
  if (!row) return
  panelWidth.value = clampPanel(panelWidth.value, row)
}

function setPanelOpen(open: boolean) {
  panelOpen.value = open
  localStorage.setItem(panelOpenKey, open ? '1' : '0')
}

function startResize(event: PointerEvent) {
  if (event.button !== 0) return
  event.preventDefault()
  const handle = event.currentTarget as HTMLElement
  try {
    handle.setPointerCapture(event.pointerId)
  } catch {
    // Pointer capture is unavailable for some synthetic events. Window listeners still track the drag.
  }
  const startX = event.clientX
  const startWidth = panelWidth.value
  const previousCursor = document.body.style.cursor
  const previousSelect = document.body.style.userSelect
  document.body.style.cursor = 'col-resize'
  document.body.style.userSelect = 'none'
  function move(moveEvent: PointerEvent) {
    const row = workspace.value?.clientWidth ?? 0
    rowWidth.value = row
    panelWidth.value = clampPanel(startWidth - (moveEvent.clientX - startX), row)
  }
  function end() {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', end)
    window.removeEventListener('pointercancel', end)
    document.body.style.cursor = previousCursor
    document.body.style.userSelect = previousSelect
    localStorage.setItem(panelWidthKey, String(panelWidth.value))
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', end)
  window.addEventListener('pointercancel', end)
}

onMounted(() => {
  fitPanel()
  window.addEventListener('resize', fitPanel)
})
onUnmounted(() => window.removeEventListener('resize', fitPanel))

function chooseLocale(next: Locale) {
  setLocale(next)
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
}

function choosePreset(data: unknown[]) {
  store.loadPreset(data)
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
}

watch(locale, () => {
  document.title = t('appTitle')
}, { immediate: true })

async function onFile(event: Event) {
  const input = event.target as HTMLInputElement
  const chosen = input.files?.[0]
  input.value = ''
  if (!chosen) return
  try {
    store.loadText(await chosen.text())
  } catch (error) {
    store.flash(error instanceof Error ? error.message : t('fileReadError'))
  }
}
</script>

<template>
  <div class="flex h-full flex-col bg-base-200 text-base-content">
    <header class="navbar min-h-14 border-b border-base-300 bg-base-100 px-3">
      <div class="navbar-start">
        <span class="text-sm font-semibold tracking-tight">{{ t('appTitle') }}</span>
      </div>
      <div class="navbar-end gap-1">
        <span v-if="notice" class="mr-2 text-xs opacity-70">{{ notice }}</span>
        <div class="dropdown dropdown-end">
          <button type="button" tabindex="0" class="btn btn-ghost btn-sm btn-square tooltip tooltip-left" :data-tip="t('language')" :aria-label="t('language')">
            <i class="fa fa-language text-base" aria-hidden="true" />
          </button>
          <ul tabindex="0" class="dropdown-content menu z-50 mt-2 w-36 rounded-box bg-base-100 p-2 shadow">
            <li v-for="item in locales" :key="item.id">
              <button type="button" @click="chooseLocale(item.id)">{{ item.label }}</button>
            </li>
          </ul>
        </div>
        <a class="btn btn-ghost btn-sm btn-square tooltip tooltip-left" data-tip="GitHub" aria-label="GitHub" href="https://github.com/Kirding/KLE-Pro" target="_blank" rel="noopener">
          <i class="fa fa-github text-base" aria-hidden="true" />
        </a>
        <button type="button" class="btn btn-ghost btn-sm btn-square tooltip tooltip-left" :data-tip="t('help')" :aria-label="t('help')" @click="helpOpen = true">
          <i class="fa fa-question-circle text-base" aria-hidden="true" />
        </button>
      </div>
    </header>

    <div class="flex flex-wrap items-center gap-2 border-b border-base-300 bg-base-100 px-3 py-2">
      <div class="join">
        <button type="button" class="btn btn-flat btn-sm btn-primary join-item" @click="store.insertKeys(1)">{{ t('addKey') }}</button>
        <div class="dropdown">
          <button type="button" tabindex="0" class="btn btn-flat btn-sm btn-primary join-item px-2" :aria-label="t('addKey')">▾</button>
          <ul tabindex="0" class="dropdown-content menu z-50 mt-2 w-36 rounded-box bg-base-100 p-2 shadow">
            <li v-for="count in [1, 5, 10, 25]" :key="count">
              <button type="button" @click="store.insertKeys(count)">{{ t('addCount', { count }) }}</button>
            </li>
            <li v-for="item in specialKeys" :key="item.id">
              <button type="button" @click="store.insertPrototype(item.prototypes)">{{ t(item.id) }}</button>
            </li>
          </ul>
        </div>
      </div>
      <button type="button" class="btn btn-sm btn-error btn-soft" :disabled="selectedIds.length === 0" @click="store.removeSelected()">{{ t('delete') }}</button>
      <div class="join">
        <button type="button" class="btn btn-sm join-item" :disabled="!canUndo" @click="store.undo()">{{ t('undo') }}</button>
        <button type="button" class="btn btn-sm join-item" :disabled="!canRedo" @click="store.redo()">{{ t('redo') }}</button>
      </div>
      <div class="join">
        <button type="button" class="btn btn-sm join-item" :disabled="!canCopy" @click="store.copy()">{{ t('copy') }}</button>
        <button type="button" class="btn btn-sm join-item" :disabled="!canCopy" @click="store.cut()">{{ t('cut') }}</button>
        <button type="button" class="btn btn-sm join-item" :disabled="!canPaste" @click="store.paste()">{{ t('paste') }}</button>
      </div>
      <button type="button" class="btn btn-sm" @click="store.selectEvery()">{{ t('selectAll') }}</button>
      <div class="dropdown">
        <button type="button" tabindex="0" class="btn btn-sm">{{ t('presets') }}</button>
        <ul tabindex="0" class="dropdown-content menu z-50 mt-2 max-h-80 w-64 flex-nowrap overflow-auto rounded-box bg-base-100 p-2 shadow">
          <li v-for="preset in presets" :key="preset.name">
            <button type="button" @click="choosePreset(preset.data)">{{ preset.name }}</button>
          </li>
          <li class="menu-title">{{ t('samples') }}</li>
          <li v-for="sample in samples" :key="sample.name">
            <button type="button" @click="choosePreset(sample.data)">{{ sample.name }}</button>
          </li>
        </ul>
      </div>
      <button type="button" class="btn btn-sm" @click="file?.click()">{{ t('open') }}</button>
      <input ref="file" class="hidden" type="file" accept="application/json,.json,.kbd.json" @change="onFile" />
      <div class="dropdown">
        <button type="button" tabindex="0" class="btn btn-sm">{{ t('export') }}</button>
        <ul tabindex="0" class="dropdown-content menu z-50 mt-2 w-44 rounded-box bg-base-100 p-2 shadow">
          <li><button type="button" @click="store.download()">JSON</button></li>
          <li><button type="button" @click="store.exportImage('svg')">SVG</button></li>
          <li><button type="button" @click="store.exportImage('png')">PNG</button></li>
          <li><button type="button" @click="store.exportImage('jpg')">JPG</button></li>
          <li><button type="button" @click="store.exportImage('thumb')">{{ t('thumbnail') }}</button></li>
        </ul>
      </div>
      <span class="ml-auto text-xs opacity-60">{{ t('keyCount', { count: keyCount }) }}<span v-if="selectedIds.length"> · {{ t('selectedCount', { count: selectedIds.length }) }}</span></span>
    </div>

    <div ref="workspace" class="relative flex min-h-0 flex-1">
      <KeyboardStage />
      <div
        v-show="panelOpen"
        class="config-panel relative flex h-full min-h-0 shrink-0 border-l border-base-300 bg-base-100"
        :style="{ width: `${panelWidth}px`, maxWidth: '50%' }"
      >
        <button
          type="button"
          class="panel-edge-toggle is-open"
          :aria-label="t('hidePanel')"
          :title="t('hidePanel')"
          @pointerdown.stop
          @click="setPanelOpen(false)"
        >
          <i class="fa fa-chevron-right" aria-hidden="true" />
        </button>
        <button
          type="button"
          class="absolute inset-y-0 left-0 z-20 w-2 -translate-x-1/2 cursor-col-resize"
          aria-orientation="vertical"
          :aria-valuenow="panelShare"
          :aria-valuemax="50"
          aria-valuemin="0"
          :aria-label="t('resizePanel')"
          :title="t('resizePanel')"
          @pointerdown="startResize"
        />
        <InspectorPanel />
      </div>
      <button
        v-if="!panelOpen"
        type="button"
        class="panel-edge-toggle is-closed"
        :aria-label="t('showPanel')"
        :title="t('showPanel')"
        @click="setPanelOpen(true)"
      >
        <i class="fa fa-chevron-left" aria-hidden="true" />
      </button>
    </div>
    <OptionsDialog :open="helpOpen" @close="helpOpen = false" />
  </div>
</template>
