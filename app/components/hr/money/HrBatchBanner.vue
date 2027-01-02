<!-- تسجيل جماعي بانتظار القرار: يُعتمد أو يُرفض كله مرة واحدة -->
<template>
  <div v-for="batch in batches" :key="batch.id" class="batch">
    <Users :size="16" />
    <span>
      تسجيل جماعي بانتظار الاعتماد: {{ batch.label }} لـ {{ batch.count }} موظف،
      الإجمالي <strong>{{ formatCurrency(batch.amount) }}</strong>
    </span>
    <div class="batch__actions">
      <button
        type="button"
        class="btn btn--success-outline btn--sm"
        @click="emit('approve', batch)"
      >
        <Check :size="14" /> اعتماد الكل
      </button>
      <button
        type="button"
        class="btn btn--danger-outline btn--sm"
        @click="emit('reject', batch)"
      >
        <X :size="14" /> رفض الكل
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Check, Users, X } from "lucide-vue-next";
import type { PendingBatch } from "@/utils/hr-money";

defineProps<{ batches: PendingBatch[] }>();
const emit = defineEmits<{ approve: [PendingBatch]; reject: [PendingBatch] }>();
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;

.batch {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: $space-2;
  margin-bottom: $space-3;
  padding: $space-2 $space-3;
  font-size: $font-size-sm;
  background: $stb-surface-2;
  border: 1px solid $stb-border;
  border-radius: $radius-md;

  strong {
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }

  &__actions {
    display: flex;
    gap: $space-2;
    margin-inline-start: auto;
  }
}
</style>
