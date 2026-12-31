<template>
  <Teleport to="body">
    <Transition name="fade">
      <div
        v-if="modelValue"
        class="modal-overlay"
        @click.self="$emit('update:modelValue', false)"
      >
        <div class="confirm-dialog">
          <div
            class="confirm-dialog__icon"
            :class="`confirm-dialog__icon--${tone}`"
          >
            <Banknote v-if="tone === 'payout'" :size="28" />
            <CircleHelp v-else-if="tone === 'primary'" :size="28" />
            <TriangleAlert v-else :size="28" />
          </div>
          <h3 class="confirm-dialog__title">{{ title }}</h3>
          <p class="confirm-dialog__text">{{ message }}</p>
          <!-- حقول إضافية (سبب الإلغاء...) -->
          <div v-if="$slots.default" class="confirm-dialog__extra"><slot /></div>
          <div class="confirm-dialog__actions">
            <button
              class="btn btn--ghost"
              @click="$emit('update:modelValue', false)"
            >
              {{ dismissText }}
            </button>
            <button
              class="btn"
              :class="tone === 'danger' ? 'btn--danger' : 'btn--primary'"
              :disabled="loading"
              @click="$emit('confirm')"
            >
              <span v-if="loading" class="spinner" />
              <span v-else>{{ confirmText }}</span>
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { Banknote, CircleHelp, TriangleAlert } from "lucide-vue-next";

withDefaults(
  defineProps<{
    modelValue: boolean;
    title?: string;
    message?: string;
    confirmText?: string;
    /** زر التراجع: «رجوع» حين يكون الإجراء نفسه إلغاءً */
    dismissText?: string;
    loading?: boolean;
    /** danger حذف أو رفض، primary اعتماد، payout خروج مال */
    tone?: "danger" | "primary" | "payout";
  }>(),
  {
    title: undefined,
    message: undefined,
    confirmText: undefined,
    dismissText: "إلغاء",
    tone: "danger",
  },
);

defineEmits<{
  "update:modelValue": [value: boolean];
  confirm: [];
}>();
</script>
