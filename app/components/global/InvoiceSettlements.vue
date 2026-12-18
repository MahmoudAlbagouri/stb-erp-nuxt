<!--
  سندات الدفع التي غطّت فاتورة (بيع أو شراء): سند على الفاتورة نفسها، أو جزء من
  دفعة على الحساب وزّعها النظام (أو المستخدم) عليها. يجيب عن «دفع ولا لأ؟».
-->
<template>
  <section v-if="settlements?.length" class="doc-section">
    <h4 class="doc-section__title">{{ title }}</h4>
    <div class="doc-lines" style="--doc-cols: 1.3fr 1fr 1fr 1fr">
      <div class="doc-lines__head">
        <span>السند</span>
        <span>التاريخ</span>
        <span>الطريقة</span>
        <span>المبلغ</span>
      </div>
      <div
        v-for="s in settlements"
        :key="`${s.paymentId}-${s.kind}`"
        class="doc-lines__row"
      >
        <div class="doc-cell">
          <code class="doc-code">{{ s.number }}</code>
          <span class="doc-cell__sub">
            {{ s.kind === "direct" ? "على الفاتورة" : "من دفعة على الحساب" }}
          </span>
        </div>
        <div>
          <span class="doc-lines__label">التاريخ</span>
          <span class="doc-num">{{ formatDate(s.paymentDate) }}</span>
        </div>
        <div>
          <span class="doc-lines__label">الطريقة</span>
          <span>{{ methodLabels[s.method] ?? s.method }}</span>
        </div>
        <div>
          <span class="doc-lines__label">المبلغ</span>
          <span class="doc-money">{{ formatCurrency(s.amount) }}</span>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { InvoiceSettlement } from "@/types/settlements";

withDefaults(
  defineProps<{
    settlements?: InvoiceSettlement[] | null;
    /** تسميات طرق الدفع (تختلف بين المبيعات والمشتريات) */
    methodLabels: Record<string, string>;
    title?: string;
  }>(),
  { settlements: null, title: "سندات الدفع" },
);
</script>
