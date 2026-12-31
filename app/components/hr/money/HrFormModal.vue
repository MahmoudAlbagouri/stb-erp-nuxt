<!-- نافذة نموذج تسجيل أو تعديل: العنوان والحقول وزرا الحفظ والإلغاء -->
<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="open" class="modal-overlay" @click.self="open = false">
        <div class="modal" role="dialog" aria-modal="true" :aria-label="title">
          <div class="modal__header">
            <h3>{{ title }}</h3>
            <button
              type="button"
              class="btn btn--icon btn--ghost"
              aria-label="إغلاق"
              @click="open = false"
            >
              <X :size="18" />
            </button>
          </div>
          <form class="modal-form" @submit.prevent="emit('submit')">
            <slot />
            <div class="modal__footer">
              <button
                type="button"
                class="btn btn--ghost"
                @click="open = false"
              >
                إلغاء
              </button>
              <button
                type="submit"
                class="btn btn--primary"
                :disabled="submitting || disabled"
              >
                <span v-if="submitting" class="spinner spinner--sm" />
                <span v-else>{{ submitText }}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { X } from "lucide-vue-next";

defineProps<{
  title: string;
  submitText: string;
  submitting?: boolean;
  disabled?: boolean;
}>();
const open = defineModel<boolean>({ required: true });
const emit = defineEmits<{ submit: [] }>();
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;

.modal__header {
  margin-bottom: $space-4;
}
.modal__footer {
  margin-top: 0;
}
.modal-form {
  display: flex;
  flex-direction: column;
  gap: $space-4;

  :slotted(.form-hint) {
    color: $stb-text-muted;
    font-size: $font-size-xs;
  }
}
</style>
