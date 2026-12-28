<!--
  PosMoreMenu — «المزيد» في شريط شاشة الكاشير: ما يُستخدم مرات قليلة في اليوم،
  فيبقى الشريط لأزرار البيع. القائمة نفسها تقررها الصفحة.
-->
<template>
  <div v-if="actions.length" ref="root" class="pos-more">
    <button
      class="btn btn--sm btn--ghost pos-more__btn"
      aria-haspopup="menu"
      :aria-expanded="open"
      @click="open = !open"
    >
      <Ellipsis :size="16" /> <span class="pos-more__label">المزيد</span>
    </button>
    <Transition name="fade-scale">
      <div v-if="open" class="pos-more__list" role="menu">
        <button
          v-for="action in actions"
          :key="action.id"
          type="button"
          role="menuitem"
          class="pos-more__item"
          @click="run(action)"
        >
          <component :is="action.icon" :size="18" />
          <span>{{ action.label }}</span>
          <kbd v-if="action.key" class="pos-key">{{ action.key }}</kbd>
        </button>
      </div>
    </Transition>
  </div>
</template>

<script lang="ts">
import type { Component } from "vue";

export interface PosBarAction {
  id: string;
  label: string;
  icon: Component;
  /** اختصار لوحة المفاتيح */
  key?: string;
  run: () => void;
}
</script>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { Ellipsis } from "lucide-vue-next";

defineProps<{ actions: PosBarAction[] }>();

const root = ref<HTMLElement | null>(null);
const open = ref(false);

const run = (action: PosBarAction) => {
  open.value = false;
  action.run();
};

const onOutside = (event: PointerEvent) => {
  if (!root.value?.contains(event.target as Node)) open.value = false;
};
const onEscape = (event: KeyboardEvent) => {
  if (event.key === "Escape") open.value = false;
};
onMounted(() => {
  document.addEventListener("pointerdown", onOutside);
  document.addEventListener("keydown", onEscape);
});
onBeforeUnmount(() => {
  document.removeEventListener("pointerdown", onOutside);
  document.removeEventListener("keydown", onEscape);
});
</script>

<style lang="scss" scoped>
@use "~/assets/scss/mixins" as *;

.pos-more {
  position: relative;

  &__label {
    @include respond-to("sm") {
      display: none;
    }
  }
  &__list {
    position: absolute;
    top: calc(100% + 8px);
    left: 0;
    z-index: $z-dropdown;
    display: flex;
    flex-direction: column;
    width: 260px;
    max-width: calc(100vw - 24px);
    max-height: calc(100vh - 90px);
    padding: $space-2;
    overflow-y: auto;
    background: $stb-surface-2;
    border: 1px solid $stb-border;
    border-radius: $radius-lg;
    box-shadow: $shadow-lg;
  }
  &__item {
    display: flex;
    align-items: center;
    gap: $space-3;
    min-height: 44px;
    padding: $space-2 $space-3;
    font: inherit;
    font-size: $font-size-sm;
    color: $stb-text-primary;
    text-align: start;
    background: transparent;
    border: 0;
    border-radius: $radius-md;
    cursor: pointer;

    svg {
      flex: none;
      color: $stb-text-secondary;
    }
    .pos-key {
      margin-inline-start: auto;
    }
    &:hover,
    &:focus-visible {
      background: $stb-surface-3;
    }
  }
}
</style>
