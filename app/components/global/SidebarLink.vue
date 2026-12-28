<!--
  عنصر في القائمة الجانبية: رابط الصفحة، وعدّادها، وقفل ما خارج الخطة، ونجمة
  تثبيتها أعلى القائمة. يُستخدم في الأقسام ونتائج البحث ونافذة القائمة المطوية.
-->
<template>
  <div class="nav-row" :class="{ 'is-pinned': pinned }">
    <NuxtLink
      :to="item.to"
      class="nav-link"
      :class="{ 'is-active': active, 'is-locked': item.locked }"
      :aria-current="active ? 'page' : undefined"
      :aria-label="iconOnly ? item.label : undefined"
      :title="title"
    >
      <component :is="item.icon" class="nav-link__icon" />
      <template v-if="!iconOnly">
        <span class="nav-link__label">
          {{ item.label }}
          <small v-if="caption">{{ caption }}</small>
        </span>
        <Lock v-if="item.locked" :size="13" class="nav-link__lock" />
      </template>
      <span
        v-if="count && !item.locked"
        :class="iconOnly ? 'nav-link__dot' : 'nav-link__count'"
        :aria-label="`${count} جديد`"
        >{{ iconOnly ? "" : count > 99 ? "99+" : count }}</span
      >
    </NuxtLink>
    <button
      v-if="pinnable && !item.locked"
      type="button"
      class="nav-row__pin"
      :aria-pressed="pinned"
      :aria-label="pinned ? `إلغاء تثبيت ${item.label}` : `تثبيت ${item.label}`"
      :title="pinned ? 'إلغاء التثبيت' : 'تثبيت أعلى القائمة'"
      @click="$emit('pin', item.to)"
    >
      <Star :size="13" />
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { Lock, Star } from "lucide-vue-next";
import type { NavItem } from "@/utils/navigation";

const props = defineProps<{
  item: NavItem & { locked?: boolean };
  active?: boolean;
  /** غير المقروء أو المنتظر */
  count?: number;
  /** اسم القسم تحت العنوان (نتائج البحث) */
  caption?: string;
  pinned?: boolean;
  pinnable?: boolean;
  /** القائمة مطوية: أيقونة واسمها في التلميح */
  iconOnly?: boolean;
}>();
defineEmits<{ pin: [to: string] }>();

const title = computed(() =>
  props.item.locked
    ? "غير متاح في خطتك الحالية — اضغط للتفاصيل"
    : props.iconOnly
      ? props.item.label
      : undefined,
);
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.nav-row {
  position: relative;

  &__pin {
    @include flex(row, center, center);
    position: absolute;
    inset-block: 0;
    inset-inline-end: 6px;
    width: 24px;
    height: 24px;
    margin: auto 0;
    padding: 0;
    border: 0;
    border-radius: $radius-sm;
    background: $stb-surface-3;
    color: $stb-text-muted;
    cursor: pointer;
    opacity: 0;
    transition: opacity $transition-fast;

    &:hover {
      color: $stb-accent;
    }
    &:focus-visible {
      opacity: 1;
    }
  }
  &.is-pinned .nav-row__pin svg {
    fill: currentColor;
    color: $stb-accent;
  }

  @media (hover: hover) {
    &:hover .nav-row__pin {
      opacity: 1;
    }
    // النجمة مكان العدّاد: لا يتراكبان
    &:hover:has(.nav-row__pin) .nav-link__count {
      visibility: hidden;
    }
  }
}

.nav-link {
  @include flex(row, center, flex-start, $space-3);
  position: relative;
  min-height: 36px;
  padding: 6px $space-3;
  border-radius: $radius-md;
  color: $stb-text-secondary;
  font-size: $font-size-sm;
  text-decoration: none;
  transition:
    background-color $transition-fast,
    color $transition-fast;

  &:hover {
    background: $stb-surface-3;
    color: $stb-text-primary;
  }
  &:focus-visible {
    outline: 2px solid $stb-accent;
    outline-offset: -2px;
  }
  &.is-active {
    background: $stb-brand-soft;
    color: $stb-accent;
    font-weight: 600;
  }
  &.is-locked {
    opacity: 0.55;

    &:hover {
      opacity: 0.85;
    }
  }

  &__icon {
    width: 18px;
    height: 18px;
    flex-shrink: 0;
    stroke-width: 1.75px;
  }
  &__label {
    flex: 1;
    min-width: 0;
    line-height: 1.4;

    small {
      display: block;
      font-size: 11px;
      font-weight: 400;
      color: $stb-text-muted;
    }
  }
  &__lock {
    flex-shrink: 0;
    color: $stb-warning;
  }
  &__count {
    flex-shrink: 0;
    min-width: 22px;
    padding: 1px 6px;
    border-radius: $radius-full;
    background: $stb-primary;
    color: #fff;
    font-size: 11px;
    font-weight: 600;
    line-height: 1.5;
    text-align: center;
  }
  &__dot {
    position: absolute;
    top: 6px;
    inset-inline-end: 8px;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: $stb-danger;
  }
}
</style>
