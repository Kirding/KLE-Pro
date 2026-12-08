<script setup lang="ts">
import { computed } from 'vue'
import { t } from '../i18n'
import { renderKeycap } from '../lib/render'
import type { Key } from '../lib/types'

const props = defineProps<{
  cap: Key
  selected: boolean
}>()

const emit = defineEmits<{
  pointerdown: [event: PointerEvent]
}>()

const model = computed(() => renderKeycap(props.cap))
const accessibleName = computed(() => props.cap.labels.find((label) => label) || t('blankKey'))

function onPointerDown(event: PointerEvent) {
  emit('pointerdown', event)
}
</script>

<template>
  <div
    :class="[model.className, { selected }]"
    :style="model.style"
    role="button"
    :aria-label="accessibleName"
    :aria-pressed="selected"
    @pointerdown="onPointerDown"
  >
    <div v-for="(layer, index) in model.layers" :key="index" :class="layer.className" :style="layer.style" />
    <div v-if="model.labels.length" class="keylabels" :style="model.labelsStyle">
      <div
        v-for="label in model.labels"
        :key="label.index"
        :class="['keylabel', `keylabel${label.index}`, `textsize${label.size}`]"
        :style="{ color: label.color, width: `${model.labelWidth}px`, height: `${model.labelHeight}px` }"
      >
        <div :style="{ width: `${model.labelWidth}px`, height: `${model.labelHeight}px` }" v-html="label.html" />
      </div>
    </div>
  </div>
</template>
