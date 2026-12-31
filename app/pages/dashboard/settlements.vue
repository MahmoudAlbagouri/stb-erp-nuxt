<template>
  <HrMoneyPage
    title="تسويات الإجازات"
    subtitle="صرف بدل أيام الإجازة للموظفين وسجل ما صُرف منها"
    view-key="settlements"
    :icon="FileCheck"
    unit="تسوية"
    :rows="store.settlements"
    :list="list"
    :loading="store.loading"
    :stats="stats"
    empty-title="لا تسويات مسجلة"
    empty-text="ابدأ باحتساب بدل الإجازة لأحد الموظفين"
    :can-export="can(P.SETTLEMENT_EXPORT)"
    :export-all="store.exportData"
    :focused-id="focusedId"
  >
    <template #actions>
      <button type="button" class="btn btn--primary" @click="openCalculatorModal">
        <Calculator :size="16" /> احتساب تسوية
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
      <th>أيام بدل الإجازة</th>
      <th>المبلغ</th>
      <th>طريقة الصرف</th>
      <th>ملاحظات</th>
      <th>الصرف</th>
    </template>
    <template #cells="{ row }">
      <td class="nowrap">
        {{ formatNumber(row.unusedLeaveDays) }} يوم
        <small class="cell-sub">حتى {{ formatDate(row.settlementDate) }}</small>
      </td>
      <td class="nowrap">
        <strong>{{ formatCurrency(row.totalAmount) }}</strong>
      </td>
      <td class="nowrap">
        {{ PAYOUT_METHOD_LABEL[row.payoutMethod ?? "payroll"] }}
      </td>
      <td :title="row.notes ?? undefined">{{ shortText(row.notes) }}</td>
      <td>
        <span :class="['badge', paidBadge(row).badge]">{{
          paidBadge(row).label
        }}</span>
        <small class="cell-sub">
          <template v-if="isPaidOut(row)"
            >{{ paidOutText(row)
            }}<template v-if="row.disbursedBy">
              — {{ row.disbursedBy.username }}</template
            ></template
          >
          <template v-else-if="row.payoutMethod === 'direct'"
            >مجدولة {{ formatDate(row.payoutDate ?? row.settlementDate) }}</template
          >
          <template v-else>مع المسير القادم</template>
        </small>
      </td>
    </template>

    <template #row-actions="{ row }">
      <HrRowActions
        :id="row.id"
        entity="settlement"
        :name="row.employee?.fullName"
      >
        <button
          v-if="can(P.SETTLEMENT_CREATE) && !isPaidOut(row)"
          type="button"
          class="btn btn--primary btn--sm"
          title="صرف التسوية الآن خارج المسير"
          @click="handleDisburse(row)"
        >
          <Banknote :size="14" /> صرف الآن
        </button>
        <button
          type="button"
          class="btn btn--outline btn--sm"
          @click="openStatement(row.id)"
        >
          <ScrollText :size="14" /> الكشف
        </button>
      </HrRowActions>
    </template>

    <template #dialogs>
    <!-- ══════════════════════════════════════════════════════════════════════
         STEP 1 — Modal: اختيار الموظف وبدء الاحتساب
    ════════════════════════════════════════════════════════════════════════ -->
    <Teleport to="body">
      <Transition name="fade">
        <div
          v-if="showCalculatorModal"
          class="modal-overlay"
          @click.self="closeAll"
        >
          <div class="modal modal-md">
            <div class="modal__header">
              <h3>
                <Calculator :size="20" class="modal-icon" />
                احتساب مستحقات بدل الإجازة
              </h3>
              <button class="btn btn--icon btn--ghost" @click="closeAll">
                <X :size="20" />
              </button>
            </div>

            <div class="modal-form">
              <div class="form-group">
                <label>الموظف *</label>
                <EmployeePicker
                  v-model="selectedEmployeeId"
                  :disabled="store.calculating"
                  include-former
                  :employees="activeEmployees"
                />
              </div>

              <div class="info-banner">
                <Info :size="16" />
                <p>
                  يتم احتساب البدل المالي بناءً على البيانات المسجلة واللوائح
                  المعتمدة في النظام.
                </p>
              </div>
              <div class="modal__footer">
                <button class="btn btn--ghost" @click="closeAll">إلغاء</button>
                <button
                  class="btn btn--primary"
                  :disabled="!selectedEmployeeId || store.calculating"
                  @click="runCalculation"
                >
                  <span v-if="store.calculating" class="spinner spinner--sm" />
                  <span v-else>
                    <Search :size="16" />
                    احتساب المستحقات
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- ══════════════════════════════════════════════════════════════════════
         STEP 2 — Modal: عرض نتائج الحساب والتأكيد
    ════════════════════════════════════════════════════════════════════════ -->
    <Teleport to="body">
      <Transition name="fade">
        <div
          v-if="showPreviewModal && preview"
          class="modal-overlay"
          @click.self="closeAll"
        >
          <div class="modal modal-preview">
            <div class="modal__header">
              <h3>
                <FileCheck :size="20" class="modal-icon" />
                مراجعة وتأكيد التسوية
              </h3>
              <button class="btn btn--icon btn--ghost" @click="closeAll">
                <X :size="20" />
              </button>
            </div>

            <div class="modal-form">
              <!-- بطاقة الموظف -->
              <div class="employee-preview-card">
                <div class="ep-avatar">
                  {{ selectedEmployee?.fullName?.[0] }}
                </div>
                <div class="ep-info">
                  <span class="ep-name">{{ selectedEmployee?.fullName }}</span>
                  <span class="ep-meta">
                    {{ selectedEmployee?.employeeCode }}
                    <span v-if="selectedEmployee?.jobTitle">
                      · {{ selectedEmployee.jobTitle }}
                    </span>
                  </span>
                </div>
                <div class="ep-year">
                  <CalendarDays :size="14" />
                  سنة {{ preview.year }}
                </div>
              </div>

              <!-- جدول الحساب التفصيلي -->
              <div class="calc-breakdown">
                <!-- الكاملة تدفع كل أيامه، والجزئية من المتاح بحد الترحيل -->
                <div class="form-group full-width">
                  <label>نوع التسوية</label>
                  <div class="radio-group">
                    <label class="radio-label">
                      <input
                        type="radio"
                        v-model="confirmForm.settlementType"
                        :value="SettlementType.FULL"
                      />
                      تسوية كاملة (كل أيامه المستحقة)
                    </label>
                    <label class="radio-label">
                      <input
                        type="radio"
                        v-model="confirmForm.settlementType"
                        :value="SettlementType.PARTIAL"
                      />
                      تسوية جزئية (جزء من الرصيد المتاح)
                    </label>
                  </div>
                </div>

                <div class="calc-row">
                  <span class="calc-label">
                    <CalendarOff :size="15" />
                    {{ isFull ? "أيامه المستحقة فعلياً" : "الرصيد المتاح" }}
                  </span>
                  <span class="calc-value"
                    >{{
                      formatNumber(
                        isFull ? preview.full.days : preview.availableDays,
                      )
                    }}
                    يوم</span
                  >
                </div>
                <LeaveYearsTable
                  v-if="isFull"
                  class="calc-years"
                  :full="preview.full"
                  :values="preview.full"
                />
                <p v-else class="calc-how">
                  محسوب من {{ formatDate(preview.accrualFrom) }} حتى
                  {{ formatDate(preview.accrualUntil) }}
                </p>
                <button
                  v-if="isFull"
                  type="button"
                  class="btn btn--outline btn--sm calc-statement"
                  @click="openStatement()"
                >
                  <ScrollText :size="14" />
                  الكشف الكامل وطباعته
                </button>
                <p v-if="hasHeldDays" class="calc-how calc-how--ended">
                  <template v-if="isFull">
                    منها {{ formatNumber(preview.heldDays) }} يوم من سنوات سابقة فوق
                    حد الترحيل ({{ preview.carryOverCap }} يوماً). إن كان الموظف
                    أخذ إجازات قبل استخدام النظام فسجّلها أولاً، وإلا دُفعت له.
                  </template>
                  <template v-else>
                    وله {{ formatNumber(preview.heldDays) }} يوم أخرى فوق حد الترحيل
                    ({{ preview.carryOverCap }} يوماً): تُدفع في التسوية الكاملة.
                  </template>
                </p>
                <p v-if="preview.contractEnded" class="calc-how calc-how--ended">
                  انتهى العقد في {{ formatDate(preview.accrualUntil) }}، والرصيد
                  محسوب حتى نهايته. إن استمر الموظف بعدها فجدّد عقده أولاً ليُحسب
                  ما بعدها.
                </p>

                <div v-if="!isFull" class="form-group full-width mt-4">
                  <label>عدد الأيام المراد صرفها *</label>
                  <StbNumberInput
                    v-model.number="confirmForm.daysToSettle"
                    class="form-input"
                    :max="preview.availableDays"
                    min="0.001"
                    step="any"
                    placeholder="أدخل عدد الأيام"
                  />
                  <small class="text-muted">
                    يقبل كسر اليوم.
                    <button
                      type="button"
                      class="link-btn"
                      @click="confirmForm.daysToSettle = preview.availableDays"
                    >
                      كل المتاح ({{ formatNumber(preview.availableDays) }} يوم)
                    </button>
                  </small>
                </div>

                <!-- أكثر من راتب في الأيام المصروفة: نتيجة كل فترة بلا معادلات -->
                <div v-if="pricedPeriods.length > 1" class="calc-periods">
                  <span class="calc-periods__title">حسب الراتب</span>
                  <div
                    v-for="period in pricedPeriods"
                    :key="period.from"
                    class="calc-periods__row"
                  >
                    <span>
                      <strong>{{ formatCurrency(period.monthlySalary) }}</strong>
                      <small>
                        {{ formatDate(period.from) }} –
                        {{ formatDate(period.to) }}
                      </small>
                    </span>
                    <span class="calc-periods__days"
                      >{{ formatNumber(period.days) }} يوم</span
                    >
                    <span class="calc-periods__amount">{{
                      formatCurrency(period.amount)
                    }}</span>
                  </div>
                </div>

                <div class="calc-row calc-row--total">
                  <span class="calc-label">
                    <Wallet :size="15" />
                    <span>
                      إجمالي المستحق للصرف
                      <small v-if="payDays" class="calc-rate"
                        >عن {{ formatNumber(payDays) }} يوم</small
                      >
                    </span>
                  </span>
                  <span class="calc-total">{{
                    formatCurrency(calculateTotalAmount())
                  }}</span>
                </div>
              </div>

              <!-- حقول التأكيد: الرصيد يُعاد حسابه حتى التاريخ المختار -->
              <SettlementDatePicker
                v-model="confirmForm.settlementDate"
                label="تاريخ التسوية (الرصيد حتى هذا اليوم)"
                :contract-end-date="selectedEmployee?.contractEndDate ?? null"
                :disabled="store.calculating"
              />
              <div class="grid-2">
                <div class="form-group">
                  <label>ملاحظات</label>
                  <input
                    v-model="confirmForm.notes"
                    type="text"
                    class="form-input"
                    placeholder="سبب إنهاء الخدمة أو أي ملاحظة..."
                  />
                </div>
              </div>

              <PayoutFields
                v-model:method="confirmForm.payoutMethod"
                v-model:payment-method="confirmForm.payoutPaymentMethod"
              />
              <div
                v-if="confirmForm.payoutMethod === 'direct'"
                class="form-group"
              >
                <label>تاريخ الصرف المباشر</label>
                <StbDateInput
                  v-model="confirmForm.payoutDate"
                  type="date"
                  class="form-input"
                />
              </div>

              <!-- تحذير لا رجعة -->
              <div class="warning-banner">
                <AlertTriangle :size="16" />
                <p>
                  بعد التأكيد سيتم <strong>خصم الرصيد المحدد</strong>
                  ولا يمكن التراجع عن هذا الإجراء.
                </p>
              </div>

              <div class="modal__footer">
                <button
                  class="btn btn--ghost"
                  @click="
                    showPreviewModal = false;
                    showCalculatorModal = true;
                  "
                >
                  <ChevronRight :size="16" />
                  رجوع
                </button>
                <button
                  v-can="'create_settlements'"
                  class="btn btn--primary"
                  :disabled="!isFormValid || confirming"
                  @click="handleConfirm"
                >
                  <span v-if="confirming" class="spinner spinner--sm" />
                  <span v-else>
                    <Check :size="16" />
                    تأكيد وأرشفة التسوية
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <SettlementStatementDrawer
      v-model="statementOpen"
      :settlement-id="statementId"
      :employee-id="preview?.employeeId"
      :date="preview?.settlementDate"
    />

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
import { PAYOUT_METHOD_LABEL } from "@/utils/requests";
import { useConfirmAction } from "@/composables/useConfirmAction";
import { useListView } from "@/composables/useListView";
import SettlementStatementDrawer from "@/components/settlements/SettlementStatementDrawer.vue";
import EmployeePicker from "@/components/hr/EmployeePicker.vue";
import type { Settlement, SettlementPayPeriod } from "@/types";
import { ref, reactive, computed, onMounted, watch } from "vue";
import { useSettlementsStore } from "@/stores/settlements";
import { useEmployeesStore } from "@/stores/employees";
import { useToast } from "@/composables/useToast";
import PayoutFields from "@/components/global/PayoutFields.vue";
import LeaveYearsTable from "@/components/leaves/LeaveYearsTable.vue";
import SettlementDatePicker from "@/components/hr/SettlementDatePicker.vue";
import { companyToday } from "@/utils/timezone";
import type { PayoutMethod, PayoutPaymentMethod } from "@/types/hr";
import {
  SettlementType,
  type SettlementPreview,
} from "@/types";

// ✅ استيراد الأيقونات الجديدة
import {
  Banknote,
  Calculator,
  Wallet,
  CalendarOff,
  CalendarDays,
  FileCheck,
  Search,
  X,
  Info,
  AlertTriangle,
  Check,
  ChevronRight,
  ScrollText,
} from "lucide-vue-next";

definePageMeta({ middleware: "auth" });


const store = useSettlementsStore();
const employeesStore = useEmployeesStore();
const toast = useToast();
const ask = useConfirmAction();

const list = useListView(() => store.settlements, {
  search: (row) => employeeSearch(row.employee, [row.notes]),
  filters: {
    paid: (row, value) => isPaidOut(row) === (value === "yes"),
    method: (row, value) => (row.payoutMethod ?? "payroll") === value,
    month: (row, value) => monthKey(row.settlementDate) === value,
  },
});
const { can, P } = useAccess();
const months = computed(() =>
  monthOptions(store.settlements.map((row) => row.settlementDate)),
);
const paidBadge = (row: Settlement) =>
  isPaidOut(row)
    ? { label: "صُرفت", badge: "badge--system" }
    : { label: "لم تُصرف", badge: "badge--pending" };

const handleDisburse = (settlement: Settlement) =>
  ask.request({
    title: "صرف التسوية",
    message: `تُصرف ${formatCurrency(settlement.totalAmount)} الآن للموظف ${employeeName(settlement.employee)} خارج المسير.`,
    confirmText: "صرف الآن",
    tone: "payout",
    fields: { payment: "تُدفع من" },
    paymentMethod: settlement.payoutPaymentMethod,
    action: ({ paymentMethod }) => store.disburse(settlement.id, paymentMethod),
    success: "صُرفت التسوية",
    failure: "تعذر الصرف",
  });

/** كشف تسوية مؤكدة، أو كشف مبدئي للموظف المفتوح في المعاينة (بلا معرّف) */
const statementOpen = ref(false);
const statementId = ref<string | null>(null);
const openStatement = (id: string | null = null) => {
  statementId.value = id;
  statementOpen.value = true;
};

// ─── UI State ────────────────────────────────────────────────────────────────
const showCalculatorModal = ref(false);
const showPreviewModal = ref(false);
const selectedEmployeeId = ref("");
const preview = ref<SettlementPreview | null>(null);
const confirming = ref(false);

const confirmForm = reactive({
  settlementDate: companyToday(),
  notes: "",
  settlementType: SettlementType.FULL,
  daysToSettle: undefined as number | undefined,
  payoutMethod: "payroll" as PayoutMethod,
  payoutPaymentMethod: "cash" as PayoutPaymentMethod,
  payoutDate: "",
});

/** قادماً من إشعار: الصف المقصود يُبرز */
const focusedId = ref<string | null>(null);
useOpenFromRoute((id) => {
  focusedId.value = id;
});
// الصف المقصود قد يكون في صفحة أخرى من القائمة
watch([focusedId, () => store.settlements.length], () => {
  const index = list.filtered.findIndex((row) => row.id === focusedId.value);
  if (index >= 0) list.page = Math.floor(index / list.pageSize) + 1;
});

// ─── Computed ───────────────────────────────────────────────────────────────
const stats = computed<MoneyStat[]>(() => {
  const rows = list.filtered;
  return [
    { label: "العدد", value: list.total, icon: FileCheck },
    {
      label: "الإجمالي",
      value: formatCurrency(sumMoney(rows, (row) => row.totalAmount)),
      icon: Wallet,
    },
    {
      label: "لم تُصرف بعد",
      value: formatCurrency(
        sumMoney(
          rows.filter((row) => !isPaidOut(row)),
          (row) => row.totalAmount,
        ),
      ),
      icon: Banknote,
    },
    {
      label: "أيام الإجازة",
      value: formatNumber(
        rows.reduce((sum, row) => sum + Number(row.unusedLeaveDays), 0),
      ),
      icon: CalendarOff,
    },
  ];
});
const activeEmployees = computed(() =>
  employeesStore.options
    .filter((e) => e.status === "active" || e.status === "terminated")
    .map((e) => ({ ...e })),
);

const selectedEmployee = computed(() =>
  employeesStore.options.find((e) => e.id === selectedEmployeeId.value),
);

const isFull = computed(
  () => confirmForm.settlementType === SettlementType.FULL,
);

/** الأيام التي ستُدفع حسب النوع */
const payDays = computed(() =>
  isFull.value
    ? (preview.value?.full.days ?? 0)
    : Number(confirmForm.daysToSettle || 0),
);
const hasHeldDays = computed(() => (preview.value?.heldDays ?? 0) >= 0.1);

const isFormValid = computed(() => {
  if (!confirmForm.settlementDate) return false;
  if (confirmForm.settlementType === SettlementType.PARTIAL) {
    return !!confirmForm.daysToSettle && confirmForm.daysToSettle > 0;
  }
  return true;
});

// ─── Actions ─────────────────────────────────────────────────────────────────
const openCalculatorModal = () => {
  selectedEmployeeId.value = "";
  preview.value = null;
  showCalculatorModal.value = true;
};

const closeAll = () => {
  showCalculatorModal.value = false;
  showPreviewModal.value = false;
  preview.value = null;
  selectedEmployeeId.value = "";
  confirmForm.settlementType = SettlementType.FULL;
  confirmForm.daysToSettle = undefined;
  confirmForm.payoutMethod = "payroll";
  confirmForm.payoutPaymentMethod = "cash";
  confirmForm.payoutDate = "";
};

const runCalculation = async () => {
  if (!selectedEmployeeId.value) return;
  try {
    preview.value = await store.calculate(selectedEmployeeId.value);
    confirmForm.settlementDate = preview.value.settlementDate;
    confirmForm.notes = "";
    confirmForm.settlementType = SettlementType.FULL;
    confirmForm.daysToSettle = undefined;
    showCalculatorModal.value = false;
    showPreviewModal.value = true;
  } catch (e) {
    toast.error(getErrorMessage(e, "فشل في احتساب المستحقات"));
  }
};

/** تاريخ آخر (نهاية العقد مثلاً): الرصيد والمبلغ حتى ذلك اليوم */
watch(
  () => confirmForm.settlementDate,
  async (day) => {
    if (!preview.value || !day || day === preview.value.settlementDate) return;
    try {
      preview.value = await store.calculate(preview.value.employeeId, day);
      const max = preview.value.availableDays;
      if ((confirmForm.daysToSettle ?? 0) > max) confirmForm.daysToSettle = max;
    } catch (e) {
      toast.error(getErrorMessage(e, "تعذر الحساب حتى هذا التاريخ"));
    }
  },
);

/**
 * الأيام المصروفة فترةً فترة بنفس قاعدة السيرفر: الكاملة كما حسبها، والجزئية من
 * أقدم الرصيد (كل يوم براتب وقت استحقاقه)، وما زاد عن الرصيد بآخر راتب. المبالغ
 * مقرّبة ومجموعها هو الإجمالي.
 */
const pricedPeriods = computed<SettlementPayPeriod[]>(() => {
  const periods = preview.value?.payPeriods ?? [];
  if (isFull.value) return periods;
  let left = payDays.value;
  const taken: { period: SettlementPayPeriod; days: number }[] = [];
  for (const period of periods) {
    if (left <= 0) break;
    const days = Math.min(left, period.days);
    if (days > 0) taken.push({ period, days });
    left -= days;
  }
  // ما زاد عن الرصيد كله (رصيد مستهلك بالكامل) يُضاف لأحدث فترة
  const newest = taken[taken.length - 1];
  if (left > 1e-9 && newest) newest.days += left;
  const raw = taken.map(
    ({ period, days }) => (days * period.monthlySalary) / 30,
  );
  const total = roundMoney(raw.reduce((sum, amount) => sum + amount, 0));
  const amounts = raw.map((amount) => roundMoney(amount));
  if (amounts.length) {
    const others = amounts
      .slice(0, -1)
      .reduce((sum, amount) => sum + amount, 0);
    amounts[amounts.length - 1] = roundMoney(total - others);
  }
  return taken.map(({ period, days }, i) => ({
    ...period,
    days: Math.round(days * 1000) / 1000,
    amount: amounts[i]!,
  }));
});

const calculateTotalAmount = () => {
  if (!preview.value) return 0;
  if (isFull.value) return preview.value.totalAmountIfFull;
  return roundMoney(
    pricedPeriods.value.reduce((sum, period) => sum + period.amount, 0),
  );
};

const handleConfirm = async () => {
  if (!preview.value || !confirmForm.settlementDate) return;
  if (confirmForm.settlementType === SettlementType.PARTIAL) {
    if (!confirmForm.daysToSettle || confirmForm.daysToSettle <= 0) {
      toast.error("يرجى إدخال عدد أيام صحيح للتسوية الجزئية");
      return;
    }
    if (confirmForm.daysToSettle > preview.value.availableDays) {
      toast.error("عدد الأيام يتجاوز الرصيد المتاح");
      return;
    }
  }
  confirming.value = true;
  try {
    await store.confirm({
      employeeId: preview.value.employeeId,
      settlementDate: confirmForm.settlementDate,
      settlementType: confirmForm.settlementType,
      daysToSettle:
        confirmForm.settlementType === SettlementType.PARTIAL
          ? confirmForm.daysToSettle
          : undefined,
      notes: confirmForm.notes || undefined,
      payoutMethod: confirmForm.payoutMethod,
      ...(confirmForm.payoutMethod === "direct"
        ? {
            payoutPaymentMethod: confirmForm.payoutPaymentMethod,
            payoutDate: confirmForm.payoutDate || undefined,
          }
        : {}),
    });
    toast.success(
      `تمت أرشفة تسوية "${selectedEmployee.value?.fullName}" بنجاح`,
    );
    closeAll();
  } catch (e) {
    toast.error(getErrorMessage(e, "فشل في تأكيد التسوية"));
  } finally {
    confirming.value = false;
  }
};

// ── Helpers ─────────────────────────────────────────────────────────────────

// ─── Init ────────────────────────────────────────────────────────────────────
onMounted(() => {
  store.fetchAll();
  // دائماً: نهاية العقد تتغير بالتجديد، وخيار "نهاية العقد" يقرؤها
  employeesStore.fetchOptions();
});
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

// ✅ تنسيقات حالة الصرف
.spinner--xs {
  width: 12px;
  height: 12px;
}
.text-xs {
  font-size: $font-size-xs;
}

.modal-md {
  max-width: 520px;
}
.modal-preview {
  max-width: 600px;
}
.modal-icon {
  color: $stb-accent;
  margin-left: $space-2;
}
.modal__header {
  margin-bottom: 0;
}
.modal-form {
  display: flex;
  flex-direction: column;
  gap: $space-5;
}
.form-group {
  display: flex;
  flex-direction: column;
  gap: $space-2;
  label {
    font-size: $font-size-sm;
    font-weight: 600;
    color: $stb-text-secondary;
  }
}
.grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: $space-4;
  @include respond-to("md") {
    grid-template-columns: 1fr;
  }
}
.full-width {
  grid-column: span 2;
  @include respond-to("md") {
    grid-column: span 1;
  }
}
.info-banner {
  @include flex(row, flex-start, flex-start, $space-3);
  padding: $space-3 $space-4;
  background: rgba($stb-info, 0.07);
  border: 1px solid rgba($stb-info, 0.2);
  border-radius: $radius-md;
  color: $stb-info;
  font-size: $font-size-xs;
  line-height: 1.7;
  svg {
    flex-shrink: 0;
    margin-top: 2px;
  }
  p {
    color: $stb-text-secondary;
  }
  strong {
    color: $stb-text-primary;
  }
}
.warning-banner {
  @include flex(row, flex-start, flex-start, $space-3);
  padding: $space-3 $space-4;
  background: rgba($stb-danger, 0.07);
  border: 1px solid rgba($stb-danger, 0.25);
  border-radius: $radius-md;
  color: $stb-danger;
  font-size: $font-size-xs;
  line-height: 1.7;
  svg {
    flex-shrink: 0;
    margin-top: 2px;
  }
  p {
    color: $stb-text-secondary;
  }
  strong {
    color: $stb-danger;
  }
}
.employee-preview-card {
  @include flex(row, center, flex-start, $space-4);
  padding: $space-4;
  background: rgba($stb-primary, 0.08);
  border: 1px solid rgba($stb-primary-light, 0.2);
  border-radius: $radius-lg;
}
.ep-avatar {
  width: 48px;
  height: 48px;
  border-radius: $radius-lg;
  background: $gradient-primary;
  @include flex(row, center, center);
  font-size: $font-size-xl;
  font-weight: 600;
  color: #fff;
  flex-shrink: 0;
  box-shadow: $shadow-glow;
}
.ep-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.ep-name {
  font-size: $font-size-base;
  font-weight: 600;
  color: $stb-text-primary;
}
.ep-meta {
  font-size: $font-size-xs;
  color: $stb-text-muted;
}
.ep-year {
  @include flex(row, center, center, $space-1);
  padding: $space-1 $space-3;
  background: rgba($stb-accent, 0.1);
  border: 1px solid rgba($stb-accent, 0.2);
  border-radius: $radius-full;
  font-size: $font-size-xs;
  font-weight: 600;
  color: $stb-accent;
  flex-shrink: 0;
}
.calc-breakdown {
  background: $stb-surface;
  border: 1px solid $stb-border;
  border-radius: $radius-lg;
  overflow: hidden;
}
.calc-row {
  @include flex(row, center, space-between, $space-3);
  padding: $space-3 $space-5;
  border-bottom: 1px solid rgba($stb-border, 0.6);
  &:last-child {
    border-bottom: none;
  }
  &--total {
    background: rgba($stb-success, 0.05);
    border-top: 1px solid rgba($stb-success, 0.2) !important;
    padding: $space-4 $space-5;
  }
}
.calc-breakdown > .form-group {
  padding: $space-4 $space-5 $space-2;
}
.calc-years {
  padding: $space-2 $space-5 $space-3;
}
.calc-rate {
  display: block;
  margin-top: 2px;
  color: $stb-text-muted;
  font-size: $font-size-xs;
}
.link-btn {
  padding: 0;
  border: none;
  background: none;
  color: $stb-accent;
  font: inherit;
  cursor: pointer;
  text-decoration: underline;
}
.calc-how {
  margin: 0;
  padding: $space-2 $space-5 0;
  color: $stb-text-muted;
  font-size: $font-size-xs;
  line-height: 1.8;

  &:has(+ .calc-row--total) {
    padding-bottom: $space-3;
  }

  &--ended {
    color: $stb-warning;
  }
}
.calc-periods {
  @include flex(column, stretch, flex-start, $space-2);
  padding: $space-3 $space-5;

  &__title {
    color: $stb-text-muted;
    font-size: $font-size-xs;
    font-weight: 600;
  }

  &__row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto;
    gap: $space-3;
    align-items: baseline;
    font-size: $font-size-sm;
    font-variant-numeric: tabular-nums;

    > span:first-child {
      @include flex(column, flex-start, flex-start, 2px);
    }

    small {
      color: $stb-text-muted;
      font-size: $font-size-xs;
    }
  }

  &__days {
    color: $stb-text-secondary;
  }

  &__amount {
    min-width: 7em;
    font-weight: 600;
    text-align: end;
  }
}
.calc-label {
  @include flex(row, center, flex-start, $space-2);
  font-size: $font-size-sm;
  color: $stb-text-secondary;
  font-weight: 500;
}
.calc-value {
  font-size: $font-size-sm;
  font-weight: 600;
  color: $stb-text-primary;
}
.calc-total {
  font-size: $font-size-xl;
  font-weight: 600;
  color: $stb-success;
}
.text-accent {
  color: $stb-accent !important;
}
.radio-group {
  display: flex;
  gap: $space-4;
  margin-top: $space-2;
}
.radio-label {
  display: flex;
  align-items: center;
  gap: $space-2;
  cursor: pointer;
  font-size: $font-size-sm;
  color: $stb-text-primary;
}
.text-muted {
  font-size: $font-size-xs;
  color: $stb-text-muted;
  margin-top: $space-1;
  display: block;
}

.calc-statement {
  margin-top: $space-3;
}
</style>
