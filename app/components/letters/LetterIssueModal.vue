<!--
  إصدار خطاب لموظف: النوع، والجهة الموجّه إليها، وللإنذار سببه ودرجته ويوم
  المخالفة وتفاصيلها. «معاينة» يرسم الخطاب كما سيصدر بلا رقم ولا حفظ.
-->
<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="open" class="modal-overlay" @click.self="close">
        <div class="modal modal-letter">
          <div class="modal__header">
            <h3>إصدار خطاب</h3>
            <button class="btn btn--icon btn--ghost" aria-label="إغلاق" @click="close">
              <X :size="20" />
            </button>
          </div>

          <form class="modal-form" @submit.prevent="save">
            <div class="grid-2">
              <div v-if="!employeeId" class="form-group">
                <label>الموظف *</label>
                <select v-model="form.employeeId" class="form-select" required>
                  <option value="" disabled>اختر الموظف</option>
                  <option v-for="e in employees.employees" :key="e.id" :value="e.id">
                    {{ e.fullName }} ({{ e.employeeCode }})
                  </option>
                </select>
              </div>
              <div class="form-group">
                <label>النوع *</label>
                <select v-model="form.type" class="form-select" required>
                  <option v-for="(label, key) in LETTER_TYPE_LABELS" :key="key" :value="key">
                    {{ label }}
                  </option>
                </select>
              </div>
              <div v-if="form.type !== 'warning'" class="form-group">
                <label>الموجّه إليه</label>
                <input
                  v-model="form.addressee"
                  class="form-input"
                  maxlength="150"
                  placeholder="إلى من يهمه الأمر"
                />
              </div>
              <template v-else>
                <div class="form-group">
                  <label>السبب *</label>
                  <select v-model="form.warningReason" class="form-select" required>
                    <option v-for="(label, key) in WARNING_REASON_LABELS" :key="key" :value="key">
                      {{ label }}
                    </option>
                  </select>
                </div>
                <div class="form-group">
                  <label>الدرجة *</label>
                  <select v-model="form.warningLevel" class="form-select" required>
                    <option v-for="(label, key) in WARNING_LEVEL_LABELS" :key="key" :value="key">
                      {{ label }}
                    </option>
                  </select>
                </div>
                <div class="form-group">
                  <label>يوم المخالفة *</label>
                  <StbDateInput v-model="form.incidentOn" type="date" class="form-input" required />
                </div>
              </template>
            </div>

            <div v-if="form.type === 'warning'" class="form-group">
              <label>تفاصيل المخالفة (تُطبع){{ form.warningReason === "other" ? " *" : "" }}</label>
              <textarea
                v-model="form.details"
                class="form-input"
                rows="3"
                maxlength="2000"
                :required="form.warningReason === 'other'"
              />
            </div>
            <div class="form-group">
              <label>ملاحظة داخلية (لا تُطبع)</label>
              <input v-model="form.note" class="form-input" maxlength="1000" />
            </div>

            <div v-if="preview" class="preview">
              <PrintDocument :doc="letterDoc(preview)" paper="a4" />
            </div>

            <div class="modal__footer">
              <button type="button" class="btn btn--ghost" @click="close">إلغاء</button>
              <button
                type="button"
                class="btn btn--outline"
                :disabled="previewing || !ready"
                @click="showPreview"
              >
                <span v-if="previewing" class="spinner spinner--sm" />
                <Eye v-else :size="16" /> معاينة
              </button>
              <button type="submit" class="btn btn--primary" :disabled="saving || !ready">
                <span v-if="saving" class="spinner spinner--sm" />
                إصدار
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
import { Eye, X } from "lucide-vue-next";
import { useHrLettersStore } from "@/stores/hrLetters";
import { useEmployeesStore } from "@/stores/employees";
import { useToast } from "@/composables/useToast";
import { getErrorMessage } from "@/utils/errors";
import { companyToday } from "@/utils/timezone";
import PrintDocument from "@/components/global/PrintDocument.vue";
import type {
  HrLetter,
  IssueLetterPayload,
  LetterContent,
  LetterType,
  WarningLevel,
  WarningReason,
} from "@/types/hr-letters";

const props = defineProps<{
  modelValue: boolean;
  /** موظف محدد (من ملفه) */
  employeeId?: string;
  /** النوع المقترح عند الفتح */
  initialType?: LetterType;
}>();
const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  issued: [letter: HrLetter];
}>();

const store = useHrLettersStore();
const employees = useEmployeesStore();
const toast = useToast();
const open = computed(() => props.modelValue);
const saving = ref(false);
const previewing = ref(false);
const preview = ref<LetterContent | null>(null);

const blankForm = () => ({
  employeeId: "",
  type: "salary_certificate" as LetterType,
  addressee: "",
  warningReason: "lateness" as WarningReason,
  warningLevel: "first" as WarningLevel,
  incidentOn: companyToday(),
  details: "",
  note: "",
});
const form = reactive(blankForm());

watch(open, (value) => {
  if (!value) return;
  Object.assign(form, blankForm(), {
    employeeId: props.employeeId ?? "",
    type: props.initialType ?? "salary_certificate",
  });
  preview.value = null;
  if (!props.employeeId && !employees.employees.length) {
    employees.fetchAll().catch(() => undefined);
  }
});
// أي تغيير بعد المعاينة يجعلها قديمة
watch(
  () => ({ ...form }),
  () => {
    preview.value = null;
  },
  { deep: true },
);

const ready = computed(() => !!(props.employeeId || form.employeeId));

const payload = (): IssueLetterPayload => {
  const base = {
    employeeId: props.employeeId ?? form.employeeId,
    type: form.type,
    note: form.note.trim() || null,
  };
  return form.type === "warning"
    ? {
        ...base,
        warningReason: form.warningReason,
        warningLevel: form.warningLevel,
        incidentOn: form.incidentOn,
        details: form.details.trim() || null,
      }
    : { ...base, addressee: form.addressee.trim() || null };
};

const close = () => emit("update:modelValue", false);

const showPreview = async () => {
  previewing.value = true;
  try {
    preview.value = await store.preview(payload());
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذّرت المعاينة"));
  } finally {
    previewing.value = false;
  }
};

const save = async () => {
  saving.value = true;
  try {
    const letter = await store.issue(payload());
    toast.success(`صدر الخطاب ${letter.number}`);
    emit("issued", letter);
    close();
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذّر إصدار الخطاب"));
  } finally {
    saving.value = false;
  }
};
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.modal-letter {
  max-width: 860px;
  max-height: 94vh;
  overflow-y: auto;
  @include scrollbar;
}
.modal-form {
  display: flex;
  flex-direction: column;
  gap: $space-4;
}
.grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: $space-3;
  @include respond-to("md") {
    grid-template-columns: 1fr;
  }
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
.preview {
  max-height: 60vh;
  overflow: auto;
  padding: $space-3;
  border: 1px solid $stb-border;
  border-radius: $radius-md;
  background: $stb-surface-2;
  @include scrollbar;
}
</style>
