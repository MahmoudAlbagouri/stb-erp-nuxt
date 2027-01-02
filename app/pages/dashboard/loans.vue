<template>
  <HrMoneyPage
    title="القروض"
    subtitle="القروض طويلة الأجل وأقساطها وما سُدد منها"
    view-key="loans"
    :icon="Landmark"
    unit="قرض"
    :rows="store.loans"
    :list="list"
    :loading="store.loading"
    :stats="stats"
    empty-title="لا قروض مسجلة"
    empty-text="سجّل قرض لموظف، أو اطلبه لنفسك"
    :own-only="!seesAll"
    :can-export="seesAll"
    :export-all="store.exportData"
  >
    <template #actions>
      <button
        v-can="'request_loan_self'"
        type="button"
        :class="['btn', canCreate ? 'btn--outline' : 'btn--primary']"
        @click="openForm(false)"
      >
        <Plus :size="16" /> طلب قرض لنفسي
      </button>
      <button
        v-if="canCreate"
        type="button"
        class="btn btn--primary"
        @click="openForm(true)"
      >
        <Plus :size="16" /> تسجيل قرض
      </button>
    </template>

    <template #filters>
      <select v-model="list.filters.status" class="form-select" aria-label="كل الحالات">
        <option value="">كل الحالات</option>
        <option v-for="(state, key) in REQUEST_STATE" :key="key" :value="key">
          {{ state.label }}
        </option>
      </select>
      <select v-model="list.filters.payout" class="form-select" aria-label="التسليم: الكل">
        <option value="">التسليم: الكل</option>
        <option value="no">لم يُسلَّم المبلغ</option>
        <option value="yes">سُلّم المبلغ</option>
      </select>
      <select v-model="list.filters.method" class="form-select" aria-label="كل طرق السداد">
        <option value="">كل طرق السداد</option>
        <option value="payroll">من المسير</option>
        <option value="direct">تحصيل مباشر</option>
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
      <th>الأقساط المسددة</th>
      <th>طريقة السداد</th>
      <th>السبب</th>
      <th>الحالة</th>
    </template>
    <template #cells="{ row }">
        <td class="nowrap">
          <strong>{{ formatCurrency(row.totalAmount) }}</strong>
          <small class="cell-sub">القسط {{ formatCurrency(row.monthlyInstallment) }}</small>
        </td>
        <td class="nowrap">
          <HrProgress
            :paid="row.paidInstallments ?? 0"
            :total="row.installmentsCount"
          />
          <small v-if="paidOf(row)" class="cell-sub"
            >سُدد {{ formatCurrency(paidOf(row)) }}</small
          >
          <small v-if="leftOf(row)" class="cell-sub"
            >باقٍ {{ formatCurrency(leftOf(row)) }}</small
          >
        </td>
        <td class="nowrap">
          {{ REPAYMENT_METHOD_LABEL[row.repaymentMethod ?? "payroll"] }}
          <small class="cell-sub">من {{ formatDate(row.startDate) }}</small>
        </td>
        <td :title="row.reason ?? undefined">
          {{ shortText(row.reason) }}
          <small class="cell-sub nowrap">طُلب {{ formatDate(row.createdAt) }}</small>
        </td>
        <td>
          <span :class="['badge', REQUEST_STATE[stateOf(row)].badge]">{{
            REQUEST_STATE[stateOf(row)].label
          }}</span>
          <small v-if="moneyNote(row)" class="cell-sub">{{ moneyNote(row) }}</small>
          <small v-if="deferralText(row, currentMonth)" class="cell-sub">{{
            deferralText(row, currentMonth)
          }}</small>
          <span
            v-if="row.exceedsEos"
            class="badge badge--pending"
            title="تجاوز سقف نهاية الخدمة باستثناء"
            >فوق السقف</span
          >
        </td>
    </template>

    <template #row-actions="{ row }">
      <HrRowActions
        :id="row.id"
        entity="loan"
        :name="row.employee?.fullName"
        view
        :decide="canApprove && row.status === 'pending'"
        :cancel="
          canApprove && row.status === 'approved' && !paidOf(row)
            ? 'إلغاء القرض'
            : undefined
        "
        :can-export="hasFeature(F.REPORTS_EXPORT)"
        :export-one="store.exportSingle"
        @approve="approve(row)"
        @reject="reject(row)"
        @cancel="cancel(row)"
        @view="requests.open('loan', row.id)"
      >
        <button
          v-if="canApprove && row.status === 'approved' && !row.isDisbursed"
          type="button"
          class="btn btn--primary btn--sm"
          @click="handOver(row)"
        >
          <Banknote :size="14" /> تسليم المبلغ
        </button>
        <button
          v-if="isGranted(stateOf(row))"
          type="button"
          class="btn btn--outline btn--sm"
          title="السداد: طريقته وما حُصّل مباشرة"
          @click="repaying = row"
        >
          <HandCoins :size="14" /> السداد
        </button>
        <button
          v-if="canDefer(row)"
          type="button"
          class="btn btn--ghost btn--sm"
          title="تأجيل قسط شهر"
          aria-label="تأجيل قسط شهر"
          @click="deferring = row"
        >
          <CalendarClock :size="14" />
        </button>
      </HrRowActions>
    </template>

    <template #dialogs>
      <HrFormModal
        v-model="showForm"
        :title="forEmployee ? 'تسجيل قرض لموظف' : 'طلب قرض'"
        :submit-text="forEmployee ? 'تسجيل القرض' : 'إرسال الطلب'"
        :submitting="submitting"
        :disabled="overEos && !can(P.LOAN_EXCEED_EOS)"
        @submit="submit"
      >
        <div v-if="forEmployee" class="form-group">
          <label>الموظف *</label>
          <EmployeePicker v-model="form.employeeId" required />
        </div>
        <div class="grid-2">
          <div class="form-group">
            <label>مبلغ القرض *</label>
            <StbNumberInput
              v-model.number="form.totalAmount"
              class="form-input"
              placeholder="0.00"
              required
              :min="limits?.minAmount || 1"
              :step="moneyStep()"
            />
            <small v-if="limits?.minAmount" class="muted">
              أقل قرض {{ formatCurrency(limits.minAmount) }}
            </small>
          </div>
          <div class="form-group">
            <label>مدة السداد (شهور) *</label>
            <StbNumberInput
              v-model.number="form.installmentsCount"
              class="form-input"
              placeholder="مثال: 12"
              required
              :min="limits?.minInstallments ?? 1"
              max="60"
            />
          </div>
        </div>

        <!-- السقف: نهاية الخدمة المستحقة، وما يتسع له الراتب شهرياً -->
        <dl v-if="limits && (limits.enforced || !direct)" class="loan-limits">
          <template v-if="limits.enforced">
            <div>
              <dt>نهاية الخدمة المستحقة</dt>
              <dd>{{ formatCurrency(limits.eosAccrued) }}</dd>
            </div>
            <div>
              <dt>المتاح للاقتراض</dt>
              <dd>{{ formatCurrency(limits.available) }}</dd>
            </div>
          </template>
          <div v-if="!direct">
            <dt>المتاح للخصم شهرياً ({{ limits.debtPercent }}%)</dt>
            <dd>{{ formatCurrency(limits.monthlyRoom) }}</dd>
          </div>
        </dl>
        <p v-if="limits && !limits.eosApplies" class="muted">
          قانون {{ law?.countryName ?? "الدولة" }} لا يُراكم له مكافأة نهاية خدمة
          على المنشأة: لا سقف يُقاس عليها.
        </p>
        <HrNote v-if="monthly > 0">
          {{ direct ? "يدفع الموظف" : "يُخصم" }}
          <strong>{{ formatCurrency(monthly) }}</strong> شهرياً لمدة
          {{ form.installmentsCount }} شهر<template v-if="overMonthly"
            >. القسط أعلى من المتاح للخصم شهرياً،
            {{
              limits?.debtExcess === "deduct"
                ? "ويُخصم كاملاً من راتبه"
                : "فيُرحَّل ما زاد لشهور تالية"
            }}<template
              v-if="fitting"
              >؛ يناسب راتبه {{ fitting }} قسطاً</template
            ></template
          >.
        </HrNote>
        <HrNote v-if="overEos">
          يتجاوز مكافأة نهاية الخدمة المستحقة{{
            can(P.LOAN_EXCEED_EOS)
              ? "، ويُسجَّل باستثناء لأنك تملك صلاحية التجاوز"
              : "، ويحتاج من يملك صلاحية التجاوز"
          }}.
        </HrNote>

        <div class="form-group">
          <label>{{ direct ? "تاريخ أول قسط" : "بداية الخصم" }} *</label>
          <StbDateInput
            v-model="form.startDate"
            type="date"
            class="form-input"
            required
          />
          <small class="muted">{{
            direct
              ? "يدفع الموظف أول قسط في هذا التاريخ، وتسجّله حين تستلمه"
              : "يُخصم أول قسط من راتب هذا الشهر، بعد تسليم المبلغ"
          }}</small>
        </div>
        <PayoutFields
          v-if="forEmployee"
          v-model:method="form.repaymentMethod"
          payment-method="cash"
          collect
          manual
        />
        <div class="form-group">
          <label>السبب</label>
          <textarea
            v-model="form.reason"
            rows="2"
            class="form-input"
            placeholder="اكتب السبب هنا..."
          />
        </div>
      </HrFormModal>

      <DebtRepaymentModal
        :debt="repayable"
        :can-manage="canApprove"
        @close="repaying = null"
        @changed="refreshRepaying"
      />
      <HrDeferModal
        :source="deferrable"
        @close="deferring = null"
        @changed="store.fetchAll()"
      />
      <HrActionDialog :ask="ask" />
    </template>
  </HrMoneyPage>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from "vue";
import { CalendarClock, Banknote, Hourglass, Plus, Wallet, HandCoins, Landmark } from "lucide-vue-next";
import HrMoneyPage, { type MoneyStat } from "@/components/hr/money/HrMoneyPage.vue";
import HrRowActions from "@/components/hr/money/HrRowActions.vue";
import HrActionDialog from "@/components/hr/money/HrActionDialog.vue";
import HrFormModal from "@/components/hr/money/HrFormModal.vue";
import HrNote from "@/components/hr/money/HrNote.vue";
import EmployeePicker from "@/components/hr/EmployeePicker.vue";
import PayoutFields from "@/components/global/PayoutFields.vue";
import { useAccess } from "@/composables/useAccess";
import { decisionOf, useConfirmAction } from "@/composables/useConfirmAction";
import { useListView } from "@/composables/useListView";
import { useToast } from "@/composables/useToast";
import { useRequestsStore } from "@/stores/requests";
import {
  deferralText,
  isGranted,
  monthKey,
  monthOptions,
  REQUEST_STATE,
  requestStateOf,
  shortText,
  sumMoney,
} from "@/utils/hr-money";
import HrProgress from "@/components/hr/money/HrProgress.vue";
import HrDeferModal from "@/components/hr/money/HrDeferModal.vue";
import DebtRepaymentModal from "@/components/hr/DebtRepaymentModal.vue";
import { useLoansStore } from "@/stores/loans";
import { REPAYMENT_METHOD_LABEL } from "@/utils/requests";
import type { Loan } from "@/types";
import type { DeferrableSource, LoanLimits, PayoutMethod, RepayableDebt } from "@/types/hr";

definePageMeta({ middleware: "auth" });

const store = useLoansStore();
const requests = useRequestsStore();
const toast = useToast();
const ask = useConfirmAction();
const { can, hasFeature, P, F } = useAccess();
/** من يطلب لنفسه فقط لا يرى قائمة الشركة (السيرفر يرفضها) */
const seesAll = computed(() => can(P.LOAN_VIEW));
const canApprove = computed(() => can(P.LOAN_APPROVE));
const canCreate = computed(() => can(P.LOAN_CREATE_ADMIN));

const currentMonth = companyToday().slice(0, 7);
const stateOf = (row: Loan) => requestStateOf(row);
const paidOf = (row: Loan) =>
  row.status === "completed" ? Number(row.totalAmount) : Number(row.paidAmount ?? 0);
const leftOf = (row: Loan) =>
  isGranted(stateOf(row))
    ? roundMoney(Math.max(0, Number(row.totalAmount) - paidOf(row)))
    : 0;
/** أين المبلغ الآن، بجانب الحالة */
const moneyNote = (row: Loan) => {
  if (stateOf(row) !== "approved") return "";
  if (row.isDisbursed) {
    return row.disbursedAt
      ? `سُلّم ${formatDate(row.disbursedAt)}`
      : "سُلّم المبلغ";
  }
  return "لم يُسلَّم بعد";
};

const list = useListView(() => store.loans, {
  search: (row) => employeeSearch(row.employee, [row.reason]),
  filters: {
    status: (row, value) => stateOf(row) === value,
    payout: (row, value) =>
      value === "yes"
        ? !!row.isDisbursed
        : stateOf(row) === "approved" && !row.isDisbursed,
    method: (row, value) => (row.repaymentMethod ?? "payroll") === value,
    month: (row, value) => monthKey(row.startDate) === value,
  },
});
const months = computed(() => monthOptions(store.loans.map((r) => r.startDate)));

const stats = computed<MoneyStat[]>(() => {
  const granted = list.filtered.filter((row) => isGranted(stateOf(row)));
  const pending = list.filtered.filter((row) => row.status === "pending");
  return [
    { label: "العدد", value: list.total, icon: Landmark },
    {
      label: "المعتمد",
      value: formatCurrency(sumMoney(granted, (row) => row.totalAmount)),
      icon: Banknote,
    },
    {
      label: "المتبقي على الموظفين",
      value: formatCurrency(sumMoney(granted, leftOf)),
      icon: Wallet,
    },
    ...(pending.length
      ? [
          {
            label: "بانتظار الاعتماد",
            value: pending.length,
            icon: Hourglass,
            filter: () => (list.filters.status = "pending"),
          },
        ]
      : []),
  ];
});

// ─── القرارات ───────────────────────────────────────
const about = (row: Loan) =>
  `${formatCurrency(row.totalAmount)} للموظف ${employeeName(row.employee)}`;

const approve = (row: Loan) =>
  ask.request({
    title: "اعتماد القرض",
    message: `${about(row)}. بعد الاعتماد سجّل تسليم المبلغ ليبدأ السداد.`,
    confirmText: "اعتماد",
    tone: "primary",
    action: () => store.updateStatus(row.id, "approved"),
    success: "اعتُمد القرض",
  });

const reject = (row: Loan) =>
  ask.request({
    title: "رفض القرض",
    message: `${about(row)}.`,
    confirmText: "رفض",
    fields: { reason: "سبب الرفض" },
    action: (values) =>
      store.updateStatus(row.id, "rejected", decisionOf(values)),
    success: "رُفض القرض",
  });

const handOver = (row: Loan) =>
  ask.request({
    title: "تسليم المبلغ",
    message: `${about(row)}: يستلمه الآن، ويُخصم السداد في موعده.`,
    confirmText: "تسليم",
    tone: "payout",
    fields: { payment: "سُلّم من" },
    action: ({ paymentMethod }) => store.disburse(row.id, paymentMethod),
    success: "سُجّل تسليم المبلغ",
    failure: "تعذر تسجيل التسليم",
  });

const cancel = (row: Loan) =>
  ask.request({
    title: "إلغاء القرض",
    message: row.isDisbursed
      ? `${about(row)}: أعاد الموظف المبلغ كاملاً، ولا يُخصم منه شيء.`
      : `${about(row)}: لم يُسلَّم المبلغ، ولن يُخصم منه شيء.`,
    confirmText: "إلغاء القرض",
    fields: {
      reason: "سبب الإلغاء",
      ...(row.isDisbursed && { payment: "أعاده الموظف إلى" }),
    },
    paymentMethod: row.payoutPaymentMethod,
    action: (values) =>
      store.cancel(row.id, {
        ...decisionOf(values),
        ...(row.isDisbursed && { refundMethod: values.paymentMethod }),
      }),
    success: "أُلغي القرض",
  });

// ─── السداد ─────────────────────────────────────────
const repaying = ref<Loan | null>(null);
const repayable = computed<RepayableDebt | null>(() => {
  const row = repaying.value;
  if (!row) return null;
  const left = leftOf(row);
  return {
    kind: "loan",
    id: row.id,
    employee: employeeName(row.employee),
    status: row.status,
    total: Number(row.totalAmount),
    paid: paidOf(row),
    left,
    suggested: Math.min(Number(row.monthlyInstallment), left),
    method: row.repaymentMethod ?? "payroll",
    handedOver: !!row.isDisbursed,
  };
});
const refreshRepaying = async () => {
  await store.fetchAll();
  repaying.value =
    store.loans.find((row) => row.id === repaying.value?.id) ?? null;
};

// ─── تأجيل قسط ──────────────────────────────────────
const deferring = ref<Loan | null>(null);
const canDefer = (row: Loan) =>
  can(P.INSTALLMENT_DEFER) &&
  stateOf(row) === "approved" &&
  leftOf(row) > 0 &&
  (row.repaymentMethod ?? "payroll") === "payroll";
const deferrable = computed<DeferrableSource | null>(() => {
  const row = deferring.value;
  if (!row) return null;
  return {
    kind: "loan",
    id: row.id,
    employee: employeeName(row.employee),
    installment: Math.min(Number(row.monthlyInstallment), leftOf(row)),
    firstMonth: row.startDate,
  };
});

// ─── التسجيل ────────────────────────────────────────
const showForm = ref(false);
const submitting = ref(false);
/** تسجيله لموظف (إدارة)، أو طلب لنفسي */
const forEmployee = ref(false);
const EMPTY = {
  totalAmount: 0,
  installmentsCount: 2,
  startDate: "",
  reason: "",
  employeeId: "",
  repaymentMethod: "payroll" as PayoutMethod,
};
const form = reactive({ ...EMPTY });
/** يدفعه الموظف بنفسه: لا يُخصم من راتبه */
const direct = computed(
  () => forEmployee.value && form.repaymentMethod === "direct",
);
const openForm = (admin: boolean) => {
  forEmployee.value = admin;
  Object.assign(form, EMPTY, { startDate: nextMonthStart() });
  showForm.value = true;
};

// السقف للعرض: السيرفر يتحقق منه عند الحفظ
const { law } = useLabor();
const api = useApi();
const limits = ref<LoanLimits | null>(null);
watch(
  () => [showForm.value, forEmployee.value, form.employeeId] as const,
  async ([open, admin, employeeId]) => {
    limits.value = null;
    if (!open || (admin && !employeeId)) return;
    try {
      const url = admin ? `/loans/limits/${employeeId}` : "/loans/my-limits";
      const loaded = (await api.get<LoanLimits>(url)).data;
      if (form.employeeId === employeeId) limits.value = loaded;
    } catch {
      // بلا سقف معروض
    }
  },
);
const monthly = computed(() =>
  form.totalAmount && form.installmentsCount
    ? roundMoney(form.totalAmount / form.installmentsCount)
    : 0,
);
/** تنبيه لا يمنع: ما زاد عن المتاح يُرحَّل أو يُخصم كما اختارت الشركة */
const overMonthly = computed(
  () =>
    !direct.value && !!limits.value && monthly.value > limits.value.monthlyRoom,
);
const fitting = computed(() =>
  limits.value && limits.value.monthlyRoom > 0
    ? Math.ceil(Number(form.totalAmount) / limits.value.monthlyRoom)
    : 0,
);
const overEos = computed(
  () =>
    !!limits.value?.enforced &&
    Number(form.totalAmount) > limits.value.available,
);

const submit = async () => {
  submitting.value = true;
  try {
    const { employeeId, repaymentMethod, ...payload } = form;
    if (forEmployee.value) {
      await store.createForEmployee(employeeId, {
        ...payload,
        repaymentMethod,
      });
      toast.success("سُجّل القرض");
    } else {
      await store.createMyLoan(payload);
      toast.success("أُرسل الطلب");
    }
    showForm.value = false;
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر الحفظ"));
  } finally {
    submitting.value = false;
  }
};

const load = () => {
  if (seesAll.value) void store.fetchAll();
};
// قرار من درج الطلب: القائمة تتحدث
watch(() => requests.version, load);
onMounted(load);
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;

.muted {
  margin: 0;
  color: $stb-text-muted;
  font-size: $font-size-xs;
}

.loan-limits {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  margin: 0;
  border: 1px solid $stb-border;
  border-radius: $radius-md;

  > div {
    padding: $space-3;

    & + div {
      border-inline-start: 1px solid $stb-border;
    }
  }

  dt {
    color: $stb-text-muted;
    font-size: $font-size-xs;
  }

  dd {
    margin: 2px 0 0;
    font-weight: 500;
    font-variant-numeric: tabular-nums;
  }
}
</style>
