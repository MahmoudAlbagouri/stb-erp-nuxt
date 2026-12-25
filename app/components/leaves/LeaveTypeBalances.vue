<!--
  أرصدة الموظف من أنواع الإجازات غير السنوية في سنة خدمته الحالية: ما أخذه،
  وما ينتظر الاعتماد، وما بقي، ومتى يحق له ما لم يبلغ مدته.
-->
<template>
  <div v-if="rows.length" class="type-balances">
    <h4>أنواع الإجازات في سنة الخدمة الحالية</h4>
    <div class="grid">
      <div v-for="b in rows" :key="b.leaveTypeId" class="item">
        <span class="item__name">{{ b.name }}</span>
        <strong v-if="b.eligibleFrom" class="item__value muted">
          يحق من {{ formatDate(`${b.eligibleFrom}T00:00:00`) }}
        </strong>
        <strong v-else class="item__value">
          {{ b.remainingDays === null ? "بلا حد سنوي" : `باقٍ ${daysText(b.remainingDays)}` }}
        </strong>
        <small class="item__meta">
          أخذ {{ daysText(b.usedDays) }}
          <template v-if="b.pendingDays"> · ينتظر {{ daysText(b.pendingDays) }}</template>
          <template v-if="b.maxTimes"> · {{ b.timesUsed }} من {{ b.maxTimes }} مرات في الخدمة</template>
        </small>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useLeavesStore } from "@/stores/leaves";
import type { LeaveTypeBalance } from "@/types";

const props = defineProps<{ employeeId: string }>();
const store = useLeavesStore();
const balances = ref<LeaveTypeBalance[]>([]);

/** السنوية لها بطاقتها: هنا بقية الأنواع */
const rows = computed(() => balances.value.filter((b) => b.kind !== "annual"));

const load = async () => {
  try {
    balances.value = await store.employeeBalances(props.employeeId);
  } catch {
    balances.value = [];
  }
};
watch(() => props.employeeId, load);
onMounted(load);
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.type-balances {
  margin-top: $space-4;
  padding-top: $space-4;
  border-top: 1px solid $stb-border;
  h4 {
    margin: 0 0 $space-3;
    font-size: $font-size-sm;
    color: $stb-text-secondary;
  }
}
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
  gap: $space-2;
}
.item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: $space-3;
  border-radius: $radius-md;
  background: rgba($stb-accent, 0.05);
  &__name {
    font-size: $font-size-xs;
    color: $stb-text-muted;
  }
  &__value {
    font-size: $font-size-sm;
    &.muted {
      color: $stb-text-muted;
    }
  }
  &__meta {
    font-size: $font-size-xs;
    color: $stb-text-muted;
  }
}
</style>
