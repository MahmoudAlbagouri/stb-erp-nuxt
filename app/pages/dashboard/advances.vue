<template>
  <HrMoneyPage
    title="السلف"
    subtitle="سلف الموظفين وتسليمها ومواعيد سدادها"
    view-key="advances"
    :icon="HandCoins"
    unit="سلفة"
    :rows="store.advances"
    :list="list"
    :loading="store.loading"
    :stats="stats"
    empty-title="لا سلف مسجلة"
    empty-text="سجّل سلفة لموظف، أو اطلبها لنفسك"
    :own-only="!seesAll"
    :can-export="seesAll"
    :export-all="store.exportData"
  >
    <template #actions>
      <button
        v-can="'request_advance_self'"
        type="button"
        :class="['btn', canCreate ? 'btn--outline' : 'btn--primary']"
        @click="openForm(false)"
      >
        <Plus :size="16" /> طلب سلفة لنفسي
      </button>
      <button
        v-if="canCreate"
        type="button"
        class="btn btn--primary"
        @click="openForm(true)"
      >
        <Plus :size="16" /> تسجيل سلفة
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
      <th>السداد</th>
      <th>طريقة السداد</th>
      <th>السبب</th>
      <th>الحالة</th>
    </template>
    <template #cells="{ row }">
        <td class="nowrap">
          <strong>{{ formatCurrency(row.amount) }}</strong>
        </td>
        <td class="nowrap">
          <small v-if="paidOf(row)" class="cell-sub"
            >سُدد {{ formatCurrency(paidOf(row)) }}</small
          >
          <small v-if="leftOf(row)" class="cell-sub"
            >باقٍ {{ formatCurrency(leftOf(row)) }}</small
          >
          <template v-if="!paidOf(row) && !leftOf(row)">—</template>
        </td>
        <td class="nowrap">
          {{ REPAYMENT_METHOD_LABEL[row.repaymentMethod ?? "payroll"] }}
          <small class="cell-sub">بتاريخ {{ formatDate(row.repaymentDate) }}</small>
        </td>
        <td :title="row.reason ?? undefined">
          {{ shortText(row.reason) }}
          <small class="cell-sub nowrap">طُلبت {{ formatDate(row.createdAt) }}</small>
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
        entity="advance"
        :name="row.employee?.fullName"
        view
        :decide="canApprove && row.status === 'pending'"
        :cancel="
          canApprove && row.status === 'approved' && !paidOf(row)
            ? 'إلغاء السلفة'
            : undefined
        "
        :can-export="hasFeature(F.REPORTS_EXPORT)"
        :export-one="store.exportSingle"
        @approve="approve(row)"
        @reject="reject(row)"
        @cancel="cancel(row)"
        @view="requests.open('advance', row.id)"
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
        :title="forEmployee ? 'تسجيل سلفة لموظف' : 'طلب سلفة'"
        :submit-text="forEmployee ? 'تسجيل السلفة' : 'إرسال الطلب'"
        :submitting="submitting"
        @submit="submit"
      >
        <div v-if="forEmployee" class="form-group">
          <label>الموظف *</label>
          <EmployeePicker v-model="form.employeeId" required />
        </div>
        <div class="grid-2">
          <div class="form-group">
            <label>مبلغ السلفة *</label>
            <StbNumberInput
              v-model.number="form.amount"
              class="form-input"
              placeholder="0.00"
              required
              min="1"
              :step="moneyStep()"
            />
          </div>
          <div class="form-group">
            <label>تاريخ السداد *</label>
            <StbDateInput
              v-model="form.repaymentDate"
              type="date"
              class="form-input"
              required
            />
            <small class="muted">{{
              direct
                ? "يدفعها الموظف في هذا التاريخ، وتسجّلها حين تستلمها"
                : "تُخصم من راتب هذا الشهر"
            }}</small>
          </div>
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
import { CalendarClock, Banknote, Hourglass, Plus, Wallet, HandCoins } from "lucide-vue-next";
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
import HrDeferModal from "@/components/hr/money/HrDeferModal.vue";
import DebtRepaymentModal from "@/components/hr/DebtRepaymentModal.vue";
import { useAdvancesStore } from "@/stores/advances";
import { REPAYMENT_METHOD_LABEL } from "@/utils/requests";
import type { Advance } from "@/types";
import type { DeferrableSource, PayoutMethod, RepayableDebt } from "@/types/hr";

definePageMeta({ middleware: "auth" });

const store = useAdvancesStore();
const requests = useRequestsStore();
const toast = useToast();
const ask = useConfirmAction();
const { can, hasFeature, P, F } = useAccess();
/** من يطلب لنفسه فقط لا يرى قائمة الشركة (السيرفر يرفضها) */
const seesAll = computed(() => can(P.ADVANCE_VIEW));
const canApprove = computed(() => can(P.ADVANCE_APPROVE));
const canCreate = computed(() => can(P.ADVANCE_CREATE_ADMIN));

const currentMonth = companyToday().slice(0, 7);
const stateOf = (row: Advance) => requestStateOf(row);
const paidOf = (row: Advance) =>
  row.status === "paid" ? Number(row.amount) : Number(row.repaidAmount ?? 0);
const leftOf = (row: Advance) =>
  isGranted(stateOf(row))
    ? roundMoney(Math.max(0, Number(row.amount) - paidOf(row)))
    : 0;
/** أين المبلغ الآن، بجانب الحالة */
const moneyNote = (row: Advance) => {
  if (stateOf(row) !== "approved") return "";
  if (row.isDisbursed) {
    return row.disbursedAt
      ? `سُلّم ${formatDate(row.disbursedAt)}`
      : "سُلّم المبلغ";
  }
  return "لم يُسلَّم بعد";
};

const list = useListView(() => store.advances, {
  search: (row) => employeeSearch(row.employee, [row.reason]),
  filters: {
    status: (row, value) => stateOf(row) === value,
    payout: (row, value) =>
      value === "yes"
        ? !!row.isDisbursed
        : stateOf(row) === "approved" && !row.isDisbursed,
    method: (row, value) => (row.repaymentMethod ?? "payroll") === value,
    month: (row, value) => monthKey(row.repaymentDate) === value,
  },
});
const months = computed(() => monthOptions(store.advances.map((r) => r.repaymentDate)));

const stats = computed<MoneyStat[]>(() => {
  const granted = list.filtered.filter((row) => isGranted(stateOf(row)));
  const pending = list.filtered.filter((row) => row.status === "pending");
  return [
    { label: "العدد", value: list.total, icon: HandCoins },
    {
      label: "المعتمد",
      value: formatCurrency(sumMoney(granted, (row) => row.amount)),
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
const about = (row: Advance) =>
  `${formatCurrency(row.amount)} للموظف ${employeeName(row.employee)}`;

const approve = (row: Advance) =>
  ask.request({
    title: "اعتماد السلفة",
    message: `${about(row)}. بعد الاعتماد سجّل تسليم المبلغ ليبدأ السداد.`,
    confirmText: "اعتماد",
    tone: "primary",
    action: () => store.updateStatus(row.id, "approved"),
    success: "اعتُمدت السلفة",
  });

const reject = (row: Advance) =>
  ask.request({
    title: "رفض السلفة",
    message: `${about(row)}.`,
    confirmText: "رفض",
    fields: { reason: "سبب الرفض" },
    action: (values) =>
      store.updateStatus(row.id, "rejected", decisionOf(values)),
    success: "رُفضت السلفة",
  });

const handOver = (row: Advance) =>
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

const cancel = (row: Advance) =>
  ask.request({
    title: "إلغاء السلفة",
    message: row.isDisbursed
      ? `${about(row)}: أعاد الموظف المبلغ كاملاً، ولا يُخصم منه شيء.`
      : `${about(row)}: لم يُسلَّم المبلغ، ولن يُخصم منه شيء.`,
    confirmText: "إلغاء السلفة",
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
    success: "أُلغيت السلفة",
  });

// ─── السداد ─────────────────────────────────────────
const repaying = ref<Advance | null>(null);
const repayable = computed<RepayableDebt | null>(() => {
  const row = repaying.value;
  if (!row) return null;
  const left = leftOf(row);
  return {
    kind: "advance",
    id: row.id,
    employee: employeeName(row.employee),
    status: row.status,
    total: Number(row.amount),
    paid: paidOf(row),
    left,
    suggested: left,
    method: row.repaymentMethod ?? "payroll",
    handedOver: !!row.isDisbursed,
  };
});
const refreshRepaying = async () => {
  await store.fetchAll();
  repaying.value =
    store.advances.find((row) => row.id === repaying.value?.id) ?? null;
};

// ─── تأجيل قسط ──────────────────────────────────────
const deferring = ref<Advance | null>(null);
const canDefer = (row: Advance) =>
  can(P.INSTALLMENT_DEFER) &&
  stateOf(row) === "approved" &&
  leftOf(row) > 0 &&
  (row.repaymentMethod ?? "payroll") === "payroll";
const deferrable = computed<DeferrableSource | null>(() => {
  const row = deferring.value;
  if (!row) return null;
  return {
    kind: "advance",
    id: row.id,
    employee: employeeName(row.employee),
    installment: leftOf(row),
    firstMonth: row.carriedTo ?? row.repaymentDate,
  };
});

// ─── التسجيل ────────────────────────────────────────
const showForm = ref(false);
const submitting = ref(false);
/** تسجيله لموظف (إدارة)، أو طلب لنفسي */
const forEmployee = ref(false);
const EMPTY = {
  amount: 0,
  repaymentDate: "",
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
  Object.assign(form, EMPTY, { repaymentDate: nextMonthStart() });
  showForm.value = true;
};

const submit = async () => {
  submitting.value = true;
  try {
    const { employeeId, repaymentMethod, ...payload } = form;
    if (forEmployee.value) {
      await store.createForEmployee(employeeId, {
        ...payload,
        repaymentMethod,
      });
      toast.success("سُجّلت السلفة");
    } else {
      await store.createMyAdvance(payload);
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
</style>
