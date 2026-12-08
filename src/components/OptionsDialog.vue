<script setup lang="ts">
import { useTemplateRef, watch } from "vue";
import { storeToRefs } from "pinia";
import { t } from "../i18n";
import { useEditorStore } from "../stores/editor";

const props = defineProps<{ open: boolean }>();
const emit = defineEmits<{ close: [] }>();
const store = useEditorStore();
const { moveStep, sizeStep, rotateStep } = storeToRefs(store);
const dialog = useTemplateRef<HTMLDialogElement>("dialog");

watch(
  () => props.open,
  (value) => {
    const element = dialog.value;
    if (!element) return;
    if (value && !element.open) element.showModal();
    if (!value && element.open) element.close();
  },
);

function onClose() {
  emit("close");
}

function setMove(event: Event) {
  store.setSteps({ move: Number((event.target as HTMLInputElement).value) });
}
function setSize(event: Event) {
  store.setSteps({ size: Number((event.target as HTMLInputElement).value) });
}
function setRotate(event: Event) {
  store.setSteps({ rotate: Number((event.target as HTMLInputElement).value) });
}
</script>

<template>
  <dialog ref="dialog" class="modal" @close="onClose">
    <div class="modal-box max-w-lg">
      <h2 class="text-lg font-semibold">{{ t("shortcuts") }}</h2>
      <dl
        class="mt-3 grid grid-cols-[minmax(8rem,12rem)_1fr] gap-x-3 gap-y-1 text-sm"
      >
        <dt class="opacity-60">{{ t("shortcutArrows") }}</dt>
        <dd>{{ t("shortcutMove") }}</dd>
        <dt class="opacity-60">{{ t("shortcutShiftArrows") }}</dt>
        <dd>{{ t("shortcutResize") }}</dd>
        <dt class="opacity-60">{{ t("shortcutCtrlArrows") }}</dt>
        <dd>{{ t("shortcutMoveCenter") }}</dd>
        <dt class="opacity-60">{{ t("shortcutPage") }}</dt>
        <dd>{{ t("shortcutRotate") }}</dd>
        <dt class="opacity-60">{{ t("shortcutDrag") }}</dt>
        <dd>{{ t("shortcutDragMove") }}</dd>
        <dt class="opacity-60">{{ t("shortcutMarquee") }}</dt>
        <dd>{{ t("shortcutMarqueeSelect") }}</dd>
        <dt class="opacity-60">{{ t("shortcutDelete") }}</dt>
        <dd>{{ t("shortcutDeleteKeys") }}</dd>
        <dt class="opacity-60">{{ t("shortcutInsert") }}</dt>
        <dd>{{ t("shortcutAdd") }}</dd>
        <dt class="opacity-60">{{ t("shortcutJK") }}</dt>
        <dd>{{ t("shortcutNeighbor") }}</dd>
        <dt class="opacity-60">{{ t("shortcutUndo") }}</dt>
        <dd>{{ t("shortcutUndoRedo") }}</dd>
        <dt class="opacity-60">{{ t("shortcutClipboard") }}</dt>
        <dd>{{ t("shortcutClipboardKeys") }}</dd>
        <dt class="opacity-60">{{ t("shortcutSave") }}</dt>
        <dd>{{ t("shortcutSaveJson") }}</dd>
      </dl>
      <div class="mt-4 grid grid-cols-3 gap-2">
        <label class="flex flex-col gap-1 text-xs">
          <span>{{ t("moveStep") }}</span>
          <input
            class="input input-sm"
            type="number"
            min="0.05"
            step="0.05"
            :value="moveStep"
            @change="setMove"
          />
        </label>
        <label class="flex flex-col gap-1 text-xs">
          <span>{{ t("sizeStep") }}</span>
          <input
            class="input input-sm"
            type="number"
            min="0.05"
            step="0.05"
            :value="sizeStep"
            @change="setSize"
          />
        </label>
        <label class="flex flex-col gap-1 text-xs">
          <span>{{ t("rotateStep") }}</span>
          <input
            class="input input-sm"
            type="number"
            min="1"
            step="1"
            :value="rotateStep"
            @change="setRotate"
          />
        </label>
      </div>
      <div class="modal-action">
        <form method="dialog">
          <button class="btn btn-sm" type="submit">
            {{ t("close") }}
          </button>
        </form>
      </div>
    </div>
    <form method="dialog" class="modal-backdrop">
      <button type="submit" class="btn btn-sm">
        {{ t("close") }}
      </button>
    </form>
  </dialog>
</template>
