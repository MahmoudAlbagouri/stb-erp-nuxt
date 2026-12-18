<!--
  PosDrawerPaymentModal — قبض من عميل على حسابه، أو سداد لمورد من الدرج (مندوبه
  يقبض من الكاشير). يعمل بلا إنترنت: السند يُطبع ويُرفع مع الطابور، ويدخل في
  «المفترض في الدرج» فلا يظهر عجزاً ولا زيادة عند التقفيل.
-->
<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="modelValue" class="modal-overlay" @click.self="close">
        <div class="modal doc-modal doc-modal--sm">
          <div class="modal__header">
            <h3>
              <HandCoins :size="20" class="doc-modal__icon" />
              {{ kind === "customer" ? "قبض من عميل" : "سداد لمورد" }}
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
            <div
              v-if="pos.features.customerPayments && pos.features.supplierPayments"
              class="pos-toggle"
            >
              <button
                type="button"
                :class="{ 'is-active': kind === 'customer' }"
                @click="setKind('customer')"
              >
                <ArrowDownToLine :size="16" /> قبض من عميل
              </button>
              <button
                type="button"
                :class="{ 'is-active': kind === 'supplier' }"
                @click="setKind('supplier')"
              >
                <ArrowUpFromLine :size="16" /> سداد لمورد
              </button>
            </div>

            <div class="form-group">
              <label>{{ kind === "customer" ? "العميل" : "المورد" }} *</label>
              <PosPartyPicker
                ref="picker"
                v-model="form.partyId"
                :options="parties"
                :placeholder="
                  kind === 'customer'
                    ? 'ابحث بالاسم أو الهاتف...'
                    : 'ابحث باسم المورد أو كوده...'
                "
              />
              <small v-if="form.partyId" class="doc-hint">
                <template v-if="kind === 'customer'">
                  {{ balance >= 0 ? "عليه الآن" : "له رصيد" }}:
                </template>
                <template v-else>
                  {{ balance >= 0 ? "المستحق له الآن" : "مدين لنا" }}:
                </template>
                <strong>{{ formatCurrency(Math.abs(balance)) }}</strong>
              </small>
              <small
                v-else-if="kind === 'supplier' && !pos.suppliers.length"
                class="doc-hint"
              >
                لا موردين على الشاشة بعد — تنزل قائمتهم مع أول اتصال
              </small>
            </div>

            <div class="form-group">
              <label>المبلغ ({{ currencyLabel() }}) *</label>
              <div class="pos-payment__amount">
                <StbNumberInput
                  v-model.number="form.amount"
                  class="form-input"
                  min="0"
                  :step="moneyStep()"
                  required
                />
                <button
                  v-if="form.partyId && balance > 0"
                  type="button"
                  class="btn btn--sm btn--ghost"
                  @click="form.amount = fullAmount"
                >
                  {{ kind === "customer" ? "كل ما عليه" : "كل المستحق" }}
                </button>
              </div>
            </div>

            <div
              v-if="kind === 'customer' && pos.features.cardPayments"
              class="pos-toggle"
            >
              <button
                type="button"
                :class="{ 'is-active': form.method === 'cash' }"
                @click="form.method = 'cash'"
              >
                نقدي
              </button>
              <button
                type="button"
                :class="{ 'is-active': form.method === 'card' }"
                @click="form.method = 'card'"
              >
                شبكة / بطاقة
              </button>
            </div>

            <div class="form-group">
              <label>رقم المرجع</label>
              <input
                v-model.trim="form.reference"
                class="form-input"
                dir="ltr"
                maxlength="80"
                :placeholder="
                  form.method === 'card' ? 'رقم عملية الشبكة' : 'اختياري'
                "
              />
            </div>
            <div class="form-group">
              <label>ملاحظة</label>
              <input
                v-model.trim="form.note"
                class="form-input"
                maxlength="300"
                :placeholder="
                  kind === 'supplier' ? 'مثال: استلمها المندوب فلان' : ''
                "
              />
            </div>

            <div v-if="form.method === 'cash'" class="doc-totals">
              <span>المفترض في الدرج بعدها</span>
              <strong class="doc-money">{{ formatCurrency(after) }}</strong>
            </div>
            <p v-if="after < 0" class="form-error">
              المبلغ أكبر من المفترض في الدرج
            </p>

            <div class="modal__footer">
              <button type="button" class="btn btn--ghost" @click="close">
                إلغاء
              </button>
              <button
                type="submit"
                class="btn btn--primary"
                :class="{ 'btn--loading': busy }"
                :disabled="busy || after < 0 || !form.partyId"
              >
                {{ kind === "customer" ? "تسجيل القبض" : "تسجيل السداد" }}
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
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  HandCoins,
  X,
} from "lucide-vue-next";
import { sumAmounts } from "@/pos/calc";
import { usePosStore } from "@/stores/pos";

export interface DrawerPaymentInput {
  kind: "customer" | "supplier";
  partyId: string;
  amount: number;
  method: "cash" | "card";
  reference?: string;
  note?: string;
}

const props = defineProps<{
  modelValue: boolean;
  /** النوع المفتوح به أولاً (المتاح منهما إن كان أحدهما مقفلاً) */
  initialKind?: "customer" | "supplier";
  /** عميل يُختار مسبقاً (عميل الفاتورة الجارية) */
  customerId?: string;
  busy?: boolean;
}>();

const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  /** الصفحة تطلب موافقة المشرف إن لزمت ثم تسجّل السند وتطبعه */
  submit: [input: DrawerPaymentInput];
}>();

const pos = usePosStore();
const picker = ref<{ focus: () => void } | null>(null);
const kind = ref<"customer" | "supplier">("customer");
const form = reactive({
  partyId: "",
  amount: "" as number | "",
  method: "cash" as "cash" | "card",
  reference: "",
  note: "",
});

const parties = computed(() =>
  kind.value === "customer"
    ? pos.customers.map((c) => ({
        id: c.id,
        name: c.name,
        phone: c.phone,
        code: c.taxNumber,
      }))
    : pos.suppliers.map((s) => ({
        id: s.id,
        name: s.name,
        phone: s.phone,
        code: s.code,
      })),
);

/** ما على العميل / المستحق للمورد كما تعرفه الشاشة الآن */
const balance = computed(() =>
  !form.partyId
    ? 0
    : kind.value === "customer"
      ? pos.customerBalance(form.partyId)
      : pos.supplierBalance(form.partyId),
);
const fullAmount = computed(() => Math.max(0, balance.value));

/** الدرج بعد السند: القبض النقدي يزيده، والسداد ينقصه، والشبكة لا تغيّره */
const after = computed(() => {
  const amount = Number(form.amount) || 0;
  if (form.method !== "cash") return pos.shiftSummary.expectedCash;
  return sumAmounts([
    pos.shiftSummary.expectedCash,
    kind.value === "customer" ? amount : -amount,
  ]);
});

const setKind = (next: "customer" | "supplier") => {
  kind.value = next;
  Object.assign(form, { partyId: "", amount: "", method: "cash" });
};

watch(
  () => props.modelValue,
  async (open) => {
    if (!open) return;
    const canCustomer = pos.features.customerPayments;
    kind.value =
      props.initialKind === "supplier" || !canCustomer
        ? "supplier"
        : "customer";
    Object.assign(form, {
      partyId: kind.value === "customer" ? (props.customerId ?? "") : "",
      amount: "",
      method: "cash",
      reference: "",
      note: "",
    });
    await nextTick();
    if (!form.partyId) picker.value?.focus();
  },
);

const close = () => {
  if (!props.busy) emit("update:modelValue", false);
};

const submit = () => {
  if (!form.partyId || !(Number(form.amount) > 0) || after.value < 0) return;
  emit("submit", {
    kind: kind.value,
    partyId: form.partyId,
    amount: Number(form.amount),
    method: kind.value === "supplier" ? "cash" : form.method,
    reference: form.reference || undefined,
    note: form.note || undefined,
  });
};
</script>

<style scoped lang="scss">
.pos-payment__amount {
  display: flex;
  gap: $space-2;
  align-items: center;

  .form-input {
    flex: 1;
  }
}
</style>
