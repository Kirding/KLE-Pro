<script setup lang="ts">
import { computed, shallowRef } from "vue";
import { storeToRefs } from "pinia";
import ColorField from "./ColorField.vue";
import PlatePanel from "./PlatePanel.vue";
import { t } from "../i18n";
import { prepareCustomCss } from "../lib/css";
import { parseHex } from "../lib/color";
import { glyphPickers } from "../lib/glyph-pickers";
import { alignButtons, legendWipes } from "../lib/legend-tools";
import { renderNotes } from "../lib/notes";
import type { Palette } from "../lib/presets";
import { colorLabel, palettes, swatchHex } from "../lib/presets";
import { switchCaption, switchCatalog } from "../lib/switches";
import { textureGroups } from "../lib/textures";
import { useEditorStore } from "../stores/editor";

const store = useEditorStore();
const { primary, selectedIds, serialized, keyboard } = storeToRefs(store);
const tab = shallowRef<
  "key" | "board" | "raw" | "colors" | "css" | "summary" | "tools" | "plate"
>("key");
const paletteIndex = shallowRef(0);
const paint = shallowRef<"cap" | "legend">("cap");
const draft = shallowRef("");
const rawError = shallowRef("");
const rawFocused = shallowRef(false);
const legendSlot = shallowRef(0);
const previewNotes = shallowRef(false);
const glyphQuery = shallowRef("");
const pickerName = shallowRef("");
const moveFrom = shallowRef(0);
const moveTo = shallowRef(4);
const generatedPalettes = shallowRef<Palette[]>([]);
const labelSlots = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const frontSlots = [9, 10, 11];
const profiles = [
  "",
  "DCS",
  "DSA",
  "SA",
  "OEM",
  "CHICKLET",
  "FLAT",
  "DSA SPACE",
  "SA SPACE",
  "DSA DISH",
  "DSA HOMING",
  "SA HOMING",
];
const wipeLabel = {
  all: "toolAll",
  alphas: "toolAlphas",
  numbers: "toolNumbers",
  punctuation: "toolPunctuation",
  function: "toolFunction",
  specials: "toolSpecials",
  others: "toolOthers",
  decals: "toolDecals",
} as const;

const paletteChoices = computed(() => [
  ...generatedPalettes.value,
  ...palettes,
]);
const palette = computed(
  () => paletteChoices.value[paletteIndex.value] ?? paletteChoices.value[0],
);
const shownRaw = computed(() =>
  rawFocused.value ? draft.value : serialized.value,
);

function field(
  kind: string | null,
  prop: string,
  event: Event,
  index?: number,
) {
  const target = event.target as HTMLInputElement;
  const value =
    target.type === "checkbox"
      ? target.checked
      : target.type === "number"
        ? Number(target.value)
        : target.value;
  store.edit(kind, prop, value, index);
}

function meta(
  prop:
    | "name"
    | "author"
    | "notes"
    | "backcolor"
    | "radii"
    | "css"
    | "switchMount"
    | "switchBrand"
    | "switchType",
  event: Event,
) {
  store.setMeta(
    prop,
    (event.target as HTMLInputElement | HTMLTextAreaElement).value,
  );
}

const summary = computed(() => {
  const sizes = new Map<
    string,
    { label: string; count: number; color: string }
  >();
  let decals = 0;
  const switches = new Map<string, number>();
  for (const key of keyboard.value.keys) {
    if (key.decal) decals += 1;
    const name = key.decal ? "" : colorLabel(key.color);
    const label = key.decal
      ? `${t("summaryDecals")} ${key.width} × ${key.height}`
      : `${key.width} × ${key.height}${name ? ` ${name}` : ""} (${key.color})`;
    const current = sizes.get(label);
    if (current) current.count += 1;
    else
      sizes.set(label, { label, count: 1, color: key.decal ? "" : key.color });
    const type = key.st || keyboard.value.meta.switchType;
    if (!key.decal && type) switches.set(type, (switches.get(type) ?? 0) + 1);
  }
  return {
    total: keyboard.value.keys.length,
    decals,
    sizes: [...sizes.values()].sort((a, b) => b.count - a.count),
    switches: [...switches.entries()].sort((a, b) => b[1] - a[1]),
  };
});

const keyMount = computed(
  () => primary.value?.sm || keyboard.value.meta.switchMount,
);
const keyBrand = computed(
  () => primary.value?.sb || keyboard.value.meta.switchBrand,
);
const boardBrands = computed(
  () => switchCatalog[keyboard.value.meta.switchMount]?.brands ?? {},
);
const boardSwitches = computed(
  () => boardBrands.value[keyboard.value.meta.switchBrand]?.switches ?? {},
);
const keyBrands = computed(() => switchCatalog[keyMount.value]?.brands ?? {});
const keySwitches = computed(
  () => keyBrands.value[keyBrand.value]?.switches ?? {},
);
const customCss = computed(() =>
  prepareCustomCss(keyboard.value.meta.css ?? ""),
);

function focusRaw() {
  draft.value = serialized.value;
  rawError.value = "";
  rawFocused.value = true;
}

function applyRaw() {
  try {
    store.loadText(draft.value || serialized.value);
    rawError.value = "";
    rawFocused.value = false;
  } catch (error) {
    rawError.value = error instanceof Error ? error.message : "Invalid layout";
  }
}

function useSwatch(hex: string) {
  if (selectedIds.value.length === 0) {
    store.flash(t("selectKeyFirst"));
    return;
  }
  if (paint.value === "cap") store.edit(null, "color", hex);
  else store.edit(null, "textColor", hex, -1);
}

function makePalette() {
  const colors = new Map<
    string,
    { name: string; r: number; g: number; b: number }
  >();
  for (const key of keyboard.value.keys) {
    for (const value of [key.color, key.default.textColor]) {
      const parsed = parseHex(value);
      if (!parsed || colors.has(value.toLowerCase())) continue;
      colors.set(value.toLowerCase(), { name: value, ...parsed });
    }
  }
  generatedPalettes.value = [
    { name: t("paletteFromKeys"), colors: [...colors.values()] },
    ...generatedPalettes.value,
  ];
  paletteIndex.value = 0;
  tab.value = "colors";
}

const notesHtml = computed(() => renderNotes(keyboard.value.meta.notes || ""));
const pickers = computed(() => glyphPickers(keyboard.value.meta.css ?? ""));
const activePicker = computed(
  () =>
    pickers.value.find((picker) => picker.name === pickerName.value) ??
    pickers.value[0],
);
const visibleGlyphs = computed(() =>
  (activePicker.value?.glyphs ?? [])
    .filter((glyph) =>
      glyph.name.toLowerCase().includes(glyphQuery.value.toLowerCase()),
    )
    .slice(0, 60),
);
const textureName = computed(() => {
  const background = keyboard.value.meta.background;
  return background && typeof background === "object" && "name" in background
    ? String(background.name)
    : "";
});

function chooseTexture(event: Event) {
  const name = (event.target as HTMLSelectElement).value;
  const texture =
    textureGroups
      .flatMap((group) => group.content)
      .find((item) => item.name === name) ?? null;
  store.setTexture(texture);
}

function printSummary() {
  document.documentElement.classList.add("print-summary");
  window.print();
  document.documentElement.classList.remove("print-summary");
}
</script>

<template>
  <aside
    class="inspector flex h-full min-h-0 min-w-0 w-full flex-1 flex-col bg-base-100 p-2"
  >
    <div
      role="tablist"
      class="panel-tabs tabs tabs-lift tabs-sm w-full flex-nowrap"
    >
      <button
        type="button"
        class="tab"
        :class="{ 'tab-active': tab === 'key' }"
        @click="tab = 'key'"
      >
        {{ t("tabKey") }}
      </button>
      <button
        type="button"
        class="tab"
        :class="{ 'tab-active': tab === 'board' }"
        @click="tab = 'board'"
      >
        {{ t("tabBoard") }}
      </button>
      <button
        type="button"
        class="tab"
        :class="{ 'tab-active': tab === 'colors' }"
        @click="tab = 'colors'"
      >
        {{ t("tabColors") }}
      </button>
      <button
        type="button"
        class="tab"
        :class="{ 'tab-active': tab === 'summary' }"
        @click="tab = 'summary'"
      >
        {{ t("tabSummary") }}
      </button>
      <button
        type="button"
        class="tab"
        :class="{ 'tab-active': tab === 'tools' }"
        @click="tab = 'tools'"
      >
        {{ t("tabTools") }}
      </button>
      <button
        type="button"
        class="tab"
        :class="{ 'tab-active': tab === 'css' }"
        @click="tab = 'css'"
      >
        {{ t("tabCss") }}
      </button>
      <button
        type="button"
        class="tab"
        :class="{ 'tab-active': tab === 'raw' }"
        @click="tab = 'raw'"
      >
        {{ t("tabRaw") }}
      </button>
      <button
        type="button"
        class="tab"
        :class="{ 'tab-active': tab === 'plate' }"
        @click="tab = 'plate'"
      >
        {{ t("tabPlate") }}
      </button>
    </div>

    <div
      class="min-h-0 flex-1 p-1 pt-2"
      :class="
        tab === 'plate' ? 'flex flex-col overflow-hidden' : 'overflow-auto'
      "
    >
      <form v-if="tab === 'key'" class="space-y-3" @submit.prevent>
        <p v-if="!primary" class="text-sm opacity-70">{{ t("selectHint") }}</p>
        <template v-else>
          <p class="text-xs opacity-70">
            {{ t("selectionHint", { count: selectedIds.length }) }}
          </p>
          <div class="grid grid-cols-3 gap-1" :title="t('hintLegends')">
            <input
              v-for="slot in labelSlots"
              :key="slot"
              class="input input-sm"
              :value="primary.labels[slot] ?? ''"
              :aria-label="t('legendSlot', { n: slot + 1 })"
              @input="field(`label-${slot}`, 'labels', $event, slot)"
              @focus="legendSlot = slot"
              @blur="store.endGesture()"
            />
          </div>
          <p class="text-xs opacity-60" :title="t('hintLegends')">
            {{ t("frontLegends") }}
          </p>
          <div class="grid grid-cols-3 gap-1">
            <input
              v-for="slot in frontSlots"
              :key="slot"
              class="input input-sm"
              :value="primary.labels[slot] ?? ''"
              :aria-label="t('frontLegendSlot', { n: slot - 8 })"
              @input="field(`label-${slot}`, 'labels', $event, slot)"
              @focus="legendSlot = slot"
              @blur="store.endGesture()"
            />
          </div>

          <div class="grid grid-cols-2 gap-2">
            <ColorField
              :label="t('legendSlot', { n: legendSlot + 1 })"
              :hint="t('hintSlot')"
              :model-value="
                primary.textColor[legendSlot] || primary.default.textColor
              "
              @update:model-value="
                store.edit(
                  `legend-color-${legendSlot}`,
                  'textColor',
                  $event,
                  legendSlot,
                )
              "
              @blur="store.endGesture()"
            />
            <label class="flex flex-col gap-1 text-xs">
              <span :title="t('hintSlot')">{{ t("legendSize") }}</span>
              <input
                class="input input-sm"
                type="number"
                min="1"
                max="9"
                :value="
                  primary.textSize[legendSlot] || primary.default.textSize
                "
                @input="
                  field(
                    `legend-size-${legendSlot}`,
                    'textSize',
                    $event,
                    legendSlot,
                  )
                "
                @blur="store.endGesture()"
              />
            </label>
          </div>

          <div class="grid grid-cols-2 gap-2">
            <ColorField
              :label="t('keyColor')"
              :hint="t('hintKeyColor')"
              :model-value="primary.color"
              @update:model-value="store.edit('color', 'color', $event)"
              @blur="store.endGesture()"
            />
            <ColorField
              :label="t('legendColor')"
              :hint="t('hintLegendColor')"
              :model-value="primary.default.textColor"
              @update:model-value="
                store.edit('text-color', 'textColor', $event, -1)
              "
              @blur="store.endGesture()"
            />
            <label class="flex flex-col gap-1 text-xs">
              <span :title="t('hintTextSize')">{{ t("textSize") }}</span>
              <input
                class="input input-sm"
                type="number"
                min="1"
                max="9"
                step="1"
                :value="primary.default.textSize"
                @input="field('text-size', 'textSize', $event, -1)"
                @blur="store.endGesture()"
              />
            </label>
            <label class="flex flex-col gap-1 text-xs">
              <span :title="t('hintProfile')">{{ t("profile") }}</span>
              <input
                class="input input-sm"
                list="profile-options"
                :value="primary.profile"
                @change="field(null, 'profile', $event)"
                @blur="store.endGesture()"
              />
              <datalist id="profile-options">
                <option
                  v-for="profile in profiles"
                  :key="profile || 'default'"
                  :value="profile"
                />
              </datalist>
            </label>
          </div>

          <div class="grid grid-cols-4 gap-2" :title="t('hintGeometry')">
            <label
              v-for="item in [
                ['x', 'X'],
                ['y', 'Y'],
                ['width', 'W'],
                ['height', 'H'],
                ['rotation_angle', t('angle')],
                ['rotation_x', 'RX'],
                ['rotation_y', 'RY'],
              ]"
              :key="item[0]"
              class="flex flex-col gap-1 text-xs"
            >
              <span>{{ item[1] }}</span>
              <input
                class="input input-sm"
                type="number"
                step="0.25"
                :value="primary[item[0] as 'x']"
                @input="field(item[0], item[0], $event)"
                @blur="store.endGesture()"
              />
            </label>
          </div>

          <div class="grid grid-cols-1 gap-2">
            <label class="flex flex-col gap-1 text-xs">
              <span :title="t('hintSwitch')">{{ t("switchMount") }}</span>
              <select
                class="select select-sm"
                :value="primary.sm"
                @change="field(null, 'sm', $event)"
              >
                <option value="">{{ t("useDefault") }}</option>
                <option
                  v-for="(mount, id) in switchCatalog"
                  :key="id"
                  :value="id"
                >
                  {{ mount.name }}
                </option>
              </select>
            </label>
            <label class="flex flex-col gap-1 text-xs">
              <span :title="t('hintSwitch')">{{ t("switchBrand") }}</span>
              <select
                class="select select-sm"
                :value="primary.sb"
                :disabled="!keyMount"
                @change="field(null, 'sb', $event)"
              >
                <option value="">{{ t("useDefault") }}</option>
                <option v-for="(brand, id) in keyBrands" :key="id" :value="id">
                  {{ brand.name }}
                </option>
              </select>
            </label>
            <label class="flex flex-col gap-1 text-xs">
              <span :title="t('hintSwitch')">{{ t("switchType") }}</span>
              <select
                class="select select-sm"
                :value="primary.st"
                :disabled="!keyMount || !keyBrand"
                @change="field(null, 'st', $event)"
              >
                <option value="">{{ t("useDefault") }}</option>
                <option v-for="(item, id) in keySwitches" :key="id" :value="id">
                  {{ switchCaption(item) }}
                </option>
              </select>
            </label>
          </div>

          <div class="space-y-2">
            <label class="flex flex-col gap-1 text-xs">
              <span>{{ t("glyphs") }}</span>
              <select
                class="select select-sm"
                :value="activePicker?.name ?? ''"
                @change="
                  pickerName = ($event.target as HTMLSelectElement).value
                "
              >
                <option
                  v-for="picker in pickers"
                  :key="picker.name"
                  :value="picker.name"
                >
                  {{ picker.name }}
                </option>
              </select>
            </label>
            <input
              class="input input-sm w-full"
              :placeholder="t('glyphFilter')"
              :value="glyphQuery"
              @input="glyphQuery = ($event.target as HTMLInputElement).value"
            />
            <div class="flex max-h-28 flex-wrap gap-1 overflow-auto">
              <button
                v-for="glyph in visibleGlyphs"
                :key="glyph.name + glyph.html"
                type="button"
                class="btn btn-xs"
                :title="glyph.name"
                @click="
                  store.edit(
                    `glyph-${legendSlot}`,
                    'labels',
                    glyph.html,
                    legendSlot,
                  )
                "
              >
                {{ glyph.name }}
              </button>
            </div>
          </div>

          <div class="flex flex-wrap gap-3 text-sm">
            <label class="flex items-center gap-2" :title="t('hintHoming')"
              ><input
                class="checkbox checkbox-sm"
                type="checkbox"
                :checked="primary.nub"
                @change="field(null, 'nub', $event)"
              />
              {{ t("homing") }}</label
            >
            <label class="flex items-center gap-2" :title="t('hintStepped')"
              ><input
                class="checkbox checkbox-sm"
                type="checkbox"
                :checked="primary.stepped"
                @change="field(null, 'stepped', $event)"
              />
              {{ t("stepped") }}</label
            >
            <label class="flex items-center gap-2" :title="t('hintGhost')"
              ><input
                class="checkbox checkbox-sm"
                type="checkbox"
                :checked="primary.ghost"
                @change="field(null, 'ghost', $event)"
              />
              {{ t("ghost") }}</label
            >
            <label class="flex items-center gap-2" :title="t('hintDecal')"
              ><input
                class="checkbox checkbox-sm"
                type="checkbox"
                :checked="primary.decal"
                @change="field(null, 'decal', $event)"
              />
              {{ t("decal") }}</label
            >
          </div>

          <div
            v-if="
              primary.stepped ||
              primary.width2 !== primary.width ||
              primary.height2 !== primary.height
            "
            class="grid grid-cols-4 gap-2"
          >
            <label
              v-for="item in [
                ['x2', 'X2'],
                ['y2', 'Y2'],
                ['width2', 'W2'],
                ['height2', 'H2'],
              ]"
              :key="item[0]"
              class="flex flex-col gap-1 text-xs"
            >
              <span>{{ item[1] }}</span>
              <input
                class="input input-sm"
                type="number"
                step="0.25"
                :value="primary[item[0] as 'x2']"
                @input="field(item[0], item[0], $event)"
                @blur="store.endGesture()"
              />
            </label>
          </div>
        </template>
      </form>

      <form
        v-else-if="tab === 'board'"
        class="grid grid-cols-2 gap-2"
        @submit.prevent
      >
        <label class="flex flex-col gap-1 text-xs">
          <span :title="t('hintName')">{{ t("name") }}</span>
          <input
            class="input input-sm"
            :value="keyboard.meta.name"
            @input="meta('name', $event)"
            @blur="store.endGesture()"
          />
        </label>
        <label class="flex flex-col gap-1 text-xs">
          <span :title="t('hintAuthor')">{{ t("author") }}</span>
          <input
            class="input input-sm"
            :value="keyboard.meta.author"
            @input="meta('author', $event)"
            @blur="store.endGesture()"
          />
        </label>
        <ColorField
          :label="t('plateColor')"
          :hint="t('hintPlate')"
          :model-value="keyboard.meta.backcolor || '#eeeeee'"
          @update:model-value="store.setMeta('backcolor', $event)"
          @blur="store.endGesture()"
        />
        <label class="flex flex-col gap-1 text-xs">
          <span :title="t('hintRadius')">{{ t("cornerRadius") }}</span>
          <input
            class="input input-sm"
            :value="keyboard.meta.radii"
            placeholder="6px"
            @input="meta('radii', $event)"
            @blur="store.endGesture()"
          />
        </label>
        <label class="col-span-2 flex flex-col gap-1 text-xs">
          <span :title="t('hintNotes')">{{ t("notes") }}</span>
          <textarea
            v-show="!previewNotes"
            class="textarea textarea-sm h-16! min-h-16!"
            :value="keyboard.meta.notes"
            @input="meta('notes', $event)"
            @blur="store.endGesture()"
          />
          <div
            v-show="previewNotes"
            class="h-16 min-h-16 overflow-auto rounded-lg border border-base-300 p-2 text-sm"
            v-html="notesHtml"
          />
          <button
            type="button"
            class="btn btn-xs"
            @click="previewNotes = !previewNotes"
          >
            {{ previewNotes ? t("hidePreview") : t("notesPreview") }}
          </button>
        </label>
        <label class="flex flex-col gap-1 text-xs">
          <span :title="t('hintTexture')">{{ t("texture") }}</span>
          <select
            class="select select-sm"
            :value="textureName"
            @change="chooseTexture"
          >
            <option value="">{{ t("noTexture") }}</option>
            <optgroup
              v-for="group in textureGroups"
              :key="group.category"
              :label="group.category"
            >
              <option
                v-for="texture in group.content"
                :key="texture.name"
                :value="texture.name"
              >
                {{ texture.name }}
              </option>
            </optgroup>
          </select>
        </label>
        <label class="flex flex-col gap-1 text-xs">
          <span>{{ t("switchMount") }}</span>
          <select
            class="select select-sm"
            :value="keyboard.meta.switchMount"
            @change="meta('switchMount', $event)"
          >
            <option value="">{{ t("switchNone") }}</option>
            <option v-for="(mount, id) in switchCatalog" :key="id" :value="id">
              {{ mount.name }}
            </option>
          </select>
        </label>
        <label class="flex flex-col gap-1 text-xs">
          <span :title="t('hintSwitch')">{{ t("switchBrand") }}</span>
          <select
            class="select select-sm"
            :value="keyboard.meta.switchBrand"
            :disabled="!keyboard.meta.switchMount"
            @change="meta('switchBrand', $event)"
          >
            <option value="">{{ t("switchNone") }}</option>
            <option v-for="(brand, id) in boardBrands" :key="id" :value="id">
              {{ brand.name }}
            </option>
          </select>
        </label>
        <label class="flex flex-col gap-1 text-xs">
          <span :title="t('hintSwitch')">{{ t("switchType") }}</span>
          <select
            class="select select-sm"
            :value="keyboard.meta.switchType"
            :disabled="!keyboard.meta.switchMount || !keyboard.meta.switchBrand"
            @change="meta('switchType', $event)"
          >
            <option value="">{{ t("switchNone") }}</option>
            <option v-for="(item, id) in boardSwitches" :key="id" :value="id">
              {{ switchCaption(item) }}
            </option>
          </select>
        </label>
      </form>

      <div v-else-if="tab === 'colors'" class="space-y-3">
        <label class="flex flex-col gap-1 text-xs">
          <span>{{ t("palette") }}</span>
          <select
            class="select select-sm"
            :value="paletteIndex"
            @change="
              paletteIndex = Number(($event.target as HTMLSelectElement).value)
            "
          >
            <option
              v-for="(item, index) in paletteChoices"
              :key="item.name"
              :value="index"
            >
              {{ item.name }}
            </option>
          </select>
        </label>
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" class="btn btn-xs" @click="makePalette">
            {{ t("paletteFromKeys") }}
          </button>
          <div class="join">
            <button
              type="button"
              class="btn btn-xs join-item"
              :class="{ 'btn-active': paint === 'cap' }"
              @click="paint = 'cap'"
            >
              {{ t("keycap") }}
            </button>
            <button
              type="button"
              class="btn btn-xs join-item"
              :class="{ 'btn-active': paint === 'legend' }"
              @click="paint = 'legend'"
            >
              {{ t("legend") }}
            </button>
          </div>
        </div>
        <div class="flex flex-wrap gap-1">
          <button
            v-for="swatch in palette?.colors ?? []"
            :key="swatch.name"
            type="button"
            class="h-8 w-8 rounded border border-base-300"
            :style="{ backgroundColor: swatchHex(swatch) }"
            :title="swatch.name"
            @click="useSwatch(swatchHex(swatch))"
          />
        </div>
      </div>

      <div
        v-else-if="tab === 'summary'"
        id="summary-print"
        class="space-y-2 text-xs"
      >
        <div class="flex justify-between">
          <span>{{ t("summaryTotal") }}</span
          ><span>{{ summary.total }}</span>
        </div>
        <div class="flex justify-between">
          <span>{{ t("summaryDecals") }}</span
          ><span>{{ summary.decals }}</span>
        </div>
        <div class="flex justify-between">
          <span>{{ t("summaryKeys") }}</span
          ><span>{{ summary.total - summary.decals }}</span>
        </div>
        <div class="divider my-1"></div>
        <div
          v-for="row in summary.sizes"
          :key="row.label"
          class="flex items-center justify-between gap-2"
        >
          <span class="flex min-w-0 items-center gap-2">
            <span
              v-if="row.color"
              class="inline-block h-3 w-3 shrink-0 rounded-sm border border-base-300"
              :style="{ backgroundColor: row.color }"
            />
            <span class="truncate">{{ row.label }}</span>
          </span>
          <span>{{ row.count }}</span>
        </div>
        <div class="divider my-1"></div>
        <div
          v-for="[name, count] in summary.switches"
          :key="name"
          class="flex justify-between"
        >
          <span>{{ name }}</span
          ><span>{{ count }}</span>
        </div>
        <button type="button" class="btn btn-sm" @click="printSummary">
          {{ t("printSummary") }}
        </button>
      </div>

      <div v-else-if="tab === 'tools'" class="space-y-3">
        <p class="text-xs opacity-70">{{ t("toolsHint") }}</p>
        <div class="flex flex-wrap gap-1">
          <button
            v-for="wipe in legendWipes"
            :key="wipe.id"
            type="button"
            class="btn btn-xs"
            @click="store.wipe(wipe.id)"
          >
            {{ t(wipeLabel[wipe.id]) }}
          </button>
        </div>
        <button type="button" class="btn btn-xs" @click="store.restoreDecals()">
          {{ t("unhideDecals") }}
        </button>
        <div>
          <p class="mb-1 text-xs">{{ t("alignLegends") }}</p>
          <div class="grid w-36 grid-cols-3 gap-1">
            <button
              v-for="button in alignButtons"
              :key="button.flags + button.icon"
              type="button"
              class="btn btn-xs"
              @click="store.align(button.flags)"
            >
              {{ button.icon }}
            </button>
          </div>
        </div>
        <div class="grid grid-cols-2 gap-2">
          <label class="flex flex-col gap-1 text-xs">
            <span>{{ t("fromSlot") }}</span>
            <select
              class="select select-sm"
              :value="moveFrom"
              @change="
                moveFrom = Number(($event.target as HTMLSelectElement).value)
              "
            >
              <option v-for="index in 12" :key="index" :value="index - 1">
                {{ index }}
              </option>
            </select>
          </label>
          <label class="flex flex-col gap-1 text-xs">
            <span>{{ t("toSlot") }}</span>
            <select
              class="select select-sm"
              :value="moveTo"
              @change="
                moveTo = Number(($event.target as HTMLSelectElement).value)
              "
            >
              <option v-for="index in 12" :key="index" :value="index - 1">
                {{ index }}
              </option>
            </select>
          </label>
        </div>
        <button
          type="button"
          class="btn btn-xs"
          @click="store.relocateLegends(moveFrom, moveTo)"
        >
          {{ t("moveLegends") }}
        </button>
        <div class="flex gap-2">
          <button
            type="button"
            class="btn btn-xs"
            @click="store.exchangeColors()"
          >
            {{ t("swapColors") }}
          </button>
          <button
            type="button"
            class="btn btn-xs"
            @click="store.exchangeSizes()"
          >
            {{ t("swapSizes") }}
          </button>
        </div>
      </div>

      <form
        v-else-if="tab === 'css'"
        class="flex h-full flex-col gap-2"
        @submit.prevent
      >
        <textarea
          class="textarea textarea-sm min-h-64 flex-1 font-mono text-xs"
          spellcheck="false"
          :value="keyboard.meta.css ?? ''"
          :aria-label="t('customCss')"
          placeholder=".keylabel4 { font-weight: 700; }"
          @input="meta('css', $event)"
          @blur="store.endGesture()"
        />
        <p class="text-xs opacity-60">
          {{ t("cssHint") }} <code>#keyboard-bg</code> {{ t("cssPlate") }}
        </p>
        <p v-if="customCss.error" class="text-xs text-error">
          {{ customCss.error }}
        </p>
      </form>

      <PlatePanel v-else-if="tab === 'plate'" :layout="serialized" />

      <div v-else class="flex h-full flex-col gap-2">
        <textarea
          class="textarea textarea-sm min-h-80 flex-1 font-mono text-xs"
          spellcheck="false"
          :value="shownRaw"
          @focus="focusRaw"
          @input="draft = ($event.target as HTMLTextAreaElement).value"
        />
        <p v-if="rawError" class="text-xs text-error">{{ rawError }}</p>
        <button type="button" class="btn btn-sm btn-primary" @click="applyRaw">
          {{ t("applyJson") }}
        </button>
      </div>
    </div>
  </aside>
</template>
