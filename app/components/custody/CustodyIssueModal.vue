<!--
  تسليم عهدة لموظف أو تعديل بياناتها وهي في عهدته. بعد إقرار الموظف لا يتغير
  يوم التسليم ولا حالتها يومها (السيرفر يرفض، والنموذج يقفلهما).
-->
<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="open" class="modal-overlay" @click.self="close">
        <div class="modal modal-custody">
          <div class="modal__header">
            <h3>{{ custody ? `تعديل: ${custody.name}` : "تسليم عهدة" }}</h3>
            <button class="btn btn--icon btn--ghost" aria-label="إغلاق" @click="close">
              <X :size="20" />
            </button>
          </div>

          <form class="modal-form" @submit.prevent="save">
            <div v-if="!custody && !employeeId" class="form-group">
              <label>الموظف *</label>
              <select v-model="form.employeeId" class="form-select" required>
                <option value="" disabled>اختر الموظف</option>
                <option v-for="e in activeEmployees" :key="e.id" :value="e.id">
                  {{ e.fullName }} ({{ e.employeeCode }})
                </option>
              </select>
            </div>

            <div class="grid-2">
              <div class="form-group">
                <label>الصنف *</label>
                <select v-model="form.category" class="form-select" required>
                  <option v-for="(label, key) in CUSTODY_CATEGORY_LABELS" :key="key" :value="key">
                    {{ label }}
                  </option>
                </select>
              </div>
              <div class="form-group">
                <label>الوصف *</label>
                <input
                  v-model="form.name"
                  class="form-input"
                  required
                  minlength="2"
                  maxlength="150"
                  placeholder="مثال: حاسب Dell Latitude 5440"
                />
              </div>
              <div class="form-group">
                <label>الرقم التسلسلي أو رقم الأصل</label>
                <input v-model="form.serialNumber" class="form-input" dir="ltr" maxlength="100" />
              </div>
              <div class="form-group">
                <label>العدد</label>
                <StbNumberInput v-model="form.quantity" class="form-input" placeholder="1" />
              </div>
              <div class="form-group">
                <label>القيمة الإجمالية</label>
                <StbNumberInput v-model="form.value" class="form-input" placeholder="اختياري" />
              </div>
              <div class="form-group">
                <label>حالتها عند التسليم</label>
                <select v-model="form.issueCondition" class="form-select" :disabled="locked">
                  <option v-for="(label, key) in ISSUE_CONDITION_LABELS" :key="key" :value="key">
                    {{ label }}
                  </option>
                </select>
              </div>
              <div class="form-group">
                <label>يوم التسليم</label>
                <StbDateInput v-model="form.issuedOn" type="date" class="form-input" :disabled="locked" />
              </div>
              <div class="form-group">
                <label>موعد الإرجاع المخطط</label>
                <StbDateInput v-model="form.expectedReturnOn" type="date" class="form-input" />
                <small class="text-muted">فارغ = تبقى معه حتى نهاية خدمته</small>
              </div>
            </div>

            <div class="form-group">
              <label>ملاحظة</label>
              <textarea v-model="form.issueNote" class="form-input" rows="2" maxlength="1000" />
            </div>

            <p v-if="locked" class="hint">
              أقرّ الموظف باستلامها: يوم التسليم وحالتها يومها لا يتغيران.
            </p>

            <div class="modal__footer">
              <button type="button" class="btn btn--ghost" @click="close">إلغاء</button>
              <button type="submit" class="btn btn--primary" :disabled="saving">
                <span v-if="saving" class="spinner spinner--sm" />
                {{ custody ? "حفظ" : "تسليم" }}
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
import { X } from "lucide-vue-next";
import { useCustodyStore } from "@/stores/custody";
import { useEmployeesStore } from "@/stores/employees";
import { useToast } from "@/composables/useToast";
import { getErrorMessage } from "@/utils/errors";
import { companyToday } from "@/utils/timezone";
import type {
  Custody,
  CustodyCategory,
  IssueCondition,
} from "@/types/custody";

type NumberField = number | string | null;

const props = defineProps<{
  modelValue: boolean;
  /** للتعديل؛ فارغ = تسليم جديد */
  custody?: Custody | null;
  /** موظف محدد (من ملفه): لا يُعرض اختيار الموظف */
  employeeId?: string;
}>();
const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  saved: [custody: Custody];
}>();

const store = useCustodyStore();
const employees = useEmployeesStore();
const toast = useToast();
const saving = ref(false);

const open = computed(() => props.modelValue);
const locked = computed(() => !!props.custody?.acknowledgedAt);
const activeEmployees = computed(() =>
  employees.employees.filter((e) => e.status !== "terminated"),
);

const blankForm = () => ({
  employeeId: "",
  category: "laptop" as CustodyCategory,
  name: "",
  serialNumber: "",
  quantity: 1 as NumberField,
  value: null as NumberField,
  issueCondition: "good" as IssueCondition,
  issuedOn: companyToday(),
  expectedReturnOn: "",
  issueNote: "",
});
const form = reactive(blankForm());

watch(open, (value) => {
  if (!value) return;
  const c = props.custody;
  Object.assign(
    form,
    blankForm(),
    c
      ? {
          employeeId: c.employeeId,
          category: c.category,
          name: c.name,
          serialNumber: c.serialNumber ?? "",
          quantity: c.quantity,
          value: c.value,
          issueCondition: c.issueCondition,
          issuedOn: c.issuedOn,
          expectedReturnOn: c.expectedReturnOn ?? "",
          issueNote: c.issueNote ?? "",
        }
      : { employeeId: props.employeeId ?? "" },
  );
  if (!c && !props.employeeId && !employees.employees.length) {
    employees.fetchAll().catch(() => undefined);
  }
});

const numberOrNull = (value: NumberField) =>
  value === null || value === "" ? null : Number(value);

const close = () => emit("update:modelValue", false);

const save = async () => {
  saving.value = true;
  try {
    const details = {
      category: form.category,
      name: form.name.trim(),
      serialNumber: form.serialNumber.trim() || null,
      quantity: numberOrNull(form.quantity) ?? 1,
      value: numberOrNull(form.value),
      issueNote: form.issueNote.trim() || null,
      expectedReturnOn: form.expectedReturnOn || null,
      ...(!locked.value && {
        issueCondition: form.issueCondition,
        issuedOn: form.issuedOn || undefined,
      }),
    };
    const saved = props.custody
      ? await store.update(props.custody.id, details)
      : await store.issue({ ...details, employeeId: form.employeeId });
    toast.success(props.custody ? "حُفظت العهدة" : "سُلّمت العهدة وأُبلغ الموظف");
    emit("saved", saved);
    close();
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذّر حفظ العهدة"));
  } finally {
    saving.value = false;
  }
};
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.modal-custody {
  max-width: 640px;
  max-height: 92vh;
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
.hint {
  margin: 0;
  font-size: $font-size-sm;
  color: $stb-text-muted;
}
</style>
