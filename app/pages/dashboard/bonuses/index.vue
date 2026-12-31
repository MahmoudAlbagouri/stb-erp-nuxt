<!-- pages/bonuses/index.vue -->
<template>
  <div class="page-container">
    <!-- ══ Page Header ══════════════════════════════════════════════════════ -->
    <div class="page-header">
      <div class="page-header__title">
        <h1>المكافآت</h1>
        <p>تسجيل وصرف المكافآت التشجيعية والموسمية للموظفين</p>
      </div>
      <div class="page-header__actions">
        <!-- ✅ أزرار التصدير الجماعي -->
        <button
          v-can="'view_bonuses'"
          v-feature="'reports_export'"
          class="btn btn--outline"
          @click="handleExport('excel')"
          :disabled="!!exporting"
        >
          <span v-if="exporting === 'excel'" class="spinner spinner--sm" />
          <FileSpreadsheet v-else :size="18" /><span>Excel</span>
        </button>
        <button
          v-can="'view_bonuses'"
          v-feature="'reports_export'"
          class="btn btn--outline"
          @click="handleExport('pdf')"
          :disabled="!!exporting"
        >
          <span v-if="exporting === 'pdf'" class="spinner spinner--sm" />
          <FileText v-else :size="18" /><span>PDF</span>
        </button>

        <button
          v-can="'create_bonus'"
          class="btn btn--primary"
          @click="openModal()"
        >
          <Plus :size="16" /> تسجيل مكافأة جديدة
        </button>
      </div>
    </div>

    <!-- ══ Stats Bar ════════════════════════════════════════════════════════ -->
    <div class="stats-bar">
      <div class="stat-pill">
        <Gift :size="13" /><span
          >إجمالي المكافآت: <strong>{{ store.bonuses.length }}</strong></span
        >
      </div>
      <div class="stat-pill stat-pill--accent">
        <Banknote :size="13" /><span
          >إجمالي المبالغ:
          <strong>{{ formatCurrency(totalAmount) }}</strong></span
        >
      </div>
      <div class="stat-pill">
        <CalendarDays :size="13" /><span
          >آخر صرف: <strong>{{ lastPayoutLabel }}</strong></span
        >
      </div>
    </div>

    <HrListToolbar v-if="store.bonuses.length" :list="list">
      <select v-model="list.filters.status" class="form-select" aria-label="كل الحالات">
        <option value="">كل الحالات</option>
        <option value="pending">معلقة</option>
        <option value="approved">موافق عليها</option>
        <option value="rejected">مرفوضة</option>
      </select>
      <select v-model="list.filters.method" class="form-select" aria-label="كل طرق الصرف">
        <option value="">كل طرق الصرف</option>
        <option value="payroll">مع المسير</option>
        <option value="direct">صرف مباشر</option>
      </select>
      <select v-model="list.filters.paid" class="form-select" aria-label="الصرف: الكل">
        <option value="">الصرف: الكل</option>
        <option value="yes">تم الصرف</option>
        <option value="no">غير مصروف</option>
      </select>
      <template #actions><HrViewSwitch v-model="view" /></template>
    </HrListToolbar>

    <!-- ══ Loading State ════════════════════════════════════════════════════ -->
    <div v-if="store.loading && !store.bonuses.length" class="loading-grid">
      <div v-for="i in 4" :key="i" class="bonus-card bonus-card--skeleton">
        <div class="skeleton skeleton--line"></div>
        <div class="skeleton skeleton--line-sm"></div>
      </div>
    </div>

    <!-- ═ Empty State ══════════════════════════════════════════════════════ -->
    <div v-else-if="!store.bonuses.length" class="empty-wrapper">
      <div class="empty-state">
        <div class="empty-state__illustration"><Gift :size="32" /></div>
        <div class="empty-state__title">لا توجد مكافآت مسجلة</div>
        <div class="empty-state__text">
          ابدأ بتسجيل أول مكافأة تشجيعية لموظفيك
        </div>
        <button
          v-can="'create_bonus'"
          class="btn btn--primary mt-4"
          @click="openModal()"
        >
          <Plus :size="15" /> تسجيل مكافأة
        </button>
      </div>
    </div>

    <HrNoResults v-else-if="!list.total" :list="list" />

    <!-- ══ Bonuses Grid ═════════════════════════════════════════════════════ -->
    <div v-else-if="view === 'table'" class="card table-card">
      <div class="table-responsive">
        <table class="data-table">
          <thead>
            <tr>
              <th>الموظف</th>
              <th>المبلغ</th>
              <th>تاريخ الصرف</th>
              <th>طريقة الصرف</th>
              <th>ملاحظات</th>
              <th>الحالة</th>
              <th class="actions-col"><span class="sr-only">إجراءات</span></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="bonus in list.rows" :key="bonus.id">
              <td>
                <strong>{{ employeeName(bonus.employee) }}</strong>
                <small class="cell-sub">{{ bonus.employee?.employeeCode }}</small>
              </td>
              <td class="nowrap">{{ formatCurrency(bonus.amount) }}</td>
              <td class="nowrap">{{ formatDate(bonus.payoutDate) }}</td>
              <td>
                {{ PAYOUT_METHOD_LABEL[bonus.payoutMethod ?? "payroll"] }}
                <small v-if="isPaidOut(bonus)" class="cell-sub">
                  صُرفت {{ paidOutText(bonus) }}
                  <template v-if="bonus.disbursedBy"
                    >— {{ bonus.disbursedBy.username }}</template
                  >
                </small>
              </td>
              <td>{{ bonus.notes ? truncateNotes(bonus.notes) : "—" }}</td>
              <td>
                <span :class="['status-badge', `badge--${bonus.status || 'pending'}`]">
                  {{ getStatusLabel(bonus.status) }}
                </span>
              </td>
              <td class="actions-col">
                <div class="row-actions">
                  <button
                    v-if="bonus.status === BonusStatus.PENDING"
                    v-can="'update_bonus'"
                    class="btn btn--success-outline btn--sm"
                    title="موافقة"
                    aria-label="موافقة"
                    @click="handleStatusChange(bonus, BonusStatus.APPROVED)"
                  >
                    <Check :size="14" />
                  </button>
                  <button
                    v-if="bonus.status === BonusStatus.PENDING"
                    v-can="'update_bonus'"
                    class="btn btn--danger-outline btn--sm"
                    title="رفض"
                    aria-label="رفض"
                    @click="handleStatusChange(bonus, BonusStatus.REJECTED)"
                  >
                    <XCircle :size="14" />
                  </button>
                  <button
                    v-if="bonus.status === BonusStatus.APPROVED && !isPaidOut(bonus)"
                    v-can="'update_bonus'"
                    class="btn btn--warning-outline btn--sm"
                    title="صرف المكافأة الآن خارج المسير"
                    aria-label="صرف المكافأة الآن خارج المسير"
                    @click="handleDisburse(bonus)"
                  >
                    <Banknote :size="14" /> صرف الآن
                  </button>
                  <button
                    class="btn btn--ghost btn--sm"
                    title="استعراض الطلب ومن وافق عليه"
                    aria-label="استعراض الطلب ومن وافق عليه"
                    @click="requests.open('bonus', bonus.id)"
                  >
                    <Eye :size="14" />
                  </button>
                  <button
                    v-can="'view_bonuses'"
                    v-feature="'reports_export'"
                    class="btn btn--ghost btn--sm"
                    title="ملف PDF"
                    aria-label="ملف PDF"
                    @click="downloadBonus(bonus.id, 'pdf')"
                  >
                    <FileText :size="14" />
                  </button>
                  <button
                    v-can="'view_bonuses'"
                    v-feature="'reports_export'"
                    class="btn btn--ghost btn--sm"
                    title="ملف Excel"
                    aria-label="ملف Excel"
                    @click="downloadBonus(bonus.id, 'excel')"
                  >
                    <FileSpreadsheet :size="14" />
                  </button>
                  <button
                    v-if="!isPaidOut(bonus)"
              v-can="'update_bonus'"
                    class="btn btn--ghost btn--sm"
                    title="تعديل"
                    aria-label="تعديل"
                    @click="openModal(bonus)"
                  >
                    <Edit :size="14" />
                  </button>
                  <button
                    v-if="!isPaidOut(bonus)"
              v-can="'delete_bonus'"
                    class="btn btn--ghost btn--sm"
                    title="حذف"
                    aria-label="حذف"
                    @click="confirmDelete(bonus.id)"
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
      <div v-for="bonus in list.rows" :key="bonus.id" class="bonus-card">
        <div class="bonus-card__header">
          <div class="bonus-icon"><Gift :size="22" /></div>
          <div class="bonus-card__meta">
            <h3>{{ employeeName(bonus.employee) }}</h3>
            <span class="bonus-card__sub">{{
              bonus.employee?.employeeCode || ""
            }}</span>
          </div>
          <!-- ✅ شارة الحالة -->
          <span
            :class="['status-badge', `badge--${bonus.status || 'pending'}`]"
          >
            {{ getStatusLabel(bonus.status) }}
          </span>
        </div>

        <div class="bonus-card__body">
          <div class="bonus-stat">
            <span class="label"><Banknote :size="12" /> المبلغ</span>
            <span class="value value--amount">{{
              formatCurrency(bonus.amount)
            }}</span>
          </div>
          <div class="bonus-stat">
            <span class="label"><CalendarDays :size="12" /> تاريخ الصرف</span
            ><span class="value">{{ formatDate(bonus.payoutDate) }}</span>
          </div>
          <div class="bonus-stat">
            <span class="label"><Banknote :size="12" /> طريقة الصرف</span
            ><span class="value">{{
              PAYOUT_METHOD_LABEL[bonus.payoutMethod ?? "payroll"]
            }}</span>
          </div>
          <div class="bonus-stat" v-if="bonus.notes">
            <span class="label"><FileText :size="12" /> ملاحظات</span
            ><span class="value value--muted">{{
              truncateNotes(bonus.notes)
            }}</span>
          </div>

          <!-- ✅ حالة الصرف الاستثنائي المباشر -->
          <div v-if="isPaidOut(bonus)" class="bonus-stat">
            <span class="label"><Zap :size="12" /> صُرفت</span>
            <span class="value value--disbursed"
              >{{ paidOutText(bonus) }}
              <template v-if="bonus.disbursedBy"
                >— {{ bonus.disbursedBy.username }}</template
              ></span
            >
          </div>
        </div>

        <div class="bonus-card__footer">
          <button
            class="btn btn--ghost btn--sm"
            title="استعراض الطلب ومن وافق عليه"
            @click="requests.open('bonus', bonus.id)"
          >
            <Eye :size="14" />
          </button>
          <!-- ✅ زر التصدير الفردي -->
          <div class="export-dropdown">
            <button
              v-can="'view_bonuses'"
              v-feature="'reports_export'"
              class="btn btn--ghost btn--sm export-btn"
              @click="toggleExportMenu(bonus.id)"
              title="تصدير التقرير"
            >
              <Download :size="14" />
            </button>
            <Transition name="fade">
              <div v-if="activeExportMenu === bonus.id" class="dropdown-menu">
                <button
                  v-can="'view_bonuses'"
                  v-feature="'reports_export'"
                  @click="downloadBonus(bonus.id, 'pdf')"
                >
                  <FileText :size="14" /> ملف PDF
                </button>
                <button
                  v-can="'view_bonuses'"
                  v-feature="'reports_export'"
                  @click="downloadBonus(bonus.id, 'excel')"
                >
                  <FileSpreadsheet :size="14" /> ملف Excel
                </button>
              </div>
            </Transition>
          </div>

          <div class="action-buttons">
            <!-- ✅ أزرار الموافقة والرفض تظهر فقط للمكافآت المعلقة -->
            <template v-if="bonus.status === BonusStatus.PENDING">
              <button
                v-can="'update_bonus'"
                class="btn btn--success-outline btn--sm"
                @click="handleStatusChange(bonus, BonusStatus.APPROVED)"
                title="موافقة"
              >
                <Check :size="13" />
              </button>
              <button
                v-can="'update_bonus'"
                class="btn btn--danger-outline btn--sm"
                @click="handleStatusChange(bonus, BonusStatus.REJECTED)"
                title="رفض"
              >
                <XCircle :size="13" />
              </button>
            </template>

            <!-- ✅ زر الصرف الاستثنائي المباشر: يظهر فقط للمكافآت المعتمدة وغير المصروفة سلفاً -->
            <button
              v-can="'update_bonus'"
              v-if="bonus.status === BonusStatus.APPROVED && !isPaidOut(bonus)"
              class="btn btn--warning-outline btn--sm"
              @click="handleDisburse(bonus)"
              title="صرف المكافأة الآن خارج المسير"
            >
              <Banknote :size="13" />
              صرف الآن
            </button>

            <button
              v-if="!isPaidOut(bonus)"
              v-can="'update_bonus'"
              class="btn btn--ghost btn--sm"
              @click="openModal(bonus)"
            >
              <Edit :size="13" /> تعديل
            </button>
            <button
              v-if="!isPaidOut(bonus)"
              v-can="'delete_bonus'"
              class="btn btn--danger-outline btn--sm"
              @click="confirmDelete(bonus.id)"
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
      label="مكافأة"
      @change="list.page = $event"
    />

    <!-- ══ Create/Edit Modal ════════════════════════════════════════════════ -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showModal" class="modal-overlay" @click.self="closeModal">
          <div class="modal modal--md">
            <div class="modal__header">
              <h3>{{ isEditing ? "تعديل المكافأة" : "تسجيل مكافأة جديدة" }}</h3>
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

              <!-- ✅ اختيار الحالة عند الإنشاء/التعديل -->
              <div class="form-group">
                <label>حالة المكافأة</label>
                <select v-model="form.status" class="form-select">
                  <option :value="BonusStatus.PENDING">معلقة</option>
                  <option :value="BonusStatus.APPROVED">موافق عليها</option>
                  <option :value="BonusStatus.REJECTED">مرفوضة</option>
                  <option :value="BonusStatus.PAID">تم الصرف</option>
                </select>
              </div>

              <div class="grid-2">
                <div class="form-group">
                  <label>المبلغ ({{ currencyLabel() }}) *</label
                  ><StbNumberInput
                    v-model.number="form.amount"
                    min="0.01"
                    :step="moneyStep()"
                    class="form-input"
                    required
                  />
                </div>
                <div class="form-group">
                  <label>تاريخ الصرف *</label
                  ><StbDateInput
                    v-model="form.payoutDate"
                    type="date"
                    class="form-input"
                    required
                  />
                </div>
              </div>
              <div class="form-group">
                <label>ملاحظات</label
                ><textarea
                  v-model="form.notes"
                  rows="3"
                  class="form-input"
                  placeholder="سبب المكافأة، المناسبة..."
                ></textarea>
              </div>
              <PayoutFields
                v-model:method="form.payoutMethod"
                v-model:payment-method="form.payoutPaymentMethod"
              />
              <div class="alert-info">
                <Info :size="14" />
                <span v-if="form.payoutMethod === 'direct'"
                  >{{
                    form.payoutDate! <= companyToday()
                      ? "تُصرف فور اعتمادها"
                      : `تُصرف تلقائياً يوم ${formatDate(`${form.payoutDate}T00:00:00`)}`
                  }}
                  بقيد محاسبي، وتظهر في مسير {{ getPayoutMonthLabel() }} ملاحظة
                  بلا أثر على الصافي</span
                >
                <span v-else
                  >سيتم احتساب هذه المكافأة تلقائياً في مسير رواتب شهر
                  {{ getPayoutMonthLabel() }}</span
                >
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
                    >{{ isEditing ? "حفظ التعديلات" : "تسجيل المكافأة" }}</span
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
      title="حذف المكافأة"
      message="هل أنت متأكد من حذف هذه المكافأة؟ لا يمكن التراجع عن هذا الإجراء."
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
import type { Bonus } from "@/types";
import { ref, reactive, computed, onMounted, watch } from "vue";
import { useBonusStore, BonusStatus } from "@/stores/bonuses"; // ✅ استيراد BonusStatus
import { useEmployeesStore } from "@/stores/employees";
import { useToast } from "@/composables/useToast";
import {
  Plus,
  Edit,
  Trash2,
  X,
  Gift,
  Banknote,
  CalendarDays,
  FileText,
  Info,
  FileSpreadsheet,
  Download,
  Check, // ✅ أيقونة الموافقة
  XCircle, // ✅ أيقونة الرفض
  Zap, // ✅ أيقونة الصرف الاستثنائي
  Eye,
} from "lucide-vue-next";
import PayoutFields from "@/components/global/PayoutFields.vue";
import { useRequestsStore } from "@/stores/requests";
import { PAYOUT_METHOD_LABEL } from "@/utils/requests";
import type { PayoutMethod, PayoutPaymentMethod } from "@/types/hr";
import ConfirmDialog from "@/components/global/ConfirmDialog.vue";

definePageMeta({ middleware: "auth" });

const view = useViewMode("bonuses", "cards");

const store = useBonusStore();
const requests = useRequestsStore();
/** قرار من الدرج (اعتماد/رفض): القائمة تتحدث */
watch(
  () => requests.version,
  () => store.fetchAll(),
);
const employeeStore = useEmployeesStore();
const toast = useToast();
const ask = useConfirmAction();

const list = useListView(() => store.bonuses, {
  search: (row) => employeeSearch(row.employee, [row.notes]),
  filters: {
    status: (row, value) => row.status === value,
    method: (row, value) => (row.payoutMethod ?? "payroll") === value,
    paid: (row, value) => isPaidOut(row) === (value === "yes"),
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
  amount: 0,
  payoutDate: companyToday(),
  notes: "",
  status: BonusStatus.PENDING as BonusStatus, // ✅ الحالة الافتراضية
  payoutMethod: "payroll" as PayoutMethod,
  payoutPaymentMethod: "cash" as PayoutPaymentMethod,
});

const employees = computed(() =>
  employeeStore.options.filter((e) => e.status === "active"),
);

const totalAmount = computed(() =>
  store.bonuses.reduce((sum, b) => sum + Number(b.amount), 0),
);

const lastPayoutLabel = computed(() => {
  if (!store.bonuses.length) return "—";
  const sorted = [...store.bonuses].sort(
    (a, b) =>
      new Date(b.payoutDate).getTime() - new Date(a.payoutDate).getTime(),
  );
  return sorted[0] ? formatDate(sorted[0].payoutDate) : "—";
});

// ✅ دالة لترجمة الحالة
const getStatusLabel = (status?: BonusStatus) => {
  switch (status) {
    case BonusStatus.PENDING:
      return "معلقة";
    case BonusStatus.APPROVED:
      return "موافق عليها";
    case BonusStatus.REJECTED:
      return "مرفوضة";
    case BonusStatus.PAID:
      return "تم الصرف";
    default:
      return "غير محدد";
  }
};

const openModal = (bonus?: Bonus) => {
  if (bonus) {
    isEditing.value = true;
    currentId.value = bonus.id;
    form.employeeId = bonus.employeeId;
    form.amount = Number(bonus.amount);
    form.payoutDate = bonus.payoutDate.slice(0, 10);
    form.notes = bonus.notes || "";
    form.status = bonus.status || BonusStatus.PENDING;
    form.payoutMethod = bonus.payoutMethod ?? "payroll";
    form.payoutPaymentMethod = bonus.payoutPaymentMethod ?? "cash";
  } else {
    isEditing.value = false;
    currentId.value = null;
    form.employeeId = "";
    form.amount = 0;
    form.payoutDate = companyToday();
    form.notes = "";
    form.status = BonusStatus.PENDING;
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
      isEditing.value ? "تم تحديث المكافأة بنجاح" : "تم تسجيل المكافأة بنجاح",
    );
    closeModal();
  } catch (e) {
    toast.error(getErrorMessage(e));
  } finally {
    submitting.value = false;
  }
};

/** الاعتماد قد يصرف المباشر فوراً، والرفض نهائي: كلاهما بتأكيد */
const handleStatusChange = (bonus: Bonus, status: BonusStatus) => {
  const approve = status === BonusStatus.APPROVED;
  const paysNow =
    approve &&
    bonus.payoutMethod === "direct" &&
    bonus.payoutDate.slice(0, 10) <= companyToday();
  ask.request({
    title: approve ? "اعتماد المكافأة" : "رفض المكافأة",
    message: `${formatCurrency(bonus.amount)} للموظف ${employeeName(bonus.employee)}${paysNow ? "، وتُصرف فور اعتمادها." : "."}`,
    confirmText: approve ? "اعتماد" : "رفض",
    tone: approve ? (paysNow ? "payout" : "primary") : "danger",
    action: () => store.updateStatus(bonus.id, status),
    success: approve ? "اعتُمدت المكافأة" : "رُفضت المكافأة",
  });
};

const handleDisburse = (bonus: Bonus) =>
  ask.request({
    title: "صرف المكافأة",
    message: `تُصرف ${formatCurrency(bonus.amount)} الآن للموظف ${employeeName(bonus.employee)} خارج المسير.`,
    confirmText: "صرف الآن",
    tone: "payout",
    action: () => store.disburseBonus(bonus.id),
    success: "صُرفت المكافأة",
    failure: "تعذر الصرف",
  });

const confirmDelete = (id: string) => {
  currentId.value = id;
  showDeleteConfirm.value = true;
};
const handleDelete = async () => {
  try {
    await store.remove(currentId.value!);
    toast.success("تم حذف المكافأة");
    showDeleteConfirm.value = false;
  } catch (e) {
    toast.error(getErrorMessage(e));
  }
};
const closeModal = () => (showModal.value = false);

const truncateNotes = (notes: string) =>
  notes.length > 40 ? notes.slice(0, 40) + "..." : notes;

const getPayoutMonthLabel = () => monthOfDay(form.payoutDate);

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
const downloadBonus = async (id: string, type: "excel" | "pdf") => {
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
  &--accent {
    border-color: rgba($stb-accent, 0.3);
    strong {
      color: $stb-accent;
    }
  }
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

.bonus-card {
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
    flex-wrap: wrap;
    gap: $space-2;
  }
  &--skeleton {
    @include flex(row, center, flex-start, $space-3);
    padding: $space-5;
    pointer-events: none;
    min-height: 80px;
  }
}

.bonus-icon {
  width: auto;
  height: auto;
  border-radius: $radius-lg;
  color: $stb-accent;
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
  &.badge--approved {
    background: rgba($stb-success, 0.15);
    color: $stb-success;
  }
  &.badge--rejected {
    background: rgba($stb-danger, 0.15);
    color: $stb-danger;
  }
  &.badge--paid {
    background: rgba($stb-accent, 0.15);
    color: $stb-accent;
  }
}

.bonus-stat {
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
    &--amount {
      color: $stb-success;
      font-weight: 600;
    }
    &--disbursed {
      color: $stb-warning;
      font-weight: 600;
      font-size: $font-size-xs;
    }
  }
}

// ✅ زر الصرف الاستثنائي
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
  flex-wrap: wrap;
}
</style>
