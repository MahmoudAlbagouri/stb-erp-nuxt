<!-- بطاقة موظف في الهيكل: صورته واسمه ومسماه وقسمه، وحالة حضوره اليوم، وفريقه -->
<template>
  <article
    class="org-card"
    :class="{
      'is-match': match,
      'is-focus': focus,
      'is-dim': dim,
      'is-inactive': node.data.status !== 'active',
      'is-selected': selected,
      'is-drop': dropTarget,
      'is-editing': editing,
    }"
    :style="{ '--org-color': color }"
    :data-org-id="node.data.id"
  >
    <button
      type="button"
      class="org-card__main"
      :aria-label="`${node.data.fullName} — ${node.data.jobTitle ?? 'بلا مسمى'}`"
      @click="emit('open')"
    >
      <span class="org-card__avatar">
        <EmployeeAvatar
          :name="node.data.fullName"
          :photo="node.data.photo"
          :size="40"
        />
        <span
          v-if="presence"
          class="org-card__presence"
          :class="`is-${presence.tone}`"
          :title="presence.label"
        />
      </span>
      <span class="org-card__text">
        <strong>{{ node.data.fullName }}</strong>
        <span class="org-card__job">{{
          node.data.jobTitle || "بلا مسمى وظيفي"
        }}</span>
        <span class="org-card__dept">
          {{ node.data.departmentName || "بلا قسم" }}
          <template v-if="node.data.branchName && showBranch">
            · {{ node.data.branchName }}
          </template>
        </span>
      </span>
    </button>

    <footer class="org-card__foot">
      <span v-if="presence" class="org-card__state" :class="`is-${presence.tone}`">
        {{ presence.label }}
      </span>
      <span v-else class="org-card__code mono" dir="ltr">{{
        node.data.employeeCode
      }}</span>
      <Crown
        v-if="node.data.headOf.length"
        :size="13"
        class="org-card__icon"
        :aria-label="`رئيس ${node.data.headOf.join('، ')}`"
      />
      <Plane
        v-if="node.data.leave && !node.data.leave.current"
        :size="13"
        class="org-card__icon"
        aria-label="له إجازة قادمة"
      />
      <UserX
        v-if="!node.data.hasAccount && node.children.length"
        :size="13"
        class="org-card__icon is-warn"
        aria-label="مدير بلا حساب دخول: لا تصله طلبات فريقه"
      />
    </footer>

    <button
      v-if="node.children.length"
      type="button"
      class="org-card__toggle"
      :aria-expanded="open"
      :title="
        open
          ? 'إخفاء الفريق'
          : `إظهار الفريق: ${node.children.length} مباشر، ${node.total} إجمالاً`
      "
      @click.stop="emit('toggle')"
      @pointerdown.stop
    >
      <Minus v-if="open" :size="13" />
      <template v-else>{{ node.total }}</template>
    </button>
  </article>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { Crown, Minus, Plane, UserX } from "lucide-vue-next";
import EmployeeAvatar from "@/components/global/EmployeeAvatar.vue";
import { presenceOf } from "@/utils/org-presence";
import type { TreeNode } from "@/utils/org-layout";

const props = defineProps<{
  node: TreeNode;
  color: string;
  open: boolean;
  match: boolean;
  focus: boolean;
  dim: boolean;
  selected: boolean;
  dropTarget: boolean;
  editing: boolean;
  showBranch: boolean;
}>();
const emit = defineEmits<{ open: []; toggle: [] }>();

const presence = computed(() => presenceOf(props.node.data));
</script>

<style lang="scss" scoped>
@use "~/assets/scss/mixins" as *;

.org-card {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  border: 1px solid $stb-border-light;
  border-radius: $radius-lg;
  background: $stb-surface-2;
  transition:
    border-color $transition-fast,
    opacity $transition-fast;

  // لون القسم: شريط رفيع أعلى البطاقة
  &::before {
    content: "";
    position: absolute;
    inset: -1px -1px auto;
    height: 3px;
    border-radius: $radius-lg $radius-lg 0 0;
    background: var(--org-color);
  }

  &:hover {
    border-color: $stb-line-strong;
  }

  &.is-editing {
    cursor: grab;
  }

  &.is-dim {
    opacity: 0.3;
  }

  &.is-inactive {
    border-style: dashed;

    .org-card__main {
      opacity: 0.65;
    }
  }

  &.is-match {
    border-color: $stb-accent;
    box-shadow: 0 0 0 1px $stb-accent;
  }

  &.is-selected {
    border-color: $stb-accent;
    background: $stb-brand-soft;
  }

  &.is-drop {
    border-color: $stb-success;
    background: $stb-success-soft;
    box-shadow: 0 0 0 2px $stb-success;
  }

  &.is-focus {
    border-color: $stb-accent;
    box-shadow: 0 0 0 3px $stb-accent;
    animation: org-pulse 1.1s ease-in-out 3;
  }

  &__main {
    @include flex(row, center, flex-start, $space-3);
    flex: 1;
    min-height: 0;
    padding: $space-3 $space-3 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    text-align: start;
    cursor: inherit;

    .org-card:not(.is-editing) & {
      cursor: pointer;
    }

    &:focus-visible {
      outline: 2px solid $stb-focus-ring;
      outline-offset: -2px;
      border-radius: $radius-lg;
    }
  }

  &__avatar {
    position: relative;
    flex-shrink: 0;
    line-height: 0;
  }

  &__presence {
    position: absolute;
    inset-block-end: 0;
    inset-inline-end: 0;
    width: 11px;
    height: 11px;
    border: 2px solid $stb-surface-2;
    border-radius: $radius-full;
    background: $stb-text-muted;

    &.is-good {
      background: $stb-success;
    }
    &.is-warn {
      background: $stb-warning;
    }
    &.is-bad {
      background: $stb-danger;
    }
    &.is-info {
      background: $stb-info;
    }
  }

  &__text {
    display: flex;
    flex-direction: column;
    min-width: 0;
    line-height: 1.35;

    > * {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    strong {
      font-size: $font-size-sm;
      font-weight: 600;
      color: $stb-text-primary;
    }
  }

  &__job {
    color: $stb-text-secondary;
    font-size: $font-size-xs;
  }

  &__dept {
    color: $stb-text-muted;
    font-size: 11px;
  }

  &__foot {
    @include flex(row, center, flex-start, $space-2);
    flex-shrink: 0;
    height: 26px;
    padding: 0 $space-3 $space-1;
    font-size: 11px;
  }

  &__state {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    color: $stb-text-muted;
    text-overflow: ellipsis;
    white-space: nowrap;

    &.is-good {
      color: $stb-success;
    }
    &.is-warn {
      color: $stb-warning;
    }
    &.is-bad {
      color: $stb-danger;
    }
    &.is-info {
      color: $stb-info;
    }
  }

  &__code {
    flex: 1;
    color: $stb-text-muted;
  }

  &__icon {
    flex-shrink: 0;
    color: $stb-text-muted;

    &.is-warn {
      color: $stb-warning;
    }
  }

  &__toggle {
    position: absolute;
    inset-block-end: -12px;
    inset-inline-start: 50%;
    z-index: 1;
    @include flex(row, center, center);
    min-width: 24px;
    height: 24px;
    padding: 0 $space-1;
    transform: translateX(50%);
    border: 1px solid $stb-border-light;
    border-radius: $radius-full;
    background: $stb-surface-2;
    color: $stb-text-secondary;
    font-size: 11px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    cursor: pointer;

    &:hover {
      border-color: $stb-accent;
      color: $stb-accent;
    }

    &:focus-visible {
      outline: 2px solid $stb-focus-ring;
      outline-offset: 1px;
    }
  }
}

@keyframes org-pulse {
  50% {
    box-shadow: 0 0 0 6px color-mix(in srgb, $stb-accent 35%, transparent);
  }
}

@media (prefers-reduced-motion: reduce) {
  .org-card.is-focus {
    animation: none;
  }
}
</style>
