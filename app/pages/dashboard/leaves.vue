<template>
  <div class="page-container">
    <!-- ══ Page Header ══════════════════════════════════════════════════════ -->
    <div class="page-header">
      <div class="page-header__title">
        <h1>الإجازات</h1>
        <p>تقديم ومتابعة طلبات الإجازات</p>
      </div>
      <div v-if="tab === 'requests'" class="page-header__actions">
        <button
          v-can="'view_leaves'"
          v-feature="'reports_export'"
          class="btn btn--outline"
          @click="handleExport('excel')"
          :disabled="!!exporting"
        >
          <span v-if="exporting === 'excel'" class="spinner spinner--sm" />
          <FileSpreadsheet v-else :size="18" /><span>Excel</span>
        </button>
        <button
          v-can="'view_leaves'"
          v-feature="'reports_export'"
          class="btn btn--outline"
          @click="handleExport('pdf')"
          :disabled="!!exporting"
        >
          <span v-if="exporting === 'pdf'" class="spinner spinner--sm" />
          <FileText v-else :size="18" /><span>PDF</span>
        </button>

        <!-- زر طلب إجازة شخصي -->
        <button
          v-can="'request_leave_self'"
          class="btn btn--primary"
          @click="openCreateModal(false)"
        >
          <Plus :size="18" /><span>طلب إجازة جديد</span>
        </button>

        <!-- ✅ زر جديد: إنشاء إجازة لموظف (للمدراء) -->
        <button
          v-can="'create_leave_admin'"
          class="btn btn--secondary"
          @click="openCreateModal(true)"
        >
          <UserPlus :size="18" /><span>إنشاء إجازة لموظف</span>
        </button>
      </div>
    </div>

    <div v-if="canManageTypes" class="tabs-nav">
      <button
        :class="['tab-btn', { active: tab === 'requests' }]"
        @click="tab = 'requests'"
      >
        <CalendarDays :size="18" /> الطلبات
      </button>
      <button
        :class="['tab-btn', { active: tab === 'types' }]"
        @click="tab = 'types'"
      >
        <ListChecks :size="18" /> أنواع الإجازات
      </button>
    </div>

    <LeaveTypesPanel v-if="tab === 'types'" />

    <template v-if="tab === 'requests'">
    <!-- ══ Stats Cards ═════════════════════════════════════════════════════ -->
    <div v-if="seesAll" class="grid-3 stats-row">
      <div class="stat-card stat-pending">
        <div class="stat-card__icon"><Hourglass :size="24" /></div>
        <div class="stat-card__info">
          <div class="stat-card__value">{{ pendingCount }}</div>
          <div class="stat-card__label">طلبات معلقة</div>
        </div>
      </div>
      <div class="stat-card stat-approved">
        <div class="stat-card__icon"><CheckCircle2 :size="24" /></div>
        <div class="stat-card__info">
          <div class="stat-card__value">{{ approvedCount }}</div>
          <div class="stat-card__label">تمت الموافقة</div>
        </div>
      </div>
      <div class="stat-card stat-rejected">
        <div class="stat-card__icon"><XCircle :size="24" /></div>
        <div class="stat-card__info">
          <div class="stat-card__value">{{ rejectedCount }}</div>
          <div class="stat-card__label">مرفوضة</div>
        </div>
      </div>
    </div>

    <HrOwnRequests v-if="!seesAll" />
    <template v-else>
      <HrListToolbar v-if="store.requests.length" :list="list">
        <select v-model="list.filters.status" class="form-select" aria-label="كل الحالات">
          <option value="">كل الحالات</option>
          <option value="pending">قيد الانتظار</option>
          <option value="approved">موافق عليها</option>
          <option value="rejected">مرفوضة</option>
        </select>
        <select
          v-model="list.filters.type"
          class="form-select"
          aria-label="كل الأنواع"
        >
          <option value="">كل الأنواع</option>
          <option v-for="name in usedTypes" :key="name" :value="name">
            {{ name }}
          </option>
        </select>
        <select
          v-model="list.filters.when"
          class="form-select"
          aria-label="كل الفترات"
        >
          <option value="">كل الفترات</option>
          <option value="now">في إجازة الآن</option>
          <option value="next">قادمة</option>
          <option value="past">انتهت</option>
        </select>
        <template #actions><HrViewSwitch v-model="view" /></template>
      </HrListToolbar>

      <!-- ══ Loading State ════════════════════════════════════════════════════ -->
      <div v-if="store.loading && !store.requests.length" class="empty-state">
        <div class="spinner spinner--lg" />
      </div>

      <!--  Empty State ══════════════════════════════════════════════════════ -->
      <div v-else-if="!store.requests.length" class="card empty-card">
        <div class="empty-state">
          <CalendarDays :size="40" class="empty-icon" />
          <div class="empty-state__title">لا توجد طلبات إجازات</div>
          <div class="empty-state__text">ابدأ بتقديم طلب إجازة جديد</div>
          <button
            v-can="'request_leave_self'"
            class="btn btn--primary mt-4"
            @click="openCreateModal(false)"
          >
            <Plus :size="16" /> طلب إجازة
          </button>
        </div>
      </div>

      <HrNoResults v-else-if="!list.total" :list="list" />

      <!-- ═ Requests Table ═══════════════════════════════════════════════════ -->
      <div v-else class="card table-card" :class="{ 'is-cards': view === 'cards' }">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>الموظف</th>
                <th>من تاريخ</th>
                <th>إلى تاريخ</th>
                <th>عدد الأيام</th>
                <th>النوع</th>
                <th>السبب</th>
                <th>البديل</th>
                <th>الحالة</th>
                <th>تاريخ الطلب</th>
                <th>الإجراءات</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="req in list.rows" :key="req.id">
                <td class="font-medium">{{ getEmployeeName(req) }}</td>
                <td>{{ formatDate(req.startDate) }}</td>
                <td>{{ formatDate(req.endDate) }}</td>
                <td>{{ leaveDurationText(req) }}</td>
                <td>
                  <span class="badge badge--neutral">{{
                    leaveTypeLabel(req)
                  }}</span>
                </td>
                <td>
                  {{ req.reason || "-" }}
                  <Paperclip
                    v-if="req.attachments?.length"
                    :size="13"
                    :aria-label="`${req.attachments.length} مرفق`"
                  />
                </td>
                <td>{{ req.substitute?.fullName || "-" }}</td>
                <td>
                  <span :class="`badge badge--${req.status}`">{{
                    getStatusLabel(req.status)
                  }}</span>
                </td>
                <td>{{ formatDate(req.createdAt) }}</td>
                <td>
                  <div class="actions-cell">
                    <AuditButton
                      entity="leave"
                      :entity-id="req.id"
                      icon-only
                    />
                    <button
                      class="btn btn--ghost btn--sm"
                      title="استعراض الطلب ومن وافق عليه"
                      @click="requests.open('leave', req.id)"
                    >
                      <Eye :size="14" />
                    </button>
                    <!-- ✅ قائمة التصدير المنسدلة -->
                    <div class="export-dropdown">
                      <button
                        v-can="'view_leaves'"
                        v-feature="'reports_export'"
                        class="btn btn--ghost btn--sm export-btn"
                        @click="toggleExportMenu(req.id)"
                      >
                        <Download :size="14" />
                      </button>
                      <Transition name="fade">
                        <div
                          v-if="activeExportMenu === req.id"
                          class="dropdown-menu"
                        >
                          <button
                            v-can="'view_leaves'"
                            v-feature="'reports_export'"
                            @click="downloadLeave(req.id, 'pdf')"
                          >
                            <FileText :size="14" /> ملف PDF
                          </button>
                          <button
                            v-can="'view_leaves'"
                            v-feature="'reports_export'"
                            @click="downloadLeave(req.id, 'excel')"
                          >
                            <FileSpreadsheet :size="14" /> ملف Excel
                          </button>
                        </div>
                      </Transition>
                    </div>

                    <div
                      v-if="req.status === 'pending'"
                      class="approval-actions"
                    >
                      <button
                        v-can="'approve_leave'"
                        class="btn btn--success btn--sm"
                        @click="requests.open('leave', req.id)"
                        title="موافقة (مع اختيار البديل)"
                      >
                        <Check :size="14" />
                      </button>
                      <button
                        v-can="'approve_leave'"
                        class="btn btn--danger btn--sm"
                        @click="triggerReject(req)"
                        title="رفض"
                      >
                        <X :size="14" />
                      </button>
                    </div>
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
        label="طلب"
        @change="list.page = $event"
      />
    </template>

    </template>

    <!-- ═ Create Leave Modal (Shared for Self & Admin) ═══════════════════════ -->
    <Teleport to="body">
      <Transition name="fade">
        <div
          v-if="showCreateModal"
          class="modal-overlay"
          @click.self="closeCreateModal"
        >
          <div class="modal modal-md">
            <div class="modal__header">
              <h3>
                <CalendarPlus :size="20" class="modal-icon" />
                {{ isAdminMode ? "إنشاء إجازة لموظف" : "طلب إجازة جديد" }}
              </h3>
              <button
                class="btn btn--icon btn--ghost"
                @click="closeCreateModal"
                aria-label="إغلاق"
              >
                <X :size="20" />
              </button>
            </div>
            <form @submit.prevent="handleCreateLeave" class="modal-form">
              <!-- ✅ حقل اختيار الموظف (يظهر فقط في وضع المدير) -->
              <div v-if="isAdminMode" class="form-group full-width">
                <label>اختر الموظف *</label>
                <EmployeePicker
                  v-model="createForm.employeeId"
                  required
                />
              </div>

              <div class="grid-2">
                <div class="form-group" :class="{ 'full-width': createForm.span !== 'full' }">
                  <label>{{ createForm.span === "full" ? "تاريخ البداية *" : "اليوم *" }}</label>
                  <StbDateInput
                    v-model="createForm.startDate"
                    type="date"
                    class="form-input"
                    required
                  />
                </div>
                <div v-if="createForm.span === 'full'" class="form-group">
                  <label>تاريخ النهاية *</label>
                  <StbDateInput
                    v-model="createForm.endDate"
                    type="date"
                    class="form-input"
                    required
                  />
                </div>
                <div class="form-group full-width">
                  <label>نوع الإجازة *</label>
                  <select
                    v-model="createForm.leaveTypeId"
                    class="form-select"
                    required
                  >
                    <option value="" disabled>-- اختر النوع --</option>
                    <option v-for="t in formTypes" :key="t.id" :value="t.id">
                      {{ t.name }}
                    </option>
                  </select>
                  <small v-if="balanceNote" class="type-note">{{ balanceNote }}</small>
                </div>
                <div
                  v-if="selectedType?.allowHalfDay || selectedType?.allowHours"
                  class="form-group full-width"
                >
                  <label>المدة</label>
                  <div class="span-options">
                    <label class="checkbox-label">
                      <input v-model="createForm.span" type="radio" value="full" />
                      أيام كاملة
                    </label>
                    <template v-if="selectedType?.allowHalfDay">
                      <label class="checkbox-label">
                        <input v-model="createForm.span" type="radio" value="first" />
                        نصف اليوم الأول
                      </label>
                      <label class="checkbox-label">
                        <input v-model="createForm.span" type="radio" value="second" />
                        نصف اليوم الثاني
                      </label>
                    </template>
                    <label v-if="selectedType?.allowHours" class="checkbox-label">
                      <input v-model="createForm.span" type="radio" value="hours" />
                      ساعات
                    </label>
                  </div>
                </div>
                <template v-if="createForm.span === 'hours'">
                  <div class="form-group">
                    <label>من الساعة *</label>
                    <input v-model="createForm.fromClock" type="time" class="form-input" required />
                  </div>
                  <div class="form-group">
                    <label>إلى الساعة *</label>
                    <input v-model="createForm.toClock" type="time" class="form-input" required />
                  </div>
                </template>
                <div class="form-group full-width">
                  <label>سبب الإجازة</label>
                  <textarea
                    v-model="createForm.reason"
                    class="form-input textarea-resize"
                    rows="3"
                    placeholder="اكتب سبب الإجازة هنا..."
                  ></textarea>
                </div>
                <div class="form-group full-width">
                  <StbUploader
                    v-model="createForm.attachments"
                    endpoint="/files/request"
                    field-name="files"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    :max-size="5 * 1024 * 1024"
                    :max-files="5"
                    multiple
                    :label="
                      selectedType?.requiresAttachment && !isAdminMode
                        ? 'المرفقات * (مطلوب ما يثبت الإجازة)'
                        : 'المرفقات (تقرير طبي، تذكرة...)'
                    "
                    idle-title="ارفع صورة أو ملف PDF"
                    hint="JPG / PNG / WebP / PDF — حتى 5 ملفات، 5 MB للملف"
                    @error="toast.error"
                  />
                </div>
              </div>

              <!-- البديل: يختاره من يسجّل الإجازة أو من يعتمدها -->
              <SubstitutePicker
                v-if="isAdminMode"
                v-model="createForm.substitute"
                :employee-id="createForm.employeeId"
                :from="createForm.startDate"
                :to="createForm.endDate"
              />
              <p v-else-if="eligibility && !eligibility.eligible" class="leave-blocked">
                <Hourglass :size="15" /> تقديم الطلبات يُفتح لك من
                {{ formatDate(`${eligibility.availableFrom}T00:00:00`) }} (بعد
                {{ eligibility.days }} أيام من التحاقك)
              </p>
              <div class="modal__footer">
                <button
                  type="button"
                  class="btn btn--ghost"
                  @click="closeCreateModal"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  class="btn btn--primary"
                  :disabled="
                    submitting ||
                    (!isAdminMode && !!eligibility && !eligibility.eligible)
                  "
                >
                  <span v-if="submitting" class="spinner spinner--sm" />
                  <span v-else>{{
                    isAdminMode ? "إنشاء الإجازة" : "إرسال الطلب"
                  }}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <ConfirmDialog
      v-model="showRejectConfirm"
      title="تأكيد الرفض"
      :message="`هل أنت متأكد من رفض إجازة ${currentActionTarget?.employee?.fullName || ''}؟ لا يمكن التراجع عن هذا الإجراء.`"
      confirm-text="رفض"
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
import { ref, reactive, computed, onMounted, watch } from "vue";
import { useLeavesStore } from "@/stores/leaves";
import { useToast } from "../../composables/useToast";
import { useApi } from "../../composables/useApi"; // ✅ استيراد useApi
import { useAuthStore } from "@/stores/auth"; // ✅ افترض وجود AuthStore للتحقق من الصلاحيات
import type {
  CreateLeavePayload,
  Employee,
  FileRef,
  LeaveRequest,
} from "@/types";
import type { RequestEligibility, SubstitutePayload } from "@/types/hr";
import { useRequestsStore } from "@/stores/requests";
import type { CompanyLeaveType, LeaveTypeBalance } from "@/types";
import { useAccess } from "@/composables/useAccess";
import LeaveTypesPanel from "@/components/leaves/LeaveTypesPanel.vue";
import SubstitutePicker from "@/components/requests/SubstitutePicker.vue";
import ConfirmDialog from "@/components/global/ConfirmDialog.vue";
import {
  Plus,
  Hourglass,
  CheckCircle2,
  XCircle,
  CalendarDays,
  Check,
  X,
  CalendarPlus,
  FileSpreadsheet,
  FileText,
  Download,
  UserPlus, // ✅ أيقونة جديدة
  Eye,
  Paperclip,
  ListChecks,
} from "lucide-vue-next";

definePageMeta({ middleware: "auth" });

const view = useViewMode("leaves");

const store = useLeavesStore();
const requests = useRequestsStore();
const toast = useToast();

const list = useListView(() => store.requests, {
  search: (row) => employeeSearch(row.employee, [row.reason]),
  filters: {
    status: (row, value) => row.status === value,
    type: (row, value) => leaveTypeLabel(row) === value,
    when: (row, value) => {
      const today = companyToday();
      const from = row.startDate.slice(0, 10);
      const to = row.endDate.slice(0, 10);
      if (value === "now") return from <= today && to >= today;
      return value === "next" ? from > today : to < today;
    },
  },
});
const usedTypes = computed(() =>
  [...new Set(store.requests.map((row) => leaveTypeLabel(row)))].sort(),
);
const api = useApi();
// const authStore = useAuthStore(); // Uncomment if you have auth store logic for permissions

const showCreateModal = ref(false);
const submitting = ref(false);
const showRejectConfirm = ref(false);
const actionLoading = ref(false);
const currentActionTarget = ref<LeaveRequest | null>(null);

// ✅ حالة التصدير
const exporting = ref<"excel" | "pdf" | null>(null);
const activeExportMenu = ref<string | null>(null);

// ✅ متغيرات الوضع الإداري
const isAdminMode = ref(false);
const employeesList = ref<Employee[]>([]);

const auth = useAuthStore();
const { can, P } = useAccess();
/** من يطلب لنفسه فقط لا يرى قائمة الشركة (السيرفر يرفضها) */
const seesAll = computed(() => can(P.LEAVE_VIEW));
const tab = ref<"requests" | "types">("requests");
const canManageTypes = computed(() => can(P.LEAVE_TYPES_MANAGE));

/** أنواع النموذج: ما يطلبه الموظف لنفسه، أو كل الفعّال للإدارة */
const formTypes = ref<CompanyLeaveType[]>([]);
const formBalances = ref<LeaveTypeBalance[]>([]);

type LeaveSpan = "full" | "first" | "second" | "hours";
// ✅ نموذج يشمل employeeId اختياري
interface LeaveForm {
  startDate: string;
  endDate: string;
  leaveTypeId: string;
  span: LeaveSpan;
  fromClock: string;
  toClock: string;
  reason: string;
  employeeId: string;
  attachments: FileRef[];
  substitute: SubstitutePayload | null;
}

const blankForm = (): LeaveForm => ({
  startDate: "",
  endDate: "",
  leaveTypeId: "",
  span: "full",
  fromClock: "",
  toClock: "",
  reason: "",
  employeeId: "",
  attachments: [],
  substitute: null,
});
const createForm = reactive<LeaveForm>(blankForm());

const selectedType = computed(() =>
  formTypes.value.find((t) => t.id === createForm.leaveTypeId),
);
watch(selectedType, (type) => {
  if (
    (createForm.span === "hours" && !type?.allowHours) ||
    ((createForm.span === "first" || createForm.span === "second") &&
      !type?.allowHalfDay)
  ) {
    createForm.span = "full";
  }
});

/** رصيد النوع المختار: ما بقي، وحدّ الطلب، ومتى يحق */
const balanceNote = computed(() => {
  const type = selectedType.value;
  if (!type) return "";
  const balance = formBalances.value.find((b) => b.leaveTypeId === type.id);
  const parts: string[] = [];
  if (balance?.eligibleFrom) {
    parts.push(`يحق من ${formatDate(`${balance.eligibleFrom}T00:00:00`)}`);
  } else if (balance && balance.remainingDays !== null) {
    parts.push(`المتبقي ${daysText(balance.remainingDays)}`);
  }
  if (balance?.maxTimes) {
    parts.push(`استُعملت ${balance.timesUsed} من ${balance.maxTimes} في الخدمة`);
  }
  if (type.maxDaysPerRequest) {
    parts.push(`حتى ${daysText(type.maxDaysPerRequest)} في الطلب`);
  }
  if (type.countMode === "working") parts.push("تُعدّ أيام العمل فقط");
  return parts.join(" · ");
});

const loadBalances = async (employeeId?: string) => {
  formBalances.value = [];
  try {
    formBalances.value = isAdminMode.value
      ? employeeId
        ? await store.employeeBalances(employeeId)
        : []
      : await store.myBalances();
  } catch {
    // الرصيد تلميح: النموذج يعمل بدونه
  }
};
watch(
  () => createForm.employeeId,
  (id) => {
    if (isAdminMode.value && showCreateModal.value) loadBalances(id);
  },
);

/** مهلة ما بعد الالتحاق: متى يحق لي تقديم طلب */
const eligibility = ref<RequestEligibility | null>(null);
/** قرار من الدرج (اعتماد/رفض): القائمة تتحدث */
watch(
  () => requests.version,
  () => {
    if (seesAll.value) void store.fetchAll();
  },
);

// ✅ التحقق من الصلاحيات (يمكنك تعديل هذا المنطق حسب نظام الصلاحيات لديك)
// مثال: إذا كان المستخدم لديه دور 'admin' أو صلاحية محددة

const pendingCount = computed(
  () => store.requests.filter((r) => r.status === "pending").length,
);
const approvedCount = computed(
  () => store.requests.filter((r) => r.status === "approved").length,
);
const rejectedCount = computed(
  () => store.requests.filter((r) => r.status === "rejected").length,
);

const getEmployeeName = (req: LeaveRequest) => employeeName(req.employee);
const getStatusLabel = (status: string) =>
  ({ pending: "قيد الانتظار", approved: "موافق عليه", rejected: "مرفوض" })[
    status
  ] || status;

// ✅ فتح المودال مع تحديد الوضع
const openCreateModal = async (isAdmin: boolean) => {
  isAdminMode.value = isAdmin;

  // إعادة تعيين النموذج
  Object.assign(createForm, blankForm());
  try {
    formTypes.value = await store.fetchTypes(isAdmin ? "active" : "self");
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذّر جلب أنواع الإجازات"));
    return;
  }
  createForm.leaveTypeId =
    formTypes.value.find((t) => t.kind === "annual")?.id ??
    formTypes.value[0]?.id ??
    "";
  loadBalances();
  if (!isAdmin) {
    requests
      .eligibility()
      .then((rule) => (eligibility.value = rule))
      .catch(() => undefined);
  }

  if (isAdmin) {
    // جلب قائمة الموظفين إذا لم تكون محملة
    if (employeesList.value.length === 0) {
      try {
        const res = await api.get<Employee[]>("/employees");
        employeesList.value = res.data ?? [];
      } catch (e) {
        toast.error("فشل في جلب قائمة الموظفين");
        return;
      }
    }
  }

  showCreateModal.value = true;
};

const closeCreateModal = () => {
  showCreateModal.value = false;
  isAdminMode.value = false;
};

/** جسم الطلب: النصف والساعات في يوم واحد، والساعات لحظات بتوقيت الشركة */
const leavePayload = (): CreateLeavePayload => {
  const partial = createForm.span !== "full";
  const day = createForm.startDate;
  return {
    startDate: day,
    endDate: partial ? day : createForm.endDate,
    leaveTypeId: createForm.leaveTypeId,
    ...(createForm.span === "first" || createForm.span === "second"
      ? { halfDay: createForm.span }
      : {}),
    ...(createForm.span === "hours"
      ? {
          fromTime: fromZonedInput(`${day}T${createForm.fromClock}`, auth.timezone),
          toTime: fromZonedInput(`${day}T${createForm.toClock}`, auth.timezone),
        }
      : {}),
    reason: createForm.reason,
    attachmentFileIds: createForm.attachments.map((file) => file.id),
  };
};

const handleCreateLeave = async () => {
  submitting.value = true;
  try {
    if (isAdminMode.value) {
      if (!createForm.employeeId) {
        toast.error("يرجى اختيار موظف");
        submitting.value = false;
        return;
      }
      // استخدام دالة المدير
      await store.createAdminLeave(createForm.employeeId, {
        ...leavePayload(),
        substitute: createForm.substitute ?? undefined,
      });
      toast.success("تم إنشاء الإجازة للموظف بنجاح");
    } else {
      // استخدام دالة الموظف العادي
      await store.createMyLeave(leavePayload());
      toast.success("تم إرسال طلب الإجازة بنجاح");
    }
    closeCreateModal();
  } catch (e) {
    toast.error(getErrorMessage(e, "حدث خطأ أثناء الإرسال"));
  } finally {
    submitting.value = false;
  }
};

const triggerReject = (req: LeaveRequest) => {
  currentActionTarget.value = req;
  showRejectConfirm.value = true;
};
const executeReject = async () => {
  if (!currentActionTarget.value) return;
  actionLoading.value = true;
  try {
    await store.updateStatus(currentActionTarget.value.id, "rejected");
    toast.success("تم رفض الإجازة");
    showRejectConfirm.value = false;
  } catch (e) {
    toast.error(getErrorMessage(e, "فشل في تنفيذ الرفض"));
  } finally {
    actionLoading.value = false;
  }
};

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
const downloadLeave = async (id: string, type: "excel" | "pdf") => {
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
  &.stat-rejected .stat-card__icon {
    background: rgba($stb-danger, 0.12);
    color: $stb-danger;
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
.actions-cell {
  @include flex(row, center, flex-start, $space-2);
}
.approval-actions {
  display: flex;
  gap: $space-1;
}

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
  max-width: 640px;
  padding: $space-6;
}
.tabs-nav {
  display: flex;
  gap: $space-4;
  margin-bottom: $space-6;
  border-bottom: 1px solid $stb-border;
}
.tab-btn {
  @include flex(row, center, center, $space-2);
  padding: $space-3 $space-6;
  background: transparent;
  border: none;
  color: $stb-text-secondary;
  font-family: $font-family;
  font-size: $font-size-base;
  font-weight: 600;
  cursor: pointer;
  position: relative;
  transition: all $transition-fast;
  &.active {
    color: $stb-accent;
    &::after {
      content: "";
      position: absolute;
      bottom: -1px;
      left: 0;
      width: 100%;
      height: 2px;
      background: $stb-accent;
    }
  }
  &:hover:not(.active) {
    color: $stb-text-primary;
  }
}
.type-note {
  color: $stb-text-muted;
  font-size: $font-size-xs;
}
.span-options {
  display: flex;
  flex-wrap: wrap;
  gap: $space-3;
}
.leave-blocked {
  @include flex(row, center, flex-start, $space-2);
  margin: 0;
  padding: $space-3;
  border-radius: $radius-md;
  background: $stb-warning-soft;
  color: $stb-warning;
  font-size: $font-size-sm;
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
.mt-4 {
  margin-top: $space-4 !important;
}
.modal-icon {
  color: $stb-accent;
  margin-left: $space-2;
}
.data-table td div {
  line-height: 1.4;
}
.font-medium {
  font-weight: 600;
}
</style>
