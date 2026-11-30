<!-- سطر تدقيق واحد: الأكشن ومنفّذه ووقته، وتفاصيل ما تغيّر عند الفتح -->
<template>
  <li class="audit-entry">
    <span class="audit-entry__icon" :class="`tone-${action.tone}`">
      <component :is="action.icon" :size="14" />
    </span>
    <div class="audit-entry__main">
      <p class="audit-entry__title">
        <strong>{{ log.userName || ACTOR_KIND[log.actorKind] || "النظام" }}</strong>
        <span v-if="log.userName && ACTOR_KIND[log.actorKind]" class="audit-entry__kind">
          {{ ACTOR_KIND[log.actorKind] }}
        </span>
        <span class="audit-entry__label">{{ log.label }}</span>
        <span v-if="showEntity && log.entityName" class="audit-entry__entity">
          {{ log.entityName }}
        </span>
      </p>
      <p class="audit-entry__meta">
        <time :datetime="log.createdAt" :title="formatDateTime(log.createdAt)">
          {{ timeAgo(log.createdAt) }} · {{ formatDateTime(log.createdAt) }}
        </time>
        <span v-if="log.ip" dir="ltr" class="mono">{{ log.ip }}</span>
        <button
          v-if="details.length"
          type="button"
          class="audit-entry__toggle"
          :aria-expanded="expanded"
          @click="expanded = !expanded"
        >
          {{ expanded ? "إخفاء" : `ما تغيّر (${changedCount})` }}
          <ChevronDown :size="13" :class="{ 'is-open': expanded }" />
        </button>
      </p>
      <div v-if="expanded" class="audit-entry__changes">
        <div
          v-for="(change, i) in details"
          :key="i"
          class="audit-entry__change"
        >
          <p class="audit-entry__record">
            {{ CHANGE_LABEL[change.action] }} {{ change.entityLabel }}
            <strong v-if="change.name">{{ change.name }}</strong>
          </p>
          <dl v-if="change.fields.length">
            <template v-for="field in change.fields" :key="field.field">
              <dt>{{ field.label }}</dt>
              <dd>
                <del>{{ auditValueText(field.from) }}</del>
                <ArrowLeft :size="12" aria-label="صار" />
                <ins>{{ auditValueText(field.to) }}</ins>
              </dd>
            </template>
          </dl>
        </div>
      </div>
    </div>
  </li>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { ArrowLeft, ChevronDown } from "lucide-vue-next";
import { ACTOR_KIND, AUDIT_ACTION, auditValueText } from "@/utils/audit";
import { timeAgo } from "@/utils/notifications";
import type { AuditLog } from "@/types/hr";

const props = defineProps<{
  log: AuditLog;
  /** يعرض اسم السجل (في صفحة التدقيق العامة) */
  showEntity?: boolean;
}>();

const CHANGE_LABEL = { create: "إضافة", update: "تعديل", delete: "حذف" };

const expanded = ref(false);
const action = computed(() => AUDIT_ACTION[props.log.action]);
const details = computed(() => props.log.changes ?? []);
const changedCount = computed(() =>
  details.value.reduce((sum, c) => sum + Math.max(c.fields.length, 1), 0),
);
</script>

<style lang="scss" scoped>
@use "~/assets/scss/mixins" as *;

.audit-entry {
  @include flex(row, flex-start, flex-start, $space-3);
  padding: $space-3 0;
  border-bottom: 1px solid $stb-border;

  &:last-child {
    border-bottom: 0;
  }

  &__icon {
    @include flex(row, center, center);
    flex-shrink: 0;
    width: 26px;
    height: 26px;
    border-radius: $radius-full;
    background: $stb-surface-3;
    color: $stb-text-secondary;

    &.tone-good {
      background: $stb-success-soft;
      color: $stb-success;
    }
    &.tone-warn {
      background: $stb-warning-soft;
      color: $stb-warning;
    }
    &.tone-bad {
      background: $stb-danger-soft;
      color: $stb-danger;
    }
  }

  &__main {
    flex: 1;
    min-width: 0;
  }

  &__title {
    @include flex(row, baseline, flex-start, $space-2);
    flex-wrap: wrap;
    margin: 0;
    font-size: $font-size-sm;
    color: $stb-text-primary;

    strong {
      font-weight: 600;
    }
  }

  &__kind,
  &__entity {
    padding: 0 $space-2;
    border-radius: $radius-sm;
    background: $stb-surface-3;
    color: $stb-text-secondary;
    font-size: $font-size-xs;
  }

  &__label {
    color: $stb-text-secondary;
  }

  &__meta {
    @include flex(row, center, flex-start, $space-3);
    flex-wrap: wrap;
    margin: 2px 0 0;
    color: $stb-text-muted;
    font-size: $font-size-xs;
  }

  &__toggle {
    @include flex(row, center, flex-start, 2px);
    padding: 0;
    border: 0;
    background: none;
    color: $stb-accent;
    font: inherit;
    cursor: pointer;

    svg {
      transition: transform $transition-fast;

      &.is-open {
        transform: rotate(180deg);
      }
    }
  }

  &__changes {
    display: flex;
    flex-direction: column;
    gap: $space-3;
    margin-top: $space-2;
    padding: $space-3;
    border: 1px solid $stb-border;
    border-radius: $radius-md;
    background: $stb-surface;
  }

  &__record {
    margin: 0 0 $space-1;
    color: $stb-text-secondary;
    font-size: $font-size-xs;

    strong {
      font-weight: 600;
      color: $stb-text-primary;
    }
  }

  dl {
    display: grid;
    grid-template-columns: max-content 1fr;
    gap: 2px $space-4;
    margin: 0;
    font-size: $font-size-xs;
  }

  dt {
    color: $stb-text-muted;
  }

  dd {
    @include flex(row, center, flex-start, $space-2);
    flex-wrap: wrap;
    margin: 0;
    overflow-wrap: anywhere;

    del {
      color: $stb-danger;
    }

    ins {
      color: $stb-success;
      text-decoration: none;
    }

    svg {
      color: $stb-text-muted;
    }
  }
}
</style>
