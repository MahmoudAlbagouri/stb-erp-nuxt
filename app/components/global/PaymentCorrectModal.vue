<!--
  تصحيح سند قبض أو سداد: السند الصادر لا يُعدَّل — يُلغى بسببه ويُسجَّل سند جديد
  بالقيم الصحيحة مربوط به (بدل/صُحّح بـ)، فيبقى الاثنان في السجل. مشترك بين
  مقبوضات العملاء وسداد الموردين؛ الصفحة ترسل الطلب لموديولها.
-->
<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="modelValue && payment" class="modal-overlay" @click.self="close">
        <div class="modal doc-modal doc-modal--sm">
          <div class="modal__header">
            <h3>
              <PencilLine :size="20" class="doc-modal__icon" />
              تصحيح السند {{ payment.number }}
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
            <div class="doc-grid">
              <div class="doc-cell doc-grid__full correct__current">
                <span class="doc-cell__sub">المسجّل الآن</span>
                <span class="doc-cell__main">
                  {{ formatCurrency(payment.amount) }} ·
                  {{ methodLabels[payment.method] ?? payment.method }} ·
                  {{ formatDate(payment.paymentDate) }}
                </span>
                <span class="doc-cell__sub">
                  {{ partyLabel }}: {{ payment.partyName }} —
                  {{
                    payment.invoiceNumber
                      ? `على الفاتورة ${payment.invoiceNumber}`
                      : "على الحساب"
                  }}
                </span>
              </div>

              <PaymentReasonFields
                v-model:reason="form.reason"
                v-model:note="form.reasonNote"
                class="doc-grid__full"
                :reasons="PAYMENT_CORRECT_REASONS"
              />

              <div
                v-if="form.reason === 'wrong_party'"
                class="form-group doc-grid__full"
              >
                <label>{{ partyLabel }} الصحيح *</label>
                <select v-model="form.partyId" class="form-select" required>
                  <option value="" disabled>اختر...</option>
                  <option
                    v-for="p in otherParties"
                    :key="p.id"
                    :value="p.id"
                  >
                    {{ p.name }}
                  </option>
                </select>
                <small class="doc-hint">
                  ينتقل المبلغ لحسابه دفعةً على الحساب، ويرجع ما كان مسجّلاً
                  على {{ payment.partyName }}
                </small>
              </div>

              <div class="form-group">
                <label>المبلغ الصحيح ({{ currencyLabel() }}) *</label>
                <StbNumberInput
                  v-model.number="form.amount"
                  class="form-input"
                  min="0.01"
                  :step="moneyStep()"
                  required
                />
              </div>
              <div class="form-group">
                <label>التاريخ *</label>
                <StbDateInput
                  v-model="form.paymentDate"
                  class="form-input"
                  required
                />
              </div>
              <div class="form-group">
                <label>طريقة الدفع</label>
                <select v-model="form.method" class="form-select">
                  <option v-for="m in methods" :key="m" :value="m">
                    {{ methodLabels[m] ?? m }}
                  </option>
                </select>
              </div>
              <div class="form-group">
                <label>رقم المرجع</label>
                <input
                  v-model.trim="form.reference"
                  class="form-input"
                  dir="ltr"
                  maxlength="80"
                />
              </div>
              <div class="form-group doc-grid__full">
                <label>ملاحظة السند</label>
                <input
                  v-model.trim="form.note"
                  class="form-input"
                  maxlength="500"
                />
              </div>
              <small class="doc-hint doc-grid__full">
                السند الحالي يُلغى بالسبب المختار ويُسجَّل سند جديد مربوط به،
                ويبقى الاثنان في السجل.
                <template v-if="payment.shiftId">
                  السند على درج وردية: يُعاد حساب تقفيلها.
                </template>
              </small>
            </div>

            <div class="modal__footer">
              <button type="button" class="btn btn--ghost" @click="close">
                رجوع
              </button>
              <button
                type="submit"
                class="btn btn--primary"
                :class="{ 'btn--loading': loading }"
                :disabled="loading"
              >
                تصحيح السند
              </button>
            </div>
          </form>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, reactive, watch } from "vue";
import { PencilLine, X } from "lucide-vue-next";
import { useToast } from "@/composables/useToast";
import type {
  CorrectablePayment,
  CorrectionInput,
  PaymentCancelReason,
} from "@/types/settlements";

const props = defineProps<{
  modelValue: boolean;
  payment: CorrectablePayment | null;
  methodLabels: Record<string, string>;
  /** الطرق المسموحة لسند على درج وردية (غائب = كل الطرق) */
  shiftMethods?: string[];
  /** «العميل» أو «المورد» */
  partyLabel: string;
  parties: { id: string; name: string }[];
  loading?: boolean;
}>();

const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  confirm: [input: CorrectionInput];
}>();

const toast = useToast();

const form = reactive({
  reason: "" as PaymentCancelReason | "",
  reasonNote: "",
  partyId: "",
  amount: "" as number | "",
  paymentDate: "",
  method: "",
  reference: "",
  note: "",
});

/** سند على درج وردية يبقى على الدرج: نقدي/شبكة للعميل، نقدي للمورد */
const methods = computed(() => {
  const all = Object.keys(props.methodLabels);
  // طريقة السند الحالية تبقى متاحة ولو لم تكن في قائمة النماذج (التوصيل مثلاً)
  if (props.payment && !all.includes(props.payment.method)) {
    all.push(props.payment.method);
  }
  return props.payment?.shiftId && props.shiftMethods
    ? all.filter((m) => props.shiftMethods!.includes(m))
    : all;
});

const otherParties = computed(() =>
  props.parties.filter((p) => p.id !== props.payment?.partyId),
);

watch(
  () => props.modelValue,
  (open) => {
    if (!open || !props.payment) return;
    Object.assign(form, {
      reason: "",
      reasonNote: "",
      partyId: "",
      amount: props.payment.amount,
      paymentDate: props.payment.paymentDate.slice(0, 10),
      method: props.payment.method,
      reference: props.payment.reference ?? "",
      note: props.payment.note ?? "",
    });
  },
);

const close = () => {
  if (!props.loading) emit("update:modelValue", false);
};

const submit = () => {
  const old = props.payment;
  if (!old || !form.reason) return;
  const changed =
    roundMoney(Number(form.amount)) !== roundMoney(old.amount) ||
    form.paymentDate !== old.paymentDate.slice(0, 10) ||
    form.method !== old.method ||
    form.reference !== (old.reference ?? "") ||
    form.note !== (old.note ?? "") ||
    (form.reason === "wrong_party" && !!form.partyId);
  if (!changed) {
    toast.error("لم يتغير شيء في السند");
    return;
  }
  emit("confirm", {
    reason: form.reason,
    reasonNote: form.reasonNote || undefined,
    amount: Number(form.amount),
    paymentDate: form.paymentDate,
    method: form.method,
    reference: form.reference,
    note: form.note,
    partyId:
      form.reason === "wrong_party" && form.partyId ? form.partyId : undefined,
  });
};
</script>

<style scoped lang="scss">
.correct__current {
  padding: $space-3;
  background: $stb-surface-2;
  border-radius: $radius-md;
}
</style>
