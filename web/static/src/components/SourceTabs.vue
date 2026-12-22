<template>
  <fieldset class="w-full min-w-0 atv-source-picker">
    <div class="label gap-x-2">
      <span class="label-text">{{ $t("install.form.source.label") }}</span>
      <div class="tabs tabs-boxed flex-nowrap">
        <button
          type="button"
          class="tab tab-sm gap-x-1"
          :class="{ 'tab-active': kind === 'github' }"
          :aria-pressed="kind === 'github'"
          @click="kind = 'github'"
        >
          <span class="w-4 h-4"><GithubIcon /></span>GitHub
        </button>
        <button
          type="button"
          class="tab tab-sm gap-x-1"
          :class="{ 'tab-active': kind === 'altstore' }"
          :aria-pressed="kind === 'altstore'"
          @click="kind = 'altstore'"
        >
          <span class="w-4 h-4"><LinkIcon /></span>AltStore
        </button>
      </div>
    </div>
    <KeepAlive>
      <SourcePicker
        ref="picker"
        :key="kind"
        :kind="kind"
        :device-class="deviceClass"
        :initial="initial?.kind === kind ? initial : null"
        @open-source="openSource"
      />
    </KeepAlive>
  </fieldset>
</template>

<script setup>
import { nextTick, ref, watch } from "vue";
import GithubIcon from "@/assets/icons/github.svg";
import LinkIcon from "@/assets/icons/link.svg";
import SourcePicker from "./SourcePicker.vue";

const props = defineProps({
  deviceClass: { type: String, default: "" },
  initial: { type: Object, default: null },
});
const emit = defineEmits(["update:selection"]);
const kind = ref(props.initial?.kind || "github");
const picker = ref(null);

// Only the visible picker can change the installation, even if a request in
// the other tab completes after the switch.
watch(() => picker.value?.selection ?? null, (selection) => {
  emit("update:selection", selection);
}, { flush: "post" });

async function openSource(target, url) {
  kind.value = target;
  await nextTick();
  if (kind.value === target) picker.value?.pickSource(url);
}

defineExpose({ openSource });
</script>

<style scoped>
.atv-source-picker .tabs-boxed .tab-active {
  background: var(--atv-button-bg);
  color: var(--atv-button-text);
}
</style>
