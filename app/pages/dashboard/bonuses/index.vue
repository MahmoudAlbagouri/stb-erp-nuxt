<template>
  <HrMoneyPage
    title="المكافآت"
    subtitle="مكافآت الموظفين واعتمادها وصرفها"
    view-key="bonuses"
    :icon="Gift"
    unit="مكافأة"
    :rows="store.bonuses"
    :list="list"
    :loading="store.loading"
    :stats="stats"
    empty-title="لا مكافآت مسجلة"
    empty-text="سجّل أول مكافأة لموظفيك"
    can-export
    :export-all="store.exportData"
  >
    <template #actions>
      <button
        v-can="'create_bonus'"
        type="button"
        class="btn btn--outline"
        @click="showBulk = true"
      >
        <Users :size="16" /> تسجيل جماعي
      </button>
      <button
        v-can="'create_bonus'"
        type="button"
        class="btn btn--primary"
        @click="openForm()"
      >
        <Plus :size="16" /> تسجيل مكافأة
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
        <option v-for="(label, key) in BONUS_TYPE_LABEL" :key="key" :value="key">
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
      <th>النوع</th>
      <th>طريقة الصرف</th>
      <th>ملاحظات</th>
      <th>الحالة</th>
    </template>
    <template #cells="{ row }">
        <td class="nowrap">
          <strong>{{ formatCurrency(row.amount) }}</strong>
        </td>
        <td class="nowrap">{{ typeText(BONUS_TYPE_LABEL, row.type) }}</td>
        <td class="nowrap">
          {{ PAYOUT_METHOD_LABEL[row.payoutMethod ?? "payroll"] }}
          <small class="cell-sub">تاريخها {{ formatDate(row.payoutDate) }}</small>
        </td>
        <td :title="row.notes ?? undefined">{{ shortText(row.notes) }}</td>
        <td>
          <span :class="['badge', REQUEST_STATE[stateOf(row)].badge]">{{
            REQUEST_STATE[stateOf(row)].label
          }}</span>
          <small v-if="moneyNote(row)" class="cell-sub">{{ moneyNote(row) }}</small>
        </td>
    </template>

    <template #row-actions="{ row }">
      <HrRowActions
        :id="row.id"
        entity="bonus"
        :name="row.employee?.fullName"
        view
        :decide="canApprove && row.status === BonusStatus.PENDING"
        :edit="canEdit(row)"
        :cancel="
          canApprove && stateOf(row) === 'approved'
            ? 'إلغاء المكافأة'
            : undefined
        "
        :remove="can(P.BONUS_DELETE) && removable(row)"
        :can-export="hasFeature(F.REPORTS_EXPORT)"
        :export-one="store.exportSingle"
        @approve="approve(row)"
        @reject="reject(row)"
        @cancel="cancel(row)"
        @view="requests.open('bonus', row.id)"
        @edit="openForm(row)"
        @remove="remove(row)"
      >
        <button
          v-if="can(P.BONUS_UPDATE) && stateOf(row) === 'approved'"
          type="button"
          class="btn btn--primary btn--sm"
          title="صرف المكافأة الآن خارج المسير"
          @click="payNow(row)"
        >
          <Banknote :size="14" /> صرف الآن
        </button>
      </HrRowActions>
    </template>

    <template #dialogs>
      <HrFormModal
        v-model="showForm"
        :title="editing ? 'تعديل المكافأة' : 'تسجيل مكافأة'"
        :submit-text="editing ? 'حفظ التعديلات' : 'تسجيل المكافأة'"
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
            <label>المبلغ ({{ currencyLabel() }}) *</label>
            <StbNumberInput
              v-model.number="form.amount"
              min="0.01"
              :step="moneyStep()"
              class="form-input"
              required
            />
          </div>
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
              <option v-for="(label, key) in BONUS_TYPE_LABEL" :key="key" :value="key">
                {{ label }}
              </option>
            </select>
          </div>
          <div class="form-group">
            <label>تاريخ الصرف *</label>
            <StbDateInput
              v-model="form.payoutDate"
              type="date"
              class="form-input"
              required
            />
          </div>
        </div>
        <PayoutFields
          v-model:method="form.payoutMethod"
          v-model:payment-method="form.payoutPaymentMethod"
        />
        <HrNote>
          <template v-if="form.payoutMethod === 'direct'">
            {{
              form.payoutDate <= companyToday()
                ? "تُصرف فور اعتمادها"
                : `تُصرف تلقائياً يوم ${formatDate(`${form.payoutDate}T00:00:00`)}`
            }}
            بقيد محاسبي، وتظهر في مسير {{ monthOfDay(form.payoutDate) }} ملاحظة
            بلا أثر على الصافي.
          </template>
          <template v-else>
            تُضاف بعد اعتمادها لمسير رواتب شهر {{ monthOfDay(form.payoutDate) }}.
          </template>
        </HrNote>
        <div class="form-group">
          <label>ملاحظات</label>
          <textarea
            v-model="form.notes"
            rows="2"
            class="form-input"
            placeholder="سبب المكافأة، المناسبة..."
          />
        </div>
        <label v-if="!editing && canApprove" class="approve-now">
          <input v-model="approveNow" type="checkbox" />
          <span>
            <strong>اعتمادها الآن</strong>
            <small>بدونها تبقى بانتظار الاعتماد</small>
          </span>
        </label>
      </HrFormModal>
      <HrBulkModal
        v-model="showBulk"
        kind="bonus"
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
  CalendarDays,
  Gift,
  Hourglass,
  Plus,
  Users,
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
  BONUS_TYPE_LABEL,
  isGranted,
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
import { useBonusStore, BonusStatus } from "@/stores/bonuses";
import { useEmployeesStore } from "@/stores/employees";
import { isPaidOut, paidOutText, PAYOUT_METHOD_LABEL } from "@/utils/requests";
import type { Bonus } from "@/types";
import type { PayoutMethod, PayoutPaymentMethod } from "@/types/hr";

definePageMeta({ middleware: "auth" });

const store = useBonusStore();
const employeeStore = useEmployeesStore();
const requests = useRequestsStore();
const toast = useToast();
const ask = useConfirmAction();
const { can, hasFeature, P, F } = useAccess();
const canApprove = computed(() => can(P.BONUS_APPROVE));

const stateOf = (row: Bonus) =>
  requestStateOf({ ...row, paid: isPaidOut(row) });
/** أين المبلغ الآن، بجانب الحالة */
const moneyNote = (row: Bonus) => {
  if (isPaidOut(row)) {
    const by = row.disbursedBy ? ` — ${row.disbursedBy.username}` : "";
    return `صُرفت ${paidOutText(row)}${by}`;
  }
  return stateOf(row) === "approved" ? "لم تُصرف بعد" : "";
};
/** المعتمد لا يعدّله إلا من يعتمد، وما صُرف لا يُعدَّل */
const canEdit = (row: Bonus) =>
  can(P.BONUS_UPDATE) &&
  (stateOf(row) === "pending" ||
    (stateOf(row) === "approved" && canApprove.value));
/** المعتمد يُلغى بسببه، ولا يُحذف */
const removable = (row: Bonus) =>
  ["pending", "rejected", "cancelled"].includes(stateOf(row));

const list = useListView(() => store.bonuses, {
  search: (row) => employeeSearch(row.employee, [row.notes]),
  filters: {
    type: (row, value) => (row.type || UNCLASSIFIED) === value,
    status: (row, value) => stateOf(row) === value,
    paid: (row, value) =>
      value === "yes" ? isPaidOut(row) : stateOf(row) === "approved",
    method: (row, value) => (row.payoutMethod ?? "payroll") === value,
    month: (row, value) => monthKey(row.payoutDate) === value,
  },
});
const months = computed(() => monthOptions(store.bonuses.map((r) => r.payoutDate)));

const stats = computed<MoneyStat[]>(() => {
  const granted = list.filtered.filter((row) => isGranted(stateOf(row)));
  const pending = list.filtered.filter((row) => stateOf(row) === "pending");
  const last = granted
    .filter(isPaidOut)
    .map((row) => row.payoutDate)
    .sort()
    .at(-1);
  return [
    { label: "العدد", value: list.total, icon: Gift },
    {
      label: "المعتمد",
      value: formatCurrency(sumMoney(granted, (row) => row.amount)),
      icon: Banknote,
    },
    {
      label: "لم تُصرف بعد",
      value: formatCurrency(
        sumMoney(
          granted.filter((row) => !isPaidOut(row)),
          (row) => row.amount,
        ),
      ),
      icon: Banknote,
    },
    {
      label: "آخر صرف",
      value: last ? formatDate(last) : "—",
      icon: CalendarDays,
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
    BONUS_TYPE_LABEL,
    (row) => row.amount,
  ),
);

// ─── التسجيل الجماعي ────────────────────────────────
const batches = computed(() =>
  pendingBatches(
    store.bonuses,
    (row) => `مكافأة ${typeText(BONUS_TYPE_LABEL, row.type)}`,
    (row) => row.amount,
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
    action: () => store.decideBatch(batch.id, BonusStatus.APPROVED),
    success: "اعتُمد الكل",
  });
const rejectBatch = (batch: PendingBatch) =>
  ask.request({
    title: "رفض الكل",
    message: aboutBatch(batch),
    confirmText: "رفض الكل",
    fields: { reason: "سبب الرفض" },
    action: (values) =>
      store.decideBatch(batch.id, BonusStatus.REJECTED, decisionOf(values)),
    success: "رُفض الكل",
  });

// ─── القرارات ───────────────────────────────────────
const about = (row: Bonus) =>
  `${formatCurrency(row.amount)} للموظف ${employeeName(row.employee)}`;

/** الاعتماد يصرف المباشر الذي حلّ يومه فوراً */
const approve = (row: Bonus) => {
  const now =
    row.payoutMethod === "direct" &&
    row.payoutDate.slice(0, 10) <= companyToday();
  ask.request({
    title: "اعتماد المكافأة",
    message: `${about(row)}${now ? "، وتُصرف فور الاعتماد" : ""}.`,
    confirmText: "اعتماد",
    tone: now ? "payout" : "primary",
    action: () => store.updateStatus(row.id, BonusStatus.APPROVED),
    success: "اعتُمدت المكافأة",
  });
};

const reject = (row: Bonus) =>
  ask.request({
    title: "رفض المكافأة",
    message: `${about(row)}.`,
    confirmText: "رفض",
    fields: { reason: "سبب الرفض" },
    action: (values) =>
      store.updateStatus(row.id, BonusStatus.REJECTED, decisionOf(values)),
    success: "رُفضت المكافأة",
  });

const cancel = (row: Bonus) =>
  ask.request({
    title: "إلغاء المكافأة",
    message: `${about(row)}: لن تُصرف.`,
    confirmText: "إلغاء المكافأة",
    fields: { reason: "سبب الإلغاء" },
    action: (values) =>
      store.updateStatus(row.id, BonusStatus.REJECTED, decisionOf(values)),
    success: "أُلغيت المكافأة",
  });

const payNow = (row: Bonus) =>
  ask.request({
    title: "صرف المكافأة",
    message: `${about(row)}: يأخذها الآن خارج المسير.`,
    confirmText: "صرف الآن",
    tone: "payout",
    fields: { payment: "تُدفع من" },
    paymentMethod: row.payoutPaymentMethod,
    action: ({ paymentMethod }) => store.disburse(row.id, paymentMethod),
    success: "صُرفت المكافأة",
    failure: "تعذر الصرف",
  });

const remove = (row: Bonus) =>
  ask.request({
    title: "حذف المكافأة",
    message: `${about(row)}. لا يمكن التراجع عن الحذف.`,
    confirmText: "حذف",
    action: () => store.remove(row.id),
    success: "حُذفت المكافأة",
  });

// ─── التسجيل والتعديل ───────────────────────────────
const showBulk = ref(false);
const showForm = ref(false);
const submitting = ref(false);
const editing = ref<Bonus | null>(null);
const approveNow = ref(false);
const emptyForm = () => ({
  employeeId: "",
  amount: 0,
  payoutDate: companyToday(),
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

const openForm = (row?: Bonus) => {
  editing.value = row ?? null;
  approveNow.value = false;
  Object.assign(
    form,
    emptyForm(),
    row && {
      employeeId: row.employeeId,
      amount: Number(row.amount),
      payoutDate: row.payoutDate.slice(0, 10),
      type: row.type ?? "",
      notes: row.notes ?? "",
      payoutMethod: row.payoutMethod ?? "payroll",
      payoutPaymentMethod: row.payoutPaymentMethod ?? "cash",
    },
  );
  showForm.value = true;
};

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
        ...(approveNow.value && { status: BonusStatus.APPROVED }),
      });
      toast.success("سُجّلت المكافأة");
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
