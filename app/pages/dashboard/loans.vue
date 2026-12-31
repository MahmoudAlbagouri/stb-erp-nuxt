<template>
  <div class="page-container">
    <!-- ══ Page Header ══════════════════════════════════════════════════════ -->
    <div class="page-header">
      <div class="page-header__title">
        <h1>القروض</h1>
        <p>متابعة طلبات القروض طويلة الأجل ومواعيد السداد</p>
      </div>
      <div class="page-header__actions">
        <button
          v-can="'view_loans'"
          v-feature="'reports_export'"
          class="btn btn--outline"
          @click="handleExport('excel')"
          :disabled="!!exporting"
        >
          <span v-if="exporting === 'excel'" class="spinner spinner--sm" />
          <FileSpreadsheet v-else :size="18" /><span>Excel</span>
        </button>
        <button
          v-can="'view_loans'"
          v-feature="'reports_export'"
          class="btn btn--outline"
          @click="handleExport('pdf')"
          :disabled="!!exporting"
        >
          <span v-if="exporting === 'pdf'" class="spinner spinner--sm" />
          <FileText v-else :size="18" /><span>PDF</span>
        </button>

        <!-- زر طلب قرض شخصي -->
        <button
          v-can="'request_loan_self'"
          class="btn btn--primary"
          @click="openCreateModal(false)"
        >
          <Plus :size="16" /> طلب قرض جديد
        </button>

        <!-- ✅ زر جديد: إنشاء قرض لموظف (للمدراء) -->
        <button
          v-can="'create_loan_admin'"
          class="btn btn--secondary"
          @click="openCreateModal(true)"
        >
          <UserPlus :size="18" /><span>إنشاء قرض لموظف</span>
        </button>
      </div>
    </div>

    <!-- ══ Stats Bar ════════════════════════════════════════════════════════ -->
    <div v-if="seesAll" class="stats-bar">
      <div class="stat-pill">
        <Landmark :size="13" /><span
          >إجمالي القروض: <strong>{{ store.loans.length }}</strong></span
        >
      </div>
      <div class="stat-pill stat-pill--success">
        <Banknote :size="13" /><span
          >المعتمدة:
          <strong>{{ formatCurrency(totalApprovedAmount) }}</strong></span
        >
      </div>
      <button
        v-if="pendingCount"
        type="button"
        class="stat-pill"
        @click="list.filters.status = 'pending'"
      >
        <Hourglass :size="13" /><span
          >تنتظر قراراً: <strong>{{ pendingCount }}</strong></span
        >
      </button>
    </div>

    <HrOwnRequests v-if="!seesAll" />
    <template v-else>
      <HrListToolbar v-if="store.loans.length" :list="list">
        <select v-model="list.filters.status" class="form-select" aria-label="كل الحالات">
          <option value="">كل الحالات</option>
          <option value="pending">قيد الانتظار</option>
          <option value="approved">جارٍ سداده</option>
          <option value="rejected">مرفوض</option>
          <option value="completed">تم السداد</option>
        </select>
        <select v-model="list.filters.method" class="form-select" aria-label="كل طرق السداد">
          <option value="">كل طرق السداد</option>
          <option value="payroll">من المسير</option>
          <option value="direct">تحصيل مباشر</option>
        </select>
        <template #actions><HrViewSwitch v-model="view" /></template>
      </HrListToolbar>

      <!-- ══ Loading State ═══════════════════════════════════════════════════ -->
      <div v-if="store.loading && !store.loans.length" class="loading-grid">
        <div v-for="i in 4" :key="i" class="loan-card loan-card--skeleton">
          <div class="skeleton skeleton--line"></div>
          <div class="skeleton skeleton--line-sm"></div>
        </div>
      </div>

      <!-- ═ Empty State ════════════════════════════════════════════════════ -->
      <div v-else-if="!store.loans.length" class="empty-wrapper">
        <div class="empty-state">
          <div class="empty-state__illustration"><Landmark :size="32" /></div>
          <div class="empty-state__title">لا توجد طلبات قروض</div>
          <div class="empty-state__text">ابدأ بتقديم طلب قرض جديد</div>
          <button
            v-can="'request_loan_self'"
            class="btn btn--primary mt-4"
            @click="openCreateModal(false)"
          >
            <Plus :size="15" /> طلب قرض
          </button>
        </div>
      </div>

      <HrNoResults v-else-if="!list.total" :list="list" />

      <!-- ══ Loans Grid (Cards) ═════════════════════════════════════════════ -->
      <div v-else-if="view === 'table'" class="card table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>الموظف</th>
                <th>المبلغ</th>
                <th>القسط</th>
                <th>الأقساط المسددة</th>
                <th>سُدد</th>
                <th>المتبقي</th>
                <th>طريقة السداد</th>
                <th>بداية السداد</th>
                <th>السبب</th>
                <th>الحالة</th>
                <th class="actions-col"><span class="sr-only">إجراءات</span></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="loan in list.rows" :key="loan.id">
                <td>
                  <strong>{{ employeeName(loan.employee) }}</strong>
                  <small class="cell-sub">{{ [loan.employee?.employeeCode, loan.employee?.jobTitle]
                      .filter(Boolean)
                      .join(" · ") }}</small>
                </td>
                <td class="nowrap">{{ formatCurrency(loan.totalAmount) }}</td>
                <td class="nowrap">{{ formatCurrency(loan.monthlyInstallment) }}</td>
                <td>{{ getPaidCount(loan) }} / {{ loan.installmentsCount }}</td>
                <td class="nowrap">{{ formatCurrency(loan.paidAmount ?? 0) }}</td>
                <td class="nowrap">{{ formatCurrency(leftOf(loan)) }}</td>
                <td class="nowrap">
                  {{ REPAYMENT_METHOD_LABEL[loan.repaymentMethod ?? "payroll"] }}
                </td>
                <td class="nowrap">{{ formatDate(loan.startDate) }}</td>
                <td>{{ loan.reason ? truncateText(loan.reason, 40) : "—" }}</td>
                <td>
                  <span :class="`badge badge--${loan.status}`">{{
                    getStatusLabel(loan.status)
                  }}</span>
                  <span
                    v-if="loan.exceedsEos"
                    class="badge badge--pending"
                    title="تجاوز سقف نهاية الخدمة باستثناء"
                    >فوق السقف</span
                  >
                </td>
                <td class="actions-col">
                  <div class="row-actions">
                    <button
                      class="btn btn--ghost btn--sm"
                      title="استعراض الطلب ومن وافق عليه"
                      aria-label="استعراض الطلب ومن وافق عليه"
                      @click="requests.open('loan', loan.id)"
                    >
                      <Eye :size="14" />
                    </button>
                    <button
                      v-if="['approved', 'completed'].includes(loan.status)"
                      class="btn btn--outline btn--sm"
                      title="السداد: طريقته وما حُصّل مباشرة"
                      @click="repaying = loan"
                    >
                      <HandCoins :size="14" /> السداد
                    </button>
                    <button
                      v-can="'view_loans'"
                      v-feature="'reports_export'"
                      class="btn btn--ghost btn--sm"
                      title="ملف PDF"
                      aria-label="ملف PDF"
                      @click="downloadLoan(loan.id, 'pdf')"
                    >
                      <FileText :size="14" />
                    </button>
                    <button
                      v-can="'view_loans'"
                      v-feature="'reports_export'"
                      class="btn btn--ghost btn--sm"
                      title="ملف Excel"
                      aria-label="ملف Excel"
                      @click="downloadLoan(loan.id, 'excel')"
                    >
                      <FileSpreadsheet :size="14" />
                    </button>
                    <button
                      v-if="loan.status === 'pending'"
                      v-can="'approve_loan'"
                      class="btn btn--success-outline btn--sm"
                      title="موافقة"
                      aria-label="موافقة"
                      @click="triggerApprove(loan)"
                    >
                      <Check :size="14" />
                    </button>
                    <button
                      v-if="loan.status === 'pending'"
                      v-can="'approve_loan'"
                      class="btn btn--danger-outline btn--sm"
                      title="رفض"
                      aria-label="رفض"
                      @click="triggerReject(loan)"
                    >
                      <X :size="14" />
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div v-else class="emp-grid">
        <div v-for="loan in list.rows" :key="loan.id" class="loan-card">
          <div class="loan-card__header">
            <div class="loan-icon"><Landmark :size="22" /></div>
            <div class="loan-card__meta">
              <h3>{{ employeeName(loan.employee) }}</h3>
              <span class="loan-card__sub"
                >{{ loan.employee?.employeeCode }} •
                {{ loan.employee?.jobTitle || "-" }}</span
              >
            </div>
            <div class="loan-amounts">
              <span class="total">{{ formatCurrency(loan.totalAmount) }}</span>
              <span class="monthly"
                >القسط {{ formatCurrency(loan.monthlyInstallment) }}</span
              >
            </div>
          </div>

          <div class="loan-card__body">
            <!-- ✅ شريط تقدم يعتمد على paidInstallments الفعلي -->
            <div class="installment-progress">
              <div class="progress-label">
                <span>الأقساط المسددة</span>
                <span class="progress-text"
                  >{{ getPaidCount(loan) }} / {{ loan.installmentsCount }}</span
                >
              </div>
              <div class="progress-track">
                <div
                  class="progress-fill"
                  :style="{ width: getProgressPct(loan) + '%' }"
                  :class="{ 'is-complete': isCompleted(loan) }"
                ></div>
              </div>
            </div>

            <div class="loan-stat">
              <span class="label"><CalendarDays :size="12" /> بداية السداد</span
              ><span class="value">{{ formatDate(loan.startDate) }}</span>
            </div>
            <div class="loan-stat">
              <span class="label"><HandCoins :size="12" /> طريقة السداد</span
              ><span class="value">{{
                REPAYMENT_METHOD_LABEL[loan.repaymentMethod ?? "payroll"]
              }}</span>
            </div>
            <div class="loan-stat" v-if="loan.reason">
              <span class="label"><FileText :size="12" /> السبب</span
              ><span class="value value--muted">{{
                truncateText(loan.reason, 40)
              }}</span>
            </div>

            <div class="loan-stat" v-if="Number(loan.paidAmount)">
              <span class="label"><Banknote :size="12" /> سُدد</span
              ><span class="value">{{ formatCurrency(loan.paidAmount!) }}</span>
            </div>

            <div class="status-badge-wrapper">
              <span :class="`badge badge--${loan.status}`">{{
                getStatusLabel(loan.status)
              }}</span>
              <span
                v-if="loan.exceedsEos"
                class="badge badge--pending"
                title="تجاوز سقف نهاية الخدمة باستثناء"
                >فوق السقف</span
              >
            </div>
          </div>

          <div class="loan-card__footer">
            <button
              class="btn btn--ghost btn--sm"
              title="استعراض الطلب ومن وافق عليه"
              @click="requests.open('loan', loan.id)"
            >
              <Eye :size="14" />
            </button>
            <button
              v-if="['approved', 'completed'].includes(loan.status)"
              class="btn btn--outline btn--sm"
              title="السداد: طريقته وما حُصّل مباشرة"
              @click="repaying = loan"
            >
              <HandCoins :size="14" /> السداد
            </button>
            <div class="export-dropdown">
              <button
                v-can="'view_loans'"
                v-feature="'reports_export'"
                class="btn btn--ghost btn--sm export-btn"
                @click="toggleExportMenu(loan.id)"
                title="تصدير التقرير"
              >
                <Download :size="14" />
              </button>
              <Transition name="fade">
                <div v-if="activeExportMenu === loan.id" class="dropdown-menu">
                  <button
                    v-can="'view_loans'"
                    v-feature="'reports_export'"
                    @click="downloadLoan(loan.id, 'pdf')"
                  >
                    <FileText :size="14" /> ملف PDF
                  </button>
                  <button
                    v-can="'view_loans'"
                    v-feature="'reports_export'"
                    @click="downloadLoan(loan.id, 'excel')"
                  >
                    <FileSpreadsheet :size="14" /> ملف Excel
                  </button>
                </div>
              </Transition>
            </div>

            <div
              class="action-buttons"
              v-if="loan.status === 'pending'"
            >
              <button
                v-can="'approve_loan'"
                class="btn btn--success-outline btn--sm"
                @click="triggerApprove(loan)"
                title="موافقة"
              >
                <Check :size="13" />
              </button>
              <button
                v-can="'approve_loan'"
                class="btn btn--danger-outline btn--sm"
                @click="triggerReject(loan)"
                title="رفض"
              >
                <X :size="13" />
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
        label="قرض"
        @change="list.page = $event"
      />
    </template>

    <!-- ═ Create Loan Modal (Shared for Self & Admin) ════════════════════════ -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showModal" class="modal-overlay" @click.self="closeModal">
          <div class="modal modal--md">
            <div class="modal__header">
              <h3>
                <Landmark :size="20" class="modal-icon" />
                {{ isAdminMode ? "إنشاء قرض لموظف" : "طلب قرض جديد" }}
              </h3>
              <button class="btn btn--icon btn--ghost" @click="closeModal">
                <X :size="18" />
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
                  <label>مبلغ القرض الإجمالي *</label>
                  <StbNumberInput
                    v-model.number="form.totalAmount"
                    class="form-input"
                    placeholder="0.00"
                    required
                    :min="limits?.minAmount || 1"
                    :step="moneyStep()"
                  />
                  <small v-if="limits?.minAmount" class="loan-min">
                    أقل قرض {{ formatCurrency(limits.minAmount) }}
                  </small>
                </div>
                <div class="form-group">
                  <label>مدة السداد (شهور) *</label>
                  <StbNumberInput
                    v-model.number="form.installmentsCount"
                    class="form-input"
                    placeholder="مثال: 12"
                    required
                    :min="limits?.minInstallments ?? 1"
                    max="60"
                  />
                </div>
              </div>

              <!-- السقف: نهاية الخدمة المستحقة، وما يتسع له الراتب شهرياً -->
              <dl v-if="limits" class="loan-limits">
                <div v-if="limits.enforced">
                  <dt>نهاية الخدمة المستحقة</dt>
                  <dd>{{ formatCurrency(limits.eosAccrued) }}</dd>
                </div>
                <div v-if="limits.enforced">
                  <dt>المتاح للاقتراض</dt>
                  <dd :class="{ 'is-over': overEos }">
                    {{ formatCurrency(limits.available) }}
                  </dd>
                </div>
                <div v-if="!direct">
                  <dt>المتاح للخصم شهرياً ({{ limits.debtPercent }}%)</dt>
                  <dd :class="{ 'is-over': overMonthly }">
                    {{ formatCurrency(limits.monthlyRoom) }}
                  </dd>
                </div>
              </dl>
              <p v-if="limits && !limits.eosApplies" class="loan-note">
                قانون {{ law?.countryName ?? "الدولة" }} لا يُراكم له مكافأة
                نهاية خدمة على المنشأة: لا سقف يُقاس عليها، ويبقى حد الخصم
                الشهري.
              </p>
              <p v-if="overMonthly" class="loan-warning">
                <Info :size="14" /> القسط يتجاوز المتاح للخصم شهرياً —
                {{
                  minInstallments
                    ? `اجعلها ${minInstallments} قسطاً على الأقل`
                    : "لا يتسع الراتب لأقساط جديدة الآن"
                }}
              </p>
              <p v-if="overEos" class="loan-warning">
                <Info :size="14" /> يتجاوز مكافأة نهاية الخدمة المستحقة{{
                  can(P.LOAN_EXCEED_EOS)
                    ? " — يُسجَّل باستثناء لأنك تملك صلاحية التجاوز"
                    : " — يحتاج من يملك صلاحية التجاوز"
                }}
              </p>

              <div class="alert-calc" v-if="calculatedMonthly > 0">
                <Info :size="14" /><span
                  >{{ direct ? "يدفع الموظف" : "سيتم خصم" }}
                  <strong>{{ formatCurrency(calculatedMonthly) }}</strong>
                  شهرياً لمدة {{ form.installmentsCount }} أشهر</span
                >
              </div>

              <div class="form-group">
                <label>{{ direct ? "تاريخ أول قسط" : "تاريخ بداية الخصم" }} *</label>
                <StbDateInput
                  v-model="form.startDate"
                  type="date"
                  class="form-input"
                  required
                />
                <small class="form-hint"
                  >{{
                    direct
                      ? "يدفع الموظف أول قسط في هذا التاريخ، وتسجّله حين تستلمه"
                      : "سيتم بدء خصم أول قسط من راتب هذا التاريخ"
                  }}</small
                >
              </div>
              <div class="form-group">
                <label>سبب القرض</label>
                <textarea
                  v-model="form.reason"
                  rows="3"
                  class="form-input"
                  placeholder="اكتب سبب الطلب هنا..."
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
                  :disabled="
                    submitting ||
                    overMonthly ||
                    (overEos && !can(P.LOAN_EXCEED_EOS))
                  "
                >
                  <span v-if="submitting" class="spinner spinner--sm" />
                  <span v-else>{{
                    isAdminMode ? "إنشاء القرض" : "إرسال الطلب"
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
      :can-manage="can(P.LOAN_APPROVE)"
      @close="repaying = null"
      @changed="refreshRepaying"
    />

    <ConfirmDialog
      v-model="showApproveConfirm"
      title="تأكيد الموافقة على القرض"
      :message="`هل أنت متأكد من اعتماد قرض بقيمة ${formatCurrency(currentLoanTarget?.totalAmount || 0)} للموظف ${employeeName(currentLoanTarget?.employee)}؟`"
      confirm-text="اعتماد القرض"
      :loading="actionLoading"
      @confirm="executeApprove"
    />
    <ConfirmDialog
      v-model="showRejectConfirm"
      title="تأكيد رفض القرض"
      :message="`هل أنت متأكد من رفض طلب قرض الموظف ${employeeName(currentLoanTarget?.employee)}؟ لا يمكن التراجع عن هذا الإجراء.`"
      confirm-text="رفض الطلب"
      :loading="actionLoading"
      @confirm="executeReject"
    />
  </div>
</template>

<script setup lang="ts">
import HrViewSwitch from "@/components/hr/HrViewSwitch.vue";
import { useViewMode } from "@/composables/useViewMode";
import HrOwnRequests from "@/components/hr/HrOwnRequests.vue";
import { useListView } from "@/composables/useListView";
import HrNoResults from "@/components/hr/HrNoResults.vue";
import HrListToolbar from "@/components/hr/HrListToolbar.vue";
import EmployeePicker from "@/components/hr/EmployeePicker.vue";
import type { Loan } from "@/types";
import { ref, reactive, computed, onMounted, watch } from "vue";
import { useRequestsStore } from "@/stores/requests";
import { useAccess } from "@/composables/useAccess";
import type { LoanLimits, PayoutMethod, RepayableDebt } from "@/types/hr";
import DebtRepaymentModal from "@/components/hr/DebtRepaymentModal.vue";
import PayoutFields from "@/components/global/PayoutFields.vue";
import { useLoansStore } from "@/stores/loans";
import { useToast } from "../../composables/useToast";
import { useApi } from "../../composables/useApi";
import ConfirmDialog from "@/components/global/ConfirmDialog.vue";
import {
  Plus,
  Hourglass,
  Banknote,
  Landmark,
  Check,
  X,
  CalendarDays,
  FileText,
  Info,
  FileSpreadsheet,
  Download,
  UserPlus,
  Eye,
  HandCoins,
} from "lucide-vue-next";

definePageMeta({ middleware: "auth" });

const view = useViewMode("loans", "cards");

const store = useLoansStore();
const toast = useToast();

const list = useListView(() => store.loans, {
  search: (row) => employeeSearch(row.employee, [row.reason]),
  filters: {
    status: (row, value) => row.status === value,
    method: (row, value) => (row.repaymentMethod ?? "payroll") === value,
  },
});
const api = useApi();
const { can, P } = useAccess();
/** من يطلب لنفسه فقط لا يرى قائمة الشركة (السيرفر يرفضها) */
const seesAll = computed(() => can(P.LOAN_VIEW));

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
const currentLoanTarget = ref<any | null>(null);

const exporting = ref<"excel" | "pdf" | null>(null);
const activeExportMenu = ref<string | null>(null);

// ✅ متغيرات الوضع الإداري
const isAdminMode = ref(false);

interface ExtendedLoanPayload {
  totalAmount: number;
  installmentsCount: number;
  reason?: string;
  startDate: string;
  employeeId?: string;
  repaymentMethod: PayoutMethod;
}

const EMPTY_FORM = {
  totalAmount: 0,
  installmentsCount: 2,
  reason: "",
  startDate: "",
  employeeId: "",
  repaymentMethod: "payroll" as PayoutMethod,
};
const form = reactive<ExtendedLoanPayload>({ ...EMPTY_FORM });
/** يدفعه الموظف مباشرة: لا يأخذ من حد الخصم من الراتب */
const direct = computed(
  () => isAdminMode.value && form.repaymentMethod === "direct",
);

const leftOf = (loan: Loan) =>
  loan.status === "completed"
    ? 0
    : roundMoney(
        Math.max(0, Number(loan.totalAmount) - Number(loan.paidAmount ?? 0)),
      );
const repaying = ref<Loan | null>(null);
const repayable = computed<RepayableDebt | null>(() => {
  const loan = repaying.value;
  if (!loan) return null;
  const left = leftOf(loan);
  return {
    kind: "loan",
    id: loan.id,
    employee: employeeName(loan.employee),
    status: loan.status,
    total: Number(loan.totalAmount),
    paid: Number(loan.paidAmount ?? 0),
    left,
    suggested: Math.min(Number(loan.monthlyInstallment), left),
    method: loan.repaymentMethod ?? "payroll",
    handedOver: true,
  };
});
const refreshRepaying = async () => {
  await store.fetchAll();
  repaying.value =
    store.loans.find((l) => l.id === repaying.value?.id) ?? null;
};

// ✅ التحقق من الصلاحيات (يمكنك ربطها بـ AuthStore)

const pendingCount = computed(
  () => store.loans.filter((l) => l.status === "pending").length,
);
const totalApprovedAmount = computed(() =>
  store.loans
    .filter((l) => l.status === "approved" || l.status === "completed")
    .reduce((sum, l) => sum + Number(l.totalAmount), 0),
);
// ─── سقف القرض ──────────────────────────────────────
const { law } = useLabor();
const limits = ref<LoanLimits | null>(null);
const overMonthly = computed(
  () =>
    !direct.value &&
    !!limits.value &&
    calculatedMonthly.value > limits.value.monthlyRoom,
);
const overEos = computed(
  () =>
    !!limits.value?.enforced &&
    Number(form.totalAmount) > limits.value.available,
);
const minInstallments = computed(() =>
  limits.value && limits.value.monthlyRoom > 0
    ? Math.ceil(Number(form.totalAmount) / limits.value.monthlyRoom)
    : 0,
);
watch(
  () => [showModal.value, isAdminMode.value, form.employeeId] as const,
  async ([open, admin, employeeId]) => {
    limits.value = null;
    if (!open || (admin && !employeeId)) return;
    try {
      limits.value = (
        await api.get<LoanLimits>(
          admin ? `/loans/limits/${employeeId}` : "/loans/my-limits",
        )
      ).data;
    } catch {
      // السقف للعرض: السيرفر يتحقق منه عند الحفظ
    }
  },
);
const calculatedMonthly = computed(() =>
  form.totalAmount && form.installmentsCount
    ? roundMoney(form.totalAmount / form.installmentsCount)
    : 0,
);

// ✅ فتح المودال مع تحديد الوضع
const openCreateModal = async (isAdmin: boolean) => {
  isAdminMode.value = isAdmin;

  // إعادة تعيين النموذج
  Object.assign(form, EMPTY_FORM);

  // تعيين تاريخ البداية الافتراضي (الشهر القادم)
  form.startDate = nextMonthStart();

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
      totalAmount: form.totalAmount,
      installmentsCount: form.installmentsCount,
      reason: form.reason,
      startDate: form.startDate,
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
      toast.success("تم إنشاء القرض للموظف بنجاح");
    } else {
      // استخدام دالة الموظف العادي
      await store.createMyLoan(payload);
      toast.success("تم تقديم طلب القرض بنجاح");
    }
    closeModal();
  } catch (e) {
    toast.error(getErrorMessage(e, "حدث خطأ أثناء الإرسال"));
  } finally {
    submitting.value = false;
  }
};

const triggerApprove = (loan: Loan) => {
  currentLoanTarget.value = loan;
  showApproveConfirm.value = true;
};
const executeApprove = async () => {
  if (!currentLoanTarget.value) return;
  actionLoading.value = true;
  try {
    await store.updateStatus(currentLoanTarget.value.id, "approved");
    toast.success("تمت الموافقة على القرض");
    showApproveConfirm.value = false;
  } catch (e) {
    toast.error(getErrorMessage(e));
  } finally {
    actionLoading.value = false;
  }
};
const triggerReject = (loan: Loan) => {
  currentLoanTarget.value = loan;
  showRejectConfirm.value = true;
};
const executeReject = async () => {
  if (!currentLoanTarget.value) return;
  actionLoading.value = true;
  try {
    await store.updateStatus(currentLoanTarget.value.id, "rejected");
    toast.success("تم رفض طلب القرض");
    showRejectConfirm.value = false;
  } catch (e) {
    toast.error(getErrorMessage(e));
  } finally {
    actionLoading.value = false;
  }
};

const getStatusLabel = (status: string) =>
  ({
    pending: "قيد الانتظار",
    approved: "معتمد",
    rejected: "مرفوض",
    completed: "تم السداد",
  })[status] || status;
const truncateText = (text: string, limit: number) =>
  text?.length > limit ? text.substring(0, limit) + "..." : text || "-";

// ✅ دوال حساب التقدم بناءً على الحقل الفعلي paidInstallments
const getPaidCount = (loan: Loan) => loan.paidInstallments || 0;
const getProgressPct = (loan: Loan) =>
  Math.min(
    100,
    Math.round((getPaidCount(loan) / loan.installmentsCount) * 100),
  );
const isCompleted = (loan: Loan) =>
  getPaidCount(loan) >= loan.installmentsCount || loan.status === "completed";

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
const downloadLoan = async (id: string, type: "excel" | "pdf") => {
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
  &--success {
    border-color: rgba($stb-success, 0.3);
    strong {
      color: $stb-success;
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

.loan-card {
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
    background: linear-gradient(90deg, $stb-accent, #60a5fa);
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

.loan-icon {
  width: auto;
  height: auto;
  border-radius: $radius-lg;
  color: $stb-accent;
  @include flex(row, center, center);
  flex-shrink: 0;
}
.loan-amounts {
  text-align: left;
  white-space: nowrap;
  .total {
    display: block;
    font-size: $font-size-lg;
    font-weight: 600;
    color: $stb-accent;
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
      background: $stb-accent;
      transition: width 0.5s ease;
      border-radius: $radius-full;
      &.is-complete {
        background: $stb-success;
      }
    }
  }
}

.loan-stat {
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
.status-badge-wrapper {
  margin-top: auto;
  padding-top: $space-2;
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
.full-width {
  grid-column: span 2;
  @include respond-to("md") {
    grid-column: span 1;
  }
}
.form-hint {
  color: $stb-text-muted;
  font-size: $font-size-xs;
  margin-top: 4px;
  display: block;
}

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

.loan-limits {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  margin: 0;
  border: 1px solid $stb-border;
  border-radius: $radius-md;
  background: $stb-surface;

  > div {
    padding: $space-3;

    & + div {
      border-inline-start: 1px solid $stb-border;
    }
  }

  dt {
    color: $stb-text-muted;
    font-size: $font-size-xs;
  }

  dd {
    margin: 2px 0 0;
    font-weight: 500;
    font-variant-numeric: tabular-nums;

    &.is-over {
      color: $stb-danger;
    }
  }
}

.loan-min {
  color: $stb-text-muted;
  font-size: $font-size-xs;
}
.loan-note {
  margin: 0;
  color: $stb-text-muted;
  font-size: $font-size-xs;
}
.loan-warning {
  display: flex;
  align-items: center;
  gap: $space-2;
  margin: 0;
  padding: $space-2 $space-3;
  border-radius: $radius-md;
  background: $stb-warning-soft;
  color: $stb-warning;
  font-size: $font-size-sm;
}
</style>
