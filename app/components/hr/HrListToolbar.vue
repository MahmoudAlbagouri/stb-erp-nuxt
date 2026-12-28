<!--
  HrListToolbar — شريط قوائم الموارد البشرية: بحث، وفلاتر (slot)، ومسحها.
  يعمل مع useListView.

  <HrListToolbar :list="list" placeholder="ابحث باسم الموظف أو كوده...">
    <select v-model="list.filters.status" class="form-select">…</select>
  </HrListToolbar>
-->
<template>
  <div class="hr-toolbar">
    <div class="hr-toolbar__search">
      <Search :size="16" class="hr-toolbar__icon" />
      <!-- eslint-disable-next-line vue/no-mutating-props -->
      <input
        v-model="list.query"
        type="search"
        class="form-input"
        :placeholder="placeholder"
        :aria-label="placeholder"
        autocomplete="off"
      />
    </div>
    <slot />
    <button
      v-if="list.isFiltered"
      type="button"
      class="btn btn--ghost btn--sm"
      @click="list.clear()"
    >
      <X :size="14" /> مسح
    </button>
    <div v-if="$slots.actions" class="hr-toolbar__actions">
      <slot name="actions" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { Search, X } from "lucide-vue-next";

withDefaults(
  defineProps<{
    list: { query: string; isFiltered: boolean; clear: () => void };
    placeholder?: string;
  }>(),
  { placeholder: "ابحث باسم الموظف أو كوده..." },
);
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;

.hr-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: $space-2;
  margin-bottom: $space-4;

  &__search {
    position: relative;
    flex: 1 1 16rem;
    max-width: 26rem;

    .form-input {
      width: 100%;
      padding-inline-start: 2.25rem;
    }
  }

  &__icon {
    position: absolute;
    inset-inline-start: $space-3;
    top: 50%;
    transform: translateY(-50%);
    color: $stb-text-muted;
    pointer-events: none;
  }

  &__actions {
    display: flex;
    gap: $space-2;
    margin-inline-start: auto;
  }

  :slotted(.form-select) {
    width: auto;
    min-width: 9rem;
  }
}

@media (max-width: 640px) {
  .hr-toolbar {
    &__search {
      flex-basis: 100%;
      max-width: none;
    }

    // زر العرض مخفي على الفون: لا يبقى له فراغ
    &__actions:has(> .view-switch:only-child) {
      display: none;
    }

    :slotted(.form-select) {
      flex: 1 1 8rem;
      min-width: 0;
    }
  }
}
</style>
