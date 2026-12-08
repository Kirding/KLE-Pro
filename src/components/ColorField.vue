<script setup lang="ts">
import { computed } from 'vue'
import { formatHex, parseHex } from '../lib/color'

const color = defineModel<string>({ required: true })
const { label, hint = '' } = defineProps<{ label: string; hint?: string }>()
const emit = defineEmits<{ blur: [] }>()

const swatch = computed(() => {
  const parsed = parseHex(color.value)
  return parsed ? formatHex(parsed) : '#000000'
})

function commit(value: string) {
  const trimmed = value.trim()
  const parsed = parseHex(trimmed.startsWith('#') ? trimmed : `#${trimmed}`)
  if (parsed) color.value = formatHex(parsed)
}

function onPick(event: Event) {
  commit((event.target as HTMLInputElement).value)
}

function onText(event: Event) {
  commit((event.target as HTMLInputElement).value)
}
</script>

<template>
  <label class="flex flex-col gap-1 text-xs">
    <span :title="hint || undefined">{{ label }}</span>
    <span class="input input-sm w-full px-1.5">
      <span class="color-chip" :style="{ backgroundColor: swatch }">
        <input
          class="color-input"
          type="color"
          :value="swatch"
          :aria-label="`${label} picker`"
          @input="onPick"
          @blur="emit('blur')"
        />
      </span>
      <input
        class="hex-field"
        :value="color"
        spellcheck="false"
        :aria-label="`${label} hex`"
        @change="onText"
        @blur="emit('blur')"
      />
    </span>
  </label>
</template>

<style scoped>
.color-chip {
  position: relative;
  width: 1.25rem;
  height: 1.25rem;
  flex: none;
  box-sizing: border-box;
  overflow: hidden;
  border: 1px solid color-mix(in oklab, var(--color-base-content) 25%, transparent);
  border-radius: 0.25rem;
}

.color-input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  padding: 0;
  border: 0;
  opacity: 0;
  cursor: pointer;
  appearance: none;
}

.hex-field {
  width: auto;
  height: auto;
  min-width: 0;
  flex: 1;
  border: 0;
  background: transparent;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  text-transform: uppercase;
  outline: none;
}
</style>
