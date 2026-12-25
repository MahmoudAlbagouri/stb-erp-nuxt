<!--
  تعديل بصمة: مرة واحدة خلال 24 ساعة من وقتها الأصلي (قاعدة ثابتة ضد التلاعب).
  الإجازة القديمة المسجّلة كبصمة تبقى إجازة؛ لا تحويل بصمة إلى إجازة.
-->
<template>
  <Teleport to="body">
    <Transition name="fade">
      <div
        v-if="modelValue && log"
        class="modal-overlay"
        @click.self="close()"
      >
        <div class="modal modal-md">
          <div class="modal__header">
            <h3>
              <Pencil :size="20" class="modal-icon" />
              تعديل بصمة
            </h3>
            <button
              class="btn btn--icon btn--ghost"
              @click="close()"
              aria-label="إغلاق"
            >
              <X :size="20" />
            </button>
          </div>

          <div class="info-note">
            <Info :size="15" />
            <span>
              يمكن تعديل هذه البصمة مرة واحدة فقط، ولن تتمكن من تعديلها مرة
              أخرى بعد الحفظ.
            </span>
          </div>

          <form @submit.prevent="handleUpdateLog" class="modal-form">
            <div class="form-group">
              <label>نوع البصمة</label>
              <select v-model="editLogForm.punchType" class="form-select">
                <option value="check_in">حضور</option>
                <option value="check_out">انصراف</option>
                <!-- إجازة قديمة سُجّلت كبصمة تبقى كما هي؛ لا تحويل بصمة لإجازة -->
                <option v-if="editingWasLeave" value="leave">إجازة</option>
              </select>
            </div>

            <div class="form-group">
              <label>التاريخ والوقت *</label>
              <StbDateInput
                v-model="editLogForm.punchTime"
                type="datetime-local"
                class="form-input"
                required
              />
            </div>

            <div v-if="editLogForm.punchType === 'leave'" class="form-group">
              <label>سبب الإجازة *</label>
              <textarea
                v-model="editLogForm.leaveReason"
                class="form-textarea"
                rows="3"
                required
              ></textarea>
            </div>

            <div class="modal__footer">
              <button
                type="button"
                class="btn btn--ghost"
                @click="close()"
              >
                إلغاء
              </button>
              <button
                type="submit"
                class="btn btn--primary"
                :disabled="submitting"
              >
                <span v-if="submitting" class="spinner spinner--sm" />
                <span v-else>حفظ التعديل</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { reactive, ref, watch } from "vue";
import { Info, Pencil, X } from "lucide-vue-next";
import {
  useAttendanceStore,
  type AttendanceLog,
  type PunchType,
} from "@/stores/attendance";
import { useAuthStore } from "@/stores/auth";
import { useToast } from "@/composables/useToast";

const props = defineProps<{ modelValue: boolean; log: AttendanceLog | null }>();
const emit = defineEmits<{ "update:modelValue": [value: boolean]; saved: [] }>();

const store = useAttendanceStore();
const auth = useAuthStore();
const toast = useToast();
const submitting = ref(false);

const editLogForm = reactive({
  punchType: "check_in" as PunchType,
  punchTime: "",
  leaveReason: "",
});
const editingWasLeave = ref(false);

watch(
  () => props.modelValue,
  (open) => {
    const log = props.log;
    if (!open || !log) return;
    editingWasLeave.value = log.punchType === "leave";
    editLogForm.punchType = log.punchType;
    editLogForm.punchTime = toZonedInput(log.punchTime, auth.timezone);
    editLogForm.leaveReason = log.leaveReason || "";
  },
);

const close = () => emit("update:modelValue", false);

const handleUpdateLog = async () => {
  if (!props.log) return;
  if (editLogForm.punchType === "leave" && !editLogForm.leaveReason.trim()) {
    toast.error("سبب الإجازة مطلوب");
    return;
  }
  submitting.value = true;
  try {
    await store.updateLog(props.log.id, {
      punchTime: fromZonedInput(editLogForm.punchTime, auth.timezone),
      punchType: editLogForm.punchType,
      leaveReason:
        editLogForm.punchType === "leave" ? editLogForm.leaveReason : undefined,
    });
    toast.success("تم تعديل البصمة بنجاح");
    close();
    // تعديل بصمة قد يغيّر ساعات عمل بصمة أخرى (الانصراف المقابل)
    emit("saved");
  } catch (e) {
    toast.error(getErrorMessage(e, "فشل في تعديل البصمة"));
  } finally {
    submitting.value = false;
  }
};
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.form-group {
  display: flex;
  flex-direction: column;
  gap: $space-1;
  label {
    font-size: $font-size-xs;
    font-weight: 600;
    color: $stb-text-secondary;
  }
}

// ══ Modals (شارك مع الأنماط العامة) ══════════════════════════════════════
.modal-md {
  max-width: 560px;
}
.modal-form {
  display: flex;
  flex-direction: column;
  gap: $space-4;
}
.modal-icon {
  color: $stb-accent;
  margin-left: $space-2;
}
.grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: $space-4;
}
.device-info-banner {
  @include flex(row, center, flex-start, $space-2);
  background: rgba($stb-accent, 0.05);
  border: 1px solid rgba($stb-accent, 0.2);
  border-radius: $radius-md;
  padding: $space-3 $space-4;
  margin-bottom: $space-4;
  font-size: $font-size-sm;
  color: $stb-text-secondary;
  b {
    color: $stb-text-primary;
  }
}
.form-hint {
  color: $stb-text-muted;
  font-size: $font-size-xs;
  margin-top: 4px;
  display: block;
}
.form-textarea {
  width: 100%;
  background: $stb-surface-3;
  border: 1px solid $stb-line-strong;
  border-radius: $radius-md;
  padding: $space-3;
  color: $stb-text-primary;
  font-size: $font-size-sm;
  resize: vertical;
  font-family: inherit;
}
.info-note {
  @include flex(row, flex-start, flex-start, $space-2);
  padding: $space-3 $space-4;
  margin: 0 $space-5;
  margin-top: $space-2;
  background: rgba($stb-accent, 0.06);
  border: 1px solid rgba($stb-accent, 0.2);
  border-radius: $radius-md;
  font-size: $font-size-sm;
  color: $stb-text-secondary;

  svg {
    flex-shrink: 0;
    color: $stb-accent;
    margin-top: 1px;
  }
}
</style>
