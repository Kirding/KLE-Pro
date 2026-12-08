<script setup lang="ts">
import { shallowRef, useTemplateRef } from "vue";
import ColorField from "./ColorField.vue";
import { t } from "../i18n";
import {
  defaultPlateOptions,
  kadSettings,
  type PlateOptions,
} from "../lib/plate";

const { layout } = defineProps<{ layout: string }>();

const options = shallowRef<PlateOptions>({ ...defaultPlateOptions });
const busy = shallowRef(false);
const error = shallowRef("");
const files = shallowRef<
  Array<{
    name: string;
    ext: string;
    text: string;
    base64: string;
    url: string;
  }>
>([]);
const resultDialog = useTemplateRef<HTMLDialogElement>("resultDialog");

const switchTypes = [
  [1, "MX"],
  [2, "MX + Alps"],
  [3, "MX openable"],
  [4, "Alps"],
] as const;
const stabTypes = [
  [1, "Cherry + Costar"],
  [2, "Cherry"],
  [3, "Costar"],
  [4, "Alps"],
] as const;
const caseTypes = [
  ["", "plateOnly"],
  ["sandwich", "Sandwich"],
  ["poker", "Poker"],
] as const;
const pads = [
  ["top", "padTop"],
  ["left", "padLeft"],
  ["right", "padRight"],
  ["bottom", "padBottom"],
] as const;

function patch(partial: Partial<PlateOptions>) {
  options.value = { ...options.value, ...partial };
}

function numberValue(event: Event) {
  return Number((event.target as HTMLInputElement).value);
}

function setPadding(side: "top" | "left" | "right" | "bottom", event: Event) {
  patch({ [side]: numberValue(event) });
}

function setCase(event: Event) {
  const value = (event.target as HTMLSelectElement).value;
  patch({ caseType: value === "sandwich" || value === "poker" ? value : "" });
}

function download(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

function downloadSettings() {
  const settings = kadSettings(layout, options.value);
  download(
    "kad-settings.json",
    new Blob([JSON.stringify(settings, null, 2)], { type: "application/json" }),
  );
}

function showResults() {
  const dialog = resultDialog.value;
  if (dialog && !dialog.open) dialog.showModal();
}

async function generate() {
  busy.value = true;
  error.value = "";
  for (const file of files.value) URL.revokeObjectURL(file.url);
  files.value = [];
  showResults();
  try {
    const settings = kadSettings(layout, options.value);
    const response = await fetch("/api/kad", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(settings),
    });
    const payload = (await response.json()) as {
      error?: string;
      files?: Array<{
        name: string;
        ext: string;
        text: string;
        base64: string;
      }>;
    };
    if (!response.ok) throw new Error(payload.error || t("plateMissing"));
    files.value = (payload.files ?? []).map((file) => {
      const bytes =
        file.ext === "svg"
          ? new Blob([file.text], { type: "image/svg+xml" })
          : new Blob([
              Uint8Array.from(atob(file.base64), (char) => char.charCodeAt(0)),
            ]);
      return { ...file, url: URL.createObjectURL(bytes) };
    });
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : t("plateMissing");
    files.value = [];
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <form class="flex h-full min-h-0 flex-col" @submit.prevent="generate">
    <div class="min-h-0 flex-1 py-1 space-y-3 overflow-auto">
      <!-- <p class="text-xs opacity-70">{{ t('plateIntro') }}</p> -->

      <div class="grid grid-cols-2 gap-2">
        <label class="flex flex-col gap-1 text-xs">
          <span>{{ t("switchCutout") }}</span>
          <select
            class="select select-sm"
            :value="options.switchType"
            @change="patch({ switchType: numberValue($event) })"
          >
            <option
              v-for="[value, label] in switchTypes"
              :key="value"
              :value="value"
            >
              {{ label }}
            </option>
          </select>
        </label>
        <label class="flex flex-col gap-1 text-xs">
          <span>{{ t("stabCutout") }}</span>
          <select
            class="select select-sm"
            :value="options.stabType"
            @change="patch({ stabType: numberValue($event) })"
          >
            <option
              v-for="[value, label] in stabTypes"
              :key="value"
              :value="value"
            >
              {{ label }}
            </option>
          </select>
        </label>
        <label class="flex flex-col gap-1 text-xs">
          <span>{{ t("caseType") }}</span>
          <select
            class="select select-sm"
            :value="options.caseType"
            @change="setCase"
          >
            <option
              v-for="[value, label] in caseTypes"
              :key="label"
              :value="value"
            >
              {{ value ? label : t("plateOnly") }}
            </option>
          </select>
        </label>
        <label class="flex items-center gap-1 text-xs mt-5">
          <input
            class="checkbox checkbox-sm"
            type="checkbox"
            :checked="!options.connectedStabs"
            @change="
              patch({
                connectedStabs: !($event.target as HTMLInputElement).checked,
              })
            "
          />
          {{ t("separateStabs") }}
        </label>
        <label
          v-for="[side, label] in pads"
          :key="side"
          class="flex flex-col gap-1 text-xs"
        >
          <span>{{ t("padding") }} {{ t(label) }}</span>
          <input
            class="input input-sm"
            type="number"
            step="0.1"
            :value="options[side]"
            @input="setPadding(side, $event)"
          />
        </label>
        <label class="flex flex-col gap-1 text-xs">
          <span>{{ t("plateCorners") }}</span>
          <input
            class="input input-sm"
            type="number"
            step="0.1"
            :value="options.fillet"
            @input="patch({ fillet: numberValue($event) })"
          />
        </label>
        <label class="flex flex-col gap-1 text-xs">
          <span>{{ t("kerf") }}</span>
          <input
            class="input input-sm"
            type="number"
            step="0.01"
            :value="options.kerf"
            @input="patch({ kerf: numberValue($event) })"
          />
        </label>
        <label class="flex flex-col gap-1 text-xs">
          <span>{{ t("mountHoles") }}</span>
          <input
            class="input input-sm"
            type="number"
            step="2"
            min="0"
            :value="options.holes"
            @input="patch({ holes: numberValue($event) })"
          />
        </label>
        <label class="flex flex-col gap-1 text-xs">
          <span>{{ t("holeDiameter") }}</span>
          <input
            class="input input-sm"
            type="number"
            step="0.1"
            :value="options.holeDiameter"
            @input="patch({ holeDiameter: numberValue($event) })"
          />
        </label>
        <label class="flex flex-col gap-1 text-xs">
          <span>{{ t("edgeWidth") }}</span>
          <input
            class="input input-sm"
            type="number"
            step="0.1"
            :value="options.edgeWidth"
            @input="patch({ edgeWidth: numberValue($event) })"
          />
        </label>
        <label class="flex flex-col gap-1 text-xs">
          <span>{{ t("usbCutout") }}</span>
          <input
            class="input input-sm"
            type="number"
            step="0.1"
            :value="options.usbWidth"
            @input="patch({ usbWidth: numberValue($event) })"
          />
        </label>
        <label class="flex flex-col gap-1 text-xs">
          <span>{{ t("usbLocation") }}</span>
          <input
            class="input input-sm"
            type="number"
            step="0.1"
            :value="options.usbLocation"
            @input="patch({ usbLocation: numberValue($event) })"
          />
        </label>
        <label class="flex flex-col gap-1 text-xs">
          <span>{{ t("keyUnit") }}</span>
          <input
            class="input input-sm"
            type="number"
            step="0.01"
            :value="options.keyUnit"
            @input="patch({ keyUnit: numberValue($event) })"
          />
        </label>
        <label class="flex flex-col gap-1 text-xs">
          <span>{{ t("lineWeight") }}</span>
          <input
            class="input input-sm"
            type="number"
            step="0.01"
            :value="options.lineWeight"
            @input="patch({ lineWeight: numberValue($event) })"
          />
        </label>
      </div>
      <ColorField
        :model-value="options.lineColor"
        :label="t('lineColor')"
        @update:model-value="patch({ lineColor: $event })"
      />
    </div>
    <div class="flex shrink-0 flex-wrap gap-2 bg-base-100 pt-3">
      <button class="btn btn-sm btn-primary" type="submit" :disabled="busy">
        {{ busy ? t("plateWorking") : t("generatePlates") }}
      </button>
      <button class="btn btn-sm" type="button" @click="downloadSettings">
        {{ t("downloadSettings") }}
      </button>
    </div>
  </form>
  <dialog ref="resultDialog" class="modal">
    <div class="modal-box relative w-11/12 max-w-5xl">
      <form method="dialog" class="absolute top-3 right-3">
        <button
          type="submit"
          class="btn btn-ghost btn-sm btn-square"
          :aria-label="t('close')"
        >
          <i class="fa fa-times" aria-hidden="true" />
        </button>
      </form>
      <h2 class="pr-10 text-lg font-semibold">{{ t("generatePlates") }}</h2>
      <p v-if="busy" class="mt-4 text-sm opacity-70">{{ t("plateWorking") }}</p>
      <p v-else-if="error" class="mt-4 text-sm text-error whitespace-pre-wrap">
        {{ error }}
      </p>
      <div v-else class="mt-4 max-h-[70vh] space-y-4 overflow-auto">
        <div class="grid grid-cols-2 gap-3">
          <div
            v-for="file in files.filter((item) => item.ext === 'svg')"
            :key="file.name"
            class="space-y-1"
          >
            <div class="flex items-center justify-between text-sm">
              <span>{{ file.name }}</span>
              <a class="link" :href="file.url" :download="file.name">SVG</a>
            </div>
            <img
              class="w-full rounded border border-base-300 bg-white"
              :src="file.url"
              :alt="file.name"
            />
          </div>
        </div>
        <div class="flex flex-wrap gap-2">
          <a
            v-for="file in files.filter((item) => item.ext !== 'svg')"
            :key="file.name"
            class="btn btn-sm"
            :href="file.url"
            :download="file.name"
            >{{ file.name }}</a
          >
        </div>
      </div>
      <div class="modal-action">
        <form method="dialog">
          <button class="btn btn-sm" type="submit">{{ t("close") }}</button>
        </form>
      </div>
    </div>
    <form method="dialog" class="modal-backdrop">
      <button type="submit">{{ t("close") }}</button>
    </form>
  </dialog>
</template>
