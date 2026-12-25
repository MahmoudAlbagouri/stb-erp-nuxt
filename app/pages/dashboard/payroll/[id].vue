<template>
  <div class="page-container">
    <!-- Loading State -->
    <div v-if="store.loading" class="loading-full">
      <div class="spinner spinner--lg"></div>
      <p>جاري تحميل تفاصيل المسير...</p>
    </div>

    <!-- Data Loaded State -->
    <div v-else-if="payroll" class="content-wrapper">
      <!-- ═ Page Header ══════════════════════════════════════════════════════ -->
      <div class="page-header">
        <div class="page-header__title">
          <button
            class="btn btn--ghost btn--sm mb-2"
            @click="navigateTo('/dashboard/payroll')"
          >
            <ArrowLeft :size="16" /> العودة للقائمة
          </button>
          <h1>تفاصيل المسير</h1>
          <p>
            {{ getMonthName(payroll.month) }} {{ payroll.year }} —
            <span class="text-accent">{{
              formatCurrency(payroll.totalNetSalary)
            }}</span>
          </p>
        </div>
        <div class="page-header__actions">
          <!-- ✅ زر تأكيد الصرف -->
          <button
            v-can="'generate_payroll'"
            v-if="!payroll.isDisbursed"
            class="btn btn--success"
            @click="showDisburseConfirm = true"
            :disabled="disbursing || deleting"
          >
            <span v-if="disbursing" class="spinner spinner--sm" />
            <CheckCircle v-else :size="16" />
            {{ disbursing ? "جاري التأكيد..." : "تأكيد الصرف" }}
          </button>

          <!-- المسودة تُحذف ليُعاد إعداد الشهر بعد تصحيحه؛ المصروف لا -->
          <button
            v-can="'delete_payroll'"
            v-if="!payroll.isDisbursed"
            class="btn btn--danger-outline"
            :disabled="disbursing"
            @click="showDeleteConfirm = true"
          >
            <Trash2 :size="16" />
            حذف المسودة
          </button>

          <!-- ✅ معلومات الصرف إذا تم بالفعل -->
          <div v-else class="disbursed-info">
            <CheckCircle :size="16" class="text-success" />
            <span
              >تم الصرف بواسطة:
              <strong>{{ payroll.disbursedBy?.username }}</strong></span
            >
            <span class="text-muted"
              >({{ formatDate(payroll.disbursedAt!) }})</span
            >
          </div>

          <button
            v-can="'export_payroll'"
            v-feature="'reports_export'"
            class="btn btn--outline"
            @click="handleExport('excel')"
            :disabled="!!exporting"
          >
            <FileSpreadsheet v-if="!exporting" :size="16" />
            <span v-else class="spinner spinner--sm" /> Excel
          </button>
          <button
            v-can="'export_payroll'"
            v-feature="'reports_export'"
            class="btn btn--outline"
            @click="handleExport('pdf')"
            :disabled="!!exporting"
          >
            <FileText v-if="!exporting" :size="16" />
            <span v-else class="spinner spinner--sm" /> PDF
          </button>
          <button
            v-can="'export_payroll_bank_file'"
            class="btn btn--outline"
            @click="showBankFile = true"
          >
            <Landmark :size="16" /> ملف البنك
          </button>
        </div>
      </div>

      <!-- ═ Stats Overview ═══════════════════════════════════════════════════ -->
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-icon stat-icon--blue"><Users :size="20" /></div>
          <div class="stat-content">
            <span class="stat-label">عدد الموظفين</span>
            <span class="stat-value">{{ payroll.items?.length ?? 0 }}</span>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon stat-icon--green"><Banknote :size="20" /></div>
          <div class="stat-content">
            <span class="stat-label">إجمالي الرواتب الأساسية</span>
            <span class="stat-value">{{
              formatCurrency(stats.totalBasic)
            }}</span>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon stat-icon--amber">
            <PlusCircle :size="20" />
          </div>
          <div class="stat-content">
            <span class="stat-label">إجمالي البدلات والمستحقات</span>
            <span class="stat-value text-success">{{
              formatCurrency(stats.totalAllowances)
            }}</span>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon stat-icon--red"><MinusCircle :size="20" /></div>
          <div class="stat-content">
            <span class="stat-label">إجمالي الخصومات</span>
            <span class="stat-value text-danger">{{
              formatCurrency(stats.totalDeductions)
            }}</span>
          </div>
        </div>
      </div>

      <!-- ══ Info Card ════════════════════════════════════════════════════════ -->
      <div class="card info-card">
        <div class="info-row">
          <div class="info-item">
            <span class="label">تاريخ الإنشاء</span>
            <span class="value">{{ formatDate(payroll.generatedAt) }}</span>
          </div>
          <div class="info-item">
            <span class="label">{{
              payroll.isDisbursed
                ? "تاريخ الصرف الفعلي"
                : "تاريخ الصرف المستهدف"
            }}</span>
            <span class="value">{{
              formatDate(
                payroll.isDisbursed
                  ? payroll.disbursedAt!
                  : payroll.paymentDate,
              )
            }}</span>
          </div>
          <div class="info-item">
            <span class="label">معرف المسير</span>
            <span class="value font-mono text-xs opacity-70"
              >{{ payroll.id.slice(0, 8) }}...</span
            >
          </div>
        </div>
      </div>

      <!-- ══ Employees Table ══════════════════════════════════════════════════ -->
      <div class="card table-card">
        <div class="table-header">
          <h3>كشف تفصيلي للموظفين</h3>
          <div class="search-box">
            <Search :size="14" />
            <input
              v-model="searchQuery"
              type="text"
              placeholder="بحث باسم الموظف أو الكود..."
            />
          </div>
        </div>

        <div class="table-wrapper">
          <table class="data-table">
            <thead>
              <tr>
                <th>الموظف</th>
                <th>الوظيفة / القسم</th>
                <th class="text-right">الراتب الأساسي</th>
                <th class="text-right">البدلات والمستحقات</th>
                <th class="text-right">{{ insuranceName }}</th>
                <th v-if="taxName" class="text-right">{{ taxName }}</th>
                <th class="text-right">الخصومات</th>
                <th class="text-right">الصافي</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in filteredItems" :key="item.id">
                <td>
                  <div class="emp-cell">
                    <!-- الحرف الأول لا صورة الهوية: الهوية مستند خاص -->
                    <div class="avatar-wrapper">
                      <div class="avatar-placeholder">
                        {{ item.employee.fullName.charAt(0) }}
                      </div>
                    </div>
                    <div class="emp-info">
                      <span class="name">{{ item.employee.fullName }}</span>
                      <span class="code"
                        >#{{ item.employee.employeeCode }}</span
                      >
                    </div>
                  </div>
                </td>
                <td>
                  <div class="dept-cell">
                    <span class="job">{{ item.employee.jobTitle }}</span>
                    <span class="dept">{{
                      item.employee.department?.name
                    }}</span>
                  </div>
                </td>
                <td class="text-right font-medium">
                  {{ formatCurrency(item.basicSalary) }}
                </td>
                <td class="text-right text-success">
                  {{ formatCurrency(calculateItemAllowances(item)) }}
                  <!-- ✅ إشارة صغيرة لو جزء منها مصروف سلفاً -->
                  <span
                    v-if="calculateItemPrepaid(item) > 0"
                    class="prepaid-hint"
                    :title="`منها ${formatCurrency(calculateItemPrepaid(item))} مصروفة سلفاً`"
                    >*</span
                  >
                  <!-- الإضافي بنوعه: النوع ومدته ومبلغه فقط -->
                  <template v-if="item.overtimeLines?.length">
                    <span
                      v-for="line in item.overtimeLines"
                      :key="line.kind"
                      class="attendance-note"
                    >
                      {{ OVERTIME_KIND_LABELS[line.kind] }}
                      {{ minutesText(line.minutes) }}:
                      {{ formatCurrency(line.amount) }}
                    </span>
                  </template>
                  <span
                    v-else-if="item.overtimeMinutes"
                    class="attendance-note"
                  >
                    إضافي {{ minutesText(item.overtimeMinutes) }}:
                    {{ formatCurrency(item.overtimeAmount) }}
                  </span>
                  <span v-if="isPartialMonth(item)" class="attendance-note">
                    عن {{ item.paidDays }} يوم ({{ formatDate(item.paidFrom) }}
                    – {{ formatDate(item.paidTo!) }})
                  </span>
                </td>
                <td class="text-right">
                  <template v-if="Number(item.insuranceDeduction)">
                    {{ formatCurrency(item.insuranceDeduction!) }}
                  </template>
                  <span v-else class="text-muted">—</span>
                  <span
                    v-if="Number(item.insuranceEmployer)"
                    class="attendance-note"
                    :title="insuranceTitle(item)"
                  >
                    المنشأة: {{ formatCurrency(item.insuranceEmployer!) }}
                  </span>
                </td>
                <td v-if="taxName" class="text-right">
                  <div>
                    <span
                      v-if="item.incomeTaxCalc"
                      :title="taxTitle(item.incomeTaxCalc)"
                    >
                      {{ formatCurrency(item.incomeTax ?? 0) }}
                    </span>
                    <span v-else class="text-muted">—</span>
                    <span
                      v-if="Number(item.incomeTax) < 0"
                      class="attendance-note"
                    >
                      رد ما زاد خصمه
                    </span>
                    <span
                      v-for="levy in item.levyLines ?? []"
                      :key="levy.key"
                      class="attendance-note"
                    >
                      {{ levy.name }}: {{ formatCurrency(levy.amount) }}
                    </span>
                  </div>
                </td>
                <td class="text-right text-danger">
                  {{ formatCurrency(calculateItemDeductions(item)) }}
                  <span
                    v-if="Number(item.loanDeduction) + Number(item.advanceDeduction)"
                    class="attendance-note"
                  >
                    قروض وسلف:
                    {{
                      formatCurrency(
                        Number(item.loanDeduction) +
                          Number(item.advanceDeduction),
                      )
                    }}
                  </span>
                  <span v-if="Number(item.deferredDebt)" class="attendance-note">
                    رُحّل {{ formatCurrency(item.deferredDebt!) }} (حد الخصم)
                  </span>
                  <span v-if="item.absenceDays" class="attendance-note">
                    غياب {{ item.absenceDays }} يوم:
                    {{ formatCurrency(item.absenceDeduction) }}
                  </span>
                  <span v-if="item.lateMinutes" class="attendance-note">
                    تأخير {{ minutesText(item.lateMinutes) }}:
                    {{ formatCurrency(item.lateDeduction) }}
                  </span>
                </td>
                <td class="text-right font-bold text-accent">
                  {{ formatCurrency(item.netSalary) }}
                  <span v-if="item.notes" class="payroll-note">{{
                    item.notes
                  }}</span>
                </td>
              </tr>
              <tr v-if="filteredItems.length === 0">
                <td :colspan="taxName ? 8 : 7" class="empty-table">
                  لا توجد بيانات مطابقة للبحث
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- Empty/Error State -->
    <div v-else class="loading-full">
      <p>لم يتم العثور على بيانات المسير.</p>
      <button
        class="btn btn--primary mt-4"
        @click="navigateTo('/dashboard/payroll')"
      >
        العودة للقائمة
      </button>
    </div>

    <BankFileModal v-if="payroll" v-model="showBankFile" :payroll-id="payroll.id" />

    <ConfirmDialog
      v-model="showDisburseConfirm"
      title="تأكيد صرف المسير"
      :message="disburseMessage"
      confirm-text="تأكيد الصرف"
      :loading="disbursing"
      @confirm="handleDisburse"
    />

    <ConfirmDialog
      v-model="showDeleteConfirm"
      title="حذف مسودة المسير"
      :message="
        payroll
          ? `تُحذف مسودة ${getMonthName(payroll.month)} ${payroll.year} بكل بنودها، ويمكن إعداد الشهر من جديد بعدها.`
          : ''
      "
      confirm-text="حذف"
      :loading="deleting"
      @confirm="handleDeleteDraft"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import { useRoute, navigateTo } from "#app";
import { OVERTIME_KIND_LABELS, usePayrollStore } from "@/stores/payroll";
import type { InsuranceLine, TaxCalculation } from "@/types/labor";
import { useToast } from "@/composables/useToast";
import type { PayrollDetail, PayrollItem } from "@/stores/payroll";
import {
  ArrowLeft,
  FileSpreadsheet,
  FileText,
  Users,
  Banknote,
  PlusCircle,
  MinusCircle,
  Search,
  CheckCircle,
  Trash2,
  Landmark,
} from "lucide-vue-next";
import ConfirmDialog from "@/components/global/ConfirmDialog.vue";
import BankFileModal from "@/components/payroll/BankFileModal.vue";

definePageMeta({ middleware: "auth" });

const route = useRoute();
const store = usePayrollStore();
const toast = useToast();
const { insuranceName } = useLabor();
/** فروع التأمين كما كانت يوم المسير */
const insuranceTitle = (item: {
  insuranceBase?: string;
  insuranceLines?: InsuranceLine[] | null;
}) =>
  item.insuranceLines?.length
    ? item.insuranceLines
        .map(
          (l) =>
            `${l.name}: ${l.employeeRate}% + ${l.employerRate}% من ${formatCurrency(l.base)}`,
        )
        .join("\n")
    : `الوعاء ${formatCurrency(item.insuranceBase ?? 0)}`;

/** كيف حُسبت ضريبته: الوعاء ← السنوي ← ضريبته ← ما استُحق حتى الشهر */
const taxTitle = (t: TaxCalculation) =>
  [
    `الوعاء بعد التأمينات: ${formatCurrency(t.base)}`,
    t.category === "main" || t.category === "disabled"
      ? `الصافي السنوي بعد الإعفاء: ${formatCurrency(t.annualNet)}، ضريبته ${formatCurrency(t.annualTax)}`
      : TAX_CATEGORY_LABEL[t.category],
    t.ytdDays > t.days
      ? `من أول السنة: ${t.ytdDays} يوماً، المستحق ${formatCurrency(t.dueToDate)}، خُصم قبله ${formatCurrency(t.withheldBefore)}`
      : "",
    t.carried ? `زاد خصمه ${formatCurrency(t.carried)} ويُستنفد لاحقاً` : "",
  ]
    .filter(Boolean)
    .join("\n");

const payroll = ref<PayrollDetail | null>(null);
/** عمود الضريبة لمسير حُسبت فيه فقط */
const taxName = computed(
  () =>
    payroll.value?.items?.find((i) => i.incomeTaxCalc)?.incomeTaxCalc?.name ??
    "",
);
const searchQuery = ref("");
const exporting = ref<"excel" | "pdf" | null>(null);
const disbursing = ref(false);

onMounted(async () => {
  const id = route.params.id as string;
  if (id) {
    try {
      payroll.value = await store.fetchById(id);
    } catch (e) {
      console.error("Fetch Error:", e);
      toast.error(getErrorMessage(e, "فشل في تحميل تفاصيل المسير"));
    }
  }
});

const filteredItems = computed(() => {
  if (!payroll.value?.items) return [];
  if (!searchQuery.value) return payroll.value.items;
  const q = searchQuery.value.toLowerCase();
  return payroll.value.items.filter(
    (item) =>
      item.employee?.fullName?.toLowerCase().includes(q) ||
      item.employee?.employeeCode?.includes(q),
  );
});

// ✅ البدلات + المستحقات الإضافية (بدلات ثابتة + مكافآت + تسويات + نهاية خدمة)
const calculateItemAllowances = (item: PayrollItem) =>
  Number(item.housingAllowance) +
  Number(item.transportAllowance) +
  Number(item.otherAllowances) +
  Number(item.overtimeAmount) +
  Number(item.bonusesAmount) +
  Number(item.settlementsAmount) +
  Number(item.eosAmount);

// ✅ الجزء المصروف سلفاً ضمن البدلات أعلاه (للتوضيح فقط)
const calculateItemPrepaid = (item: PayrollItem) =>
  Number(item.prepaidBonuses) +
  Number(item.prepaidSettlements) +
  Number(item.prepaidEos ?? 0) +
  Number(item.prepaidAllowances);

// ✅ إجمالي الخصومات — شامل التأمينات والمبالغ المصروفة سلفاً (لمنع ازدواجية الصرف)
const calculateItemDeductions = (item: PayrollItem) =>
  Number(item.insuranceDeduction ?? 0) +
  Number(item.incomeTax ?? 0) +
  Number(item.leviesDeduction ?? 0) +
  Number(item.loanDeduction) +
  Number(item.advanceDeduction) +
  Number(item.unpaidLeaveDeduction) +
  Number(item.absenceDeduction ?? 0) +
  Number(item.lateDeduction ?? 0) +
  Number(item.otherDeductions) +
  calculateItemPrepaid(item);

const stats = computed(() => {
  if (!payroll.value?.items)
    return { totalBasic: 0, totalAllowances: 0, totalDeductions: 0 };
  let totalBasic = 0,
    totalAllowances = 0,
    totalDeductions = 0;
  payroll.value.items.forEach((item) => {
    totalBasic += Number(item.basicSalary);
    totalAllowances += calculateItemAllowances(item);
    totalDeductions += calculateItemDeductions(item);
  });
  return { totalBasic, totalAllowances, totalDeductions };
});

// ✅ دالة تأكيد الصرف
const handleDisburse = async () => {
  if (!payroll.value) return;
  disbursing.value = true;
  try {
    const updated = await store.disburse(payroll.value.id);
    payroll.value = { ...payroll.value, ...updated };
    toast.success("✅ تم تأكيد صرف المسير بنجاح");
  } catch (e) {
    toast.error(getErrorMessage(e, "فشل في تأكيد الصرف"));
  } finally {
    disbursing.value = false;
    showDisburseConfirm.value = false;
  }
};

// الصرف لا رجوع فيه: نافذة تعرض ما سيُصرف قبل التنفيذ (كتطبيق الجوال)
const showDisburseConfirm = ref(false);
const disburseMessage = computed(() => {
  const p = payroll.value;
  if (!p) return "";
  return (
    `صرف رواتب ${getMonthName(p.month)} ${p.year}: ${p.items?.length ?? 0} موظف ` +
    `بصافي ${formatCurrency(p.totalNetSalary)}. تُرقَّم أقساط القروض والخصومات ` +
    `ويُقفل المسير، ولا رجوع بعد التأكيد.`
  );
});

const showDeleteConfirm = ref(false);
/** ملف رواتب البنك (حماية الأجور) */
const showBankFile = ref(false);
const deleting = ref(false);

const handleDeleteDraft = async () => {
  if (!payroll.value) return;
  deleting.value = true;
  try {
    await store.removeDraft(payroll.value.id);
    toast.success("تم حذف المسودة، ويمكن إعداد الشهر من جديد");
    await navigateTo("/dashboard/payroll");
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر حذف المسودة"));
  } finally {
    deleting.value = false;
    showDeleteConfirm.value = false;
  }
};

/** صُرف عن جزء من الشهر (التحق أو أنهى خدمته خلاله) */
const isPartialMonth = (item: PayrollItem) => {
  if (!item.paidFrom || !item.paidTo || !payroll.value) return false;
  const { year, month } = payroll.value;
  const first = `${year}-${String(month).padStart(2, "0")}-01`;
  const last = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
  return item.paidFrom.slice(0, 10) > first || item.paidTo.slice(0, 10) < last;
};

const handleExport = async (type: "excel" | "pdf") => {
  if (!payroll.value) return;
  exporting.value = type;
  try {
    // مسير فرع أو نهائي يُصدَّر وحده؛ مسير الشركة بالشهر
    if (payroll.value.scope && payroll.value.scope !== "company") {
      await store.exportOne(
        payroll.value.id,
        type,
        payroll.value.month,
        payroll.value.year,
      );
    } else {
      await store.exportData(type, payroll.value.month, payroll.value.year);
    }
    toast.success("تم التصدير بنجاح");
  } catch (e) {
    toast.error(getErrorMessage(e));
  } finally {
    exporting.value = null;
  }
};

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
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.page-header__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: $space-2;
}

.attendance-note {
  display: block;
  font-size: $font-size-xs;
  color: $stb-text-muted;
  font-weight: 400;
}

.content-wrapper {
  animation: fadeIn 0.3s ease-in-out;
}
@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: $space-4;
  margin-bottom: $space-5;
}
.stat-card {
  @include glass-card;
  padding: $space-4;
  @include flex(row, center, flex-start, $space-3);
}
.stat-icon {
  width: auto;
  height: auto;
  border-radius: $radius-md;
  @include flex(row, center, center);
  &--blue {
    color: $stb-accent;
  }
  &--green {
    color: $stb-success;
  }
  &--amber {
    color: $stb-warning;
  }
  &--red {
    color: $stb-danger;
  }
}
.stat-content {
  display: flex;
  flex-direction: column;
}
.stat-label {
  font-size: $font-size-xs;
  color: $stb-text-muted;
}
.stat-value {
  font-size: $font-size-lg;
  font-weight: 600;
  color: $stb-text-primary;
}
.info-card {
  padding: $space-4 $space-5;
  margin-bottom: $space-5;
}
.info-row {
  @include flex(row, center, space-between);
  flex-wrap: wrap;
  gap: $space-4;
}
.info-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.info-item .label {
  font-size: $font-size-xs;
  color: $stb-text-muted;
}
.info-item .value {
  font-size: $font-size-sm;
  font-weight: 600;
  color: $stb-text-secondary;
}
.table-card {
  padding: 0;
  overflow: hidden;
}
.table-header {
  @include flex(row, center, space-between);
  padding: $space-4 $space-5;
  border-bottom: 1px solid $stb-border;
  h3 {
    font-size: $font-size-base;
    font-weight: 600;
  }
}
.search-box {
  position: relative;
  width: 250px;
}
.search-box svg {
  position: absolute;
  right: 10px;
  top: 50%;
  transform: translateY(-50%);
  color: $stb-text-muted;
}
.search-box input {
  width: 100%;
  padding: 8px 32px 8px 12px;
  background: $stb-surface-2;
  border: 1px solid $stb-line-strong;
  border-radius: $radius-md;
  color: $stb-text-primary;
  font-size: $font-size-sm;
  &:focus {
    outline: none;
    border-color: $stb-focus-ring;
  }
}
.table-wrapper {
  overflow-x: auto;
}
.data-table {
  width: 100%;
  border-collapse: collapse;
}
.data-table th {
  text-align: right;
  padding: $space-3 $space-5;
  font-size: $font-size-xs;
  font-weight: 600;
  color: $stb-text-muted;
  background: rgba($stb-dark, 0.2);
  border-bottom: 1px solid $stb-border;
}
.data-table td {
  padding: $space-4 $space-5;
  border-bottom: 1px solid rgba($stb-border, 0.5);
  font-size: $font-size-sm;
  color: $stb-text-secondary;
  &:last-child {
    border-bottom: none;
  }
}
.data-table tr:hover td {
  background: rgba($stb-accent, 0.03);
}
.emp-cell {
  @include flex(row, center, flex-start, $space-3);
}
.avatar-wrapper {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  overflow: hidden;
  flex-shrink: 0;
}
.avatar-placeholder {
  width: 100%;
  height: 100%;
  background: $gradient-accent;
  color: $stb-on-accent;
  @include flex(row, center, center);
  font-weight: 600;
  font-size: $font-size-xs;
}
.emp-info {
  display: flex;
  flex-direction: column;
}
.emp-info .name {
  font-weight: 600;
  color: $stb-text-primary;
}
.emp-info .code {
  font-size: $font-size-xs;
  color: $stb-text-muted;
}
.dept-cell {
  display: flex;
  flex-direction: column;
}
.dept-cell .job {
  font-weight: 500;
  color: $stb-text-secondary;
}
.dept-cell .dept {
  font-size: $font-size-xs;
  color: $stb-text-muted;
}
.empty-table {
  text-align: center;
  padding: $space-8 !important;
  color: $stb-text-muted;
}
.text-accent {
  color: $stb-accent;
}
.text-success {
  color: $stb-success;
}
.text-danger {
  color: $stb-danger;
}
.font-mono {
  font-family: monospace;
}
.opacity-70 {
  opacity: 0.7;
}
.mb-2 {
  margin-bottom: $space-2;
}
.mt-4 {
  margin-top: $space-4;
}
.loading-full {
  min-height: 400px;
  @include flex(column, center, center, $space-4);
  color: $stb-text-muted;
}

// ✅ تنسيق زر ومعلومات الصرف
.disbursed-info {
  @include flex(row, center, flex-start, $space-2);
  padding: $space-2 $space-3;
  background: rgba($stb-success, 0.08);
  border: 1px solid rgba($stb-success, 0.2);
  border-radius: $radius-md;
  font-size: $font-size-xs;
  color: $stb-text-secondary;

  strong {
    color: $stb-success;
    font-weight: 600;
  }
  .text-muted {
    color: $stb-text-muted;
    margin-right: $space-1;
  }
}

// ✅ إشارة المبلغ المصروف سلفاً
.prepaid-hint {
  color: $stb-warning;
  font-weight: 600;
  cursor: help;
  margin-right: 2px;
}

// ملاحظات القسيمة: ما صُرف مباشرة بتاريخه، وما رُحّل
.payroll-note {
  display: block;
  max-width: 240px;
  margin-inline-start: auto;
  color: $stb-text-muted;
  font-size: 11px;
  font-weight: 400;
  white-space: pre-line;
}
</style>
