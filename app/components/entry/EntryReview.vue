<!--
  EntryReview — المراجعة قبل اعتماد المستند: ملخصه، وما يمنع اعتماده، وما
  يستحق نظرة. الضغط على الملاحظة يرجع لسطرها.
-->
<template>
  <Teleport to="body">
    <Transition name="fade">
      <div
        v-if="modelValue"
        class="modal-overlay"
        @click.self="close"
        @keydown.esc="close"
      >
        <div class="modal doc-modal doc-modal--sm">
          <div class="modal__header">
            <h3>{{ title }}</h3>
          </div>
          <div class="doc-form">
            <div class="doc-totals doc-totals--box entry-review__box">
              <div
                v-for="row in rows"
                :key="row.label"
                :class="{ 'is-grand': row.grand }"
              >
                <span>{{ row.label }}</span>
                <span :class="{ 'doc-money': row.grand }">{{ row.value }}</span>
              </div>
            </div>
            <EntryNotes
              :blockers="blockers"
              :warnings="warnings"
              @go="(line) => (close(), emit('go', line))"
            />
            <p class="doc-hint">{{ hint }}</p>
            <div class="modal__footer">
              <button
                type="button"
                class="btn btn--ghost"
                :disabled="loading"
                @click="close"
              >
                رجوع للتعديل
              </button>
              <button
                ref="confirmButton"
                type="button"
                class="btn btn--primary"
                :class="{ 'btn--loading': loading }"
                :disabled="loading || !!blockers?.length"
                @click="emit('confirm')"
              >
                <CheckCheck :size="16" /> {{ confirmText }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { nextTick, ref, watch } from "vue";
import { CheckCheck } from "lucide-vue-next";
import EntryNotes from "@/components/entry/EntryNotes.vue";

const props = defineProps<{
  modelValue: boolean;
  title: string;
  rows: EntryRow[];
  blockers?: EntryNote[];
  warnings?: EntryNote[];
  hint: string;
  confirmText: string;
  loading: boolean;
}>();
const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  confirm: [];
  /** إلى سطر الملاحظة (مفتاحه) */
  go: [line: number];
}>();

const confirmButton = ref<HTMLButtonElement | null>(null);
watch(
  () => props.modelValue,
  async (open) => {
    if (!open) return;
    await nextTick();
    confirmButton.value?.focus();
  },
);

const close = () => {
  if (!props.loading) emit("update:modelValue", false);
};
</script>
