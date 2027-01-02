<!--
  تسجيل جماعي لمكافأة أو خصم: من يشملهم وكم لكل واحد، ثم معاينة بالأسماء
  والمبالغ (تُعدَّل أو يُستبعد منها)، ثم الحفظ بما ظهر فيها بالضبط.
-->
<template>
  <HrFormModal
    v-model="open"
    :title="bonus ? 'مكافأة جماعية' : 'خصم جماعي'"
    :submit-text="preview ? `تسجيل لـ ${chosen.length} موظف` : 'معاينة'"
    :submitting="busy"
    :disabled="!!preview && !chosen.length"
    @submit="preview ? save() : loadPreview()"
  >
    <template v-if="!preview">
      <div class="form-group">
        <label :for="`${uid}-scope`">لمن *</label>
        <select :id="`${uid}-scope`" v-model="form.scope" class="form-select">
          <option value="picked">موظفون أختارهم</option>
          <option value="department">قسم</option>
          <option v-if="branches.length > 1" value="branch">فرع</option>
          <option value="all">كل الموظفين</option>
        </select>
      </div>
      <EmployeeMultiPicker
        v-if="form.scope === 'picked'"
        v-model="form.employeeIds"
        :employees="active"
      />
      <div v-else-if="form.scope === 'department'" class="form-group">
        <label :for="`${uid}-dept`">القسم *</label>
        <select
          :id="`${uid}-dept`"
          v-model="form.departmentId"
          class="form-select"
          required
        >
          <option value="" disabled>اختر القسم</option>
          <option v-for="d in departments" :key="d.id" :value="d.id">
            {{ d.name }}
          </option>
        </select>
      </div>
      <div v-else-if="form.scope === 'branch'" class="form-group">
        <label :for="`${uid}-branch`">الفرع *</label>
        <select
          :id="`${uid}-branch`"
          v-model="form.branchId"
          class="form-select"
          required
        >
          <option value="" disabled>اختر الفرع</option>
          <option v-for="b in branches" :key="b.id" :value="b.id">
            {{ b.name }}
          </option>
        </select>
      </div>

      <div class="grid-2">
        <div v-if="can(P.SALARY_VIEW)" class="form-group">
          <label :for="`${uid}-mode`">الحساب</label>
          <select :id="`${uid}-mode`" v-model="form.mode" class="form-select">
            <option value="fixed">مبلغ واحد للجميع</option>
            <option value="total">نسبة من إجمالي الراتب</option>
            <option value="basic">نسبة من الراتب الأساسي</option>
          </select>
        </div>
        <div class="form-group">
          <label>{{
            form.mode === "fixed"
              ? `المبلغ لكل موظف (${currencyLabel()}) *`
              : "النسبة % *"
          }}</label>
          <StbNumberInput
            v-model.number="form.value"
            min="0.01"
            :step="form.mode === 'fixed' ? moneyStep() : 0.01"
            class="form-input"
            required
          />
        </div>
      </div>

      <div class="grid-2">
        <div class="form-group">
          <label :for="`${uid}-type`">النوع *</label>
          <select
            :id="`${uid}-type`"
            v-model="form.type"
            class="form-select"
            required
          >
            <option value="" disabled>اختر النوع</option>
            <option v-for="(label, key) in types" :key="key" :value="key">
              {{ label }}
            </option>
          </select>
        </div>
        <div v-if="!bonus" class="form-group">
          <label :for="`${uid}-name`">اسم الخصم *</label>
          <input
            :id="`${uid}-name`"
            v-model="form.name"
            class="form-input"
            maxlength="255"
            required
          />
        </div>
        <div class="form-group">
          <label>{{ bonus ? "تاريخ الصرف" : "يبدأ الخصم من" }} *</label>
          <StbDateInput
            v-model="form.date"
            type="date"
            class="form-input"
            required
          />
        </div>
        <div v-if="!bonus" class="form-group">
          <label>عدد الدفعات *</label>
          <StbNumberInput
            v-model.number="form.installmentsCount"
            min="1"
            :disabled="form.payoutMethod === 'direct'"
            class="form-input"
            required
          />
        </div>
      </div>
      <PayoutFields
        v-model:method="form.payoutMethod"
        v-model:payment-method="form.payoutPaymentMethod"
        :collect="!bonus"
      />
      <div class="form-group">
        <label :for="`${uid}-notes`">ملاحظات</label>
        <textarea
          :id="`${uid}-notes`"
          v-model="form.notes"
          rows="2"
          class="form-input"
        />
      </div>
      <label v-if="canApprove" class="approve-now">
        <input v-model="form.approve" type="checkbox" />
        <span>
          <strong>اعتمادها الآن</strong>
          <small>بدونها تبقى كلها بانتظار الاعتماد</small>
        </span>
      </label>
    </template>

    <template v-else>
      <div class="bulk-head">
        <button
          type="button"
          class="btn btn--ghost btn--sm"
          :disabled="busy"
          @click="preview = null"
        >
          <ArrowRight :size="14" /> تعديل الاختيار
        </button>
        <span
          >{{ chosen.length }} موظف · الإجمالي
          <strong>{{ formatCurrency(total) }}</strong></span
        >
      </div>
      <HrNote v-if="preview.withoutSalary">
        {{ preview.withoutSalary }} بلا راتب مسجل: اكتب مبلغهم، وإلا لا يُسجَّل
        لهم شيء.
      </HrNote>
      <div class="bulk-list">
        <div
          v-for="row in rows"
          :key="row.employeeId"
          class="bulk-row"
          :class="{ 'is-out': !row.on }"
        >
          <label class="bulk-row__name">
            <input v-model="row.on" type="checkbox" />
            <span>
              {{ row.name }}
              <small>{{
                [row.code, row.department].filter(Boolean).join(" · ")
              }}</small>
            </span>
          </label>
          <StbNumberInput
            v-model.number="row.amount"
            min="0"
            :step="moneyStep()"
            class="form-input"
            :disabled="!row.on"
            :aria-label="`مبلغ ${row.name}`"
          />
        </div>
      </div>
      <p v-if="!rows.length" class="bulk-empty">
        لا موظف نشط بهذا الاختيار.
      </p>
    </template>
  </HrFormModal>
</template>

<script setup lang="ts">
import { computed, reactive, ref, useId, watch } from "vue";
import { ArrowRight } from "lucide-vue-next";
import EmployeeMultiPicker from "@/components/hr/EmployeeMultiPicker.vue";
import HrFormModal from "@/components/hr/money/HrFormModal.vue";
import HrNote from "@/components/hr/money/HrNote.vue";
import PayoutFields from "@/components/global/PayoutFields.vue";
import { useAccess } from "@/composables/useAccess";
import { useApi } from "@/composables/useApi";
import { useToast } from "@/composables/useToast";
import { useBranchesStore } from "@/stores/branches";
import { useEmployeesStore } from "@/stores/employees";
import { BONUS_TYPE_LABEL, DEDUCTION_TYPE_LABEL } from "@/utils/hr-money";
import type {
  BulkPreview,
  BulkResult,
  PayoutMethod,
  PayoutPaymentMethod,
} from "@/types/hr";

const props = defineProps<{ kind: "bonus" | "deduction"; canApprove: boolean }>();
const open = defineModel<boolean>({ required: true });
const emit = defineEmits<{ saved: [] }>();

const uid = useId();
const api = useApi();
const toast = useToast();
const { can, P } = useAccess();
const employeeStore = useEmployeesStore();
const branchStore = useBranchesStore();

const bonus = computed(() => props.kind === "bonus");
const base = computed(() => (bonus.value ? "/bonuses" : "/deductions"));
const types = computed(() =>
  bonus.value ? BONUS_TYPE_LABEL : DEDUCTION_TYPE_LABEL,
);
const active = computed(() =>
  employeeStore.options.filter((e) => e.status === "active"),
);
const branches = computed(() => branchStore.options);
const departments = computed(() => {
  const names = new Map<string, string>();
  for (const e of active.value) {
    if (e.departmentId) names.set(e.departmentId, e.departmentName ?? "—");
  }
  return [...names]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name, "ar"));
});

const emptyForm = () => ({
  scope: "picked" as "picked" | "department" | "branch" | "all",
  employeeIds: [] as string[],
  departmentId: "",
  branchId: "",
  mode: "fixed" as "fixed" | "total" | "basic",
  value: 0,
  type: "",
  name: "",
  date: companyToday(),
  installmentsCount: 1,
  payoutMethod: "payroll" as PayoutMethod,
  payoutPaymentMethod: "cash" as PayoutPaymentMethod,
  notes: "",
  approve: false,
});
const form = reactive(emptyForm());
const preview = ref<BulkPreview | null>(null);
const rows = ref<
  { employeeId: string; name: string; code: string; department: string | null; amount: number; on: boolean }[]
>([]);
const busy = ref(false);
/** ثابت لهذا التسجيل: إعادة المحاولة بعد انقطاع لا تكرر أحداً */
let batchId = "";

watch(open, (value) => {
  if (!value) return;
  Object.assign(form, emptyForm());
  preview.value = null;
  batchId = crypto.randomUUID();
  void employeeStore.fetchOptions();
  void branchStore.fetchOptions();
});
// التحصيل المباشر دفعة واحدة
watch(
  () => form.payoutMethod,
  (method) => {
    if (method === "direct") form.installmentsCount = 1;
  },
);

const chosen = computed(() =>
  rows.value.filter((row) => row.on && Number(row.amount) > 0),
);
const total = computed(() =>
  roundMoney(chosen.value.reduce((sum, row) => sum + Number(row.amount), 0)),
);

const run = async (action: () => Promise<void>, failure: string) => {
  if (busy.value) return;
  busy.value = true;
  try {
    await action();
  } catch (e) {
    toast.error(getErrorMessage(e, failure));
  } finally {
    busy.value = false;
  }
};

const loadPreview = () => {
  if (form.scope === "picked" && !form.employeeIds.length) {
    toast.error("اختر موظفاً واحداً على الأقل");
    return;
  }
  if (!(Number(form.value) > 0)) {
    toast.error(form.mode === "fixed" ? "اكتب المبلغ" : "اكتب النسبة");
    return;
  }
  return run(async () => {
    const loaded = (
      await api.post<BulkPreview>(`${base.value}/bulk/preview`, {
        ...(form.scope === "picked" && { employeeIds: form.employeeIds }),
        ...(form.scope === "department" && { departmentId: form.departmentId }),
        ...(form.scope === "branch" && { branchId: form.branchId }),
        ...(form.scope === "all" && { all: true }),
        mode: form.mode === "fixed" ? "fixed" : "percent",
        value: form.value,
        ...(form.mode !== "fixed" && { percentOf: form.mode }),
      })
    ).data;
    rows.value = loaded.rows.map((row) => ({
      ...row,
      amount: row.amount ?? 0,
      on: row.amount !== null,
    }));
    preview.value = loaded;
  }, "تعذرت المعاينة");
};

const save = () =>
  run(async () => {
    const { data } = await api.post<BulkResult>(`${base.value}/bulk`, {
      batchId,
      type: form.type,
      payoutMethod: form.payoutMethod,
      payoutPaymentMethod: form.payoutPaymentMethod,
      ...(form.notes.trim() && { notes: form.notes.trim() }),
      ...(bonus.value
        ? { payoutDate: form.date }
        : {
            name: form.name.trim(),
            startDate: form.date,
            installmentsCount: form.installmentsCount,
          }),
      ...(form.approve && { status: bonus.value ? "approved" : "active" }),
      rows: chosen.value.map(({ employeeId, amount }) => ({
        employeeId,
        amount,
      })),
    });
    toast.success(
      `سُجّل ${data.created + data.existing} ${bonus.value ? "مكافأة" : "خصماً"}`,
    );
    open.value = false;
    emit("saved");
  }, "تعذر الحفظ");
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;

.approve-now {
  display: flex;
  align-items: flex-start;
  gap: $space-2;
  cursor: pointer;

  input {
    margin-top: 4px;
    accent-color: $stb-primary;
  }

  strong {
    display: block;
    font-size: $font-size-sm;
    font-weight: 600;
  }

  small {
    color: $stb-text-muted;
    font-size: $font-size-xs;
  }
}

.bulk-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: $space-2;
  font-size: $font-size-sm;

  strong {
    font-variant-numeric: tabular-nums;
  }
}

.bulk-list {
  max-height: 340px;
  overflow-y: auto;
  border: 1px solid $stb-border;
  border-radius: $radius-md;
}

.bulk-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 140px;
  align-items: center;
  gap: $space-3;
  padding: $space-2 $space-3;

  & + & {
    border-top: 1px solid $stb-border;
  }

  &.is-out .bulk-row__name span {
    color: $stb-text-muted;
    text-decoration: line-through;
  }

  &__name {
    display: flex;
    align-items: center;
    gap: $space-2;
    min-width: 0;
    cursor: pointer;

    small {
      display: block;
      color: $stb-text-muted;
      font-size: $font-size-xs;
    }
  }
}

.bulk-empty {
  margin: 0;
  color: $stb-text-muted;
  font-size: $font-size-sm;
}
</style>
