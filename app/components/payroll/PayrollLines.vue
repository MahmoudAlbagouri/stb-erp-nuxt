<!-- بنود خانة في كشف المسير: اسم كل بند ومبلغه -->
<template>
  <ul v-if="lines.length" class="pay-lines">
    <li v-for="(line, index) in lines" :key="index">
      <span>
        {{ line.label }}
        <small v-if="line.note">{{ line.note }}</small>
      </span>
      <b>{{ formatCurrency(line.amount) }}</b>
    </li>
  </ul>
</template>

<script setup lang="ts">
import type { PayrollLineView } from "@/utils/payroll-lines";

defineProps<{ lines: PayrollLineView[] }>();
</script>

<style lang="scss" scoped>
.pay-lines {
  min-width: 190px;
  margin: 6px 0 0;
  padding: 0;
  list-style: none;
  color: $stb-text-secondary;
  font-size: $font-size-xs;
  font-weight: 400;

  li {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: $space-3;
    padding: 2px 0;
    text-align: start;
  }
  b {
    font-weight: 500;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  small {
    display: block;
    color: $stb-text-muted;
    font-size: 11px;
  }
}
</style>
