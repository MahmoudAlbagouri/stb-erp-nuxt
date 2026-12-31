<template>
  <div class="page-container">
    <!-- ══ Page Header ══════════════════════════════════════════════════════ -->
    <div class="page-header">
      <div class="page-header__title">
        <h1>السلف</h1>
        <p>متابعة طلبات السلف المالية ومواعيد السداد</p>
      </div>
      <div class="page-header__actions">
        <button
          v-can="'view_advances'"
          v-feature="'reports_export'"
          class="btn btn--outline"
          @click="handleExport('excel')"
          :disabled="!!exporting"
        >
          <span v-if="exporting === 'excel'" class="spinner spinner--sm" />
          <FileSpreadsheet v-else :size="18" /><span>Excel</span>
        </button>
        <button
          v-can="'view_advances'"
          v-feature="'reports_export'"
          class="btn btn--outline"
          @click="handleExport('pdf')"
          :disabled="!!exporting"
        >
          <span v-if="exporting === 'pdf'" class="spinner spinner--sm" />
          <FileText v-else :size="18" /><span>PDF</span>
        </button>

        <!-- زر طلب سلفة شخصي -->
        <button
          v-can="'request_advance_self'"
          class="btn btn--primary"
          @click="openCreateModal(false)"
        >
          <Plus :size="18" /><span>طلب سلفة جديدة</span>
        </button>

        <!-- ✅ زر جديد: إنشاء سلفة لموظف (للمدراء) -->
        <button
          v-can="'create_advance_admin'"
          class="btn btn--secondary"
          @click="openCreateModal(true)"
        >
          <UserPlus :size="18" /><span>إنشاء سلفة لموظف</span>
        </button>
      </div>
    </div>

    <!-- ═ Stats Cards ═════════════════════════════════════════════════════ -->
    <div v-if="seesAll" class="grid-3 stats-row">
      <div class="stat-card stat-pending">
        <div class="stat-card__icon"><Hourglass :size="24" /></div>
        <div class="stat-card__info">
          <div class="stat-card__value">{{ pendingCount }}</div>
          <div class="stat-card__label">طلبات معلقة</div>
        </div>
      </div>
      <div class="stat-card stat-approved">
        <div class="stat-card__icon"><Banknote :size="24" /></div>
        <div class="stat-card__info">
          <div class="stat-card__value">
            {{ totalAmount }} {{ currencyLabel() }}
          </div>
          <div class="stat-card__label">إجمالي المعتمدة</div>
        </div>
      </div>
      <div class="stat-card stat-total">
        <div class="stat-card__icon"><BarChart3 :size="24" /></div>
        <div class="stat-card__info">
          <div class="stat-card__value">{{ store.advances.length }}</div>
          <div class="stat-card__label">إجمالي الطلبات</div>
        </div>
      </div>
    </div>

    <HrOwnRequests v-if="!seesAll" />
    <template v-else>
      <HrListToolbar v-if="store.advances.length" :list="list">
        <select v-model="list.filters.status" class="form-select" aria-label="كل الحالات">
          <option value="">كل الحالات</option>
          <option value="pending">قيد الانتظار</option>
          <option value="approved">معتمدة</option>
          <option value="rejected">مرفوضة</option>
          <option value="paid">مدفوعة</option>
        </select>
        <select v-model="list.filters.payout" class="form-select" aria-label="الصرف: الكل">
          <option value="">الصرف: الكل</option>
          <option value="no">معتمدة لم تُصرف</option>
          <option value="yes">صُرفت مباشرة</option>
        </select>
        <select v-model="list.filters.method" class="form-select" aria-label="كل طرق السداد">
          <option value="">كل طرق السداد</option>
          <option value="payroll">من المسير</option>
          <option value="direct">تحصيل مباشر</option>
        </select>
        <template #actions><HrViewSwitch v-model="view" /></template>
      </HrListToolbar>

      <!--  Loading State ════════════════════════════════════════════════════ -->
      <div v-if="store.loading && !store.advances.length" class="empty-state">
        <div class="spinner spinner--lg" />
      </div>

      <!-- ═ Empty State ═════════════════════════════════════════════════════ -->
      <div v-else-if="!store.advances.length" class="card empty-card">
        <div class="empty-state">
          <HandCoins :size="40" class="empty-icon" />
          <div class="empty-state__title">لا توجد طلبات سلف</div>
          <div class="empty-state__text">ابدأ بتقديم طلب سلفة جديد</div>
          <button
            v-can="'request_advance_self'"
            class="btn btn--primary mt-4"
            @click="openCreateModal(false)"
          >
            <Plus :size="16" /> طلب سلفة
          </button>
        </div>
      </div>

      <HrNoResults v-else-if="!list.total" :list="list" />

      <!-- ═ Advances Table ══════════════════════════════════════════════════ -->
      <div v-else class="card table-card" :class="{ 'is-cards': view === 'cards' }">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>الموظف</th>
                <th>المبلغ</th>
                <th>السبب</th>
                <th>طريقة السداد</th>
                <th>تاريخ السداد</th>
                <th>الحالة</th>
                <th>تاريخ الطلب</th>
                <th>الإجراءات</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="adv in list.rows" :key="adv.id">
                <td>
                  <div class="employee-cell">
                    <span class="employee-name">{{
                      employeeName(adv.employee)
                    }}</span
                    ><span class="employee-job">{{
                      adv.employee?.jobTitle || "-"
                    }}</span>
                  </div>
                </td>
                <td class="amount-cell">
                  {{ formatCurrency(adv.amount) }}
                  <small
                    v-if="
                      Number(adv.repaidAmount) &&
                      Number(adv.repaidAmount) < Number(adv.amount)
                    "
                    class="text-muted"
                  >
                    سُدد {{ formatCurrency(adv.repaidAmount!) }}
                  </small>
                </td>
                <td>
                  <span v-if="adv.reason" class="reason-text">{{
                    truncateText(adv.reason, 30)
                  }}</span
                  ><span v-else class="text-muted">-</span>
                </td>
                <td class="nowrap">
                  {{ REPAYMENT_METHOD_LABEL[adv.repaymentMethod ?? "payroll"] }}
                </td>
                <td>
                  <span
                    v-if="adv.repaymentDate"
                    class="badge badge--trial date-badge"
                    >{{ formatDate(adv.repaymentDate) }}</span
                  ><span v-else class="text-muted text-xs">غير محدد</span>
                </td>
                <td>
                  <div class="status-cell">
                    <span :class="`badge badge--${adv.status}`">{{
                      getStatusLabel(adv.status)
                    }}</span>
                    <!-- ✅ إشارة الصرف الاستثنائي المباشر -->
                    <span
                      v-if="adv.isDisbursed"
                      class="badge badge--disbursed"
                      :title="
                        adv.disbursedAt
                          ? `صُرف بتاريخ ${formatDate(adv.disbursedAt)}`
                          : ''
                      "
                      ><Zap :size="10" /> صرف استثنائي</span
                    >
                  </div>
                </td>
                <td>{{ formatDate(adv.createdAt) }}</td>

                <!-- ✅ خانة الإجراءات -->
                <td>
                  <div class="actions-cell">
                    <AuditButton
                      entity="advance"
                      :entity-id="adv.id"
                      icon-only
                    />
                    <button
                      class="btn btn--ghost btn--sm"
                      title="استعراض الطلب ومن وافق عليه"
                      @click="requests.open('advance', adv.id)"
                    >
                      <Eye :size="14" />
                    </button>
                    <button
                      v-if="['approved', 'paid'].includes(adv.status)"
                      class="btn btn--outline btn--sm"
                      title="السداد: طريقته وما حُصّل مباشرة"
                      @click="repaying = adv"
                    >
                      <HandCoins :size="14" /> السداد
                    </button>
                    <div class="export-dropdown">
                      <button
                        v-can="'view_advances'"
                        v-feature="'reports_export'"
                        class="btn btn--ghost btn--sm export-btn"
                        @click="toggleExportMenu(adv.id)"
                        title="تصدير التقرير"
                      >
                        <Download :size="14" />
                      </button>
                      <Transition name="fade">
                        <div
                          v-if="activeExportMenu === adv.id"
                          class="dropdown-menu"
                        >
                          <button
                            v-can="'view_advances'"
                            v-feature="'reports_export'"
                            @click="downloadAdvance(adv.id, 'pdf')"
                          >
                            <FileText :size="14" /> ملف PDF
                          </button>
                          <button
                            v-can="'view_advances'"
                            v-feature="'reports_export'"
                            @click="downloadAdvance(adv.id, 'excel')"
                          >
                            <FileSpreadsheet :size="14" /> ملف Excel
                          </button>
                        </div>
                      </Transition>
                    </div>

                    <template v-if="adv.status === 'pending'">
                      <button
                        v-can="'approve_advance'"
                        class="btn btn--success btn--sm"
                        @click="triggerApprove(adv)"
                        title="موافقة"
                      >
                        <Check :size="14" />
                      </button>
                      <button
                        v-can="'approve_advance'"
                        class="btn btn--danger btn--sm"
                        @click="triggerReject(adv)"
                        title="رفض"
                      >
                        <X :size="14" />
                      </button>
                    </template>

                    <!-- ✅ زر الصرف الاستثنائي المباشر: سلف معتمدة وغير مصروفة سلفاً -->
                    <button
                      v-can="'approve_advance'"
                      v-if="adv.status === 'approved' && !adv.isDisbursed"
                      class="btn btn--warning-outline btn--sm"
                      @click="handleDisburse(adv)"
                      title="صرف السلفة الآن"
                    >
                      <Banknote :size="14" /> صرف
                    </button>
                  </div>
                </td>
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
        label="سلفة"
        @change="list.page = $event"
      />
    </template>

    <!-- ═ Create Advance Modal (Shared for Self & Admin) ═════════════════════ -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showModal" class="modal-overlay" @click.self="closeModal">
          <div class="modal modal-md">
            <div class="modal__header">
              <h3>
                <HandCoins :size="20" class="modal-icon" />
                {{ isAdminMode ? "إنشاء سلفة لموظف" : "طلب سلفة جديدة" }}
              </h3>
              <button
                class="btn btn--icon btn--ghost"
                @click="closeModal"
                aria-label="إغلاق"
              >
                <X :size="20" />
              </button>
            </div>
            <form @submit.prevent="handleSubmit" class="modal-form">
              <!-- ✅ حقل اختيار الموظف (يظهر فقط في وضع المدير) -->
              <div v-if="isAdminMode" class="form-group full-width">
                <label>اختر الموظف *</label>
                <EmployeePicker
                  v-model="form.employeeId"
                  required
                />
              </div>

              <PayoutFields
                v-if="isAdminMode"
                v-model:method="form.repaymentMethod"
                payment-method="cash"
                collect
                manual
              />

              <div class="grid-2">
                <div class="form-group">
                  <label>مبلغ السلفة *</label>
                  <StbNumberInput
                    v-model.number="form.amount"
                    class="form-input"
                    placeholder="0.00"
                    required
                    min="1"
                    :step="moneyStep()"
                  />
                </div>
                <div class="form-group">
                  <label>تاريخ السداد المتوقع *</label>
                  <StbDateInput
                    v-model="form.repaymentDate"
                    type="date"
                    class="form-input"
                    required
                  />
                  <small class="form-hint"
                    >{{
                      isAdminMode && form.repaymentMethod === "direct"
                        ? "يدفعها الموظف في هذا التاريخ، وتسجّلها حين تستلمها"
                        : "سيتم خصم المبلغ من راتب هذا الشهر"
                    }}</small
                  >
                </div>
                <div class="form-group full-width">
                  <label>سبب السلفة</label>
                  <textarea
                    v-model="form.reason"
                    class="form-input textarea-resize"
                    rows="3"
                    placeholder="اكتب سبب الطلب هنا..."
                  ></textarea>
                </div>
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
                  <span v-if="submitting" class="spinner spinner--sm" />
                  <span v-else>{{
                    isAdminMode ? "إنشاء السلفة" : "إرسال الطلب"
                  }}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <DebtRepaymentModal
      :debt="repayable"
      :can-manage="can(P.ADVANCE_APPROVE)"
      @close="repaying = null"
      @changed="refreshRepaying"
    />

    <ConfirmDialog
      v-model="showApproveConfirm"
      title="تأكيد الموافقة على السلفة"
      :message="`هل أنت متأكد من اعتماد سلفة بقيمة ${formatCurrency(currentAdvanceTarget?.amount || 0)} للموظف ${employeeName(currentAdvanceTarget?.employee)}؟`"
      confirm-text="اعتماد السلفة"
      :loading="actionLoading"
      @confirm="executeApprove"
    />
    <ConfirmDialog
      v-model="showRejectConfirm"
      title="تأكيد رفض السلفة"
      :message="`هل أنت متأكد من رفض طلب سلفة الموظف ${employeeName(currentAdvanceTarget?.employee)}؟ لا يمكن التراجع عن هذا الإجراء.`"
      confirm-text="رفض الطلب"
      :loading="actionLoading"
      @confirm="executeReject"
    />

    <ConfirmDialog v-model="ask.open" v-bind="ask.dialog" @confirm="ask.run" />
  </div>
</template>

<script setup lang="ts">
import HrViewSwitch from "@/components/hr/HrViewSwitch.vue";
import { useViewMode } from "@/composables/useViewMode";
import { useAccess } from "@/composables/useAccess";
import HrOwnRequests from "@/components/hr/HrOwnRequests.vue";
import { useConfirmAction } from "@/composables/useConfirmAction";
import { useListView } from "@/composables/useListView";
import HrNoResults from "@/components/hr/HrNoResults.vue";
import HrListToolbar from "@/components/hr/HrListToolbar.vue";
import EmployeePicker from "@/components/hr/EmployeePicker.vue";
import type { Advance } from "@/types";
import type { PayoutMethod, RepayableDebt } from "@/types/hr";
import DebtRepaymentModal from "@/components/hr/DebtRepaymentModal.vue";
import PayoutFields from "@/components/global/PayoutFields.vue";
import { ref, reactive, computed, onMounted, watch } from "vue";
import { useRequestsStore } from "@/stores/requests";
import { useAdvancesStore } from "@/stores/advances";
import { useToast } from "../../composables/useToast";
import ConfirmDialog from "@/components/global/ConfirmDialog.vue";
import {
  Plus,
  Hourglass,
  Banknote,
  BarChart3,
  HandCoins,
  Check,
  X,
  FileSpreadsheet,
  FileText,
  Download,
  UserPlus,
  Zap, // ✅ أيقونة الصرف الاستثنائي
  Eye,
} from "lucide-vue-next";

definePageMeta({ middleware: "auth" });

const view = useViewMode("advances");

const store = useAdvancesStore();
const toast = useToast();
const { can, P } = useAccess();
/** من يطلب لنفسه فقط لا يرى قائمة الشركة (السيرفر يرفضها) */
const seesAll = computed(() => can(P.ADVANCE_VIEW));
const ask = useConfirmAction();

const list = useListView(() => store.advances, {
  search: (row) => employeeSearch(row.employee, [row.reason]),
  filters: {
    status: (row, value) => row.status === value,
    method: (row, value) => (row.repaymentMethod ?? "payroll") === value,
    payout: (row, value) =>
      value === "yes"
        ? !!row.isDisbursed
        : row.status === "approved" && !row.isDisbursed,
  },
});
const requests = useRequestsStore();
/** قرار من الدرج (اعتماد/رفض): القائمة تتحدث */
watch(
  () => requests.version,
  () => {
    if (seesAll.value) void store.fetchAll();
  },
);

const showModal = ref(false);
const submitting = ref(false);
const showApproveConfirm = ref(false);
const showRejectConfirm = ref(false);
const actionLoading = ref(false);
const currentAdvanceTarget = ref<any | null>(null);

// ✅ حالة التصدير
const exporting = ref<"excel" | "pdf" | null>(null);
const activeExportMenu = ref<string | null>(null);

// ✅ متغيرات الوضع الإداري
const isAdminMode = ref(false);

interface ExtendedAdvancePayload {
  amount: number;
  reason?: string;
  repaymentDate: string;
  employeeId?: string; // اختياري للموظف العادي، إجباري للمدير
  repaymentMethod: PayoutMethod;
}

const EMPTY_FORM = {
  amount: 0,
  reason: "",
  repaymentDate: "",
  employeeId: "",
  repaymentMethod: "payroll" as PayoutMethod,
};
const form = reactive<ExtendedAdvancePayload>({ ...EMPTY_FORM });

const repaying = ref<Advance | null>(null);
const repayable = computed<RepayableDebt | null>(() => {
  const adv = repaying.value;
  if (!adv) return null;
  const left =
    adv.status === "paid"
      ? 0
      : roundMoney(
          Math.max(0, Number(adv.amount) - Number(adv.repaidAmount ?? 0)),
        );
  return {
    kind: "advance",
    id: adv.id,
    employee: employeeName(adv.employee),
    status: adv.status,
    total: Number(adv.amount),
    paid: Number(adv.repaidAmount ?? 0),
    left,
    suggested: left,
    method: adv.repaymentMethod ?? "payroll",
    handedOver: !!adv.isDisbursed,
  };
});
const refreshRepaying = async () => {
  await store.fetchAll();
  repaying.value =
    store.advances.find((a) => a.id === repaying.value?.id) ?? null;
};

// ✅ التحقق من الصلاحيات (يمكنك ربطها بـ AuthStore)

const pendingCount = computed(
  () => store.advances.filter((a) => a.status === "pending").length,
);
const totalAmount = computed(() =>
  formatNumber(
    store.advances
      .filter((a) => a.status === "approved" || a.status === "paid")
      .reduce((sum, a) => sum + Number(a.amount), 0),
  ),
);

// ✅ فتح المودال مع تحديد الوضع
const openCreateModal = async (isAdmin: boolean) => {
  isAdminMode.value = isAdmin;

  // إعادة تعيين النموذج
  Object.assign(form, EMPTY_FORM);

  // تعيين تاريخ السداد الافتراضي (الشهر القادم)
  form.repaymentDate = nextMonthStart();

  showModal.value = true;
};

const closeModal = () => {
  showModal.value = false;
  isAdminMode.value = false;
};

const handleSubmit = async () => {
  submitting.value = true;
  try {
    const payload = {
      amount: form.amount,
      reason: form.reason,
      repaymentDate: form.repaymentDate,
    };

    if (isAdminMode.value) {
      if (!form.employeeId) {
        toast.error("يرجى اختيار موظف");
        submitting.value = false;
        return;
      }
      // استخدام دالة المدير
      await store.createForEmployee(form.employeeId, {
        ...payload,
        repaymentMethod: form.repaymentMethod,
      });
      toast.success("تم إنشاء السلفة للموظف بنجاح");
    } else {
      // استخدام دالة الموظف العادي
      await store.createMyAdvance(payload);
      toast.success("تم تقديم طلب السلفة بنجاح");
    }
    closeModal();
  } catch (e) {
    toast.error(getErrorMessage(e, "حدث خطأ أثناء الإرسال"));
  } finally {
    submitting.value = false;
  }
};

const triggerApprove = (adv: Advance) => {
  currentAdvanceTarget.value = adv;
  showApproveConfirm.value = true;
};
const executeApprove = async () => {
  if (!currentAdvanceTarget.value) return;
  actionLoading.value = true;
  try {
    await store.updateStatus(currentAdvanceTarget.value.id, "approved");
    toast.success("تمت الموافقة على السلفة بنجاح");
    showApproveConfirm.value = false;
  } catch (e) {
    toast.error(getErrorMessage(e, "فشل في تنفيذ الموافقة"));
  } finally {
    actionLoading.value = false;
  }
};

const triggerReject = (adv: Advance) => {
  currentAdvanceTarget.value = adv;
  showRejectConfirm.value = true;
};
const executeReject = async () => {
  if (!currentAdvanceTarget.value) return;
  actionLoading.value = true;
  try {
    await store.updateStatus(currentAdvanceTarget.value.id, "rejected");
    toast.success("تم رفض طلب السلفة");
    showRejectConfirm.value = false;
  } catch (e) {
    toast.error(getErrorMessage(e, "فشل في تنفيذ الرفض"));
  } finally {
    actionLoading.value = false;
  }
};

const handleDisburse = (adv: Advance) =>
  ask.request({
    title: "صرف السلفة",
    message: `تُسجَّل ${formatCurrency(adv.amount)} مصروفة الآن للموظف ${employeeName(adv.employee)}.`,
    confirmText: "صرف الآن",
    tone: "payout",
    action: () => store.disburseAdvance(adv.id),
    success: "سُجّل صرف السلفة",
    failure: "تعذر الصرف",
  });

const getStatusLabel = (status: string) =>
  ({
    pending: "قيد الانتظار",
    approved: "معتمدة",
    rejected: "مرفوضة",
    paid: "مدفوعة",
  })[status] || status;
const truncateText = (text: string, limit: number) =>
  text?.length > limit ? text.substring(0, limit) + "..." : text || "-";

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
const downloadAdvance = async (id: string, type: "excel" | "pdf") => {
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
  if (seesAll.value) store.fetchAll();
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

.stats-row {
  margin-bottom: $space-6;
}
.stat-card {
  &.stat-pending .stat-card__icon {
    background: rgba($stb-warning, 0.12);
    color: $stb-warning;
  }
  &.stat-approved .stat-card__icon {
    background: rgba($stb-success, 0.12);
    color: $stb-success;
  }
  &.stat-total .stat-card__icon {
    background: rgba($stb-info, 0.12);
    color: $stb-info;
  }
}
.empty-card .empty-state {
  padding: $space-10 $space-4;
}
.empty-icon {
  color: $stb-text-muted;
  opacity: 0.4;
  margin-bottom: $space-3;
}
.table-card {
  padding: 0;
  overflow: hidden;
}
.table-responsive {
  overflow-x: auto;
  @include scrollbar;
}
.employee-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.employee-name {
  font-weight: 600;
  color: $stb-text-primary;
  font-size: $font-size-sm;
}
.employee-job {
  font-size: $font-size-xs;
  color: $stb-text-muted;
}
.amount-cell {
  font-weight: 600;
  color: $stb-accent;
  font-size: $font-size-sm;
}
.reason-text {
  font-size: $font-size-xs;
  color: $stb-text-secondary;
}
.date-badge {
  direction: ltr;
  display: inline-flex;
}
.status-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
  align-items: flex-start;
}
// ✅ شارة الصرف الاستثنائي
.badge--disbursed {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 0.65rem;
  padding: 2px 8px;
  border-radius: $radius-full;
  background: rgba($stb-warning, 0.12);
  color: $stb-warning;
  white-space: nowrap;
}
.actions-cell {
  @include flex(row, center, flex-start, $space-2);
}

// ✅ زر الصرف الاستثنائي
// ✅ تنسيق قائمة التصدير
.export-dropdown {
  position: relative;
  display: inline-block;
}
.export-btn {
  color: $stb-accent;
  &:hover {
    background: rgba($stb-accent, 0.1);
    color: $stb-accent;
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

.modal-md {
  max-width: 560px;
  padding: $space-6;
}
.modal-form {
  display: flex;
  flex-direction: column;
  gap: $space-4;
}
.full-width {
  grid-column: span 2;
  @include respond-to("md") {
    grid-column: span 1;
  }
}
.textarea-resize {
  resize: vertical;
  min-height: 80px;
}
.form-hint {
  color: $stb-text-muted;
  font-size: $font-size-xs;
  margin-top: 4px;
  display: block;
}
.mt-4 {
  margin-top: $space-4 !important;
}
.modal-icon {
  color: $stb-accent;
  margin-left: $space-2;
}
</style>
