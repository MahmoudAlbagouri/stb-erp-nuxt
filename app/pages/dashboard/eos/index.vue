<template>
  <HrMoneyPage
    title="نهاية الخدمة"
    :subtitle="subtitle"
    view-key="eos"
    :icon="FileCheck"
    unit="سجل"
    :rows="store.records"
    :list="list"
    :loading="store.loading"
    :stats="stats"
    empty-title="لا سجلات نهاية خدمة"
    empty-text="سجّل مكافأة نهاية الخدمة لمن انتهت خدمته"
  >
    <template #actions>
      <button
        v-can="'create_eos'"
        type="button"
        class="btn btn--primary"
        @click="openModal()"
      >
        <Plus :size="16" /> تسجيل نهاية خدمة
      </button>
    </template>

    <template #filters>
      <select v-model="list.filters.paid" class="form-select" aria-label="الصرف: الكل">
        <option value="">الصرف: الكل</option>
        <option value="no">لم تُصرف</option>
        <option value="yes">صُرفت</option>
      </select>
      <select v-model="list.filters.method" class="form-select" aria-label="كل طرق الصرف">
        <option value="">كل طرق الصرف</option>
        <option value="payroll">مع المسير</option>
        <option value="direct">صرف مباشر</option>
      </select>
      <select v-model="list.filters.month" class="form-select" aria-label="كل الشهور">
        <option value="">كل الشهور</option>
        <option v-for="m in months" :key="m.value" :value="m.value">
          {{ m.label }}
        </option>
      </select>
    </template>

    <template #head>
      <th>المبلغ</th>
      <th>السبب</th>
      <th>مدة الخدمة</th>
      <th>طريقة الصرف</th>
      <th>ملاحظات</th>
      <th>الصرف</th>
    </template>
    <template #cells="{ row }">
      <td class="nowrap">
        <strong>{{ formatCurrency(row.eosAmount) }}</strong>
        <small class="cell-sub"
          >الأجر المحسوبة به {{ formatCurrency(row.lastBasicSalary) }}</small
        >
      </td>
      <td class="nowrap">
        {{ getReasonLabel(row.reason) }}
        <small class="cell-sub"
          >انتهت {{ formatDate(row.terminationDate) }}</small
        >
      </td>
      <td>
        {{
          row.calculation?.period
            ? spanText(row.calculation.period)
            : `${row.serviceYears} سنة`
        }}
        <small v-if="row.calculation?.serviceFrom" class="cell-sub">
          {{ formatDate(row.calculation.serviceFrom) }} –
          {{ formatDate(row.calculation.serviceUntil!) }}
        </small>
      </td>
      <td class="nowrap">
        {{ PAYOUT_METHOD_LABEL[row.payoutMethod ?? "payroll"] }}
      </td>
      <td :title="row.notes ?? undefined">{{ shortText(row.notes) }}</td>
      <td>
        <span
          :class="['badge', isPaidOut(row) ? 'badge--system' : 'badge--pending']"
          >{{ isPaidOut(row) ? "صُرفت" : "لم تُصرف" }}</span
        >
        <small class="cell-sub">{{
          isPaidOut(row)
            ? paidOutText(row)
            : `موعدها ${formatDate(row.payoutDate)}`
        }}</small>
      </td>
    </template>

    <template #row-actions="{ row }">
      <HrRowActions
        :id="row.id"
        entity="eos"
        :name="row.employee?.fullName"
        :edit="can(P.EOS_UPDATE) && !isPaidOut(row)"
        :remove="can(P.EOS_DELETE) && !isPaidOut(row)"
        @edit="openModal(row)"
        @remove="remove(row)"
      >
        <button
          v-if="can(P.EOS_UPDATE) && !isPaidOut(row)"
          type="button"
          class="btn btn--primary btn--sm"
          title="صرف المكافأة الآن خارج المسير بقيدها"
          @click="handleDisburse(row)"
        >
          <Banknote :size="14" /> صرف الآن
        </button>
      </HrRowActions>
    </template>

    <template #dialogs>
    <!-- ══ Create/Edit Modal ════════════════════════════════════════════════ -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showModal" class="modal-overlay" @click.self="closeModal">
          <div class="modal modal--md">
            <div class="modal__header">
              <h3>
                {{
                  isEditing ? "تعديل نهاية الخدمة" : "تسجيل نهاية خدمة جديدة"
                }}
              </h3>
              <button class="btn btn--icon btn--ghost" @click="closeModal">
                <X :size="18" />
              </button>
            </div>

            <form @submit.prevent="handleSubmit" class="modal-form">
              <div class="form-group">
                <label>الموظف *</label>
                <EmployeePicker
                  v-model="form.employeeId"
                  required
                  :employees="employees"
                />
              </div>

              <!-- اليوم، أو نهاية عقده، أو تاريخ سابق — لا المستقبل -->
              <SettlementDatePicker
                v-model="form.terminationDate"
                label="تاريخ انتهاء الخدمة"
                :contract-end-date="selectedContractEnd"
              />

              <div class="grid-2">
                <div class="form-group">
                  <label>سبب الإنهاء *</label>
                  <!-- ✅ استخدام Keys الإنجليزية للـ Value والنص العربي للعرض -->
                  <select v-model="form.reason" class="form-select" required>
                    <!-- ✅ key هو المفتاح الإنجليزي للـ Vue، value هو النص العربي للإرسال -->
                    <option
                      v-for="(label, key) in EOSReason"
                      :key="key"
                      :value="label"
                    >
                      {{ label }}
                    </option>
                  </select>
                </div>
              </div>

              <div class="form-group">
                <label>تاريخ صرف المكافأة *</label>
                <StbDateInput
                  v-model="form.payoutDate"
                  type="date"
                  class="form-input"
                  required
                />
              </div>

              <!-- المبلغ بقانون الدولة، وكيف حُسب -->
              <EosBreakdown v-if="preview" :preview="preview" />
              <p v-else-if="previewError" class="eos-preview__error">
                {{ previewError }}
              </p>
              <div class="form-group">
                <label>مبلغ تحدده الإدارة (فارغ = المستحق بالقانون)</label>
                <StbNumberInput
                  v-model="form.amount"
                  min="0"
                  class="form-input"
                  :placeholder="
                    preview ? formatNumber(preview.amount, 2) : ''
                  "
                />
              </div>

              <PayoutFields
                v-model:method="form.payoutMethod"
                v-model:payment-method="form.payoutPaymentMethod"
              />

              <div v-if="form.payoutMethod === 'payroll'" class="alert-info">
                <Info :size="14" />
                <span
                  >سيتم احتساب هذه المكافأة تلقائياً في مسير رواتب شهر
                  {{ getPayoutMonthLabel() }}</span
                >
              </div>

              <div class="form-group">
                <label>ملاحظات</label>
                <textarea
                  v-model="form.notes"
                  rows="3"
                  class="form-input"
                  placeholder="تفاصيل إضافية..."
                ></textarea>
              </div>

              <div class="modal__footer">
                <button
                  type="button"
                  class="btn btn--ghost"
                  @click="closeModal"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  class="btn btn--primary"
                  :disabled="submitting"
                >
                  <span v-if="submitting" class="spinner spinner--sm" />
                  <span v-else>{{
                    isEditing ? "حفظ التعديلات" : "تسجيل نهاية الخدمة"
                  }}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>

      <HrActionDialog :ask="ask" />
    </template>
  </HrMoneyPage>
</template>

<script setup lang="ts">
import HrMoneyPage, { type MoneyStat } from "@/components/hr/money/HrMoneyPage.vue";
import HrRowActions from "@/components/hr/money/HrRowActions.vue";
import HrActionDialog from "@/components/hr/money/HrActionDialog.vue";
import { monthKey, monthOptions, shortText, sumMoney } from "@/utils/hr-money";
import { useAccess } from "@/composables/useAccess";
import { useConfirmAction } from "@/composables/useConfirmAction";
import { useListView } from "@/composables/useListView";
import EmployeePicker from "@/components/hr/EmployeePicker.vue";
import SettlementDatePicker from "@/components/hr/SettlementDatePicker.vue";
import { companyToday } from "@/utils/timezone";
import type { EndOfService } from "@/types";
import { ref, reactive, computed, onMounted, watch } from "vue";
import type { EosPreview } from "@/types/labor";
import { useEOSStore, EOSReason } from "@/stores/eos";
import { useEmployeesStore } from "@/stores/employees";
import { useToast } from "@/composables/useToast";
import PayoutFields from "@/components/global/PayoutFields.vue";
import EosBreakdown from "@/components/eos/EosBreakdown.vue";
import { spanText } from "@/utils/duration";
import { PAYOUT_METHOD_LABEL } from "@/utils/requests";
import type { PayoutMethod, PayoutPaymentMethod } from "@/types/hr";
import {
  Plus,
  X,
  FileCheck,
  Banknote,
  CalendarDays,
  Info,
} from "lucide-vue-next";

definePageMeta({ middleware: "auth" });

const store = useEOSStore();
const employeeStore = useEmployeesStore();
const toast = useToast();
const ask = useConfirmAction();

const list = useListView(() => store.records, {
  search: (row) => employeeSearch(row.employee, [row.notes]),
  filters: {
    paid: (row, value) => isPaidOut(row) === (value === "yes"),
    method: (row, value) => (row.payoutMethod ?? "payroll") === value,
    month: (row, value) => monthKey(row.payoutDate) === value,
  },
});
const { can, P } = useAccess();
const months = computed(() =>
  monthOptions(store.records.map((row) => row.payoutDate)),
);

const showModal = ref(false);
const submitting = ref(false);
const isEditing = ref(false);
const currentId = ref<string | null>(null);

const form = reactive({
  employeeId: "",
  terminationDate: companyToday(),
  reason: EOSReason.RESIGNATION,
  payoutDate: companyToday(),
  notes: "",
  payoutMethod: "payroll" as PayoutMethod,
  payoutPaymentMethod: "cash" as PayoutPaymentMethod,
  /** مبلغ تحدده الإدارة بدل المستحق بالقانون */
  amount: "" as number | "",
});

// ─── المعاينة من السيرفر بقانون الدولة ───
const { law } = useLabor();
const subtitle = computed(() =>
  law.value?.eos
    ? `حساب المكافآت وتسجيلها وفق ${law.value.eos.law}`
    : law.value
      ? `قانون ${law.value.countryName} لا يفرض مكافأة نهاية خدمة: يُسجَّل المبلغ المتفق عليه`
      : "حساب المكافآت وتسجيلها بقانون دولة الشركة",
);
const preview = ref<EosPreview | null>(null);
const previewError = ref("");
let previewRun = 0;
let previewTimer: ReturnType<typeof setTimeout> | null = null;
const loadPreview = async () => {
  const run = ++previewRun;
  preview.value = null;
  previewError.value = "";
  if (!showModal.value || !form.employeeId || !form.terminationDate) return;
  try {
    const result = await store.preview({
      employeeId: form.employeeId,
      terminationDate: form.terminationDate,
      reason: form.reason,
      ...(isEditing.value ? { eosId: currentId.value! } : {}),
    });
    if (run === previewRun) preview.value = result;
  } catch (e) {
    if (run === previewRun) previewError.value = getErrorMessage(e);
  }
};
watch(
  () => [showModal.value, form.employeeId, form.terminationDate, form.reason],
  () => {
    if (previewTimer) clearTimeout(previewTimer);
    previewTimer = setTimeout(loadPreview, 300);
  },
);

const handleDisburse = (record: EndOfService) =>
  ask.request({
    title: "صرف نهاية الخدمة",
    message: `تُصرف ${formatCurrency(record.eosAmount)} الآن للموظف ${employeeName(record.employee)} خارج المسير.`,
    confirmText: "صرف الآن",
    tone: "payout",
    fields: { payment: "تُدفع من" },
    paymentMethod: record.payoutPaymentMethod,
    action: ({ paymentMethod }) => store.disburse(record.id, paymentMethod),
    success: "صُرفت مكافأة نهاية الخدمة",
    failure: "تعذر الصرف",
  });

/** نهاية عقد الموظف المختار: خيار "نهاية العقد" في تاريخ انتهاء الخدمة */
const selectedContractEnd = computed(
  () =>
    employeeStore.options.find((e) => e.id === form.employeeId)
      ?.contractEndDate ?? null,
);

const employees = computed(() =>
  employeeStore.options.filter((e) => e.status === "active"),
);

const stats = computed<MoneyStat[]>(() => {
  const rows = list.filtered;
  const last = rows
    .filter(isPaidOut)
    .map((row) => row.payoutDate)
    .sort()
    .at(-1);
  return [
    { label: "العدد", value: list.total, icon: FileCheck },
    {
      label: "الإجمالي",
      value: formatCurrency(sumMoney(rows, (row) => row.eosAmount)),
      icon: Banknote,
    },
    {
      label: "لم تُصرف بعد",
      value: formatCurrency(
        sumMoney(
          rows.filter((row) => !isPaidOut(row)),
          (row) => row.eosAmount,
        ),
      ),
      icon: Banknote,
    },
    {
      label: "آخر صرف",
      value: last ? formatDate(last) : "—",
      icon: CalendarDays,
    },
  ];
});

// ✅ دالة لعرض النص العربي في البطاقات بناءً على المفتاح الإنجليزي
const getReasonLabel = (key: string) => {
  return (EOSReason as Record<string, string>)[key] || key;
};

const openModal = (record?: EndOfService) => {
  if (record) {
    isEditing.value = true;
    currentId.value = record.id;
    form.employeeId = record.employeeId;
    form.terminationDate = record.terminationDate.slice(0, 10);
    // ✅ التأكد من تعيين النص العربي الصحيح عند التعديل
    form.reason = getReasonLabel(record.reason) as EOSReason;
    form.payoutDate = record.payoutDate.slice(0, 10);
    form.notes = record.notes || "";
    form.payoutMethod = record.payoutMethod ?? "payroll";
    form.payoutPaymentMethod = record.payoutPaymentMethod ?? "cash";
    form.amount =
      record.calculatedAmount !== null &&
      record.calculatedAmount !== undefined &&
      Number(record.calculatedAmount) !== Number(record.eosAmount)
        ? Number(record.eosAmount)
        : "";
  } else {
    isEditing.value = false;
    currentId.value = null;
    form.payoutMethod = "payroll";
    form.payoutPaymentMethod = "cash";
    form.amount = "";
    form.employeeId = "";
    form.terminationDate = companyToday();
    form.reason = EOSReason.RESIGNATION;
    form.payoutDate = companyToday();
    form.notes = "";
  }
  showModal.value = true;
};

const handleSubmit = async () => {
  submitting.value = true;
  try {
    const payload = {
      ...form,
      amount: form.amount === "" ? undefined : Number(form.amount),
    };
    if (isEditing.value) await store.update(currentId.value!, payload);
    else await store.create(payload);
    toast.success(
      isEditing.value ? "تم تحديث السجل بنجاح" : "تم تسجيل نهاية الخدمة بنجاح",
    );
    closeModal();
  } catch (e) {
    toast.error(getErrorMessage(e));
  } finally {
    submitting.value = false;
  }
};

const remove = (record: EndOfService) =>
  ask.request({
    title: "حذف سجل نهاية الخدمة",
    message: `${formatCurrency(record.eosAmount)} للموظف ${employeeName(record.employee)}: يُحذف السجل ولن يظهر في المسيرات القادمة.`,
    confirmText: "حذف",
    action: () => store.remove(record.id),
    success: "حُذف السجل",
  });

const closeModal = () => (showModal.value = false);

const getPayoutMonthLabel = () => monthOfDay(form.payoutDate);

onMounted(() => {
  store.fetchAll();
  employeeStore.fetchOptions();
});
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.eos-preview__error {
  margin: 0;
  color: $stb-danger;
  font-size: $font-size-sm;
}

.alert-info {
  @include flex(row, flex-start, flex-start, $space-2);
  padding: $space-3;
  background: rgba($stb-accent, 0.05);
  border: 1px solid rgba($stb-accent, 0.15);
  border-radius: $radius-md;
  font-size: $font-size-xs;
  color: $stb-text-secondary;
  svg {
    flex-shrink: 0;
    color: $stb-accent;
    margin-top: 1px;
  }
}
.grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: $space-3;
}
.modal__header {
  margin-bottom: 0;
}
.modal-form {
  display: flex;
  flex-direction: column;
  gap: $space-4;
}
</style>
