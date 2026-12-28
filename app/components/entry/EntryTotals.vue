<!-- الضريبة والإجمالي في الشريط السفلي لصفحة الإدخال -->
<template>
  <div class="entry__totals">
    <slot />
    <span v-if="totals.tax">
      الضريبة <span class="doc-money">{{ formatCurrency(totals.tax) }}</span>
    </span>
    <span class="entry__grand">
      الإجمالي
      <strong class="doc-money">{{ formatCurrency(totals.total) }}</strong>
    </span>
  </div>
</template>

<script setup lang="ts">
defineProps<{ totals: { tax: number; total: number } }>();
</script>
