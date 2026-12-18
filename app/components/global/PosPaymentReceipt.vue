<!--
  PosPaymentReceipt — سند قبض من عميل أو سند صرف لمورد على الورق الحراري
  (نفس تنسيق تقرير الوردية). مخفي على الشاشة ويظهر وحده عند الطباعة.
  الاستخدام: ref ثم print(payment, header).
-->
<template>
  <Teleport to="body">
    <div v-if="payment" class="print-area shift-report" dir="rtl">
      <img v-if="logo" :src="logo" alt="" class="shift-report__logo" />
      <h1>{{ header.company }}</h1>
      <p v-if="header.branch">{{ header.branch }}</p>
      <h2>
        {{ payment.kind === "customer" ? "سند قبض" : "سند صرف لمورد" }}
      </h2>

      <div class="shift-report__rows">
        <div>
          <span>رقم السند</span><span dir="ltr">{{ payment.number }}</span>
        </div>
        <div>
          <span>التاريخ</span>
          <span dir="ltr">{{ formatDateTime(payment.occurredAt) }}</span>
        </div>
        <div>
          <span>{{ payment.kind === "customer" ? "استلمنا من" : "صُرف إلى" }}</span>
          <span>{{ payment.partyName }}</span>
        </div>
        <div class="is-strong">
          <span>المبلغ ({{ currencyLabel() }})</span>
          <span dir="ltr">{{ formatMoney(payment.amount) }}</span>
        </div>
        <div>
          <span>طريقة الدفع</span>
          <span>{{ payment.method === "card" ? "شبكة / بطاقة" : "نقداً" }}</span>
        </div>
        <div v-if="payment.reference">
          <span>المرجع</span><span dir="ltr">{{ payment.reference }}</span>
        </div>
        <div v-if="payment.balanceAfter !== null">
          <span>{{ balanceLabel }}</span>
          <span dir="ltr">{{ formatMoney(Math.abs(payment.balanceAfter)) }}</span>
        </div>
        <div>
          <span>الكاشير</span><span>{{ header.cashier || "—" }}</span>
        </div>
        <div v-if="payment.approvedBy">
          <span>بموافقة</span><span>{{ payment.approvedBy }}</span>
        </div>
      </div>

      <p v-if="payment.note" class="shift-report__rows">
        ملاحظة: {{ payment.note }}
      </p>

      <div class="shift-report__sign">
        <span>{{ payment.kind === "customer" ? "المستلم" : "الصارف" }}</span>
        <span>{{ payment.kind === "customer" ? "العميل" : "المستلم" }}</span>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, ref } from "vue";
import type { DrawerPayment } from "@/pos/types";

export interface PaymentReceiptHeader {
  company: string;
  branch: string;
  cashier: string;
}

/** شعار الشركة (Data URL) من نسخة الجهاز */
defineProps<{ logo?: string | null }>();

const payment = ref<DrawerPayment | null>(null);
const header = ref<PaymentReceiptHeader>({
  company: "",
  branch: "",
  cashier: "",
});

/** الرصيد بعد السند كما عرفته الشاشة لحظتها */
const balanceLabel = computed(() => {
  const value = payment.value?.balanceAfter ?? 0;
  if (payment.value?.kind === "supplier") {
    return value >= 0 ? "المتبقي له" : "مدين لنا";
  }
  return value >= 0 ? "المتبقي عليه" : "رصيد له";
});

const print = async (data: DrawerPayment, info: PaymentReceiptHeader) => {
  payment.value = data;
  header.value = info;
  const style = document.createElement("style");
  style.textContent = "@page { size: 80mm auto; margin: 3mm; }";
  document.head.appendChild(style);
  await nextTick();
  await Promise.all(
    Array.from(
      document.querySelectorAll<HTMLImageElement>(".shift-report img"),
    ).map((img) => img.decode?.().catch(() => {})),
  );
  window.print();
  style.remove();
  payment.value = null;
};

defineExpose({ print });
</script>
