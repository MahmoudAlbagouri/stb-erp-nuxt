<!--
  إلغاء خطاب صدر خطأً: السبب من قائمة ثابتة وملاحظة. يبقى في السجل بختم «ملغى»
  ويختفي من خطابات الموظف؛ والصحيح يُصدر خطاباً جديداً.
-->
<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="open && letter" class="modal-overlay" @click.self="close">
        <div class="modal modal-cancel">
          <div class="modal__header">
            <h3>إلغاء {{ letter.title }} {{ letter.number }}</h3>
            <button class="btn btn--icon btn--ghost" aria-label="إغلاق" @click="close">
              <X :size="20" />
            </button>
          </div>
          <form class="modal-form" @submit.prevent="save">
            <div class="form-group">
              <label>السبب *</label>
              <select v-model="reason" class="form-select" required>
                <option v-for="(label, key) in LETTER_CANCEL_LABELS" :key="key" :value="key">
                  {{ label }}
                </option>
              </select>
            </div>
            <div class="form-group">
              <label>ملاحظة</label>
              <input v-model="note" class="form-input" maxlength="1000" />
            </div>
            <div class="modal__footer">
              <button type="button" class="btn btn--ghost" @click="close">رجوع</button>
              <button type="submit" class="btn btn--danger" :disabled="saving">
                <span v-if="saving" class="spinner spinner--sm" />
                إلغاء الخطاب
              </button>
            </div>
          </form>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { X } from "lucide-vue-next";
import { useHrLettersStore } from "@/stores/hrLetters";
import { useToast } from "@/composables/useToast";
import { getErrorMessage } from "@/utils/errors";
import type { HrLetterRow, LetterCancelReason } from "@/types/hr-letters";

const props = defineProps<{ modelValue: boolean; letter: HrLetterRow | null }>();
const emit = defineEmits<{ "update:modelValue": [value: boolean]; cancelled: [] }>();

const store = useHrLettersStore();
const toast = useToast();
const open = computed(() => props.modelValue);
const reason = ref<LetterCancelReason>("wrong_data");
const note = ref("");
const saving = ref(false);

watch(open, (value) => {
  if (value) {
    reason.value = "wrong_data";
    note.value = "";
  }
});

const close = () => emit("update:modelValue", false);
const save = async () => {
  if (!props.letter) return;
  saving.value = true;
  try {
    await store.cancel(props.letter.id, { reason: reason.value, note: note.value.trim() || null });
    toast.success("أُلغي الخطاب");
    emit("cancelled");
    close();
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذّر الإلغاء"));
  } finally {
    saving.value = false;
  }
};
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;

.modal-cancel {
  max-width: 480px;
}
.modal-form {
  display: flex;
  flex-direction: column;
  gap: $space-4;
}
.form-group {
  display: flex;
  flex-direction: column;
  gap: $space-1;
  label {
    font-size: $font-size-sm;
    font-weight: 600;
    color: $stb-text-secondary;
  }
}
</style>
