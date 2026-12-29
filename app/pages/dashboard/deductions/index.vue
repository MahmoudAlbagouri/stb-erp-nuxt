<!-- pages/deductions/index.vue -->
<template>
  <div class="page-container">
    <!-- ══ Page Header ══════════════════════════════════════════════════════ -->
    <div class="page-header">
      <div class="page-header__title">
        <h1>الخصومات</h1>
        <p>تسجيل الغرامات والاستقطاعات وتتبع دفعاتها الشهرية</p>
      </div>
      <div class="page-header__actions">
        <!-- ✅ أزرار التصدير الجماعي -->
        <button
          v-can="'view_deductions'"
          v-feature="'reports_export'"
          class="btn btn--outline"
          @click="handleExport('excel')"
          :disabled="!!exporting"
        >
          <span v-if="exporting === 'excel'" class="spinner spinner--sm" />
          <FileSpreadsheet v-else :size="18" /><span>Excel</span>
        </button>
        <button
          v-can="'view_deductions'"
          v-feature="'reports_export'"
          class="btn btn--outline"
          @click="handleExport('pdf')"
          :disabled="!!exporting"
        >
          <span v-if="exporting === 'pdf'" class="spinner spinner--sm" />
          <FileText v-else :size="18" /><span>PDF</span>
        </button>

        <button
          v-can="'create_deduction'"
          class="btn btn--primary"
          @click="openModal()"
        >
          <MinusCircle :size="16" /> تسجيل خصم جديد
        </button>
      </div>
    </div>

    <!-- ══ Stats Bar ════════════════════════════════════════════════════════ -->
    <div class="stats-bar">
      <div class="stat-pill">
        <FileText :size="13" /><span
          >إجمالي الخصومات: <strong>{{ store.deductions.length }}</strong></span
        >
      </div>
      <div class="stat-pill stat-pill--danger">
        <Banknote :size="13" /><span
          >المستحقة: <strong>{{ formatCurrency(totalRemaining) }}</strong></span
        >
      </div>
    </div>

    <HrListToolbar v-if="store.deductions.length" :list="list">
      <select v-model="list.filters.status" class="form-select" aria-label="كل الحالات">
        <option value="">كل الحالات</option>
        <option value="pending">معلق</option>
        <option value="active">نشط</option>
        <option value="completed">مكتمل</option>
        <option value="cancelled">ملغي</option>
      </select>
      <template #actions><HrViewSwitch v-model="view" /></template>
    </HrListToolbar>

    <!-- ══ Loading State ════════════════════════════════════════════════════ -->
    <div v-if="store.loading && !store.deductions.length" class="loading-grid">
      <div
        v-for="i in 4"
        :key="i"
        class="deduction-card deduction-card--skeleton"
      >
        <div class="skeleton skeleton--line"></div>
        <div class="skeleton skeleton--line-sm"></div>
      </div>
    </div>

    <!-- ══ Empty State ═════════════════════════════════════════════════════ -->
    <div v-else-if="!store.deductions.length" class="empty-wrapper">
      <div class="empty-state">
        <div class="empty-state__illustration">
          <AlertTriangle :size="32" />
        </div>
        <div class="empty-state__title">لا توجد خصومات مسجلة</div>
        <div class="empty-state__text">
          سجل الغرامات أو الاستقطاعات الإدارية هنا لتظهر تلقائياً في الرواتب
        </div>
        <button
          v-can="'create_deduction'"
          class="btn btn--primary mt-4"
          @click="openModal()"
        >
          <Plus :size="15" /> تسجيل خصم
        </button>
      </div>
    </div>

    <HrNoResults v-else-if="!list.total" :list="list" />

    <!-- ══ Deductions Grid ══════════════════════════════════════════════════ -->
    <div v-else-if="view === 'table'" class="card table-card">
      <div class="table-responsive">
        <table class="data-table">
          <thead>
            <tr>
              <th>الموظف</th>
              <th>الخصم</th>
              <th>الدفعات المسددة</th>
              <th>تاريخ البدء</th>
              <th>ملاحظات</th>
              <th>الحالة</th>
              <th class="actions-col"><span class="sr-only">إجراءات</span></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="d in list.rows" :key="d.id">
              <td>
                <strong>{{ employeeName(d.employee) }}</strong>
                <small class="cell-sub">{{ d.employee?.employeeCode }}</small>
              </td>
              <td>
                {{ d.name }}
                <small v-if="d.payoutMethod === 'direct'" class="cell-sub">{{
                  d.isDisbursed
                    ? `حُصّل مباشرة ${formatDate(d.disbursedAt!)}`
                    : "تحصيل مباشر بتاريخه"
                }}</small>
              </td>
              <td>{{ d.paidInstallments }} / {{ d.installmentsCount }}</td>
              <td class="nowrap">{{ formatDate(d.startDate) }}</td>
              <td>{{ d.notes ? truncateNotes(d.notes) : "—" }}</td>
              <td>
                <span :class="['status-badge', `badge--${d.status || 'pending'}`]">
                  {{ getStatusLabel(d.status) }}
                </span>
              </td>
              <td class="actions-col">
                <div class="row-actions">
                  <button
                    v-if="d.status === DeductionStatus.PENDING"
                    v-can="'update_deduction'"
                    class="btn btn--success-outline btn--sm"
                    title="تفعيل الخصم"
                    aria-label="تفعيل الخصم"
                    @click="handleStatusChange(d, DeductionStatus.ACTIVE)"
                  >
                    <Play :size="14" />
                  </button>
                  <button
                    v-if="d.status === DeductionStatus.ACTIVE"
                    v-can="'update_deduction'"
                    class="btn btn--danger-outline btn--sm"
                    title="إيقاف الخصم"
                    aria-label="إيقاف الخصم"
                    @click="handleStatusChange(d, DeductionStatus.CANCELLED)"
                  >
                    <Pause :size="14" />
                  </button>
                  <button
                    class="btn btn--ghost btn--sm"
                    title="استعراض الطلب ومن وافق عليه"
                    aria-label="استعراض الطلب ومن وافق عليه"
                    @click="requests.open('deduction', d.id)"
                  >
                    <Eye :size="14" />
                  </button>
                  <button
                    v-can="'view_deductions'"
                    v-feature="'reports_export'"
                    class="btn btn--ghost btn--sm"
                    title="ملف PDF"
                    aria-label="ملف PDF"
                    @click="downloadDeduction(d.id, 'pdf')"
                  >
                    <FileText :size="14" />
                  </button>
                  <button
                    v-can="'view_deductions'"
                    v-feature="'reports_export'"
                    class="btn btn--ghost btn--sm"
                    title="ملف Excel"
                    aria-label="ملف Excel"
                    @click="downloadDeduction(d.id, 'excel')"
                  >
                    <FileSpreadsheet :size="14" />
                  </button>
                  <button
                    v-can="'update_deduction'"
                    class="btn btn--ghost btn--sm"
                    title="تعديل"
                    aria-label="تعديل"
                    @click="openModal(d)"
                  >
                    <Edit :size="14" />
                  </button>
                  <button
                    v-can="'delete_deduction'"
                    class="btn btn--ghost btn--sm"
                    title="حذف"
                    aria-label="حذف"
                    @click="confirmDelete(d.id)"
                  >
                    <Trash2 :size="14" />
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div v-else class="emp-grid">
      <div v-for="d in list.rows" :key="d.id" class="deduction-card">
        <div class="deduction-card__header">
          <div class="deduction-icon"><AlertTriangle :size="22" /></div>
          <div class="deduction-card__meta">
            <h3>{{ employeeName(d.employee) }}</h3>
            <span class="deduction-card__sub"
              >{{ d.name }} • {{ d.employee?.employeeCode }}</span
            >
          </div>
          <!-- ✅ شارة الحالة -->
          <span :class="['status-badge', `badge--${d.status || 'pending'}`]">
            {{ getStatusLabel(d.status) }}
          </span>
        </div>

        <div class="deduction-card__body">
          <div class="installment-progress">
            <div class="progress-label">
              <span>الدفعات المسددة</span
              ><span class="progress-text"
                >{{ d.paidInstallments }} / {{ d.installmentsCount }}</span
              >
            </div>
            <div class="progress-track">
              <div
                class="progress-fill"
                :style="{ width: getProgressPct(d) + '%' }"
                :class="{ 'is-complete': isCompleted(d) }"
              ></div>
            </div>
          </div>
          <div class="deduction-stat">
            <span class="label"><CalendarDays :size="12" /> تاريخ البدء</span
            ><span class="value">{{ formatDate(d.startDate) }}</span>
          </div>
          <div class="deduction-stat" v-if="d.payoutMethod === 'direct'">
            <span class="label"><MinusCircle :size="12" /> الطريقة</span
            ><span class="value">{{
              d.isDisbursed
                ? `حُصّل مباشرة ${formatDate(d.disbursedAt!)}`
                : "تحصيل مباشر بتاريخه"
            }}</span>
          </div>
          <div class="deduction-stat" v-if="d.notes">
            <span class="label"><FileText :size="12" /> ملاحظات</span
            ><span class="value value--muted">{{
              truncateNotes(d.notes)
            }}</span>
          </div>
        </div>

        <div class="deduction-card__footer">
          <button
            class="btn btn--ghost btn--sm"
            title="استعراض الطلب ومن وافق عليه"
            @click="requests.open('deduction', d.id)"
          >
            <Eye :size="14" />
          </button>
          <!-- ✅ زر التصدير الفردي -->
          <div class="export-dropdown">
            <button
              v-can="'view_deductions'"
              v-feature="'reports_export'"
              class="btn btn--ghost btn--sm export-btn"
              @click="toggleExportMenu(d.id)"
              title="تصدير التقرير"
            >
              <Download :size="14" />
            </button>
            <Transition name="fade">
              <div v-if="activeExportMenu === d.id" class="dropdown-menu">
                <button
                  v-can="'view_deductions'"
                  v-feature="'reports_export'"
                  @click="downloadDeduction(d.id, 'pdf')"
                >
                  <FileText :size="14" /> ملف PDF
                </button>
                <button
                  v-can="'view_deductions'"
                  v-feature="'reports_export'"
                  @click="downloadDeduction(d.id, 'excel')"
                >
                  <FileSpreadsheet :size="14" /> ملف Excel
                </button>
              </div>
            </Transition>
          </div>

          <div class="action-buttons">
            <!-- ✅ أزرار تغيير الحالة تظهر بناءً على الحالة الحالية -->

            <!-- إذا كان معلقاً: زر تفعيل -->
            <button
              v-can="'update_deduction'"
              v-if="d.status === DeductionStatus.PENDING"
              class="btn btn--success-outline btn--sm"
              @click="handleStatusChange(d, DeductionStatus.ACTIVE)"
              title="تفعيل الخصم"
            >
              <Play :size="13" />
            </button>

            <!-- إذا كان نشطاً: زر إلغاء -->
            <button
              v-can="'update_deduction'"
              v-if="d.status === DeductionStatus.ACTIVE"
              class="btn btn--danger-outline btn--sm"
              @click="handleStatusChange(d, DeductionStatus.CANCELLED)"
              title="إيقاف الخصم"
            >
              <Pause :size="13" />
            </button>

            <!-- إذا كان مكتملاً أو ملغى: لا تظهر أزرار حالة -->

            <button
              v-can="'update_deduction'"
              class="btn btn--ghost btn--sm"
              @click="openModal(d)"
            >
              <Edit :size="13" /> تعديل
            </button>
            <button
              v-can="'delete_deduction'"
              class="btn btn--danger-outline btn--sm"
              @click="confirmDelete(d.id)"
            >
              <Trash2 :size="13" /> حذف
            </button>
          </div>
        </div>
      </div>
    </div>

    <DocPager
      v-if="list.total"
      :total="list.total"
      :page="list.page"
      :total-pages="list.totalPages"
      label="خصم"
      @change="list.page = $event"
    />

    <!-- ══ Create/Edit Modal ════════════════════════════════════════════════ -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showModal" class="modal-overlay" @click.self="closeModal">
          <div class="modal modal--md">
            <div class="modal__header">
              <h3>{{ isEditing ? "تعديل الخصم" : "تسجيل خصم جديد" }}</h3>
              <button class="btn btn--icon btn--ghost" @click="closeModal">
                <X :size="18" />
              </button>
            </div>
            <form @submit.prevent="handleSubmit" class="modal-form">
              <div class="form-group">
                <label>الموظف *</label
                ><EmployeePicker
                  v-model="form.employeeId"
                  required
                  :employees="employees"
                />
              </div>
              <div class="form-group">
                <label>نوع / اسم الخصم *</label
                ><input
                  v-model="form.name"
                  type="text"
                  class="form-input"
                  placeholder="مثال: غرامة تأخير، استقطاع تأمين..."
                  required
                />
              </div>

              <!-- ✅ اختيار الحالة عند الإنشاء/التعديل -->
              <div class="form-group">
                <label>حالة الخصم</label>
                <select v-model="form.status" class="form-select">
                  <option :value="DeductionStatus.PENDING">معلق</option>
                  <option :value="DeductionStatus.ACTIVE">نشط</option>
                  <option :value="DeductionStatus.COMPLETED">مكتمل</option>
                  <option :value="DeductionStatus.CANCELLED">ملغي</option>
                </select>
              </div>

              <div class="grid-2">
                <div class="form-group">
                  <label>إجمالي المبلغ ({{ currencyLabel() }}) *</label
                  ><StbNumberInput
                    v-model.number="form.totalAmount"
                    min="0.01"
                    :step="moneyStep()"
                    class="form-input"
                    required
                  />
                </div>
                <div class="form-group">
                  <label>عدد الدفعات *</label
                  ><StbNumberInput
                    v-model.number="form.installmentsCount"
                    min="1"
                    :disabled="form.payoutMethod === 'direct'"
                    class="form-input"
                    required
                  />
                </div>
              </div>
              <PayoutFields
                v-model:method="form.payoutMethod"
                v-model:payment-method="form.payoutPaymentMethod"
                collect
              />
              <div
                class="alert-calc"
                v-if="calculatedMonthly > 0 && form.payoutMethod === 'payroll'"
              >
                <Info :size="14" /><span
                  >سيتم خصم
                  <strong>{{ formatCurrency(calculatedMonthly) }}</strong>
                  شهرياً لمدة {{ form.installmentsCount }} أشهر</span
                >
              </div>
              <div class="form-group">
                <label>تاريخ بداية الخصم *</label
                ><StbDateInput
                  v-model="form.startDate"
                  type="date"
                  class="form-input"
                  required
                />
              </div>
              <div class="form-group">
                <label>ملاحظات</label
                ><textarea
                  v-model="form.notes"
                  rows="3"
                  class="form-input"
                  placeholder="تفاصيل إضافية..."
                ></textarea>
              </div>
              <div class="modal__footer">
                <button
                  type="button"
                  class="btn btn--ghost"
                  @click="closeModal"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  class="btn btn--primary"
                  :disabled="submitting"
                >
                  <span v-if="submitting" class="spinner spinner--sm" /><span
                    v-else
                    >{{ isEditing ? "حفظ التعديلات" : "تسجيل الخصم" }}</span
                  >
                </button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <ConfirmDialog
      v-model="showDeleteConfirm"
      title="حذف الخصم"
      message="هل أنت متأكد؟ سيتم إيقاف الخصم نهائياً ولن يظهر في الرواتب القادمة."
      confirm-text="حذف"
      @confirm="handleDelete"
    />

    <ConfirmDialog v-model="ask.open" v-bind="ask.dialog" @confirm="ask.run" />
  </div>
</template>

<script setup lang="ts">
import HrViewSwitch from "@/components/hr/HrViewSwitch.vue";
import { useViewMode } from "@/composables/useViewMode";
import { useConfirmAction } from "@/composables/useConfirmAction";
import { useListView } from "@/composables/useListView";
import HrNoResults from "@/components/hr/HrNoResults.vue";
import HrListToolbar from "@/components/hr/HrListToolbar.vue";
import EmployeePicker from "@/components/hr/EmployeePicker.vue";
import type { Deduction } from "@/types";
import { ref, reactive, computed, onMounted, watch } from "vue";
import PayoutFields from "@/components/global/PayoutFields.vue";
import { useRequestsStore } from "@/stores/requests";
import type { PayoutMethod, PayoutPaymentMethod } from "@/types/hr";
import { useDeductionStore, DeductionStatus } from "@/stores/deductions"; // ✅ استيراد DeductionStatus
import { useEmployeesStore } from "@/stores/employees";
import { useToast } from "@/composables/useToast";
import {
  Eye,
  Plus,
  Edit,
  Trash2,
  X,
  MinusCircle,
  AlertTriangle,
  Banknote,
  CalendarDays,
  FileText,
  Info,
  FileSpreadsheet,
  Download,
  Play, // ✅ أيقونة التفعيل
  Pause, // ✅ أيقونة الإيقاف المؤقت
} from "lucide-vue-next";
import ConfirmDialog from "@/components/global/ConfirmDialog.vue";

definePageMeta({ middleware: "auth" });

const view = useViewMode("deductions", "cards");

const store = useDeductionStore();
const requests = useRequestsStore();
/** قرار من الدرج (اعتماد/رفض): القائمة تتحدث */
watch(
  () => requests.version,
  () => store.fetchAll(),
);
const employeeStore = useEmployeesStore();
const toast = useToast();
const ask = useConfirmAction();

const list = useListView(() => store.deductions, {
  search: (row) => employeeSearch(row.employee, [row.name, row.notes]),
  filters: {
    status: (row, value) => row.status === value,
  },
});

const showModal = ref(false);
const showDeleteConfirm = ref(false);
const submitting = ref(false);
const isEditing = ref(false);
const currentId = ref<string | null>(null);

// ✅ حالة التصدير
const exporting = ref<"excel" | "pdf" | null>(null);
const activeExportMenu = ref<string | null>(null);

const form = reactive({
  employeeId: "",
  name: "",
  totalAmount: 0,
  installmentsCount: 1,
  startDate: companyToday(),
  notes: "",
  status: DeductionStatus.PENDING as DeductionStatus, // ✅ الحالة الافتراضية
  payoutMethod: "payroll" as PayoutMethod,
  payoutPaymentMethod: "cash" as PayoutPaymentMethod,
});
// التحصيل المباشر دفعة واحدة
watch(
  () => form.payoutMethod,
  (method) => {
    if (method === "direct") form.installmentsCount = 1;
  },
);
const employees = computed(() =>
  employeeStore.options.filter((e) => e.status === "active"),
);
const totalRemaining = computed(() =>
  store.deductions.reduce(
    (sum, d) =>
      sum +
      (d.installmentsCount - d.paidInstallments) * Number(d.monthlyAmount),
    0,
  ),
);
const calculatedMonthly = computed(() =>
  form.totalAmount && form.installmentsCount
    ? roundMoney(form.totalAmount / form.installmentsCount)
    : 0,
);

// ✅ دالة لترجمة الحالة
const getStatusLabel = (status?: DeductionStatus) => {
  switch (status) {
    case DeductionStatus.PENDING:
      return "معلق";
    case DeductionStatus.ACTIVE:
      return "نشط";
    case DeductionStatus.COMPLETED:
      return "مكتمل";
    case DeductionStatus.CANCELLED:
      return "ملغي";
    default:
      return "غير محدد";
  }
};

const openModal = (deduction?: Deduction) => {
  if (deduction) {
    isEditing.value = true;
    currentId.value = deduction.id;
    form.employeeId = deduction.employeeId;
    form.name = deduction.name;
    form.totalAmount = Number(deduction.totalAmount);
    form.installmentsCount = deduction.installmentsCount;
    form.startDate = deduction.startDate.slice(0, 10);
    form.notes = deduction.notes || "";
    form.status = deduction.status || DeductionStatus.PENDING;
    form.payoutMethod = deduction.payoutMethod ?? "payroll";
    form.payoutPaymentMethod = deduction.payoutPaymentMethod ?? "cash";
  } else {
    isEditing.value = false;
    currentId.value = null;
    form.employeeId = "";
    form.name = "";
    form.totalAmount = 0;
    form.installmentsCount = 1;
    form.startDate = companyToday();
    form.notes = "";
    form.status = DeductionStatus.PENDING;
    form.payoutMethod = "payroll";
    form.payoutPaymentMethod = "cash";
  }
  showModal.value = true;
};

const handleSubmit = async () => {
  submitting.value = true;
  try {
    if (isEditing.value) await store.update(currentId.value!, form);
    else await store.create(form);
    toast.success(
      isEditing.value ? "تم تحديث الخصم بنجاح" : "تم تسجيل الخصم بنجاح",
    );
    closeModal();
  } catch (e) {
    toast.error(getErrorMessage(e));
  } finally {
    submitting.value = false;
  }
};

const handleStatusChange = (deduction: Deduction, status: DeductionStatus) => {
  const activate = status === DeductionStatus.ACTIVE;
  ask.request({
    title: activate ? "تفعيل الخصم" : "إيقاف الخصم",
    message: `«${deduction.name}» على الموظف ${employeeName(deduction.employee)}${activate ? ": يبدأ خصمه من راتبه." : ": لن يُخصم ما بقي منه."}`,
    confirmText: activate ? "تفعيل" : "إيقاف",
    tone: activate ? "primary" : "danger",
    action: () => store.updateStatus(deduction.id, status),
    success: activate ? "فُعّل الخصم" : "أُوقف الخصم",
  });
};

const confirmDelete = (id: string) => {
  currentId.value = id;
  showDeleteConfirm.value = true;
};
const handleDelete = async () => {
  try {
    await store.remove(currentId.value!);
    toast.success("تم حذف الخصم وإيقاف الاستقطاع");
    showDeleteConfirm.value = false;
  } catch (e) {
    toast.error(getErrorMessage(e));
  }
};
const closeModal = () => (showModal.value = false);

const truncateNotes = (notes: string) =>
  notes.length > 40 ? notes.slice(0, 40) + "..." : notes;
const getProgressPct = (d: Deduction) =>
  Math.min(100, Math.round((d.paidInstallments / d.installmentsCount) * 100));
const isCompleted = (d: Deduction) => d.paidInstallments >= d.installmentsCount;

// ✅ منطق التصدير
const handleExport = async (type: "excel" | "pdf") => {
  exporting.value = type;
  try {
    await store.exportData(type);
    toast.success(`تم تصدير التقرير بصيغة ${type.toUpperCase()}`);
  } catch (e) {
    toast.error(getErrorMessage(e));
  } finally {
    exporting.value = null;
  }
};
const toggleExportMenu = (id: string) => {
  activeExportMenu.value = activeExportMenu.value === id ? null : id;
};
const downloadDeduction = async (id: string, type: "excel" | "pdf") => {
  try {
    await store.exportSingle(id, type);
    toast.success(`تم تصدير الملف بصيغة ${type.toUpperCase()}`);
    activeExportMenu.value = null;
  } catch (e) {
    toast.error(getErrorMessage(e));
  }
};

onMounted(() => {
  document.addEventListener("click", (e) => {
    if (!(e.target as HTMLElement).closest(".export-dropdown"))
      activeExportMenu.value = null;
  });
  store.fetchAll();
  employeeStore.fetchOptions();
});
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.page-header__actions {
  display: flex;
  gap: $space-2;
  flex-wrap: wrap;
  align-items: center;
}
.stats-bar {
  display: flex;
  gap: $space-3;
  flex-wrap: wrap;
  margin-bottom: $space-5;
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
  &--danger {
    border-color: rgba($stb-danger, 0.3);
    strong {
      color: $stb-danger;
    }
  }
}

.loading-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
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
  grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
  gap: $space-4;
}

.deduction-card {
  @include glass-card;
  padding: 0;
  display: flex;
  flex-direction: column;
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
    background: linear-gradient(90deg, $stb-danger, #ff6b6b);
    opacity: 0;
    transition: opacity $transition-base;
  }
  &:hover {
    border-color: rgba($stb-danger, 0.35);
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
    gap: $space-3;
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

.deduction-icon {
  width: auto;
  height: auto;
  border-radius: $radius-lg;
  color: $stb-danger;
  @include flex(row, center, center);
  flex-shrink: 0;
}

// ✅ تنسيق شارة الحالة
.status-badge {
  font-size: 0.7rem;
  padding: 3px 10px;
  border-radius: $radius-full;
  font-weight: 600;
  white-space: nowrap;
  &.badge--pending {
    background: rgba($stb-warning, 0.15);
    color: $stb-warning;
  }
  &.badge--active {
    background: rgba($stb-success, 0.15);
    color: $stb-success;
  }
  &.badge--completed {
    background: rgba($stb-accent, 0.15);
    color: $stb-accent;
  }
  &.badge--cancelled {
    background: rgba($stb-text-muted, 0.15);
    color: $stb-text-muted;
  }
}

.deduction-amounts {
  text-align: left;
  white-space: nowrap;
  .total {
    display: block;
    font-size: $font-size-lg;
    font-weight: 600;
    color: $stb-danger;
  }
  .monthly {
    font-size: $font-size-xs;
    color: $stb-text-muted;
  }
}

.installment-progress {
  background: $stb-surface;
  padding: $space-3;
  border-radius: $radius-md;
  border: 1px solid $stb-border;
  .progress-label {
    @include flex(row, center, space-between);
    margin-bottom: $space-2;
    font-size: $font-size-xs;
    color: $stb-text-muted;
  }
  .progress-text {
    font-weight: 600;
    color: $stb-text-primary;
  }
  .progress-track {
    height: 6px;
    background: $stb-surface-3;
    border-radius: $radius-full;
    overflow: hidden;
    .progress-fill {
      height: 100%;
      background: $stb-danger;
      transition: width 0.5s ease;
      border-radius: $radius-full;
      &.is-complete {
        background: $stb-success;
      }
    }
  }
}

.deduction-stat {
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
    &--muted {
      color: $stb-text-muted;
      font-weight: 400;
    }
  }
}

.alert-calc {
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
.grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: $space-3;
}
.modal__header {
  margin-bottom: 0;
}
.modal-form {
  display: flex;
  flex-direction: column;
  gap: $space-4;
}

// ✅ تنسيق قائمة التصدير المنسدلة
.export-dropdown {
  position: relative;
  display: inline-block;
}
.export-btn {
  color: $stb-text-muted;
  &:hover {
    color: $stb-accent;
    background: rgba($stb-accent, 0.1);
  }
}
.dropdown-menu {
  position: absolute;
  bottom: 100%;
  left: 0;
  margin-bottom: $space-2;
  background: $stb-surface;
  border: 1px solid $stb-border;
  border-radius: $radius-md;
  box-shadow: $shadow-lg;
  z-index: 10;
  min-width: 140px;
  overflow: hidden;
  button {
    display: flex;
    align-items: center;
    gap: $space-2;
    width: 100%;
    padding: $space-2 $space-3;
    border: none;
    background: transparent;
    color: $stb-text-primary;
    font-size: $font-size-xs;
    cursor: pointer;
    transition: all $transition-fast;
    &:hover {
      background: rgba($stb-accent, 0.08);
      color: $stb-accent;
    }
    svg {
      color: $stb-text-muted;
    }
  }
}
.action-buttons {
  display: flex;
  gap: $space-2;
}
</style>
