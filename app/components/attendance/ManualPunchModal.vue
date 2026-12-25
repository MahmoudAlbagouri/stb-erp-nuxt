<!--
  تسجيل بصمة يدوية (حضور أو انصراف) بتوقيت الشركة، ولا يتجاوز 24 ساعة من الآن.
  الإجازة لا تُسجَّل كبصمة.
-->
<template>
  <Teleport to="body">
    <Transition name="fade">
      <div
        v-if="modelValue"
        class="modal-overlay"
        @click.self="close()"
      >
        <div class="modal modal-md">
          <div class="modal__header">
            <h3>
              <Plus :size="20" class="modal-icon" />
              تسجيل بصمة يدوية
            </h3>
            <button
              class="btn btn--icon btn--ghost"
              @click="close()"
              aria-label="إغلاق"
            >
              <X :size="20" />
            </button>
          </div>
          <form @submit.prevent="handleCreateManualLog" class="modal-form">
            <div class="form-group">
              <label>الموظف *</label>
              <select
                v-model="manualLogForm.employeeId"
                class="form-select"
                required
              >
                <option value="" disabled>اختر الموظف...</option>
                <option
                  v-for="emp in employeesStore.employees"
                  :key="emp.id"
                  :value="emp.id"
                >
                  {{ emp.fullName }} ({{ emp.employeeCode }})
                </option>
              </select>
            </div>

            <div class="form-group">
              <label>نوع البصمة *</label>
              <select
                v-model="manualLogForm.punchType"
                class="form-select"
                required
              >
                <option value="check_in">حضور</option>
                <option value="check_out">انصراف</option>
              </select>
              <small class="form-hint">
                الإجازة تُسجَّل من صفحة الإجازات (برصيدها واعتمادها)، لا كبصمة.
              </small>
            </div>

            <div class="form-group">
              <label>التاريخ والوقت *</label>
              <StbDateInput
                v-model="manualLogForm.punchTime"
                type="datetime-local"
                class="form-input"
                :max="nowLocalDatetime"
                required
              />
              <small class="form-hint">
                بتوقيت الشركة ({{ companyZoneLabel }}). لا يمكن اختيار تاريخ
                يتجاوز 24 ساعة من الآن.
              </small>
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
                <span v-else>حفظ</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import { Plus, X } from "lucide-vue-next";
import { useAttendanceStore, type PunchType } from "@/stores/attendance";
import { useAuthStore } from "@/stores/auth";
import { useEmployeesStore } from "@/stores/employees";
import { useToast } from "@/composables/useToast";

const props = defineProps<{ modelValue: boolean }>();
const emit = defineEmits<{ "update:modelValue": [value: boolean]; saved: [] }>();

const store = useAttendanceStore();
const auth = useAuthStore();
const employeesStore = useEmployeesStore();
const toast = useToast();
const submitting = ref(false);

/** اسم دولة منطقة الشركة الزمنية، للتوضيح بجانب حقول الوقت */
const companyZoneLabel = computed(
  () =>
    COUNTRIES.find((c) => c.timezone === auth.timezone)?.nameAr ??
    auth.timezone,
);

const manualLogForm = reactive({
  employeeId: "",
  punchType: "check_in" as PunchType,
  punchTime: "",
  leaveReason: "",
});

// الآن بتوقيت الشركة بصيغة datetime-local، لضبط الحد الأقصى في input.
// حقول الوقت كلها بتوقيت الشركة لا بتوقيت المتصفح (انظر utils/timezone)
const nowLocalDatetime = computed(() => nowZonedInput(auth.timezone));

watch(
  () => props.modelValue,
  (open) => {
    if (!open) return;
    manualLogForm.employeeId = "";
    manualLogForm.punchType = "check_in";
    manualLogForm.punchTime = nowLocalDatetime.value;
    manualLogForm.leaveReason = "";
  },
);

const close = () => emit("update:modelValue", false);

const handleCreateManualLog = async () => {
  submitting.value = true;
  try {
    await store.createManualLog({
      employeeId: manualLogForm.employeeId,
      punchType: manualLogForm.punchType,
      punchTime: fromZonedInput(manualLogForm.punchTime, auth.timezone),
    });
    toast.success("تم تسجيل البصمة بنجاح");
    close();
    emit("saved");
  } catch (e) {
    toast.error(getErrorMessage(e, "فشل في تسجيل البصمة"));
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
