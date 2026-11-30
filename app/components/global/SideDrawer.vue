<!--
  درج جانبي مشترك: رأس بعنوان وأيقونة، جسم يتمرر، وتذييل اختياري. يُغلق بـ Esc
  وبالضغط خارجه، ويعيد التركيز لمن فتحه.
    <SideDrawer v-model="open" title="تفاصيل الطلب">...</SideDrawer>
-->
<template>
  <!-- في المتصفح وحده: درج مغلق لا يُرسم على السيرفر -->
  <ClientOnly>
    <Teleport to="body">
      <Transition name="side-drawer">
        <div
          v-if="modelValue"
          class="side-drawer"
          :style="{ '--drawer-width': width }"
          @click.self="close"
        >
          <aside
            ref="panel"
            class="side-drawer__panel"
            role="dialog"
            aria-modal="true"
            :aria-label="title"
            tabindex="-1"
          >
            <header class="side-drawer__head">
              <component :is="icon" v-if="icon" :size="18" />
              <h3>{{ title }}</h3>
              <slot name="head" />
              <button
                type="button"
                class="btn btn--icon btn--ghost"
                aria-label="إغلاق"
                @click="close"
              >
                <X :size="18" />
              </button>
            </header>
            <div class="side-drawer__body"><slot /></div>
            <footer v-if="$slots.footer" class="side-drawer__foot">
              <slot name="footer" />
            </footer>
          </aside>
        </div>
      </Transition>
    </Teleport>
  </ClientOnly>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch, type Component } from "vue";
import { X } from "lucide-vue-next";

const props = withDefaults(
  defineProps<{
    modelValue: boolean;
    title: string;
    icon?: Component;
    width?: string;
  }>(),
  { icon: undefined, width: "480px" },
);
const emit = defineEmits<{ "update:modelValue": [value: boolean] }>();

const panel = ref<HTMLElement | null>(null);
let opener: HTMLElement | null = null;

const close = () => emit("update:modelValue", false);
const onKey = (event: KeyboardEvent) => {
  // نافذة فوق الدرج (تأكيد، معاينة ملف) تُغلق قبله
  if (event.key !== "Escape" || document.querySelector(".modal-overlay")) {
    return;
  }
  event.stopPropagation();
  close();
};

watch(
  () => props.modelValue,
  async (open) => {
    if (!import.meta.client) return;
    if (open) {
      opener = document.activeElement as HTMLElement | null;
      window.addEventListener("keydown", onKey);
      await nextTick();
      panel.value?.focus({ preventScroll: true });
    } else {
      window.removeEventListener("keydown", onKey);
      opener?.focus?.({ preventScroll: true });
      opener = null;
    }
  },
  { immediate: true },
);
onBeforeUnmount(() => {
  if (import.meta.client) window.removeEventListener("keydown", onKey);
});
</script>

<style lang="scss">
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.side-drawer {
  position: fixed;
  inset: 0;
  z-index: $z-modal;
  background: $stb-scrim;

  &__panel {
    position: absolute;
    inset-block: 0;
    inset-inline-end: 0;
    display: flex;
    flex-direction: column;
    width: min(var(--drawer-width), 100%);
    background: $stb-surface-2;
    border-inline-start: 1px solid $stb-border;
    box-shadow: $shadow-lg;
    outline: none;
  }

  &__head {
    @include flex(row, center, flex-start, $space-3);
    flex-shrink: 0;
    padding: $space-3 $space-5;
    border-bottom: 1px solid $stb-border;

    > svg {
      flex-shrink: 0;
      color: $stb-text-muted;
    }

    h3 {
      flex: 1;
      min-width: 0;
      margin: 0;
      overflow: hidden;
      font-size: $font-size-base;
      font-weight: 600;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }

  &__body {
    flex: 1;
    min-height: 0;
    padding: $space-5;
    overflow-y: auto;
    @include scrollbar;
  }

  &__foot {
    @include flex(row, center, flex-start, $space-2);
    flex-shrink: 0;
    flex-wrap: wrap;
    padding: $space-3 $space-5;
    padding-bottom: calc(#{$space-3} + var(--safe-bottom, 0px));
    border-top: 1px solid $stb-border;
  }
}

.side-drawer-enter-active,
.side-drawer-leave-active {
  transition: opacity $transition-base;

  .side-drawer__panel {
    transition: transform $transition-base;
  }
}

.side-drawer-enter-from,
.side-drawer-leave-to {
  opacity: 0;

  // الدرج في نهاية السطر (يسار في العربية): يدخل منها
  .side-drawer__panel {
    transform: translateX(-24px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .side-drawer-enter-active,
  .side-drawer-leave-active,
  .side-drawer__panel {
    transition: none !important;
  }
}
</style>
