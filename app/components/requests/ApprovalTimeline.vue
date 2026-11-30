<!-- مسار اعتماد الطلب حسب الهيكل: من قدّمه، من عليه القرار، ومن قرر وبأي صفة -->
<template>
  <ol class="approval">
    <li
      v-for="step in steps"
      :key="step.id"
      class="approval__step"
      :class="`is-${step.status}`"
    >
      <span class="approval__dot">
        <component :is="iconOf(step)" :size="14" />
      </span>
      <div class="approval__body">
        <p class="approval__title">
          {{ stepTitle(step) }}
          <span class="approval__state">{{ STATE[step.status] }}</span>
        </p>
        <p v-if="step.decidedByName || step.status === 'done'" class="approval__who">
          <strong>{{ step.decidedByName || "النظام" }}</strong>
          <template v-if="step.kind !== 'submitted' && step.capacity">
            بصفته {{ CAPACITY_LABEL[step.capacity] }}
            <template v-if="step.onBehalfOf">({{ step.onBehalfOf }})</template>
          </template>
        </p>
        <p v-else-if="step.status === 'pending'" class="approval__who">
          بانتظار
          <strong>{{ step.approverName || "صاحب صلاحية الاعتماد" }}</strong>
        </p>
        <p v-else-if="step.approverName" class="approval__who">
          {{ step.approverName }} — حُسم الطلب قبل دوره
        </p>
        <p
          v-if="
            step.kind === 'manager' &&
            step.decidedByName &&
            step.approverName &&
            step.approverName !== step.decidedByName
          "
          class="approval__note"
        >
          كان منتظَراً من {{ step.approverName }}
        </p>
        <p v-if="step.reasonCode" class="approval__note">
          السبب: {{ REJECT_REASON_LABEL[step.reasonCode] }}
        </p>
        <p v-if="step.notes" class="approval__note">«{{ step.notes }}»</p>
        <time v-if="step.decidedAt" class="approval__time">
          {{ formatDateTime(step.decidedAt) }}
        </time>
      </div>
    </li>
  </ol>
</template>

<script setup lang="ts">
import { Check, Clock, Minus, Send, X } from "lucide-vue-next";
import {
  CAPACITY_LABEL,
  REJECT_REASON_LABEL,
  stepTitle,
} from "@/utils/requests";
import type { ApprovalStep } from "@/types/hr";

defineProps<{ steps: ApprovalStep[] }>();

const STATE: Record<ApprovalStep["status"], string> = {
  done: "تم",
  pending: "بانتظار القرار",
  approved: "وافق",
  rejected: "رفض",
  skipped: "تُجووز",
};

const iconOf = (step: ApprovalStep) =>
  ({
    done: Send,
    pending: Clock,
    approved: Check,
    rejected: X,
    skipped: Minus,
  })[step.status];
</script>

<style lang="scss" scoped>
@use "~/assets/scss/mixins" as *;

.approval {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;

  &__step {
    position: relative;
    @include flex(row, flex-start, flex-start, $space-3);
    padding-bottom: $space-4;

    // الخط الواصل بين الخطوات
    &:not(:last-child)::before {
      content: "";
      position: absolute;
      inset-block: 26px 0;
      inset-inline-start: 12px;
      width: 1px;
      background: $stb-border-light;
    }
  }

  &__dot {
    z-index: 1;
    @include flex(row, center, center);
    flex-shrink: 0;
    width: 25px;
    height: 25px;
    border: 1px solid $stb-border-light;
    border-radius: $radius-full;
    background: $stb-surface-2;
    color: $stb-text-muted;
  }

  .is-approved &__dot,
  .is-done &__dot {
    border-color: $stb-success;
    background: $stb-success-soft;
    color: $stb-success;
  }

  .is-rejected &__dot {
    border-color: $stb-danger;
    background: $stb-danger-soft;
    color: $stb-danger;
  }

  .is-pending &__dot {
    border-color: $stb-warning;
    background: $stb-warning-soft;
    color: $stb-warning;
  }

  &__body {
    flex: 1;
    min-width: 0;
    font-size: $font-size-sm;
  }

  &__title {
    @include flex(row, center, space-between, $space-2);
    margin: 2px 0 0;
    font-weight: 600;
  }

  &__state {
    color: $stb-text-muted;
    font-size: $font-size-xs;
    font-weight: 400;
  }

  &__who,
  &__note {
    margin: 2px 0 0;
    color: $stb-text-secondary;

    strong {
      font-weight: 600;
      color: $stb-text-primary;
    }
  }

  &__note {
    font-size: $font-size-xs;
  }

  &__time {
    color: $stb-text-muted;
    font-size: $font-size-xs;
  }
}
</style>
