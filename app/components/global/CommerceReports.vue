<!--
  CommerceReports — صفحة تقارير موديول (المبيعات، المشتريات والموردون، المخزون):
  قائمة التقارير يحددها السيرفر (GET /reports/<area>)، وكل تقرير بفلاتره وأعمدته
  وإجمالياته من السيرفر، فتعرضه هذه الصفحة وتطبعه (A4 / حراري 80 / 58مم) وتصدّره
  صورة وPDF (PrintMenu) وExcel من السيرفر — بلا قالب خاص لأي تقرير.
-->
<template>
  <div class="page-container">
    <div class="page-header">
      <div class="page-header__title">
        <h1>{{ title }}</h1>
        <p>{{ description }}</p>
      </div>
      <div class="page-header__actions">
        <ReportExport
          v-if="result && current"
          :path="`/reports/${area}/${current.key}/export`"
          :query="shownQuery"
          :formats="['excel']"
          :filename="fileName"
        />
        <PrintMenu
          :kind="`report:${area}.${current?.key ?? ''}`"
          :doc="printDoc"
          :disabled="!result"
          :filename="fileName"
        />
      </div>
    </div>

    <div v-if="!catalog.length && loadingCatalog" class="empty-state">
      <div class="spinner spinner--lg" />
    </div>

    <div v-else-if="!catalog.length" class="card empty-state">
      <p>لا توجد تقارير متاحة</p>
    </div>

    <div v-else class="reports">
      <!-- قائمة التقارير -->
      <nav class="card reports__list" aria-label="التقارير">
        <button
          v-for="item in catalog"
          :key="item.key"
          type="button"
          class="reports__item"
          :class="{ 'is-active': item.key === current?.key }"
          @click="select(item.key)"
        >
          <span class="reports__item-title">{{ item.title }}</span>
          <span class="reports__item-desc">{{ item.description }}</span>
        </button>
      </nav>

      <section class="reports__body">
        <form
          v-if="current"
          class="card doc-filters doc-filters--even"
          @submit.prevent="load"
        >
          <template v-if="has('period')">
            <label class="reports__field">
              <span>من</span>
              <StbDateInput v-model="query.from" required />
            </label>
            <label class="reports__field">
              <span>إلى</span>
              <StbDateInput v-model="query.to" required />
            </label>
          </template>
          <label v-if="has('groupBy')" class="reports__field">
            <span>التجميع</span>
            <select v-model="query.groupBy" class="form-select">
              <option value="day">يومي</option>
              <option value="month">شهري</option>
            </select>
          </label>
          <label v-if="has('days') && current.days" class="reports__field">
            <span>{{ current.days.label }}</span>
            <StbNumberInput v-model="query.days" :min="1" :max="3650" step="1" />
          </label>
          <label
            v-if="has('branch') && branches.hasMany"
            class="reports__field"
          >
            <span>الفرع</span>
            <select
              v-model="query.branchId"
              class="form-select"
              @change="query.warehouseId = ''"
            >
              <option value="">كل الفروع</option>
              <option
                v-for="b in branches.options"
                :key="b.id"
                :value="b.id"
              >
                {{ b.name }}
              </option>
            </select>
          </label>
          <label
            v-if="has('warehouse') && warehouseOptions.length > 1"
            class="reports__field"
          >
            <span>المخزن</span>
            <select v-model="query.warehouseId" class="form-select">
              <option value="">كل المخازن</option>
              <option v-for="w in warehouseOptions" :key="w.id" :value="w.id">
                {{ w.name }}
              </option>
            </select>
          </label>
          <label
            v-if="has('category') && catalogStore.categories.length"
            class="reports__field"
          >
            <span>التصنيف</span>
            <select v-model="query.categoryId" class="form-select">
              <option value="">كل التصنيفات</option>
              <option
                v-for="c in catalogStore.categories"
                :key="c.id"
                :value="c.id"
              >
                {{ c.name }}
              </option>
            </select>
          </label>
          <label
            v-if="has('customer') && sales.customerOptions.length"
            class="reports__field"
          >
            <span>العميل</span>
            <select v-model="query.customerId" class="form-select">
              <option value="">كل العملاء</option>
              <option
                v-for="c in sales.customerOptions"
                :key="c.id"
                :value="c.id"
              >
                {{ c.name }}
              </option>
            </select>
          </label>
          <label
            v-if="has('supplier') && purchasing.supplierOptions.length"
            class="reports__field"
          >
            <span>المورد</span>
            <select v-model="query.supplierId" class="form-select">
              <option value="">كل الموردين</option>
              <option
                v-for="s in purchasing.supplierOptions"
                :key="s.id"
                :value="s.id"
              >
                {{ s.name }}
              </option>
            </select>
          </label>
          <div class="reports__submit">
            <button
              type="submit"
              class="btn btn--primary"
              :class="{ 'btn--loading': loading }"
              :disabled="loading"
            >
              عرض
            </button>
          </div>
        </form>

        <div v-if="loading && !result" class="empty-state">
          <div class="spinner spinner--lg" />
        </div>

        <div v-else-if="result" class="card doc-table-card">
          <div class="reports__head">
            <h2>{{ result.title }}</h2>
            <span>{{ subtitle }}</span>
            <span v-if="!result.rows.length" class="reports__muted">
              لا توجد بيانات
            </span>
          </div>
          <div class="table-responsive">
            <table class="data-table reports__table">
              <thead>
                <tr>
                  <th
                    v-for="col in result.columns"
                    :key="col.key"
                    :class="{ 'is-num': isNumericPrintType(col.type) }"
                  >
                    {{ col.label }}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(row, r) in result.rows" :key="r">
                  <td
                    v-for="col in result.columns"
                    :key="col.key"
                    :class="cellClass(col, row[col.key])"
                  >
                    {{ formatPrintValue(row[col.key], col.type) }}
                  </td>
                </tr>
                <tr v-if="!result.rows.length">
                  <td :colspan="result.columns.length" class="reports__empty">
                    {{ emptyText }}
                  </td>
                </tr>
              </tbody>
              <tfoot v-if="result.totals && result.rows.length">
                <tr>
                  <th
                    v-for="(col, c) in result.columns"
                    :key="col.key"
                    :class="{ 'is-num': isNumericPrintType(col.type) }"
                  >
                    {{
                      result.totals[col.key] != null
                        ? formatPrintValue(result.totals[col.key], col.type)
                        : c === 0
                          ? "الإجمالي"
                          : ""
                    }}
                  </th>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useApi } from "@/composables/useApi";
import { useAccess } from "@/composables/useAccess";
import { useToast } from "@/composables/useToast";
import { useBranchesStore } from "@/stores/branches";
import { useCatalogStore } from "@/stores/catalog";
import { useInventoryStore } from "@/stores/inventory";
import { usePurchasingStore } from "@/stores/purchasing";
import { useSalesStore } from "@/stores/sales";
import type { PrintDoc, PrintField } from "@/types/print";
import type {
  ReportArea,
  ReportCatalogItem,
  ReportCell,
  ReportColumn,
  ReportFilter,
  ReportQuery,
  ReportResult,
} from "@/types/reports";
import { periodText } from "@/utils/print-docs";
import {
  formatPrintValue,
  isEmptyPrintValue,
  isNumericPrintType,
} from "@/utils/print-format";

const props = defineProps<{
  area: ReportArea;
  title: string;
  description: string;
}>();

const api = useApi();
const toast = useToast();
const route = useRoute();
const router = useRouter();
const { can } = useAccess();
const branches = useBranchesStore();
const catalogStore = useCatalogStore();
const inventory = useInventoryStore();
const purchasing = usePurchasingStore();
const sales = useSalesStore();

const catalog = ref<ReportCatalogItem[]>([]);
const loadingCatalog = ref(true);
const currentKey = ref("");
const current = computed(
  () => catalog.value.find((c) => c.key === currentKey.value) ?? null,
);
const result = ref<ReportResult | null>(null);
const loading = ref(false);
/** فلاتر التقرير المعروض كما أُرسلت (للتصدير والطباعة) */
const shownQuery = ref<ReportQuery>({});

const today = companyToday();
const query = reactive({
  from: `${today.slice(0, 8)}01`,
  to: today,
  groupBy: "day" as "day" | "month",
  /** حقل الأيام يرجع نصاً (StbNumberInput) */
  days: null as number | string | null,
  branchId: "",
  warehouseId: "",
  categoryId: "",
  customerId: "",
  supplierId: "",
});

const has = (filter: ReportFilter) =>
  !!current.value?.filters.includes(filter);

const warehouseOptions = computed(() =>
  inventory.warehouses.filter(
    (w) => !query.branchId || w.branchId === query.branchId,
  ),
);

/** الفلاتر التي يقبلها التقرير الحالي فقط (لا يُرسل ما لا يعرفه) */
const params = (): ReportQuery => {
  const out: ReportQuery = {};
  if (has("period")) {
    out.from = query.from;
    out.to = query.to;
  }
  if (has("groupBy") && query.groupBy === "month") out.groupBy = "month";
  if (has("days") && Number(query.days) > 0) out.days = Number(query.days);
  if (has("branch") && query.branchId) out.branchId = query.branchId;
  if (has("warehouse") && query.warehouseId) {
    out.warehouseId = query.warehouseId;
  }
  if (has("category") && query.categoryId) out.categoryId = query.categoryId;
  if (has("customer") && query.customerId) out.customerId = query.customerId;
  if (has("supplier") && query.supplierId) out.supplierId = query.supplierId;
  return out;
};

const load = async () => {
  const item = current.value;
  if (!item) return;
  loading.value = true;
  try {
    const sent = params();
    result.value = (
      await api.get<ReportResult>(
        `/reports/${props.area}/${item.key}${toQueryString(sent)}`,
      )
    ).data;
    shownQuery.value = sent;
  } catch (e) {
    result.value = null;
    toast.error(getErrorMessage(e, "تعذر تحميل التقرير"));
  } finally {
    loading.value = false;
  }
};

const select = (key: string) => {
  if (key === currentKey.value) return;
  currentKey.value = key;
  result.value = null;
  query.days = current.value?.days?.default ?? null;
  router.replace({ query: { ...route.query, report: key } });
  load();
};

// ─── العرض ───────────────────────────────────────────────────────────────────

const subtitle = computed(() => {
  const r = result.value;
  if (!r) return "";
  if (r.period) return periodText(r.period.from, r.period.to);
  return r.asOf ? `حتى ${formatDate(r.asOf)}` : "";
});

const emptyText = computed(() =>
  current.value?.kind === "period"
    ? "لا توجد بيانات في هذه الفترة"
    : "لا توجد بيانات",
);

const cellClass = (col: ReportColumn, value: ReportCell | undefined) => ({
  "is-num": isNumericPrintType(col.type),
  "doc-num": col.type !== "text",
  "doc-code": col.type === "code",
  "doc-money--out":
    isNumericPrintType(col.type) && typeof value === "number" && value < 0,
  "reports__muted": isEmptyPrintValue(value),
});

const fileName = computed(() => {
  const r = result.value;
  const stamp = r?.period ? `${r.period.from}_${r.period.to}` : r?.asOf ?? "";
  return `${(r?.title ?? "تقرير").replace(/\s+/g, "_")}_${stamp}`;
});

/** الفلاتر المطبّقة سطوراً في رأس المطبوع (الفرع، المخزن، العميل...) */
const appliedFilters = (sent: ReportQuery): PrintField[] => {
  const fields: PrintField[] = [];
  const add = (label: string, value?: string | null) => {
    if (value) fields.push({ label, value });
  };
  if (sent.branchId) add("الفرع", branches.nameOf(sent.branchId));
  if (sent.warehouseId) {
    add(
      "المخزن",
      inventory.warehouses.find((w) => w.id === sent.warehouseId)?.name,
    );
  }
  if (sent.categoryId) {
    add(
      "التصنيف",
      catalogStore.categories.find((c) => c.id === sent.categoryId)?.name,
    );
  }
  if (sent.customerId) {
    add(
      "العميل",
      sales.customerOptions.find((c) => c.id === sent.customerId)?.name,
    );
  }
  if (sent.supplierId) {
    add(
      "المورد",
      purchasing.supplierOptions.find((s) => s.id === sent.supplierId)?.name,
    );
  }
  if (sent.days && current.value?.days) {
    fields.push({
      label: current.value.days.label,
      value: sent.days,
      type: "number",
    });
  }
  if (sent.groupBy === "month") add("التجميع", "شهري");
  return fields;
};

const printDoc = (): PrintDoc => {
  const r = result.value!;
  return {
    kind: `report:${props.area}.${currentKey.value}`,
    title: r.title,
    subtitle: subtitle.value,
    meta: appliedFilters(shownQuery.value),
    sections: [
      {
        kind: "table",
        columns: r.columns.map((col) => ({
          key: col.key,
          label: col.label,
          type: col.type,
          thermal: col.thermal,
        })),
        rows: r.rows,
        totals: r.rows.length ? r.totals : null,
        empty: emptyText.value,
      },
    ],
    filename: fileName.value,
  };
};

// ─── التحميل ─────────────────────────────────────────────────────────────────

/** قوائم الفلاتر حسب ما تحتاجه تقارير الموديول وصلاحيات المستخدم */
const loadOptions = (items: ReportCatalogItem[]) => {
  const needs = new Set(items.flatMap((i) => i.filters));
  if (needs.has("branch")) branches.fetchOptions().catch(() => {});
  if (needs.has("warehouse")) inventory.fetchWarehouses().catch(() => {});
  if (needs.has("category") && can("view_products")) {
    catalogStore.fetchSettings().catch(() => {});
  }
  if (needs.has("customer") && can("view_customers")) {
    sales.fetchCustomerOptions().catch(() => {});
  }
  if (needs.has("supplier") && can("view_suppliers")) {
    purchasing.fetchSupplierOptions().catch(() => {});
  }
};

watch(
  () => route.query.report,
  (key) => {
    if (typeof key === "string" && key !== currentKey.value) {
      if (catalog.value.some((c) => c.key === key)) select(key);
    }
  },
);

onMounted(async () => {
  try {
    catalog.value = (
      await api.get<ReportCatalogItem[]>(`/reports/${props.area}`)
    ).data;
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر تحميل قائمة التقارير"));
  } finally {
    loadingCatalog.value = false;
  }
  if (!catalog.value.length) return;
  loadOptions(catalog.value);
  const wanted = route.query.report;
  select(
    typeof wanted === "string" && catalog.value.some((c) => c.key === wanted)
      ? wanted
      : catalog.value[0]!.key,
  );
});
</script>

<style lang="scss" scoped>
@use "~/assets/scss/mixins" as *;

.reports {
  display: grid;
  grid-template-columns: 260px minmax(0, 1fr);
  gap: $space-4;
  align-items: start;

  @include respond-to("lg") {
    grid-template-columns: minmax(0, 1fr);
  }

  &__list {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: $space-2;
    position: sticky;
    top: $space-4;

    @include respond-to("lg") {
      position: static;
      flex-direction: row;
      overflow-x: auto;
      scrollbar-width: none;

      &::-webkit-scrollbar {
        display: none;
      }
    }
  }

  &__item {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: $space-2 $space-3;
    font: inherit;
    text-align: start;
    color: $stb-text-secondary;
    background: none;
    border: 0;
    border-radius: $radius-md;
    cursor: pointer;
    transition:
      background $transition-fast,
      color $transition-fast;

    &:hover {
      color: $stb-text-primary;
      background: $stb-surface-3;
    }

    &.is-active {
      color: $stb-text-primary;
      background: $stb-surface-3;
      box-shadow: inset -2px 0 0 $stb-primary;
    }

    @include respond-to("lg") {
      flex-shrink: 0;

      .reports__item-desc {
        display: none;
      }
    }
  }

  &__item-title {
    font-size: $font-size-sm;
    font-weight: 600;
    white-space: nowrap;
  }

  &__item-desc {
    font-size: $font-size-xs;
    color: $stb-text-muted;
    line-height: 1.5;
  }

  &__body {
    min-width: 0;
  }

  &__field {
    display: flex;
    flex-direction: column;
    gap: 4px;

    > span {
      font-size: $font-size-xs;
      color: $stb-text-muted;
    }
  }

  &__submit {
    display: flex;
    align-items: flex-end;

    .btn {
      width: 100%;
    }
  }

  &__head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: $space-2 $space-4;
    padding: $space-4 $space-4 $space-2;

    h2 {
      margin: 0;
      font-size: $font-size-lg;
    }

    span {
      font-size: $font-size-sm;
      color: $stb-text-secondary;
    }
  }

  &__table {
    // يسار صريح لا end: خلايا الأرقام dir=ltr (فـ end فيها يمين) وسطر الإجمالي
    // rtl — فتنحرف الأرقام عن إجماليها
    th.is-num,
    td.is-num {
      text-align: left;
    }

    tfoot th {
      font-weight: 700;
      color: $stb-text-primary;
    }
  }

  &__empty {
    padding: $space-8 $space-4;
    text-align: center;
    color: $stb-text-muted;
  }

  &__muted {
    color: $stb-text-muted;
  }
}
</style>
