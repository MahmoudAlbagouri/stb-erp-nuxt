<!--
  هيكل واحد لصفحات مستحقات الموظفين (المكافآت، الخصومات، السلف، القروض، تسويات
  الإجازات، نهاية الخدمة): العنوان والتصدير والتسجيل، والأرقام، والبحث والفلاتر،
  والجدول أو البطاقات، والصفحات. كل صفحة تعطيه أعمدتها وفلاترها وأزرارها.

  الأرقام في stats تُحسب من list.filtered: تتبع البحث والفلاتر.
-->
<template>
  <div class="page-container">
    <div class="page-header">
      <div class="page-header__title">
        <h1>{{ title }}</h1>
        <p>{{ subtitle }}</p>
      </div>
      <div class="page-header__actions">
        <template v-if="exportAll && canExport">
          <button
            v-for="file in FILES"
            :key="file.type"
            v-feature="'reports_export'"
            type="button"
            class="btn btn--outline"
            :disabled="!!exporting"
            @click="runExport(file.type)"
          >
            <span v-if="exporting === file.type" class="spinner spinner--sm" />
            <component :is="file.icon" v-else :size="18" />
            <span>{{ file.label }}</span>
          </button>
        </template>
        <slot name="actions" />
      </div>
    </div>

    <HrOwnRequests v-if="ownOnly" />
    <template v-else>
      <div v-if="rows.length" class="stats-bar">
        <component
          :is="stat.filter ? 'button' : 'div'"
          v-for="stat in stats"
          :key="stat.label"
          :type="stat.filter ? 'button' : undefined"
          class="stat-pill"
          @click="stat.filter?.()"
        >
          <component :is="stat.icon" :size="13" />
          <span
            >{{ stat.label }}: <strong>{{ stat.value }}</strong></span
          >
        </component>
      </div>

      <slot v-if="rows.length" name="summary" />

      <HrListToolbar v-if="rows.length" :list="list">
        <slot name="filters" />
        <template #actions><HrViewSwitch v-model="view" /></template>
      </HrListToolbar>

      <div v-if="loading && !rows.length" class="card empty-card">
        <div class="empty-state"><div class="spinner spinner--lg" /></div>
      </div>

      <div v-else-if="!rows.length" class="card empty-card">
        <div class="empty-state">
          <component :is="icon" :size="40" class="empty-icon" />
          <div class="empty-state__title">{{ emptyTitle }}</div>
          <div class="empty-state__text">{{ emptyText }}</div>
          <slot name="empty" />
        </div>
      </div>

      <HrNoResults v-else-if="!list.total" :list="list" />

      <div
        v-else
        class="card table-card"
        :class="{ 'is-cards': view === 'cards' }"
      >
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>الموظف</th>
                <slot name="head" />
                <th class="actions-col">إجراءات</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="row in list.rows"
                :key="row.id"
                :class="{ 'row-focus': focusedId === row.id }"
              >
                <td class="nowrap">
                  <strong>{{ employeeName(row.employee) }}</strong>
                  <small class="cell-sub">{{
                    [row.employee?.employeeCode, row.employee?.jobTitle]
                      .filter(Boolean)
                      .join(" · ")
                  }}</small>
                </td>
                <slot name="cells" :row="row" />
                <td class="actions-col"><slot name="row-actions" :row="row" /></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <DocPager
        v-if="list.total"
        :total="list.total"
        :page="list.page"
        :total-pages="list.totalPages"
        :label="unit"
        @change="setPage"
      />
    </template>

    <slot name="dialogs" />
  </div>
</template>

<script
  setup
  lang="ts"
  generic="
    T extends {
      id: string;
      employee?: { employeeCode?: string; jobTitle?: string | null };
    },
    K extends string
  "
>
import { ref, type Component } from "vue";
import { FileSpreadsheet, FileText } from "lucide-vue-next";
import HrListToolbar from "@/components/hr/HrListToolbar.vue";
import HrNoResults from "@/components/hr/HrNoResults.vue";
import HrOwnRequests from "@/components/hr/HrOwnRequests.vue";
import HrViewSwitch from "@/components/hr/HrViewSwitch.vue";
import type { ListView } from "@/composables/useListView";
import { useToast } from "@/composables/useToast";
import { useViewMode } from "@/composables/useViewMode";

export interface MoneyStat {
  label: string;
  value: string | number;
  icon: Component;
  /** الضغط عليه يفلتر القائمة */
  filter?: () => void;
}

const props = defineProps<{
  title: string;
  subtitle: string;
  /** مفتاح تذكّر «جدول / بطاقات» على الجهاز */
  viewKey: string;
  icon: Component;
  /** «قرض»: لعدّاد الصفحات */
  unit: string;
  rows: readonly T[];
  list: ListView<T, K>;
  loading: boolean;
  stats: MoneyStat[];
  emptyTitle: string;
  emptyText: string;
  /** يطلب لنفسه فقط: لا قائمة، طلباته في مركز الطلبات */
  ownOnly?: boolean;
  canExport?: boolean;
  exportAll?: (type: "excel" | "pdf") => Promise<unknown>;
  /** صف يُبرز (قادماً من إشعار) */
  focusedId?: string | null;
}>();

const FILES = [
  { type: "excel", label: "Excel", icon: FileSpreadsheet },
  { type: "pdf", label: "PDF", icon: FileText },
] as const;

const toast = useToast();
const view = useViewMode(props.viewKey);

const setPage = (page: number) => {
  // eslint-disable-next-line vue/no-mutating-props
  props.list.page = page;
};

const exporting = ref<"excel" | "pdf" | null>(null);
const runExport = async (type: "excel" | "pdf") => {
  exporting.value = type;
  try {
    await props.exportAll!(type);
    toast.success(`تم تصدير التقرير بصيغة ${type.toUpperCase()}`);
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر التصدير"));
  } finally {
    exporting.value = null;
  }
};
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;

.page-header__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: $space-2;
}

.stats-bar {
  display: flex;
  flex-wrap: wrap;
  gap: $space-3;
  margin-bottom: $space-4;
}

.stat-pill {
  display: inline-flex;
  align-items: center;
  gap: $space-2;
  padding: $space-2 $space-3;
  font: inherit;
  font-size: $font-size-xs;
  color: $stb-text-secondary;
  background: $stb-surface-2;
  border: 1px solid $stb-border;
  border-radius: $radius-full;

  strong {
    font-weight: 600;
    color: $stb-text-primary;
    font-variant-numeric: tabular-nums;
  }
}

button.stat-pill {
  cursor: pointer;

  &:hover {
    border-color: $stb-line-strong;
  }
}

.empty-icon {
  opacity: 0.4;
}

.row-focus td {
  background: $stb-brand-soft;
}
</style>
