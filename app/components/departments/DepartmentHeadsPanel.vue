<!--
  تحت خيار «رئيس القسم يعتمد» في إعدادات الموارد البشرية: من يرأس كل قسم وهل
  يستطيع الاعتماد، والتنبيه لقسم بلا رئيس أو رئيس بلا حساب، ورابط صفحة الأقسام.
-->
<template>
  <div v-if="can(P.DEPARTMENT_VIEW)" class="heads">
    <div class="heads__top">
      <strong>رؤساء الأقسام</strong>
      <NuxtLink to="/dashboard/departments" class="btn btn--outline btn--sm">
        حدد رؤساء الأقسام
      </NuxtLink>
    </div>

    <p v-if="!overview" class="doc-hint">جارٍ التحميل…</p>
    <p v-else-if="!overview.departments.length" class="doc-hint">
      لا أقسام بعد: أضفها من صفحة الأقسام ثم اختر رئيس كل قسم.
    </p>
    <template v-else>
      <div
        v-if="enabled && (summary.missing || summary.blocked)"
        class="doc-note"
      >
        <TriangleAlert :size="16" />
        <span>
          <template v-if="summary.missing">
            {{ summary.missing }} قسم بلا رئيس.
          </template>
          <template v-if="summary.blocked">
            {{ summary.blocked }} رئيس لا يستطيع الاعتماد (بلا حساب دخول نشط).
          </template>
          طلبات من بلا مدير مباشر في هذه الأقسام تذهب لأصحاب صلاحية الاعتماد.
        </span>
      </div>
      <ul class="heads__list">
        <li v-for="d in overview.departments" :key="d.id">
          <span>{{ d.name }}</span>
          <span v-if="!d.head" class="badge badge--inactive">بلا رئيس</span>
          <span v-else :class="d.head.canDecide ? '' : 'is-blocked'">
            {{ d.head.fullName }}
            <small v-if="!d.head.canDecide">
              — {{ HEAD_ISSUE_LABEL[d.head.issue!] }}
            </small>
          </span>
        </li>
      </ul>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted } from "vue";
import { TriangleAlert } from "lucide-vue-next";
import { useDepartmentsStore } from "@/stores/departments";
import { useAccess } from "@/composables/useAccess";
import { HEAD_ISSUE_LABEL, headsSummary } from "@/utils/departments";

defineProps<{ enabled: boolean }>();

const { can, P } = useAccess();
const store = useDepartmentsStore();
const overview = computed(() => store.overview);
const summary = computed(() =>
  overview.value
    ? headsSummary(overview.value)
    : { total: 0, ready: 0, blocked: 0, missing: 0, unrouted: 0 },
);

onMounted(() => {
  if (can(P.DEPARTMENT_VIEW)) store.fetchOverview().catch(() => undefined);
});
</script>

<style lang="scss" scoped>
@use "~/assets/scss/mixins" as *;

.heads {
  display: flex;
  flex-direction: column;
  gap: $space-2;
  margin-top: $space-3;
  padding: $space-3 $space-4;
  border: 1px solid $stb-border;
  border-radius: $radius-md;

  &__top {
    @include flex(row, center, space-between, $space-3);
  }

  &__list {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
    gap: $space-1 $space-4;
    margin: 0;
    padding: 0;
    font-size: $font-size-sm;
    list-style: none;

    li {
      @include flex(row, center, space-between, $space-2);
      padding: 2px 0;
      border-bottom: 1px dashed $stb-border;
    }

    .is-blocked {
      color: $stb-warning;
    }
  }
}
</style>
