<!--
  IssueInvoiceModal — إصدار مسودة فاتورة بيع وقبضها: من القائمة، ومن صفحة
  الإدخال بعد حفظها (ومعها ما يستحق المراجعة).
-->
<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="invoice" class="modal-overlay" @click.self="close">
        <div class="modal doc-modal doc-modal--sm">
          <div class="modal__header">
            <h3>
              <CheckCheck :size="20" class="doc-modal__icon" />
              إصدار الفاتورة
            </h3>
            <button
              class="btn btn--icon btn--ghost"
              aria-label="إغلاق"
              @click="close"
            >
              <X :size="20" />
            </button>
          </div>

          <form class="doc-form" @submit.prevent="submit">
            <div class="doc-totals">
              <span>{{ customerLabel(invoice.customer) }}</span>
              <strong class="doc-money">{{
                formatCurrency(invoice.total)
              }}</strong>
            </div>

            <EntryNotes
              :warnings="warnings"
              @go="(line) => (close(), emit('go', line))"
            />

            <div class="doc-grid">
              <div class="form-group">
                <label>مقبوض نقداً</label>
                <StbNumberInput
                  v-model.number="tender.cash"
                  class="form-input"
                  min="0"
                  :step="moneyStep()"
                  placeholder="0"
                />
              </div>
              <div class="form-group">
                <label>مقبوض شبكة / بطاقة</label>
                <StbNumberInput
                  v-model.number="tender.card"
                  class="form-input"
                  min="0"
                  :step="moneyStep()"
                  placeholder="0"
                />
              </div>
              <div
                v-if="Number(tender.card) > 0"
                class="form-group doc-grid__full"
              >
                <label>رقم عملية الشبكة</label>
                <input
                  v-model.trim="tender.cardReference"
                  class="form-input"
                  dir="ltr"
                  maxlength="80"
                  placeholder="اختياري"
                />
              </div>
            </div>

            <div class="doc-actions">
              <button
                type="button"
                class="btn btn--sm btn--ghost"
                @click="payAll('cash')"
              >
                الكل نقداً
              </button>
              <button
                type="button"
                class="btn btn--sm btn--ghost"
                @click="payAll('card')"
              >
                الكل شبكة
              </button>
              <button
                v-if="invoice.customerId"
                type="button"
                class="btn btn--sm btn--ghost"
                @click="payAll(null)"
              >
                الكل آجل
              </button>
            </div>

            <div class="doc-totals" :class="{ 'issue-error': error }">
              <span>
                {{
                  creditAmount < 0 ? "زيادة عن الإجمالي" : "يبقى آجلاً على العميل"
                }}
              </span>
              <strong class="doc-money">
                {{ formatCurrency(Math.abs(creditAmount)) }}
              </strong>
            </div>
            <p v-if="error" class="form-error">{{ error }}</p>

            <div class="doc-note">
              <Info :size="16" />
              <span>
                بعد الإصدار لا تُعدَّل الفاتورة ولا تُلغى — تصحيحها يكون بمرتجع
                بيع.
              </span>
            </div>

            <div class="modal__footer">
              <button type="button" class="btn btn--ghost" @click="close">
                {{ backText }}
              </button>
              <button
                ref="confirmButton"
                type="submit"
                class="btn btn--primary"
                :class="{ 'btn--loading': submitting }"
                :disabled="submitting || !!error"
              >
                إصدار الفاتورة
              </button>
            </div>
          </form>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from "vue";
import { CheckCheck, Info, X } from "lucide-vue-next";
import EntryNotes from "@/components/entry/EntryNotes.vue";
import { useToast } from "@/composables/useToast";
import { useAccessStore } from "@/stores/access";
import { useSalesStore } from "@/stores/sales";
import type { SalesInvoice, Tender } from "@/types/sales";

/** المسودة المراد إصدارها (null = مغلقة) */
const invoice = defineModel<SalesInvoice | null>({ required: true });
withDefaults(defineProps<{ warnings?: EntryNote[]; backText?: string }>(), {
  warnings: () => [],
  backText: "إلغاء",
});
const emit = defineEmits<{
  issued: [invoice: SalesInvoice];
  /** إلى سطر الملاحظة (مفتاحه) */
  go: [line: number];
}>();

const store = useSalesStore();
const accessStore = useAccessStore();
const toast = useToast();

const submitting = ref(false);
const confirmButton = ref<HTMLButtonElement | null>(null);
const tender = reactive({
  cash: "" as number | "",
  card: "" as number | "",
  cardReference: "",
});

const payAll = (method: "cash" | "card" | null) => {
  const total = invoice.value?.total ?? 0;
  tender.cash = method === "cash" ? total : "";
  tender.card = method === "card" ? total : "";
};

watch(
  () => invoice.value?.id,
  async (id) => {
    if (!id) return;
    tender.cardReference = "";
    // العميل العابر يدفع كاملاً نقداً، وصاحب الحساب آجل افتراضياً
    payAll(invoice.value?.customerId ? null : "cash");
    await nextTick();
    confirmButton.value?.focus();
  },
);

/** ما يبقى آجلاً بعد المقبوض (سالب = المقبوض أكبر من الإجمالي) */
const creditAmount = computed(() =>
  invoice.value
    ? sumMoney([
        invoice.value.total,
        -(Number(tender.cash) || 0),
        -(Number(tender.card) || 0),
      ])
    : 0,
);

const error = computed(() => {
  if (!invoice.value) return "";
  if (creditAmount.value < 0) return "المقبوض أكبر من إجمالي الفاتورة";
  if (!invoice.value.customerId && creditAmount.value > 0) {
    return "بيع نقدي بلا عميل: يجب قبض كامل المبلغ";
  }
  return "";
});

const close = () => {
  if (!submitting.value) invoice.value = null;
};

const submit = async () => {
  if (!invoice.value || error.value || submitting.value) return;
  submitting.value = true;
  try {
    const payments: Tender[] = [];
    if (Number(tender.cash) > 0) {
      payments.push({ method: "cash", amount: Number(tender.cash) });
    }
    if (Number(tender.card) > 0) {
      payments.push({
        method: "card",
        amount: Number(tender.card),
        reference: tender.cardReference || undefined,
      });
    }
    const remaining = creditAmount.value;
    const issued = await store.issueInvoice(invoice.value.id, payments, {
      paidAmount: sumMoney(payments.map((p) => p.amount)),
      remaining,
      paymentStatus:
        remaining <= 0 ? "paid" : payments.length ? "partial" : "unpaid",
    });
    accessStore.fetch(true); // تحديث عدّاد حد الفواتير في الخطة
    invoice.value = null;
    emit("issued", issued);
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر إصدار الفاتورة"));
  } finally {
    submitting.value = false;
  }
};
</script>

<style lang="scss" scoped>
.issue-error {
  border-color: $stb-danger;

  strong {
    color: $stb-danger;
  }
}
</style>
