<!--
  إجمالي المعتمد حسب النوع (المكافآت والخصومات): يتبع البحث والفلاتر، والضغط على
  نوع يفلتر القائمة به.
-->
<template>
  <div v-if="totals.length" class="type-totals">
    <span class="type-totals__title">المعتمد حسب النوع</span>
    <button
      v-for="item in totals"
      :key="item.key"
      type="button"
      class="type-totals__item"
      :class="{ 'is-active': active === item.key }"
      :aria-pressed="active === item.key"
      @click="active = active === item.key ? '' : item.key"
    >
      {{ item.label }}
      <strong>{{ formatCurrency(item.amount) }}</strong>
      <small>{{ item.count }}</small>
    </button>
  </div>
</template>

<script setup lang="ts">
import type { TypeTotal } from "@/utils/hr-money";

defineProps<{ totals: TypeTotal[] }>();
/** النوع المفلتر به، أو "" */
const active = defineModel<string>({ required: true });
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;

.type-totals {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: $space-2;
  margin-bottom: $space-4;
  font-size: $font-size-xs;

  &__title {
    color: $stb-text-muted;
  }

  &__item {
    display: inline-flex;
    align-items: center;
    gap: $space-2;
    padding: $space-1 $space-3;
    font: inherit;
    color: $stb-text-secondary;
    background: transparent;
    border: 1px solid $stb-border;
    border-radius: $radius-full;
    cursor: pointer;

    &:hover,
    &.is-active {
      border-color: $stb-primary;
    }

    &.is-active {
      background: $stb-brand-soft;
    }

    strong {
      font-weight: 600;
      color: $stb-text-primary;
      font-variant-numeric: tabular-nums;
    }

    small {
      color: $stb-text-muted;
    }
  }
}
</style>
