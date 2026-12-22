<template>
  <div class="flex items-start gap-2 text-xs mt-2">
    <details v-if="entries.length" ref="list" class="flex-1 min-w-0">
      <summary class="cursor-pointer leading-8 text-base-content/70">
        {{ $t(kind === "link" ? "install.form.history.links" : "install.form.history.sources") }}
        ({{ entries.length }})
      </summary>
      <div class="max-h-44 overflow-y-auto divide-y divide-base-300">
        <div v-for="item in entries" :key="item" class="flex gap-1 items-center">
          <button type="button" class="text-start flex-1 min-w-0 py-2 hover:underline break-all"
            @click="$refs.list.open = false; $emit('pick', item)">
            {{ item.split(/[?#]/)[0] }}
          </button>
          <button type="button" class="btn btn-ghost btn-sm btn-circle shrink-0"
            :aria-label="$t('install.form.history.remove')" @click="update(item, true)">
            <span class="w-4 h-4"><DismissIcon /></span>
          </button>
        </div>
      </div>
    </details>
    <button type="button" class="btn btn-ghost btn-sm ms-auto shrink-0"
      :disabled="!candidate || saved"
      @click="update(candidate)">
      <span class="w-4 h-4"><BookmarkIcon /></span>
      {{ $t(saved ? "install.form.history.saved" : kind === "link" ? "install.form.history.save" : "install.form.history.save_input") }}
    </button>
  </div>
</template>

<script setup>
import { computed, ref } from "vue";
import i18next from "i18next";
import { toast } from "vue3-toastify";
import BookmarkIcon from "@/assets/icons/bookmark.svg";
import DismissIcon from "@/assets/icons/dismiss.svg";
import { historyValue, readHistory, updateHistory } from "@/utils/ipa-history.mjs";

const props = defineProps({
  kind: { type: String, required: true },
  link: { type: String, default: "" },
});
defineEmits(["pick"]);
const entries = ref(readHistory(props.kind));

const candidate = computed(() => historyValue(props.kind, props.link, true));
const saved = computed(() => entries.value.includes(candidate.value));

function update(value, remove = false) {
  try {
    entries.value = updateHistory(props.kind, value, remove);
  } catch {
    toast.error(i18next.t("install.form.history.unavailable"));
  }
}

function remember(input) {
  const value = historyValue(props.kind, input);
  if (value) update(value);
}

defineExpose({ remember });
</script>
