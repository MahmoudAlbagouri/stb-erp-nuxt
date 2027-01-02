<template>
  <HrMoneyPage
    title="الخصومات"
    subtitle="الغرامات والاستقطاعات ودفعاتها الشهرية"
    view-key="deductions"
    :icon="MinusCircle"
    unit="خصم"
    :rows="store.deductions"
    :list="list"
    :loading="store.loading"
    :stats="stats"
    empty-title="لا خصومات مسجلة"
    empty-text="سجّل الغرامات والاستقطاعات لتظهر في الرواتب"
    can-export
    :export-all="store.exportData"
  >
    <template #actions>
      <button
        v-can="'create_deduction'"
        type="button"
        class="btn btn--outline"
        @click="showBulk = true"
      >
        <Users :size="16" /> تسجيل جماعي
      </button>
      <button
        v-can="'create_deduction'"
        type="button"
        class="btn btn--primary"
        @click="openForm()"
      >
        <Plus :size="16" /> تسجيل خصم
      </button>
    </template>

    <template #summary>
      <HrBatchBanner
        v-if="canApprove"
        :batches="batches"
        @approve="approveBatch"
        @reject="rejectBatch"
      />
      <HrTypeTotals v-model="list.filters.type" :totals="typeTotals" />
    </template>

    <template #filters>
      <select v-model="list.filters.type" class="form-select" aria-label="كل الأنواع">
        <option value="">كل الأنواع</option>
        <option v-for="(label, key) in DEDUCTION_TYPE_LABEL" :key="key" :value="key">
          {{ label }}
        </option>
        <option :value="UNCLASSIFIED">غير مصنّف</option>
      </select>
      <select v-model="list.filters.status" class="form-select" aria-label="كل الحالات">
        <option value="">كل الحالات</option>
        <option v-for="(state, key) in REQUEST_STATE" :key="key" :value="key">
          {{ state.label }}
        </option>
      </select>
      <select v-model="list.filters.method" class="form-select" aria-label="كل طرق الخصم">
        <option value="">كل طرق الخصم</option>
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
      <th>الخصم</th>
      <th>المبلغ</th>
      <th>الدفعات المسددة</th>
      <th>طريقة الخصم</th>
      <th>الحالة</th>
    </template>
    <template #cells="{ row }">
        <td :title="row.notes ?? undefined">
          {{ row.name }}
          <small class="cell-sub">{{ typeText(DEDUCTION_TYPE_LABEL, row.type) }}</small>
          <small v-if="row.notes" class="cell-sub">{{ shortText(row.notes) }}</small>
        </td>
        <td class="nowrap">
          <strong>{{ formatCurrency(row.totalAmount) }}</strong>
          <small v-if="row.installmentsCount > 1" class="cell-sub">الدفعة {{ formatCurrency(row.monthlyAmount) }}</small>
        </td>
        <td class="nowrap">
          <HrProgress
            :paid="row.paidInstallments"
            :total="row.installmentsCount"
          />
          <small v-if="leftOf(row)" class="cell-sub"
            >باقٍ {{ formatCurrency(leftOf(row)) }}</small
          >
        </td>
        <td class="nowrap">
          {{ REPAYMENT_METHOD_LABEL[row.payoutMethod ?? "payroll"] }}
          <small class="cell-sub">من {{ formatDate(row.startDate) }}</small>
        </td>
        <td>
          <span :class="['badge', REQUEST_STATE[stateOf(row)].badge]">{{
            REQUEST_STATE[stateOf(row)].label
          }}</span>
          <small v-if="moneyNote(row)" class="cell-sub">{{ moneyNote(row) }}</small>
          <small v-if="deferralText(row, currentMonth)" class="cell-sub">{{
            deferralText(row, currentMonth)
          }}</small>
        </td>
    </template>

    <template #row-actions="{ row }">
      <HrRowActions
        :id="row.id"
        entity="deduction"
        :name="row.employee?.fullName"
        view
        :decide="canApprove && row.status === DeductionStatus.PENDING"
        :edit="canEdit(row)"
        :cancel="
          canApprove && stateOf(row) === 'approved'
            ? 'إيقاف ما بقي من الخصم'
            : undefined
        "
        :remove="can(P.DEDUCTION_DELETE) && removable(row)"
        :can-export="hasFeature(F.REPORTS_EXPORT)"
        :export-one="store.exportSingle"
        @approve="approve(row)"
        @reject="reject(row)"
        @cancel="cancel(row)"
        @view="requests.open('deduction', row.id)"
        @edit="openForm(row)"
        @remove="remove(row)"
      >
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
        :title="editing ? 'تعديل الخصم' : 'تسجيل خصم'"
        :submit-text="editing ? 'حفظ التعديلات' : 'تسجيل الخصم'"
        :submitting="submitting"
        @submit="submit"
      >
        <div class="form-group">
          <label>الموظف *</label>
          <EmployeePicker
            v-model="form.employeeId"
            required
            :employees="employees"
          />
        </div>
        <div class="grid-2">
          <div class="form-group">
            <label>النوع *</label>
            <!-- ما سُجّل قبل الأنواع يُعدَّل بلا نوع -->
            <select
              v-model="form.type"
              class="form-select"
              aria-label="النوع"
              :required="!editing"
            >
              <option value="" :disabled="!editing">
                {{ editing ? "غير مصنّف" : "اختر النوع" }}
              </option>
              <option v-for="(label, key) in DEDUCTION_TYPE_LABEL" :key="key" :value="key">
                {{ label }}
              </option>
            </select>
          </div>
          <div class="form-group">
            <label>اسم الخصم *</label>
            <input
              v-model="form.name"
              type="text"
              class="form-input"
              placeholder="مثال: غرامة تأخير، كسر جهاز..."
              required
            />
          </div>
        </div>
        <div class="grid-2">
          <div class="form-group">
            <label>إجمالي المبلغ ({{ currencyLabel() }}) *</label>
            <StbNumberInput
              v-model.number="form.totalAmount"
              min="0.01"
              :step="moneyStep()"
              class="form-input"
              required
            />
          </div>
          <div class="form-group">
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
        <div class="form-group">
          <label>يبدأ الخصم من *</label>
          <StbDateInput
            v-model="form.startDate"
            type="date"
            class="form-input"
            required
          />
        </div>
        <PayoutFields
          v-model:method="form.payoutMethod"
          v-model:payment-method="form.payoutPaymentMethod"
          collect
        />
        <HrNote v-if="monthly > 0 && form.payoutMethod === 'payroll'">
          يُخصم <strong>{{ formatCurrency(monthly) }}</strong> شهرياً لمدة
          {{ form.installmentsCount }} شهر.
        </HrNote>
        <HrNote v-if="overPenalty && limits?.penalty">
          للعلم: جزاءات الموظف في هذا الشهر
          {{ formatCurrency(monthTotal) }}، وحد الجزاءات
          {{ formatCurrency(limits.penalty.amount) }}
          ({{ limits.penalty.text }} — {{ limits.penalty.law }}).
        </HrNote>
        <div class="form-group">
          <label>ملاحظات</label>
          <textarea
            v-model="form.notes"
            rows="2"
            class="form-input"
            placeholder="تفاصيل إضافية..."
          />
        </div>
        <label v-if="!editing && canApprove" class="approve-now">
          <input v-model="approveNow" type="checkbox" />
          <span>
            <strong>اعتماده الآن</strong>
            <small>بدونه يبقى بانتظار الاعتماد</small>
          </span>
        </label>
      </HrFormModal>
      <HrDeferModal
        :source="deferrable"
        @close="deferring = null"
        @changed="store.fetchAll()"
      />
      <HrBulkModal
        v-model="showBulk"
        kind="deduction"
        :can-approve="canApprove"
        @saved="store.fetchAll()"
      />
      <HrActionDialog :ask="ask" />
    </template>
  </HrMoneyPage>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from "vue";
import {
  Banknote,
  CalendarClock,
  Hourglass,
  MinusCircle,
  Plus,
  Users,
  Wallet,
} from "lucide-vue-next";
import HrMoneyPage, { type MoneyStat } from "@/components/hr/money/HrMoneyPage.vue";
import HrRowActions from "@/components/hr/money/HrRowActions.vue";
import HrActionDialog from "@/components/hr/money/HrActionDialog.vue";
import HrBatchBanner from "@/components/hr/money/HrBatchBanner.vue";
import HrBulkModal from "@/components/hr/money/HrBulkModal.vue";
import HrTypeTotals from "@/components/hr/money/HrTypeTotals.vue";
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
  DEDUCTION_TYPE_LABEL,
  deferralText,
  isGranted,
  isPenalty,
  pendingBatches,
  monthKey,
  monthOptions,
  REQUEST_STATE,
  requestStateOf,
  shortText,
  sumMoney,
  totalsByType,
  typeText,
  UNCLASSIFIED,
  type PendingBatch,
} from "@/utils/hr-money";
import HrDeferModal from "@/components/hr/money/HrDeferModal.vue";
import HrProgress from "@/components/hr/money/HrProgress.vue";
import { useDeductionStore, DeductionStatus } from "@/stores/deductions";
import { useEmployeesStore } from "@/stores/employees";
import { REPAYMENT_METHOD_LABEL } from "@/utils/requests";
import type { Deduction, DeductionLimits } from "@/types";
import type {
  DeferrableSource,
  PayoutMethod,
  PayoutPaymentMethod,
} from "@/types/hr";

definePageMeta({ middleware: "auth" });

const store = useDeductionStore();
const employeeStore = useEmployeesStore();
const requests = useRequestsStore();
const toast = useToast();
const ask = useConfirmAction();
const { can, hasFeature, P, F } = useAccess();
const canApprove = computed(() => can(P.DEDUCTION_APPROVE));

const currentMonth = companyToday().slice(0, 7);
const stateOf = (row: Deduction) => requestStateOf(row);
/** خُصم منه شيء، ولو أقل من دفعة */
const started = (row: Deduction) => Number(row.paidAmount) > 0;
const leftOf = (row: Deduction) =>
  stateOf(row) !== "approved" || row.isDisbursed
    ? 0
    : roundMoney(
        Math.max(
          0,
          Number(row.totalAmount) - Number(row.paidAmount),
        ),
      );
/** أين المبلغ الآن، بجانب الحالة */
const moneyNote = (row: Deduction) => {
  if (row.isDisbursed) return `حُصّل مباشرة ${formatDate(row.disbursedAt!)}`;
  const state = stateOf(row);
  if (state === "cancelled" && started(row)) return "أُوقف ما بقي منه";
  if (state !== "approved" || started(row)) return "";
  return "لم يُخصم بعد";
};
/** المعتمد لا يعدّله إلا من يعتمد، وما خُصم جزء منه لا يُعدَّل */
const canEdit = (row: Deduction) =>
  can(P.DEDUCTION_UPDATE) &&
  !row.isDisbursed &&
  !started(row) &&
  (stateOf(row) === "pending" ||
    (stateOf(row) === "approved" && canApprove.value));
/** المعتمد يُلغى بسببه، ولا يُحذف */
const removable = (row: Deduction) =>
  !row.isDisbursed &&
  !started(row) &&
  ["pending", "rejected", "cancelled"].includes(stateOf(row));

const list = useListView(() => store.deductions, {
  search: (row) => employeeSearch(row.employee, [row.name, row.notes]),
  filters: {
    type: (row, value) => (row.type || UNCLASSIFIED) === value,
    status: (row, value) => stateOf(row) === value,
    method: (row, value) => (row.payoutMethod ?? "payroll") === value,
    month: (row, value) => monthKey(row.startDate) === value,
  },
});
const months = computed(() => monthOptions(store.deductions.map((r) => r.startDate)));

const stats = computed<MoneyStat[]>(() => {
  const granted = list.filtered.filter((row) => isGranted(stateOf(row)));
  const pending = list.filtered.filter((row) => stateOf(row) === "pending");
  return [
    { label: "العدد", value: list.total, icon: MinusCircle },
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

const typeTotals = computed(() =>
  totalsByType(
    list.filtered.filter((row) => isGranted(stateOf(row))),
    DEDUCTION_TYPE_LABEL,
    (row) => row.totalAmount,
  ),
);

// ─── التسجيل الجماعي ────────────────────────────────
const batches = computed(() =>
  pendingBatches(
    store.deductions,
    (row) => `خصم «${row.name}»`,
    (row) => row.totalAmount,
  ),
);
const aboutBatch = (batch: PendingBatch) =>
  `${batch.label} لـ ${batch.count} موظف، الإجمالي ${formatCurrency(batch.amount)}.`;
const approveBatch = (batch: PendingBatch) =>
  ask.request({
    title: "اعتماد الكل",
    message: aboutBatch(batch),
    confirmText: "اعتماد الكل",
    tone: "primary",
    action: () => store.decideBatch(batch.id, DeductionStatus.ACTIVE),
    success: "اعتُمد الكل",
  });
const rejectBatch = (batch: PendingBatch) =>
  ask.request({
    title: "رفض الكل",
    message: aboutBatch(batch),
    confirmText: "رفض الكل",
    fields: { reason: "سبب الرفض" },
    action: (values) =>
      store.decideBatch(batch.id, DeductionStatus.CANCELLED, decisionOf(values)),
    success: "رُفض الكل",
  });

// ─── القرارات ───────────────────────────────────────
const about = (row: Deduction) =>
  `«${row.name}» ${formatCurrency(row.totalAmount)} على الموظف ${employeeName(row.employee)}`;

/** الاعتماد يحصّل المباشر الذي حلّ يومه فوراً */
const approve = (row: Deduction) => {
  const now =
    row.payoutMethod === "direct" &&
    row.startDate.slice(0, 10) <= companyToday();
  ask.request({
    title: "اعتماد الخصم",
    message: `${about(row)}${now ? "، ويُحصَّل فور الاعتماد" : ""}.`,
    confirmText: "اعتماد",
    tone: now ? "payout" : "primary",
    action: () => store.updateStatus(row.id, DeductionStatus.ACTIVE),
    success: "اعتُمد الخصم",
  });
};

const reject = (row: Deduction) =>
  ask.request({
    title: "رفض الخصم",
    message: `${about(row)}.`,
    confirmText: "رفض",
    fields: { reason: "سبب الرفض" },
    action: (values) =>
      store.updateStatus(row.id, DeductionStatus.CANCELLED, decisionOf(values)),
    success: "رُفض الخصم",
  });

const cancel = (row: Deduction) =>
  ask.request({
    title: "إيقاف الخصم",
    message: `${about(row)}: لن يُخصم ما بقي منه.`,
    confirmText: "إيقاف الخصم",
    fields: { reason: "سبب الإلغاء" },
    action: (values) =>
      store.updateStatus(row.id, DeductionStatus.CANCELLED, decisionOf(values)),
    success: "أُوقف الخصم",
  });

const remove = (row: Deduction) =>
  ask.request({
    title: "حذف الخصم",
    message: `${about(row)}. لا يمكن التراجع عن الحذف.`,
    confirmText: "حذف",
    action: () => store.remove(row.id),
    success: "حُذف الخصم",
  });

// ─── تأجيل قسط ──────────────────────────────────────
const deferring = ref<Deduction | null>(null);
const canDefer = (row: Deduction) =>
  can(P.INSTALLMENT_DEFER) &&
  stateOf(row) === "approved" &&
  leftOf(row) > 0 &&
  (row.payoutMethod ?? "payroll") === "payroll";
const deferrable = computed<DeferrableSource | null>(() => {
  const row = deferring.value;
  if (!row) return null;
  return {
    kind: "deduction",
    id: row.id,
    employee: employeeName(row.employee),
    installment: Math.min(Number(row.monthlyAmount), leftOf(row)),
    firstMonth: row.startDate,
  };
});

// ─── التسجيل والتعديل ───────────────────────────────
const showBulk = ref(false);
const showForm = ref(false);
const submitting = ref(false);
const editing = ref<Deduction | null>(null);
const approveNow = ref(false);
const emptyForm = () => ({
  employeeId: "",
  name: "",
  totalAmount: 0,
  installmentsCount: 1,
  startDate: companyToday(),
  type: "",
  notes: "",
  payoutMethod: "payroll" as PayoutMethod,
  payoutPaymentMethod: "cash" as PayoutPaymentMethod,
});
const form = reactive(emptyForm());
const employees = computed(() =>
  employeeStore.options.filter(
    (e) => e.status === "active" || e.id === editing.value?.employeeId,
  ),
);

const openForm = (row?: Deduction) => {
  editing.value = row ?? null;
  approveNow.value = false;
  Object.assign(
    form,
    emptyForm(),
    row && {
      employeeId: row.employeeId,
      name: row.name,
      totalAmount: Number(row.totalAmount),
      installmentsCount: row.installmentsCount,
      startDate: row.startDate.slice(0, 10),
      type: row.type ?? "",
      notes: row.notes ?? "",
      payoutMethod: row.payoutMethod ?? "payroll",
      payoutPaymentMethod: row.payoutPaymentMethod ?? "cash",
    },
  );
  showForm.value = true;
};
// التحصيل المباشر دفعة واحدة
watch(
  () => form.payoutMethod,
  (method) => {
    if (method === "direct") form.installmentsCount = 1;
  },
);
const monthly = computed(() =>
  form.totalAmount && form.installmentsCount
    ? roundMoney(form.totalAmount / form.installmentsCount)
    : 0,
);

/** حد الجزاءات في قانون الدولة: معلومة لا تمنع الحفظ */
const limits = ref<DeductionLimits | null>(null);
watch(
  () => [showForm.value, form.employeeId, form.startDate] as const,
  async ([open, employeeId, date], _old, onCleanup) => {
    limits.value = null;
    if (!open || !employeeId || !date) return;
    let stale = false;
    onCleanup(() => (stale = true));
    try {
      const loaded = await store.limits(employeeId, date, editing.value?.id);
      if (!stale) limits.value = loaded;
    } catch {
      // بلا تنبيه
    }
  },
);
const monthTotal = computed(() =>
  roundMoney((limits.value?.current ?? 0) + monthly.value),
);
const overPenalty = computed(
  () =>
    form.payoutMethod === "payroll" &&
    isPenalty(form.type) &&
    monthly.value > 0 &&
    !!limits.value?.penalty &&
    monthTotal.value > limits.value.penalty.amount,
);

const submit = async () => {
  submitting.value = true;
  try {
    if (editing.value) {
      await store.update(editing.value.id, { ...form, type: form.type || null });
      toast.success("حُفظت التعديلات");
    } else {
      await store.create({
        ...form,
        type: form.type || null,
        ...(approveNow.value && { status: DeductionStatus.ACTIVE }),
      });
      toast.success("سُجّل الخصم");
    }
    showForm.value = false;
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر الحفظ"));
  } finally {
    submitting.value = false;
  }
};

// قرار من درج الطلب: القائمة تتحدث
watch(
  () => requests.version,
  () => store.fetchAll(),
);
onMounted(() => {
  void store.fetchAll();
  void employeeStore.fetchOptions();
});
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
</style>
