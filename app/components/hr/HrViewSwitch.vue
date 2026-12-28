<!--
  HrViewSwitch — زرّا «جدول / بطاقات» لقوائم الموارد البشرية (مع useViewMode).
  لا يظهر على الفون: الجداول هناك بطاقات أصلاً.
-->
<template>
  <div class="view-switch" role="group" aria-label="طريقة العرض">
    <button
      v-for="option in OPTIONS"
      :key="option.key"
      type="button"
      :class="{ 'is-active': view === option.key }"
      :aria-pressed="view === option.key"
      @click="view = option.key"
    >
      <component :is="option.icon" :size="15" /> {{ option.label }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { LayoutGrid, Rows3 } from "lucide-vue-next";
import type { ViewMode } from "@/composables/useViewMode";

const OPTIONS = [
  { key: "table", label: "جدول", icon: Rows3 },
  { key: "cards", label: "بطاقات", icon: LayoutGrid },
] as const;

const view = defineModel<ViewMode>({ required: true });
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.view-switch {
  display: inline-flex;
  // أشرطة الفلاتر توزع العرض على أبنائها: هو بعرض محتواه دائماً
  flex: 0 0 auto !important;
  min-width: 0 !important;
  gap: 2px;
  padding: 3px;
  background: $stb-surface-2;
  border: 1px solid $stb-border;
  border-radius: $radius-md;

  button {
    display: inline-flex;
    align-items: center;
    gap: $space-1;
    padding: $space-1 $space-3;
    font: inherit;
    font-size: $font-size-xs;
    line-height: 1.8;
    color: $stb-text-muted;
    background: transparent;
    border: 0;
    border-radius: $radius-sm;
    cursor: pointer;

    &:hover {
      color: $stb-text-primary;
    }

    &.is-active {
      font-weight: 600;
      color: $stb-text-primary;
      background: $stb-surface-3;
    }
  }

  @include respond-to("sm") {
    display: none;
  }
}
</style>
