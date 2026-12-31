<!-- الدفعات المسددة: العدد وشريطه -->
<template>
  <span class="hr-progress">
    <span>{{ paid }} / {{ total }}</span>
    <span class="hr-progress__track" aria-hidden="true">
      <span :class="{ 'is-complete': paid >= total }" :style="{ width }" />
    </span>
  </span>
</template>

<script setup lang="ts">
import { computed } from "vue";

const props = defineProps<{ paid: number; total: number }>();
const width = computed(
  () => `${Math.min(100, Math.round((props.paid / (props.total || 1)) * 100))}%`,
);
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;

.hr-progress {
  display: inline-flex;
  flex-direction: column;
  gap: $space-1;
  min-width: 5rem;
  font-variant-numeric: tabular-nums;

  &__track {
    height: 4px;
    overflow: hidden;
    background: $stb-surface-3;
    border-radius: $radius-full;

    span {
      display: block;
      height: 100%;
      background: $stb-accent;
      border-radius: inherit;

      &.is-complete {
        background: $stb-success;
      }
    }
  }
}
</style>
