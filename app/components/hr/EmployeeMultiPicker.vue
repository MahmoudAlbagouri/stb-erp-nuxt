<!-- اختيار أكثر من موظف: بحث، والمختار يبقى ظاهراً في الأعلى أياً كان البحث -->
<template>
  <div class="multi-pick">
    <input
      v-model="term"
      type="search"
      class="form-input"
      placeholder="ابحث باسم الموظف أو كوده..."
      aria-label="بحث في الموظفين"
    />
    <div class="multi-pick__list">
      <label v-for="emp in shown" :key="emp.id" class="multi-pick__row">
        <input v-model="picked" type="checkbox" :value="emp.id" />
        <span>{{ emp.fullName }}</span>
        <span v-if="leaving(emp)" class="badge badge--terminated"
          >إنهاء خدمة</span
        >
        <small>{{ emp.employeeCode }}</small>
      </label>
      <p v-if="!shown.length" class="multi-pick__empty">لا يوجد موظف بهذا البحث</p>
    </div>
    <small v-if="hidden" class="multi-pick__empty"
      >يوجد {{ hidden }} غيرهم: اكتب اسماً لتصل إليه</small
    >
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import type { EmployeeOption } from "@/types";

const MAX_SHOWN = 60;

const picked = defineModel<string[]>({ required: true });
const props = defineProps<{ employees: EmployeeOption[] }>();

const term = ref("");
const matched = computed(() => {
  const chosen = new Set(picked.value);
  const rows = props.employees.filter(
    (emp) =>
      chosen.has(emp.id) || matchesSearch(term.value, employeeSearch(emp)),
  );
  // ترتيب ثابت داخل كل مجموعة: المختار أولاً
  return [
    ...rows.filter((emp) => chosen.has(emp.id)),
    ...rows.filter((emp) => !chosen.has(emp.id)),
  ];
});
const limit = computed(() => Math.max(MAX_SHOWN, picked.value.length));
const shown = computed(() => matched.value.slice(0, limit.value));
const hidden = computed(() => matched.value.length - shown.value.length);
const leaving = (emp: EmployeeOption) =>
  emp.status === "terminated" || !!emp.terminationDate;
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;

.multi-pick {
  flex: 1;
  min-width: 0;

  &__list {
    max-height: 220px;
    margin-top: $space-2;
    overflow-y: auto;
    border: 1px solid $stb-border;
    border-radius: $radius-md;
  }

  &__row {
    display: flex;
    align-items: center;
    gap: $space-2;
    padding: $space-2 $space-3;
    cursor: pointer;

    small {
      margin-inline-start: auto;
      color: $stb-text-muted;
    }
  }

  &__empty {
    padding: $space-2 $space-3;
    font-size: $font-size-xs;
    color: $stb-text-muted;
  }
}
</style>
