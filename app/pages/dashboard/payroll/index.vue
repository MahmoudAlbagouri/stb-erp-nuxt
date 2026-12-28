<template>
  <div class="page-container">
    <!-- ══ Page Header ══════════════════════════════════════════════════════ -->
    <div class="page-header">
      <div class="page-header__title">
        <h1>مسيرات الرواتب</h1>
        <p>إعداد رواتب الشهر ومراجعتها ثم صرفها</p>
      </div>
      <div class="page-header__actions">
        <NuxtLink
          v-if="law?.incomeTax"
          to="/dashboard/payroll/tax"
          class="btn btn--outline"
        >
          <Landmark :size="16" />
          ضريبة الرواتب
        </NuxtLink>
        <button
          v-can="'generate_payroll'"
          class="btn btn--primary"
          @click="showGenerateModal = true"
        >
          <CalendarPlus :size="16" />
          إنشاء مسير جديد
        </button>
      </div>
    </div>

    <!-- ══ أرقام آخر شهر ══════════════════════════════════════════════════ -->
    <div v-if="latest" class="summary-row">
      <div v-for="card in summaryCards" :key="card.label" class="summary-card">
        <div class="summary-info">
          <div class="summary-label">{{ card.label }}</div>
          <div class="summary-value">{{ card.value }}</div>
          <div v-if="card.note" class="summary-note">{{ card.note }}</div>
        </div>
      </div>
    </div>

    <!-- ══ Filters ══════════════════════════════════════════════════════════ -->
    <div class="card filters-card">
      <div class="filters-row">
        <select v-model.number="filterYear" class="form-select status-select">
          <option value="">كل السنوات</option>
          <option v-for="y in availableYears" :key="y" :value="y">
            {{ y }}
          </option>
        </select>

        <select
          v-if="filterYear"
          v-model.number="filterMonth"
          class="form-select status-select"
        >
          <option value="">كل الشهور</option>
          <option v-for="m in 12" :key="m" :value="m">
            {{ MONTH_NAMES[m - 1] }}
          </option>
        </select>

        <div class="spacer"></div>

        <HrViewSwitch v-model="view" />

        <button
          v-if="filteredPayrolls.length > 0"
          class="btn btn--outline"
          @click="handleExport('excel')"
          :disabled="!!exporting"
        >
          <span v-if="exporting === 'excel'" class="spinner spinner--sm" />
          <FileSpreadsheet v-else :size="15" /> تصدير Excel
        </button>

        <button
          v-if="filteredPayrolls.length > 0"
          class="btn btn--outline"
          @click="handleExport('pdf')"
          :disabled="!!exporting"
        >
          <span v-if="exporting === 'pdf'" class="spinner spinner--sm" />
          <FileText v-else :size="15" /> تصدير PDF
        </button>
      </div>
    </div>

    <!-- ══ Loading ══════════════════════════════════════════════════════════ -->
    <div v-if="store.loading" class="loading-grid">
      <div v-for="i in 4" :key="i" class="payroll-card payroll-card--skeleton">
        <div class="skeleton skeleton--line"></div>
        <div class="skeleton skeleton--line-sm"></div>
      </div>
    </div>

    <!-- ══ Empty State ══════════════════════════════════════════════════════ -->
    <div v-else-if="!filteredPayrolls.length" class="empty-wrapper">
      <div class="empty-state">
        <div class="empty-state__illustration"><FileText :size="32" /></div>
        <div class="empty-state__title">لا توجد مسيرات رواتب</div>
        <div class="empty-state__text">
          {{
            filterYear
              ? "لا توجد نتائج للفترة المحددة"
              : "ابدأ بإنشاء أول مسير رواتب للشركة"
          }}
        </div>
        <button
          v-can="'generate_payroll'"
          v-if="!filterYear"
          class="btn btn--primary mt-4"
          @click="showGenerateModal = true"
        >
          <CalendarPlus :size="15" /> إنشاء مسير جديد
        </button>
      </div>
    </div>

    <!-- ══ Payroll Grid ══════════════════════════════════════════════════════ -->
    <div v-else-if="view === 'table'" class="card table-card">
      <div class="table-responsive">
        <table class="data-table">
          <thead>
            <tr>
              <th>الشهر</th>
              <th>عدد الموظفين</th>
              <th>إجمالي الصافي</th>
              <th>ما خُصم من الموظفين</th>
              <th>الاستحقاق أو الصرف</th>
              <th>صرف بواسطة</th>
              <th>الحالة</th>
              <th class="actions-col"><span class="sr-only">إجراءات</span></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="payroll in filteredPayrolls"
              :key="payroll.id"
              class="row-link"
              @click="openDetail(payroll)"
            >
              <td>
                <strong>{{ monthYearLabel(payroll.month, payroll.year) }}</strong>
                <small
                  v-if="payroll.scope && payroll.scope !== 'company'"
                  class="cell-sub"
                  >{{ scopeLabel(payroll) }}</small
                >
              </td>
              <td>{{ payroll.items?.length ?? "—" }}</td>
              <td class="nowrap">
                <strong>{{ formatCurrency(payroll.totalNetSalary) }}</strong>
              </td>
              <td class="nowrap">
                {{ formatCurrency(payroll.totalDeductions ?? 0) }}
              </td>
              <td class="nowrap">
                {{
                  formatDate(
                    payroll.isDisbursed ? payroll.disbursedAt! : payroll.paymentDate,
                  )
                }}
              </td>
              <td>
                {{ (payroll.isDisbursed && payroll.disbursedBy?.username) || "—" }}
              </td>
              <td>
                <span
                  :class="[
                    'badge',
                    payroll.isDisbursed ? 'badge--active' : 'badge--pending',
                  ]"
                  >{{ payroll.isDisbursed ? "تم الصرف" : "غير مصروف" }}</span
                >
              </td>
              <td class="actions-col" @click.stop>
                <div class="row-actions">
                  <NuxtLink
                    :to="`/dashboard/payroll/${payroll.id}`"
                    class="btn btn--ghost btn--sm"
                  >
                    {{ payroll.isDisbursed ? "عرض" : "مراجعة وصرف" }}
                  </NuxtLink>
                  <button
                    v-can="'export_payroll'"
                    v-feature="'reports_export'"
                    class="btn btn--ghost btn--sm"
                    title="ملف Excel"
                    aria-label="ملف Excel"
                    @click="handleExportForItem('excel', payroll)"
                  >
                    <FileSpreadsheet :size="14" />
                  </button>
                  <button
                    v-can="'export_payroll'"
                    v-feature="'reports_export'"
                    class="btn btn--ghost btn--sm"
                    title="ملف PDF"
                    aria-label="ملف PDF"
                    @click="handleExportForItem('pdf', payroll)"
                  >
                    <FileText :size="14" />
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div v-else class="emp-grid">
      <div
        v-for="payroll in filteredPayrolls"
        :key="payroll.id"
        class="payroll-card"
        @click="openDetail(payroll)"
      >
        <!-- Card Header -->
        <div class="payroll-card__header">
          <div class="payroll-icon"><CalendarDays :size="22" /></div>
          <div class="payroll-card__meta">
            <h3>{{ monthYearLabel(payroll.month, payroll.year) }}</h3>
            <span class="payroll-card__sub"
              >تم الإنشاء: {{ formatDate(payroll.generatedAt) }}</span
            >
            <span
              v-if="payroll.scope && payroll.scope !== 'company'"
              class="badge badge--pending"
            >
              {{ scopeLabel(payroll) }}
            </span>
          </div>

          <!-- ✅ Badge حالة الصرف -->
          <span
            :class="[
              'payroll-badge',
              payroll.isDisbursed
                ? 'payroll-badge--final'
                : 'payroll-badge--draft',
            ]"
          >
            <span class="dot"></span>
            {{ payroll.isDisbursed ? "تم الصرف" : "غير مصروف" }}
          </span>
        </div>

        <!-- Card Body -->
        <div class="payroll-card__body">
          <div class="payroll-stat">
            <span class="label"><Banknote :size="12" /> إجمالي الصافي</span>
            <span class="value value--accent">{{
              formatCurrency(payroll.totalNetSalary)
            }}</span>
          </div>

          <div class="payroll-stat">
            <span class="label"><Users :size="12" /> عدد الموظفين</span>
            <span class="value value--success"
              >{{ payroll.items?.length ?? "—" }} موظف</span
            >
          </div>

          <div class="payroll-stat">
            <span class="label"
              ><CircleMinus :size="12" /> ما خُصم من الموظفين</span
            >
            <span class="value value--danger">{{
              formatCurrency(payroll.totalDeductions ?? 0)
            }}</span>
          </div>

          <!-- ✅ عرض معلومات الصرف بدلاً من تاريخ الصرف المستهدف فقط -->
          <div class="payroll-stat">
            <span class="label"
              ><Clock :size="12" />
              {{
                payroll.isDisbursed ? "تاريخ الصرف" : "تاريخ الاستحقاق"
              }}</span
            >
            <span class="value">{{
              formatDate(
                payroll.isDisbursed
                  ? payroll.disbursedAt!
                  : payroll.paymentDate,
              )
            }}</span>
          </div>

          <!-- ✅ اسم الشخص الذي قام بالصرف -->
          <div
            v-if="payroll.isDisbursed && payroll.disbursedBy"
            class="payroll-stat"
          >
            <span class="label"><UserCheck :size="12" /> صرف بواسطة</span>
            <span class="value text-accent">{{
              payroll.disbursedBy.username
            }}</span>
          </div>

        </div>

        <!-- Card Footer -->
        <div class="payroll-card__footer" @click.stop>
          <NuxtLink
            :to="`/dashboard/payroll/${payroll.id}`"
            class="btn btn--ghost btn--sm"
          >
            {{ payroll.isDisbursed ? "عرض" : "مراجعة وصرف" }}
          </NuxtLink>
          <div class="export-btns">
            <button
              v-can="'export_payroll'"
              v-feature="'reports_export'"
              class="btn btn--ghost btn--sm"
              @click="handleExportForItem('excel', payroll)"
            >
              <FileSpreadsheet :size="13" /> Excel
            </button>
            <button
              v-can="'export_payroll'"
              v-feature="'reports_export'"
              class="btn btn--accent-outline btn--sm"
              @click="handleExportForItem('pdf', payroll)"
            >
              <FileText :size="13" /> PDF
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- ══ Generate Modal ═══════════════════════════════════════════════════ -->
    <Teleport to="body">
      <Transition name="fade">
        <div
          v-if="showGenerateModal"
          class="modal-overlay"
          @click.self="showGenerateModal = false"
        >
          <div class="modal">
            <div class="modal__header">
              <h3>إنشاء مسير رواتب جديد</h3>
              <button
                class="btn btn--icon btn--ghost"
                @click="showGenerateModal = false"
              >
                <X :size="18" />
              </button>
            </div>
            <form @submit.prevent="handleGenerate" class="modal-form">
              <div class="form-group">
                <label>السنة *</label>
                <select
                  v-model.number="genForm.year"
                  class="form-select"
                  required
                >
                  <option
                    v-for="y in [currentYear, currentYear - 1]"
                    :key="y"
                    :value="y"
                  >
                    {{ y }}
                  </option>
                </select>
              </div>
              <div class="form-group">
                <label>الشهر *</label>
                <select
                  v-model.number="genForm.month"
                  class="form-select"
                  required
                >
                  <option v-for="m in 12" :key="m" :value="m">
                    {{ MONTH_NAMES[m - 1] }}
                  </option>
                </select>
              </div>
              <div class="form-group">
                <label>لمن المسير</label>
                <select v-model="genForm.scope" class="form-select">
                  <option value="company">كل الموظفين</option>
                  <option value="branch">موظفو فرع</option>
                  <option value="final">مسير نهائي لموظفين بأعينهم</option>
                </select>
              </div>
              <div v-if="genForm.scope === 'branch'" class="form-group">
                <label>الفرع *</label>
                <select v-model="genForm.branchId" class="form-select" required>
                  <option value="" disabled>اختر الفرع</option>
                  <option
                    v-for="branch in branches.options"
                    :key="branch.id"
                    :value="branch.id"
                  >
                    {{ branch.name }}
                  </option>
                </select>
              </div>
              <div v-if="genForm.scope === 'final'" class="form-group">
                <label>الموظفون * ({{ genForm.employeeIds.length }})</label>
                <EmployeeMultiPicker
                  v-model="genForm.employeeIds"
                  :employees="employees.employees"
                />
              </div>
              <div class="alert-info">
                <Info :size="14" />
                <span v-if="genForm.scope === 'final'"
                  >مسير نهائي لمن أنهى خدمته: يُصرف عن أيامه في الشهر، ولا يدخل
                  مسير الشهر بعدها.</span
                >
                <span v-else
                  >يدخله من كان موظفاً في الشهر ولم يُصرف له مسير فيه بعد: من
                  التحق أو أنهى خدمته خلال الشهر يُصرف عن أيامه فقط.</span
                >
              </div>
              <div class="modal__footer">
                <button
                  type="button"
                  class="btn btn--ghost"
                  @click="showGenerateModal = false"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  class="btn btn--primary"
                  :disabled="
                    generating ||
                    (genForm.scope === 'branch' && !genForm.branchId) ||
                    (genForm.scope === 'final' && !genForm.employeeIds.length)
                  "
                >
                  <span v-if="generating" class="spinner" /><span v-else
                    >تأكيد الإنشاء</span
                  >
                </button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import HrViewSwitch from "@/components/hr/HrViewSwitch.vue";
import { useViewMode } from "@/composables/useViewMode";
import { ref, computed, reactive, onMounted, watch } from "vue";
import {
  PAYROLL_SCOPE_LABELS,
  type PayrollScope,
  usePayrollStore,
} from "@/stores/payroll";
import { useBranchesStore } from "@/stores/branches";
import { useEmployeesStore } from "@/stores/employees";
import { useToast } from "@/composables/useToast";
import EmployeeMultiPicker from "@/components/hr/EmployeeMultiPicker.vue";
import {
  CalendarDays,
  CalendarPlus,
  Banknote,
  FileSpreadsheet,
  FileText,
  Users,
  CircleMinus,
  Clock,
  Info,
  X,
  UserCheck,
  Landmark,
} from "lucide-vue-next";

definePageMeta({ middleware: "auth" });

const view = useViewMode("payroll", "cards");

const store = usePayrollStore();
const toast = useToast();
const { law } = useLabor();
type Payroll = (typeof store.payrolls)[number];

const filterYear = ref<number | "">("");
const filterMonth = ref<number | "">("");
const [currentYear = 0, currentMonth = 1] = companyToday()
  .split("-")
  .map(Number);

const availableYears = computed(() => {
  const years = new Set<number>();
  store.payrolls.forEach((p) => years.add(p.year));
  years.add(currentYear);
  return Array.from(years).sort((a, b) => b - a);
});

const filteredPayrolls = computed(() =>
  store.payrolls.filter((p) => {
    const matchYear = !filterYear.value || p.year === filterYear.value;
    const matchMonth = !filterMonth.value || p.month === filterMonth.value;
    return matchYear && matchMonth;
  }),
);

/** مجموع كل مسيرات الشهر (الشركة أو الفروع والنهائي) */
const monthTotals = computed(() => {
  const months = new Map<
    string,
    { year: number; month: number; net: number; count: number; cut: number }
  >();
  for (const p of store.payrolls) {
    const key = `${p.year}-${String(p.month).padStart(2, "0")}`;
    const row = months.get(key) ?? {
      year: p.year,
      month: p.month,
      net: 0,
      count: 0,
      cut: 0,
    };
    row.net += Number(p.totalNetSalary);
    row.count += p.items?.length ?? 0;
    row.cut += Number(p.totalDeductions ?? 0);
    months.set(key, row);
  }
  return [...months.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([, row]) => row);
});
const latest = computed(() => monthTotals.value[0]);

/** مقارنة بالشهر المسجَّل قبله */
const against = (pick: "net" | "count" | "cut", text: (v: number) => string) => {
  const previous = monthTotals.value[1];
  if (!latest.value || !previous) return "";
  const difference = latest.value[pick] - previous[pick];
  const month = monthYearLabel(previous.month, previous.year);
  return Math.abs(difference) < 0.005
    ? `مثل ${month}`
    : `${difference > 0 ? "أعلى" : "أقل"} من ${month} بـ ${text(Math.abs(difference))}`;
};
const summaryCards = computed(() => {
  const row = latest.value;
  if (!row) return [];
  return [
    {
      label: `صافي رواتب ${monthYearLabel(row.month, row.year)}`,
      value: formatCurrency(row.net),
      note: against("net", (v) => formatCurrency(v)),
    },
    {
      label: "الموظفون في المسير",
      value: String(row.count),
      note: against("count", (v) => String(v)),
    },
    {
      label: "ما خُصم من الموظفين",
      value: formatCurrency(row.cut),
      note: against("cut", (v) => formatCurrency(v)),
    },
  ];
});

const exporting = ref<"excel" | "pdf" | null>(null);
const handleExport = async (type: "excel" | "pdf") => {
  if (!filterYear.value) {
    toast.error("يرجى تحديد السنة أولاً للتصدير");
    return;
  }
  exporting.value = type;
  try {
    const targetMonth = filterMonth.value || filteredPayrolls.value[0]?.month;
    if (!targetMonth) {
      toast.error("لا توجد بيانات للتصدير");
      return;
    }
    await store.exportData(type, targetMonth, filterYear.value as number);
    toast.success(`تم تصدير ${type === "excel" ? "Excel" : "PDF"} بنجاح`);
  } catch (e) {
    toast.error(getErrorMessage(e, "فشل في التصدير"));
  } finally {
    exporting.value = null;
  }
};

const handleExportForItem = async (type: "excel" | "pdf", payroll: Payroll) => {
  exporting.value = type;
  try {
    // المسير وحده (فرع أو نهائي)، لا الشهر كله
    await store.exportOne(payroll.id, type, payroll.month, payroll.year);
    toast.success("تم التصدير بنجاح");
  } catch (e) {
    toast.error(getErrorMessage(e));
  } finally {
    exporting.value = null;
  }
};

const showGenerateModal = ref(false);
const generating = ref(false);
const genForm = reactive({
  year: currentYear,
  month: currentMonth,
  scope: "company" as PayrollScope,
  branchId: "",
  employeeIds: [] as string[],
});

// ─── نطاق المسير: فرع (من فروع المستخدم) أو موظفون بأعينهم ───
const branches = useBranchesStore();
const employees = useEmployeesStore();
watch(
  () => genForm.scope,
  (scope) => {
    if (scope === "branch") branches.fetchOptions().catch(() => undefined);
    if (scope === "final" && !employees.employees.length) {
      employees.fetchAll().catch(() => undefined);
    }
  },
);
const scopeLabel = (payroll: Payroll) =>
  payroll.scope === "branch"
    ? (branches.options.find((b) => b.id === payroll.branchId)?.name ??
      PAYROLL_SCOPE_LABELS.branch)
    : PAYROLL_SCOPE_LABELS[payroll.scope ?? "company"];

const handleGenerate = async () => {
  generating.value = true;
  try {
    const created = await store.generate(
      genForm.month,
      genForm.year,
      genForm.scope === "branch"
        ? { branchId: genForm.branchId }
        : genForm.scope === "final"
          ? { employeeIds: genForm.employeeIds }
          : {},
    );
    toast.success("المسير جاهز للمراجعة");
    showGenerateModal.value = false;
    await navigateTo(`/dashboard/payroll/${created.id}`);
  } catch (e) {
    toast.error(getErrorMessage(e));
  } finally {
    generating.value = false;
  }
};

const openDetail = (payroll: Payroll) =>
  navigateTo(`/dashboard/payroll/${payroll.id}`);

onMounted(() => {
  store.fetchAll();
  // أسماء الفروع لشارات مسيرات الفروع
  branches.fetchOptions().catch(() => undefined);
});
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.summary-row {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: $space-4;
  margin-bottom: $space-5;
  @include respond-to("lg") {
    grid-template-columns: repeat(2, 1fr);
  }
  @include respond-to("md") {
    grid-template-columns: 1fr;
  }
}
.summary-card {
  @include glass-card;
  padding: $space-5;
  @include flex(row, center, flex-start, $space-4);
  transition: all $transition-base;
  &:hover {
    border-color: rgba($stb-accent, 0.25);
  }
}
.summary-info {
  flex: 1;
  min-width: 0;
}
.summary-value {
  font-size: $font-size-xl;
  font-weight: 600;
  color: $stb-text-primary;
  line-height: 1.2;
}
.summary-label {
  font-size: $font-size-xs;
  color: $stb-text-muted;
  margin-top: $space-1;
}
.summary-note {
  margin-top: $space-1;
  font-size: $font-size-xs;
  color: $stb-text-secondary;
}
.filters-card {
  padding: $space-4 $space-5;
  margin-bottom: $space-5;
}
.filters-row {
  @include flex(row, center, flex-start, $space-3);
  width: 100%;
  flex-wrap: wrap;
  @include respond-to("md") {
    flex-direction: column;
    align-items: stretch;
  }
}
.status-select {
  width: 150px;
  @include respond-to("md") {
    width: 100%;
  }
}
.spacer {
  flex: 1;
}
.loading-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: $space-4;
}
.empty-wrapper {
  @include flex(row, center, center);
  min-height: 280px;
}
.empty-state {
  @include flex(column, center, center, $space-3);
  text-align: center;
  &__illustration {
    width: 72px;
    height: 72px;
    border-radius: 50%;
    background: $stb-surface-2;
    border: 1px solid $stb-border;
    @include flex(row, center, center);
    color: $stb-text-muted;
    opacity: 0.55;
    margin-bottom: $space-2;
  }
  &__title {
    font-size: $font-size-lg;
    font-weight: 600;
    color: $stb-text-secondary;
  }
  &__text {
    font-size: $font-size-sm;
    color: $stb-text-muted;
    max-width: 280px;
  }
}
.emp-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: $space-4;
}
.payroll-card {
  @include glass-card;
  padding: 0;
  display: flex;
  flex-direction: column;
  cursor: pointer;
  transition: all $transition-base;
  overflow: hidden;
  position: relative;
  &::before {
    content: "";
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 3px;
    background: $gradient-accent;
    opacity: 0;
    transition: opacity $transition-base;
  }
  &:hover {
    border-color: rgba($stb-accent, 0.35);
    &::before {
    }
  }
  &__header {
    @include flex(row, center, flex-start, $space-3);
    padding: $space-5 $space-5 $space-4;
    border-bottom: 1px solid rgba($stb-border, 0.6);
  }
  &__meta {
    flex: 1;
    min-width: 0;
    h3 {
      font-size: $font-size-base;
      font-weight: 600;
      color: $stb-text-primary;
      margin-bottom: 2px;
    }
  }
  &__sub {
    font-size: $font-size-xs;
    color: $stb-text-muted;
  }
  &__body {
    display: flex;
    flex-direction: column;
    padding: $space-4 $space-5;
    gap: 0;
    flex: 1;
  }
  &__footer {
    @include flex(row, center, space-between);
    padding: $space-3 $space-5;
    border-top: 1px solid rgba($stb-border, 0.5);
    background: rgba($stb-dark, 0.3);
  }
  &--skeleton {
    @include flex(row, center, flex-start, $space-3);
    padding: $space-5;
    pointer-events: none;
    min-height: 80px;
  }
}
.payroll-icon {
  width: auto;
  height: auto;
  border-radius: $radius-lg;
  color: $stb-accent;
  @include flex(row, center, center);
  flex-shrink: 0;
}
.payroll-badge {
  @include flex(row, center, center, $space-1);
  padding: $space-1 $space-2;
  border-radius: $radius-full;
  font-size: 0.688rem;
  font-weight: 600;
  white-space: nowrap;
  flex-shrink: 0;
  .dot {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: currentColor;
  }
  &--final {
    background: rgba($stb-success, 0.12);
    color: $stb-success;
    border: 1px solid rgba($stb-success, 0.2);
  }
  &--draft {
    background: rgba($stb-warning, 0.12);
    color: $stb-warning;
    border: 1px solid rgba($stb-warning, 0.2);
  }
}
.payroll-stat {
  @include flex(row, center, space-between);
  padding: $space-2 + 0.125rem 0;
  border-bottom: 1px solid rgba($stb-border, 0.4);
  font-size: $font-size-xs;
  &:last-of-type {
    border-bottom: none;
  }
  .label {
    @include flex(row, center, flex-start, $space-1);
    color: $stb-text-muted;
  }
  .value {
    font-weight: 600;
    color: $stb-text-primary;
    &--accent {
      color: $stb-accent;
      font-size: $font-size-sm;
    }
    &--success {
      color: $stb-success;
    }
    &--danger {
      color: $stb-danger;
    }
  }
}
.export-btns {
  @include flex(row, center, flex-end, $space-2);
}
.alert-info {
  @include flex(row, flex-start, flex-start, $space-2);
  padding: $space-3;
  background: rgba($stb-accent, 0.05);
  border: 1px solid rgba($stb-accent, 0.15);
  border-radius: $radius-md;
  font-size: $font-size-xs;
  color: $stb-text-secondary;
  svg {
    flex-shrink: 0;
    color: $stb-accent;
    margin-top: 1px;
  }
}
.modal-form {
  display: flex;
  flex-direction: column;
  gap: $space-4;
}
.skeleton {
  background: linear-gradient(
    90deg,
    $stb-surface-2 25%,
    $stb-surface-3 50%,
    $stb-surface-2 75%
  );
  background-size: 200% 100%;
  animation: shimmer 1.5s infinite;
  border-radius: $radius-md;
  &--line {
    height: 14px;
    width: 70%;
    margin-bottom: $space-2;
  }
  &--line-sm {
    height: 11px;
    width: 40%;
  }
}
@keyframes shimmer {
  0% {
    background-position: 200% 0;
  }
  100% {
    background-position: -200% 0;
  }
}
.mt-4 {
  margin-top: $space-4 !important;
}
.page-header__actions {
  display: flex;
  gap: $space-2;
  flex-wrap: wrap;
  @include respond-to("md") {
    width: 100%;
    justify-content: space-between;
  }
}
</style>
