<template>
  <div class="page-container">
    <!-- ══ Page Header ══════════════════════════════════════════════════════ -->
    <div class="page-header">
      <div class="page-header__title">
        <h1>مسيرات الرواتب</h1>
        <p>إدارة وإنشاء وتصدير كشوف الرواتب الشهرية</p>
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

    <!-- ══ Stats Bar ════════════════════════════════════════════════════════ -->
    <div class="stats-bar">
      <div class="stat-pill">
        <FileText :size="13" />
        <span
          >إجمالي المسيرات: <strong>{{ store.payrolls.length }}</strong></span
        >
      </div>
      <div class="stat-pill stat-pill--accent">
        <Banknote :size="13" />
        <span
          >آخر صافي:
          <strong>{{ formatCurrency(lastPayrollTotal) }}</strong></span
        >
      </div>
      <div class="stat-pill">
        <Clock :size="13" />
        <span
          >آخر تحديث: <strong>{{ todayLabel }}</strong></span
        >
      </div>
    </div>

    <!-- ══ Summary Cards ════════════════════════════════════════════════════ -->
    <div class="summary-row">
      <div class="summary-card">
        <div class="summary-icon summary-icon--blue">
          <Banknote :size="22" />
        </div>
        <div class="summary-info">
          <div class="summary-value">
            {{ formatCurrency(lastPayrollTotal) }}
          </div>
          <div class="summary-label">
            صافي الرواتب — {{ lastPayrollPeriod }}
          </div>
        </div>
        <span
          v-if="salaryChange !== null"
          :class="[
            'summary-badge',
            salaryChange >= 0 ? 'badge--up' : 'badge--down',
          ]"
        >
          {{ salaryChange >= 0 ? "↑" : "↓" }}
          {{ Math.abs(salaryChange).toFixed(1) }}%
        </span>
      </div>

      <div class="summary-card">
        <div class="summary-icon summary-icon--green"><Users :size="22" /></div>
        <div class="summary-info">
          <div class="summary-value">{{ lastPayrollEmployees }}</div>
          <div class="summary-label">موظف نشط في المسير</div>
        </div>
        <span class="summary-badge badge--stable">مستقر</span>
      </div>

      <div class="summary-card">
        <div class="summary-icon summary-icon--amber">
          <CircleMinus :size="22" />
        </div>
        <div class="summary-info">
          <div class="summary-value">
            {{ formatCurrency(lastPayrollDeductions) }}
          </div>
          <div class="summary-label">إجمالي الخصومات</div>
        </div>
        <span class="summary-badge badge--warn">يستحق المراجعة</span>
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
            {{ getMonthName(m) }}
          </option>
        </select>

        <div class="spacer"></div>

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
            <h3>{{ getMonthName(payroll.month) }} {{ payroll.year }}</h3>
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
              ><CircleMinus :size="12" /> إجمالي الخصومات</span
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

          <div class="payroll-progress">
            <div
              class="payroll-progress__fill"
              :style="{ width: payrollProgressPct(payroll) + '%' }"
            ></div>
          </div>
        </div>

        <!-- Card Footer -->
        <div class="payroll-card__footer" @click.stop>
          <span class="payroll-card__pct"
            >{{ payrollProgressPct(payroll) }}% من الحد الأقصى</span
          >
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
                    {{ getMonthName(m) }}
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
                <input
                  v-model="employeeSearch"
                  type="search"
                  class="form-input"
                  placeholder="ابحث بالاسم أو الكود"
                />
                <div class="employee-picks">
                  <label
                    v-for="emp in pickableEmployees"
                    :key="emp.id"
                    class="employee-pick"
                  >
                    <input
                      v-model="genForm.employeeIds"
                      type="checkbox"
                      :value="emp.id"
                    />
                    <span>{{ emp.fullName }}</span>
                    <small>{{ emp.employeeCode }}</small>
                    <span
                      v-if="emp.status === 'terminated' || emp.terminationDate"
                      class="badge badge--terminated"
                      >إنهاء خدمة</span
                    >
                  </label>
                </div>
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
import { ref, computed, reactive, onMounted, watch } from "vue";
import {
  PAYROLL_SCOPE_LABELS,
  type PayrollScope,
  usePayrollStore,
} from "@/stores/payroll";
import { useBranchesStore } from "@/stores/branches";
import { useEmployeesStore } from "@/stores/employees";
import { useToast } from "@/composables/useToast";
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

const store = usePayrollStore();
const toast = useToast();
const { law } = useLabor();
type Payroll = (typeof store.payrolls)[number];

const filterYear = ref<number | "">("");
const filterMonth = ref<number | "">("");
const currentYear = new Date().getFullYear();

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

const lastPayroll = computed(() => store.payrolls[0]);
const lastPayrollTotal = computed(() => lastPayroll.value?.totalNetSalary ?? 0);
const lastPayrollPeriod = computed(() =>
  lastPayroll.value
    ? `${getMonthName(lastPayroll.value.month)} ${lastPayroll.value.year}`
    : "—",
);
const lastPayrollEmployees = computed(
  () => lastPayroll.value?.items?.length ?? "—",
);
const lastPayrollDeductions = computed(
  () => lastPayroll.value?.totalDeductions ?? 0,
);

const salaryChange = computed(() => {
  if (store.payrolls.length < 2) return null;
  const cur = Number(store.payrolls[0]?.totalNetSalary ?? 0);
  const prev = Number(store.payrolls[1]?.totalNetSalary ?? 0);
  if (!prev) return null;
  return ((cur - prev) / prev) * 100;
});

const todayLabel = formatDate(new Date());
const MAX_NET = computed(() =>
  Math.max(...store.payrolls.map((p) => Number(p.totalNetSalary)), 1),
);
const payrollProgressPct = (p: Payroll) =>
  Math.round((Number(p.totalNetSalary) / MAX_NET.value) * 100);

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
  month: new Date().getMonth() + 1,
  scope: "company" as PayrollScope,
  branchId: "",
  employeeIds: [] as string[],
});

// ─── نطاق المسير: فرع (من فروع المستخدم) أو موظفون بأعينهم ───
const branches = useBranchesStore();
const employees = useEmployeesStore();
const employeeSearch = ref("");
const pickableEmployees = computed(() => {
  const term = employeeSearch.value.trim().toLowerCase();
  return employees.employees
    .filter(
      (e) =>
        !term ||
        e.fullName.toLowerCase().includes(term) ||
        e.employeeCode.toLowerCase().includes(term),
    )
    .slice(0, 100);
});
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
    await store.generate(
      genForm.month,
      genForm.year,
      genForm.scope === "branch"
        ? { branchId: genForm.branchId }
        : genForm.scope === "final"
          ? { employeeIds: genForm.employeeIds }
          : {},
    );
    toast.success("تم إنشاء مسير الرواتب بنجاح");
    showGenerateModal.value = false;
  } catch (e) {
    toast.error(getErrorMessage(e));
  } finally {
    generating.value = false;
  }
};

const openDetail = (payroll: Payroll) =>
  navigateTo(`/dashboard/payroll/${payroll.id}`);

const getMonthName = (m: number) =>
  [
    "",
    "يناير",
    "فبراير",
    "مارس",
    "أبريل",
    "مايو",
    "يونيو",
    "يوليو",
    "أغسطس",
    "سبتمبر",
    "أكتوبر",
    "نوفمبر",
    "ديسمبر",
  ][m] ?? "";

onMounted(() => {
  store.fetchAll();
  // أسماء الفروع لشارات مسيرات الفروع
  branches.fetchOptions().catch(() => undefined);
});
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.employee-picks {
  max-height: 220px;
  overflow-y: auto;
  margin-top: $space-2;
  border: 1px solid $stb-border;
  border-radius: $radius-md;
}
.employee-pick {
  display: flex;
  align-items: center;
  gap: $space-2;
  padding: $space-2 $space-3;
  cursor: pointer;

  small {
    color: $stb-text-muted;
    margin-inline-start: auto;
  }
}

.stats-bar {
  display: flex;
  gap: $space-3;
  flex-wrap: wrap;
  margin-bottom: $space-4;
}
.stat-pill {
  @include flex(row, center, flex-start, $space-2);
  padding: $space-2 $space-3;
  background: $stb-surface-2;
  border: 1px solid $stb-border;
  border-radius: $radius-full;
  font-size: $font-size-xs;
  color: $stb-text-secondary;
  strong {
    color: $stb-text-primary;
    font-weight: 600;
  }
  &--accent {
    border-color: rgba($stb-accent, 0.3);
    strong {
      color: $stb-accent;
    }
  }
}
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
.summary-icon {
  width: auto;
  height: auto;
  border-radius: $radius-lg;
  @include flex(row, center, center);
  flex-shrink: 0;
  &--blue {
    color: $stb-accent;
  }
  &--green {
    color: $stb-success;
  }
  &--amber {
    color: $stb-warning;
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
.summary-badge {
  font-size: 0.688rem;
  font-weight: 600;
  padding: $space-1 $space-2;
  border-radius: $radius-full;
  white-space: nowrap;
  flex-shrink: 0;
  &.badge--up {
    background: rgba($stb-success, 0.12);
    color: $stb-success;
  }
  &.badge--down {
    background: rgba($stb-danger, 0.12);
    color: $stb-danger;
  }
  &.badge--stable {
    background: rgba($stb-accent, 0.1);
    color: $stb-accent;
  }
  &.badge--warn {
    background: rgba($stb-warning, 0.12);
    color: $stb-warning;
  }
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
  &__pct {
    font-size: 0.688rem;
    color: $stb-text-muted;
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
.payroll-progress {
  height: 3px;
  background: $stb-border;
  border-radius: $radius-full;
  overflow: hidden;
  margin-top: $space-3;
  &__fill {
    height: 100%;
    border-radius: $radius-full;
    background: $gradient-accent;
    transition: width 0.5s ease;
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
  padding: $space-5;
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
