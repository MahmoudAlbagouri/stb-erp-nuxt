<!-- pages/dashboard/purchasing/payments.vue — سداد الموردين -->
<template>
  <div class="page-container">
    <div class="page-header">
      <div class="page-header__title">
        <h1>سداد الموردين</h1>
        <p>كل ما دُفع للموردين: على فواتير محددة أو دفعات على الحساب</p>
      </div>
      <div class="page-header__actions">
        <button
          v-can="'manage_supplier_payments'"
          class="btn btn--primary"
          @click="showPayment = true"
        >
          <Plus :size="18" />
          <span>دفعة على الحساب</span>
        </button>
      </div>
    </div>

    <div class="doc-tabs">
      <button
        v-for="tab in STATUS_TABS"
        :key="tab.value"
        class="doc-tab"
        :class="{ 'is-active': filters.status === tab.value }"
        @click="setStatus(tab.value)"
      >
        {{ tab.label }}
      </button>
    </div>

    <div class="card doc-filters doc-filters--even">
      <select
        v-model="filters.supplierId"
        class="form-select"
        @change="list.load(1)"
      >
        <option value="">كل الموردين</option>
        <option v-for="s in store.supplierOptions" :key="s.id" :value="s.id">
          {{ s.name }}
        </option>
      </select>
    </div>

    <div v-if="!list.ready.value" class="empty-state">
      <div class="spinner spinner--lg" />
    </div>

    <div v-else-if="!list.rows.value.length" class="card">
      <div class="empty-state">
        <Wallet :size="44" class="empty-state__icon" />
        <div class="empty-state__title">لا توجد مدفوعات</div>
        <div class="empty-state__text">
          سدّد فاتورة من صفحة فواتير الشراء، أو سجّل دفعة على حساب مورد
        </div>
      </div>
    </div>

    <template v-else>
      <div class="card doc-table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>الرقم</th>
                <th>المورد</th>
                <th>التغطية</th>
                <th>التاريخ</th>
                <th>المبلغ</th>
                <th>الطريقة</th>
                <th>الحالة</th>
                <th>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="p in list.rows.value" :key="p.id">
                <td>
                  <code class="doc-code">{{ p.number }}</code>
                </td>
                <td>
                  <div class="doc-cell">
                    <span class="doc-cell__main">{{ p.supplier?.name }}</span>
                    <span v-if="p.note" class="doc-cell__sub">{{
                      p.note
                    }}</span>
                  </div>
                </td>
                <td>
                  <code v-if="p.invoice" class="doc-code">{{
                    p.invoice.number
                  }}</code>
                  <div v-else class="doc-cell">
                    <span class="doc-cell__sub">على الحساب</span>
                    <span
                      v-for="(a, i) in p.allocations ?? []"
                      :key="i"
                      class="doc-cell__sub"
                    >
                      <template v-if="a.invoice">
                        <code class="doc-code">{{ a.invoice.number }}</code>
                      </template>
                      <template v-else>رصيد افتتاحي</template>
                      {{ formatCurrency(a.amount) }}
                    </span>
                    <span
                      v-if="(p.unallocated ?? 0) > 0"
                      class="doc-cell__sub doc-money--in"
                    >
                      مقدّم للمورد {{ formatCurrency(p.unallocated ?? 0) }}
                    </span>
                  </div>
                </td>
                <td>
                  <span class="doc-num">{{ formatDate(p.paymentDate) }}</span>
                </td>
                <td>
                  <span class="doc-money doc-money--strong">
                    {{ formatCurrency(p.amount) }}
                  </span>
                </td>
                <td>
                  <div class="doc-cell">
                    <span>{{ PAYMENT_METHOD_LABELS[p.method] }}</span>
                    <span v-if="p.reference" class="doc-cell__sub" dir="ltr">
                      {{ p.reference }}
                    </span>
                    <span v-if="p.shiftId" class="doc-cell__sub">
                      من درج وردية
                    </span>
                  </div>
                </td>
                <td>
                  <div class="doc-cell">
                    <span
                      :class="[
                        'badge',
                        p.status === 'posted'
                          ? 'doc-status--done'
                          : 'doc-status--cancelled',
                      ]"
                    >
                      {{ p.status === "posted" ? "مسجّل" : "ملغي" }}
                    </span>
                    <span v-if="p.cancelReason" class="doc-cell__sub">
                      {{ PAYMENT_CANCEL_REASON_LABELS[p.cancelReason] }}
                      <template v-if="p.cancelNote">· {{ p.cancelNote }}</template>
                    </span>
                    <span v-if="p.replacedBy" class="doc-cell__sub">
                      صُحّح بـ
                      <code class="doc-code">{{ p.replacedBy.number }}</code>
                    </span>
                    <span v-if="p.replacesPayment" class="doc-cell__sub">
                      بدل
                      <code class="doc-code">{{ p.replacesPayment.number }}</code>
                    </span>
                  </div>
                </td>
                <td>
                  <div class="doc-actions">
                    <AuditButton
                      entity="supplier_payment"
                      :entity-id="p.id"
                      :name="p.number"
                      icon-only
                    />
                    <PrintMenu
                      kind="supplier-payment"
                      :doc="() => supplierPaymentDoc(p)"
                      default-paper="80mm"
                      compact
                    />
                    <template v-if="p.status === 'posted'">
                      <button
                        v-can="'manage_supplier_payments'"
                        class="btn btn--sm btn--ghost btn--icon"
                        title="تصحيح السند"
                        @click="askCorrect(p)"
                      >
                        <PencilLine :size="14" />
                      </button>
                      <button
                        v-can="'manage_supplier_payments'"
                        class="btn btn--sm btn--danger btn--icon"
                        title="إلغاء السداد"
                        @click="askCancel(p)"
                      >
                        <Ban :size="14" />
                      </button>
                    </template>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <DocPager
        :total="list.total.value"
        :page="list.page.value"
        :total-pages="list.totalPages.value"
        label="سداد"
        @change="list.load"
      />
    </template>

    <SupplierPaymentModal v-model="showPayment" @saved="list.load(1)" />

    <ConfirmDialog
      v-model="showConfirm"
      title="إلغاء السداد"
      :message="`إلغاء السداد ${cancelTarget?.number} يعيد ${formatCurrency(cancelTarget?.amount ?? 0)} مستحقة للمورد '${cancelTarget?.supplier?.name}'. لو المبلغ نفسه خطأ استخدم «تصحيح» بدل الإلغاء.`"
      confirm-text="إلغاء السداد"
      :loading="cancelling"
      @confirm="doCancel"
    >
      <PaymentReasonFields
        v-model:reason="cancelForm.reason"
        v-model:note="cancelForm.note"
      />
    </ConfirmDialog>

    <PaymentCorrectModal
      v-model="showCorrect"
      :payment="correctTarget"
      :method-labels="PAYMENT_METHOD_LABELS"
      :shift-methods="['cash']"
      party-label="المورد"
      :parties="store.supplierOptions"
      :loading="correcting"
      @confirm="doCorrect"
    />
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from "vue";
import { Ban, PencilLine, Plus, Wallet } from "lucide-vue-next";
import { usePurchasingStore } from "@/stores/purchasing";
import { usePagedList } from "@/composables/usePagedList";
import { useToast } from "@/composables/useToast";
import type {
  PaymentMethod,
  SupplierPayment,
  SupplierPaymentStatus,
} from "@/types/purchasing";
import type {
  CorrectablePayment,
  CorrectionInput,
  PaymentCancelReason,
} from "@/types/settlements";

definePageMeta({ middleware: "auth" });

const store = usePurchasingStore();
const toast = useToast();

const STATUS_TABS: { value: SupplierPaymentStatus | ""; label: string }[] = [
  { value: "", label: "الكل" },
  { value: "posted", label: "مسجّل" },
  { value: "cancelled", label: "ملغي" },
];

const filters = reactive({
  status: "" as SupplierPaymentStatus | "",
  supplierId: "",
});

const list = usePagedList(
  (page) => store.fetchPayments({ ...filters, page }),
  "تعذر تحميل المدفوعات",
);

const setStatus = (status: SupplierPaymentStatus | "") => {
  filters.status = status;
  list.load(1);
};

const showPayment = ref(false);

const showConfirm = ref(false);
const cancelling = ref(false);
const cancelTarget = ref<SupplierPayment | null>(null);

const cancelForm = reactive({
  reason: "" as PaymentCancelReason | "",
  note: "",
});

const askCancel = (payment: SupplierPayment) => {
  cancelTarget.value = payment;
  Object.assign(cancelForm, { reason: "", note: "" });
  showConfirm.value = true;
};

const doCancel = async () => {
  if (!cancelTarget.value) return;
  if (!cancelForm.reason) {
    toast.error("اختر سبب الإلغاء");
    return;
  }
  if (cancelForm.reason === "other" && !cancelForm.note) {
    toast.error("اكتب توضيحاً للسبب");
    return;
  }
  cancelling.value = true;
  try {
    await store.cancelPayment(cancelTarget.value.id, {
      reason: cancelForm.reason,
      note: cancelForm.note || undefined,
    });
    toast.success("تم إلغاء السداد");
    showConfirm.value = false;
    await list.load();
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر إلغاء السداد"));
  } finally {
    cancelling.value = false;
  }
};

// ─── التصحيح: إلغاء بالسبب + سند جديد مربوط به ──────────────────────────────
const showCorrect = ref(false);
const correcting = ref(false);
const correctId = ref<string | null>(null);
const correctTarget = ref<CorrectablePayment | null>(null);

const askCorrect = (p: SupplierPayment) => {
  correctId.value = p.id;
  correctTarget.value = {
    number: p.number,
    amount: p.amount,
    paymentDate: p.paymentDate,
    method: p.method,
    reference: p.reference,
    note: p.note,
    partyId: p.supplierId,
    partyName: p.supplier?.name ?? "",
    invoiceNumber: p.invoice?.number,
    shiftId: p.shiftId,
  };
  showCorrect.value = true;
};

const doCorrect = async (input: CorrectionInput) => {
  if (!correctId.value) return;
  correcting.value = true;
  try {
    const fresh = await store.correctPayment(correctId.value, {
      reason: input.reason,
      reasonNote: input.reasonNote,
      amount: input.amount,
      paymentDate: input.paymentDate,
      method: input.method as PaymentMethod,
      reference: input.reference,
      note: input.note,
      supplierId: input.partyId,
    });
    toast.success(`تم التصحيح — السند الجديد ${fresh.number}`);
    showCorrect.value = false;
    await list.load();
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر تصحيح السند"));
  } finally {
    correcting.value = false;
  }
};

onMounted(() => {
  store.fetchSupplierOptions().catch(() => {});
  list.load(1);
});
</script>
