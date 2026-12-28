<!-- pages/contracts/index.vue -->
<template>
  <div class="page-container">
    <!-- ══ Page Header ══════════════════════════════════════════════════════ -->
    <div class="page-header">
      <div class="page-header__title">
        <h1>العقود</h1>
        <p>متابعة عقود الموظفين وتفاصيلها</p>
      </div>
      <div class="page-header__actions">
        <!-- ✅ أزرار التصدير الجماعي -->
        <button
          v-can="'export_contracts'"
          v-feature="'reports_export'"
          class="btn btn--outline"
          @click="handleExport('excel')"
          :disabled="!!exporting"
        >
          <span v-if="exporting === 'excel'" class="spinner spinner--sm" />
          <FileSpreadsheet v-else :size="18" />
          <span>Excel</span>
        </button>
        <button
          v-can="'export_contracts'"
          v-feature="'reports_export'"
          class="btn btn--outline"
          @click="handleExport('pdf')"
          :disabled="!!exporting"
        >
          <span v-if="exporting === 'pdf'" class="spinner spinner--sm" />
          <FileText v-else :size="18" />
          <span>PDF</span>
        </button>

        <button
          v-can="'create_contract'"
          class="btn btn--primary"
          @click="openCreateModal"
        >
          <Plus :size="18" />
          <span>إضافة عقد جديد</span>
        </button>
      </div>
    </div>

    <HrListToolbar v-if="contractList.length" :list="list">
      <select v-model="list.filters.state" class="form-select" aria-label="كل الحالات">
        <option value="">كل الحالات</option>
        <option value="active">ساري</option>
        <option value="due">ينتهي قريباً</option>
        <option value="expired">منتهٍ</option>
        <option value="open">مفتوح</option>
      </select>
      <select v-model="list.filters.type" class="form-select" aria-label="كل الأنواع">
        <option value="">كل الأنواع</option>
        <option value="دائم">دائم</option>
        <option value="جزئي">جزئي</option>
        <option value="مرن">مرن</option>
        <option value="عن بعد">عن بعد</option>
        <option value="أخرى">أخرى</option>
      </select>
      <template #actions><HrViewSwitch v-model="view" /></template>
    </HrListToolbar>

    <!-- ══ Loading State ════════════════════════════════════════════════════ -->
    <div v-if="store.loading && !contractList.length" class="empty-state">
      <div class="spinner spinner--lg" />
    </div>

    <!-- ══ Empty State ══════════════════════════════════════════════════════ -->
    <div v-else-if="!contractList.length" class="card empty-card">
      <div class="empty-state">
        <FileSignature :size="40" class="empty-icon" />
        <div class="empty-state__title">لا توجد عقود مسجلة</div>
        <div class="empty-state__text">
          ابدأ بإضافة عقد للموظفين الجدد أو الحاليين
        </div>
        <button
          v-can="'create_contract'"
          class="btn btn--primary mt-4"
          @click="openCreateModal"
        >
          <Plus :size="16" /> إضافة عقد
        </button>
      </div>
    </div>

    <HrNoResults v-else-if="!list.total" :list="list" />

    <!-- ══ Contracts Table ══════════════════════════════════════════════════ -->
    <div v-else class="card table-card" :class="{ 'is-cards': view === 'cards' }">
      <div class="table-responsive">
        <table class="data-table">
          <thead>
            <tr>
              <th>الموظف</th>
              <th>نوع العقد</th>
              <th>تاريخ البداية</th>
              <th>تاريخ النهاية</th>
              <th>الحالة</th>
              <th>الإجازة السنوية</th>
              <th>مدة العقد</th>
              <th>التأمين</th>
              <th>التذكرة</th>
              <th>فترة التجربة</th>
              <th>المرفقات</th>
              <th>الإجراءات</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="contract in list.rows"
              :key="contract.id"
              :data-tone="toneOf(contract)"
            >
              <td>
                <div class="employee-cell">
                  <span class="employee-name">{{
                    contract.employee?.fullName || "غير معروف"
                  }}</span>
                  <span class="employee-job">{{
                    contract.employee?.jobTitle || "-"
                  }}</span>
                </div>
              </td>
              <td>
                <span class="badge badge--system">{{
                  contract.contractType
                }}</span>
              </td>
              <td>{{ formatDate(contract.startDate) }}</td>
              <td>
                {{ contract.endDate ? formatDate(contract.endDate) : "مفتوح" }}
              </td>
              <td>
                <span
                  class="badge"
                  :class="contractStatus(contract.endDate).badge"
                  >{{ contractStatus(contract.endDate).label }}</span
                >
              </td>
              <td>{{ contract.annualLeaveDays }} يوم</td>
              <td>
                <!-- ✅ عرض المدة بالشهور إذا توفرت، وإلا بالسنوات -->
                <span
                  v-if="contract.contractDurationMonths"
                  class="badge badge--neutral"
                  >{{ contract.contractDurationMonths }} شهر</span
                >
                <span
                  v-else-if="contract.contractDurationYears"
                  class="badge badge--neutral"
                  >{{ contract.contractDurationYears }} سنة</span
                >
                <span v-else class="text-muted">-</span>
              </td>
              <td>
                <span
                  v-if="
                    contract.medicalInsurance &&
                    contract.medicalInsurance !== 'بدون'
                  "
                  class="badge badge--success"
                  >{{ contract.medicalInsurance }}</span
                >
                <span v-else class="text-muted">-</span>
              </td>
              <td>
                <span
                  v-if="contract.ticketType && contract.ticketType !== 'بدون'"
                  class="badge badge--info"
                  >{{ contract.ticketType }}</span
                >
                <span v-else class="text-muted">-</span>
              </td>
              <td>
                <span
                  v-if="
                    contract.probationPeriod &&
                    contract.probationPeriod !== 'بدون'
                  "
                  class="badge badge--warning"
                  >{{ contract.probationPeriod }}</span
                >
                <span v-else class="text-muted">-</span>
              </td>
              <td>
                <div
                  v-if="contract.attachments?.length"
                  class="attachments-cell"
                >
                  <button
                    class="btn btn--sm btn--ghost attachments-btn"
                    @click="openAttachmentsViewer(contract)"
                    title="عرض المرفقات"
                  >
                    <Paperclip :size="14" /><span>{{
                      contract.attachments.length
                    }}</span>
                  </button>
                </div>
                <span v-else class="text-muted">-</span>
              </td>

              <!-- ✅ خانة الإجراءات مع قائمة التصدير المنسدلة -->
              <td>
                <div class="actions-cell">
                  <!-- قارب الانتهاء أو انتهى: التجديد في متناول اليد -->
                  <button
                    v-if="contractStatus(contract.endDate).renewable"
                    v-can="'update_contract'"
                    class="btn btn--sm btn--primary renew-btn"
                    title="تجديد العقد"
                    @click="renewTarget = contract"
                  >
                    <RefreshCw :size="14" /> تجديد
                  </button>
                  <button
                    v-can="'update_contract'"
                    class="btn btn--ghost btn--sm"
                    title="تعديل العقد"
                    @click="openEditModal(contract)"
                  >
                    <Pencil :size="14" />
                  </button>
                  <AuditButton
                    entity="contract"
                    :entity-id="contract.id"
                    icon-only
                  />
                  <div class="export-dropdown" ref="exportDropdownRef">
                    <button
                      v-can="'export_contracts'"
                      v-feature="'reports_export'"
                      class="btn btn--ghost btn--sm export-btn"
                      @click="toggleExportMenu(contract.id)"
                    >
                      <Download :size="14" />
                    </button>
                    <Transition name="fade">
                      <div
                        v-if="activeExportMenu === contract.id"
                        class="dropdown-menu"
                      >
                        <button
                          v-can="'export_contracts'"
                          v-feature="'reports_export'"
                          @click="downloadContract(contract.id, 'pdf')"
                        >
                          <FileText :size="14" /> ملف PDF
                        </button>
                        <button
                          v-can="'export_contracts'"
                          v-feature="'reports_export'"
                          @click="downloadContract(contract.id, 'excel')"
                        >
                          <FileSpreadsheet :size="14" /> ملف Excel
                        </button>
                      </div>
                    </Transition>
                  </div>

                  <button
                    v-can="'delete_contract'"
                    class="btn btn--danger btn--sm"
                    @click="confirmDelete(contract)"
                    title="حذف العقد"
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

    <DocPager
      v-if="list.total"
      :total="list.total"
      :page="list.page"
      :total-pages="list.totalPages"
      label="عقد"
      @change="list.page = $event"
    />

    <!-- ═ Create Contract Modal ════════════════════════════════════════════ -->
    <Teleport to="body">
      <Transition name="fade">
        <div
          v-if="showModal"
          class="modal-overlay"
          @click.self="showModal = false"
        >
          <div class="modal modal-lg">
            <div class="modal__header">
              <h3>
                <FileSignature :size="20" class="modal-icon" />
                {{ editingId ? "تعديل العقد" : "إضافة عقد جديد" }}
              </h3>
              <button
                class="btn btn--icon btn--ghost"
                @click="showModal = false"
                aria-label="إغلاق"
              >
                <X :size="20" />
              </button>
            </div>
            <form @submit.prevent="handleSubmit" class="modal-form">
              <div class="grid-2">
                <div class="form-group full-width">
                  <label>الموظف *</label>
                  <!-- العقد لا ينتقل لموظف آخر: الموظف ثابت في التعديل -->
                  <EmployeePicker
                    v-model="form.employeeId"
                    :disabled="!!editingId"
                    @change="onEmployeeChange"
                    required
                    :employees="pickableEmployees"
                  />
                </div>
                <div class="form-group">
                  <label>نوع العقد *</label>
                  <select
                    v-model="form.contractType"
                    class="form-select"
                    required
                  >
                    <option value="دائم">دائم</option>
                    <option value="جزئي">جزئي</option>
                    <option value="مرن">مرن</option>
                    <option value="عن بعد">عن بعد</option>
                    <option value="أخرى">أخرى</option>
                  </select>
                </div>
                <div class="form-group">
                  <label>أيام الإجازة السنوية *</label>
                  <StbNumberInput
                    v-model.number="form.annualLeaveDays"
                    class="form-input"
                    required
                    min="0"
                  />
                </div>

                <!-- تغيّرت أيام الإجازة: من متى؟ ما قبلها يبقى بالأيام القديمة -->
                <div v-if="allowanceChanged" class="form-group full-width allowance-from">
                  <label>من متى تسري {{ form.annualLeaveDays }} يوم بدل {{ originalLeaveDays }}؟ *</label>
                  <div class="allowance-from__row">
                    <StbDateInput
                      v-model="allowanceFrom"
                      type="date"
                      class="form-input"
                    />
                    <button
                      type="button"
                      class="btn btn--sm"
                      :class="allowanceFrom === companyToday() ? 'btn--primary' : 'btn--outline'"
                      @click="allowanceFrom = companyToday()"
                    >
                      من اليوم
                    </button>
                    <button
                      type="button"
                      class="btn btn--sm"
                      :class="allowanceFrom === form.startDate ? 'btn--primary' : 'btn--outline'"
                      @click="allowanceFrom = form.startDate"
                    >
                      من بداية العقد (كانت خطأ)
                    </button>
                  </div>
                  <small class="text-muted">
                    ما قبل هذا التاريخ يبقى بالأيام القديمة، ورصيد الموظف يُحسب بكل
                    منهما في مدته.
                  </small>
                </div>

                <!-- ✅ تغيير المدة إلى شهور -->
                <div class="form-group">
                  <label>مدة العقد (بالشهور)</label>
                  <StbNumberInput
                    v-model.number="form.contractDurationMonths"
                    class="form-input"
                    min="1"
                    @input="calculateContractDates"
                  />
                </div>

                <div class="form-group">
                  <label>تاريخ بداية العقد *</label>
                  <StbDateInput
                    v-model="form.startDate"
                    type="date"
                    class="form-input"
                    required
                    @input="calculateContractDates"
                  />
                </div>
                <div class="form-group">
                  <label>تاريخ نهاية العقد (محسوب تلقائياً)</label>
                  <StbDateInput
                    v-model="form.endDate"
                    type="date"
                    class="form-input"
                    readonly
                    style="
                      background-color: var(--stb-surface-2);
                      cursor: not-allowed;
                    "
                  />
                </div>
                <div class="form-group">
                  <label>التأمين الطبي</label>
                  <select v-model="form.medicalInsurance" class="form-select">
                    <option value="بدون">بدون</option>
                    <option value="فردي">فردي</option>
                    <option value="عائلي">عائلي</option>
                  </select>
                </div>
                <div
                  v-if="selectedEmployeeNationality === 'non_saudi'"
                  class="form-group"
                >
                  <label class="form-label required">الجنسية</label>
                  <select
                    v-model="form.nationality"
                    class="form-select"
                    required
                  >
                    <option value="" disabled>اختر الجنسية...</option>
                    <option
                      v-for="nat in NATIONALITIES"
                      :key="nat"
                      :value="nat"
                    >
                      {{ nat }}
                    </option>
                  </select>
                </div>
                <div class="form-group">
                  <label>تذكرة طيران</label>
                  <select v-model="form.ticketType" class="form-select">
                    <option value="بدون">بدون</option>
                    <option value="ذهاب فقط">ذهاب فقط</option>
                    <option value="ذهاب وعودة">ذهاب وعودة</option>
                  </select>
                </div>
                <div class="form-group">
                  <label>فترة التجربة</label>
                  <select
                    v-model="form.probationPeriod"
                    class="form-select"
                    @change="calculateContractDates"
                  >
                    <option value="بدون">بدون</option>
                    <option value="3 شهور">3 شهور</option>
                    <option value="6 شهور">6 شهور</option>
                  </select>
                </div>

                <!-- ✅ حقل جديد: عرض تاريخ نهاية فترة التجربة -->
                <div class="form-group" v-if="calculatedProbationEndDate">
                  <label>تاريخ نهاية فترة التجربة</label>
                  <input
                    :value="calculatedProbationEndDate"
                    type="text"
                    class="form-input"
                    readonly
                    style="
                      background-color: var(--stb-surface-2);
                      color: var(--stb-accent);
                      font-weight: bold;
                      cursor: not-allowed;
                    "
                  />
                </div>

                <div class="form-group full-width">
                  <label>مرفقات العقد</label>
                  <StbUploader
                    v-model="tempAttachments"
                    endpoint="/files/contract"
                    field-name="files"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    :max-size="5 * 1024 * 1024"
                    idle-title="ارفع صور أو ملفات PDF للعقد"
                    hint="PDF / JPG / PNG / WebP — بحد أقصى 5 MB للملف"
                    multiple
                    @error="toast.error"
                  />
                </div>
                <div class="form-group full-width">
                  <label>ملاحظات</label>
                  <textarea
                    v-model="form.notes"
                    class="form-input textarea-resize"
                    rows="3"
                    placeholder="أي تفاصيل إضافية..."
                  ></textarea>
                </div>
              </div>
              <div class="modal__footer">
                <button
                  type="button"
                  class="btn btn--ghost"
                  @click="showModal = false"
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
                    >{{ editingId ? "حفظ التعديل" : "حفظ العقد" }}</span
                  >
                </button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- ══ Attachments Viewer ═════════════════════════════════════════════ -->
    <FileViewerModal
      v-model="showAttachmentsModal"
      :title="attachmentsTitle"
      :files="currentContractAttachments"
    />

    <!-- ══ تجديد العقد ═══════════════════════════════════════════════════════ -->
    <ContractRenewModal
      :contract="renewTarget"
      :employee-name="renewTarget?.employee?.fullName"
      @close="renewTarget = null"
    />

    <!-- ══ Confirm Delete ═══════════════════════════════════════════════════ -->
    <ConfirmDialog
      v-model="showConfirm"
      title="حذف العقد"
      :message="`هل أنت متأكد من حذف عقد الموظف '${deleteTarget?.employee?.fullName}'؟ لا يمكن التراجع عن هذا الإجراء.`"
      confirm-text="حذف نهائي"
      :loading="deleting"
      @confirm="doDelete"
    />
  </div>
</template>

<script setup lang="ts">
import HrViewSwitch from "@/components/hr/HrViewSwitch.vue";
import { useViewMode } from "@/composables/useViewMode";
import { CONTRACT_ALERT_DAYS, dueTone } from "@/utils/employee-alerts";
import { useListView } from "@/composables/useListView";
import HrNoResults from "@/components/hr/HrNoResults.vue";
import HrListToolbar from "@/components/hr/HrListToolbar.vue";
import EmployeePicker from "@/components/hr/EmployeePicker.vue";
import { ref, reactive, onMounted, computed } from "vue";
import { useContractsStore } from "@/stores/contracts";
import { useEmployeesStore } from "@/stores/employees";
import { useToast } from "../../composables/useToast";
import type { Contract, CreateContractPayload, FileRef } from "@/types";
import {
  Plus,
  FileSignature,
  Trash2,
  X,
  Paperclip,
  Download,
  FileText,
  FileSpreadsheet,
  Pencil,
  RefreshCw,
} from "lucide-vue-next";
import StbUploader from "@/components/global/StbUploader.vue";
import FileViewerModal from "@/components/global/FileViewerModal.vue";
import ContractRenewModal from "@/components/contracts/ContractRenewModal.vue";
import { useOpenFromRoute } from "@/composables/useOpenFromRoute";
import { addMonthsToDay, contractStatus, dayOf } from "@/utils/contracts";

definePageMeta({ middleware: "auth" });

const view = useViewMode("contracts");

/** عقد من انتهت خدمته لا تنبيه عليه */
const toneOf = (contract: Contract) =>
  contract.employee?.status === "terminated"
    ? undefined
    : (dueTone(contract.endDate, CONTRACT_ALERT_DAYS) ?? undefined);

const NATIONALITIES = [
  "مصري",
  "يمني",
  "سوداني",
  "باكستاني",
  "هندي",
  "بنغلاديشي",
  "فلبيني",
  "إندونيسي",
  "نيبالي",
  "سريلانكي",
  "أردني",
  "سوري",
  "لبناني",
  "أخرى",
];

type ContractWithExtras = Contract & {
  contractDurationYears?: number;
  contractDurationMonths?: number; // ✅ إضافة الحقل الجديد
  ticketType?: string;
  probationPeriod?: string;
  medicalInsurance?: string;
  nationality?: string;
};

const store = useContractsStore();
const employeesStore = useEmployeesStore();
const toast = useToast();

const contractList = computed<ContractWithExtras[]>(
  () => store.contracts as ContractWithExtras[],
);
const list = useListView(contractList, {
  search: (row) => employeeSearch(row.employee),
  filters: {
    state: (row, value) => contractStatus(row.endDate).state === value,
    type: (row, value) => row.contractType === value,
  },
});
/** عقد واحد لكل موظف: من له عقد لا يظهر في الإضافة */
const pickableEmployees = computed(() => {
  const withContract = new Set(store.contracts.map((c) => c.employeeId));
  return employeesStore.employees.filter(
    (e) => editingId.value || !withContract.has(e.id),
  );
});

// ─── State ──────────────────────────────────────────────────────────────────
const showModal = ref(false);
const submitting = ref(false);
/** العقد قيد التعديل (null = إضافة عقد جديد) */
const editingId = ref<string | null>(null);
/** العقد المفتوح في نافذة التجديد */
const renewTarget = ref<Contract | null>(null);
const showConfirm = ref(false);
const deleting = ref(false);
const deleteTarget = ref<Contract | null>(null);
const showAttachmentsModal = ref(false);
const currentContractAttachments = ref<FileRef[]>([]);
const attachmentsTitle = ref("مرفقات العقد");
/** ملفات العقد المرفوعة في النموذج (تُرسل معرّفاتها) */
const tempAttachments = ref<FileRef[]>([]);
const selectedEmployeeNationality = ref<string>("");

// ✅ حالة التصدير
const exporting = ref<"excel" | "pdf" | null>(null);
const activeExportMenu = ref<string | null>(null);

interface ExtendedCreatePayload extends CreateContractPayload {
  contractDurationYears?: number;
  contractDurationMonths?: number; // ✅ إضافة الحقل الجديد
  medicalInsurance?: string;
  nationality?: string;
}

/** أيام الإجازة قبل التعديل، ومن متى تسري الجديدة (سجل بدل الإجازة) */
const originalLeaveDays = ref<number | null>(null);
const allowanceFrom = ref("");
const allowanceChanged = computed(
  () =>
    !!editingId.value &&
    originalLeaveDays.value !== null &&
    Number.isInteger(form.annualLeaveDays) &&
    form.annualLeaveDays !== originalLeaveDays.value,
);

const EMPTY_FORM: ExtendedCreatePayload = {
  employeeId: "",
  contractType: "دائم",
  startDate: companyToday(),
  endDate: "",
  annualLeaveDays: 30,
  contractDurationMonths: 12, // ✅ الافتراضي 12 شهر
  ticketType: "بدون",
  probationPeriod: "بدون",
  medicalInsurance: "بدون",
  nationality: "",
  notes: "",
};
const form = reactive<ExtendedCreatePayload>({ ...EMPTY_FORM });

const onEmployeeChange = () => {
  const emp = employeesStore.employees.find((e) => e.id === form.employeeId);
  if (emp) {
    selectedEmployeeNationality.value = emp.nationalityType;
    if (emp.nationalityType !== "non_saudi") form.nationality = "";
  } else {
    selectedEmployeeNationality.value = "";
    form.nationality = "";
  }
};

// ── Actions ───────────────────────────────────────────────────────────────
const openCreateModal = () => {
  editingId.value = null;
  Object.assign(form, EMPTY_FORM);
  tempAttachments.value = [];
  selectedEmployeeNationality.value = "";
  calculateContractDates(); // حساب أولي
  showModal.value = true;
};

/** تعديل عقد: نفس النموذج ببياناته، والموظف ثابت */
const openEditModal = (contract: Contract) => {
  editingId.value = contract.id;
  originalLeaveDays.value = contract.annualLeaveDays;
  allowanceFrom.value = companyToday();
  Object.assign(form, {
    ...EMPTY_FORM,
    employeeId: contract.employeeId,
    contractType: contract.contractType,
    startDate: dayOf(contract.startDate) ?? "",
    endDate: dayOf(contract.endDate) ?? "",
    annualLeaveDays: contract.annualLeaveDays,
    contractDurationMonths: contract.contractDurationMonths ?? undefined,
    ticketType: contract.ticketType ?? "بدون",
    probationPeriod: contract.probationPeriod ?? "بدون",
    medicalInsurance: contract.medicalInsurance ?? "بدون",
    nationality: contract.nationality ?? "",
    notes: contract.notes ?? "",
  });
  tempAttachments.value = [...(contract.attachments ?? [])];
  onEmployeeChange();
  showModal.value = true;
};

const handleSubmit = async () => {
  submitting.value = true;
  try {
    const payload = {
      ...form,
      attachmentFileIds: tempAttachments.value.map((file) => file.id),
    };
    if (payload.nationality === "") delete payload.nationality;
    if (editingId.value) {
      // الموظف لا يُرسل (يرفضه السيرفر)، والفارغ لا يُرسل بدل قيمته
      const { employeeId: _employee, endDate, contractDurationMonths, ...rest } =
        payload;
      await store.update(editingId.value, {
        ...rest,
        ...(endDate ? { endDate } : {}),
        ...(contractDurationMonths ? { contractDurationMonths } : {}),
        ...(allowanceChanged.value
          ? {
              annualLeaveFrom: allowanceFrom.value || companyToday(),
              annualLeaveReason:
                allowanceFrom.value === form.startDate
                  ? "correction"
                  : form.annualLeaveDays > (originalLeaveDays.value ?? 0)
                    ? "raise"
                    : "decrease",
            }
          : {}),
      });
      toast.success("تم حفظ تعديل العقد");
    } else {
      await store.create(payload);
      toast.success("تم إضافة العقد بنجاح");
    }
    showModal.value = false;
  } catch (e) {
    toast.error(getErrorMessage(e, "حدث خطأ أثناء الحفظ"));
  } finally {
    submitting.value = false;
  }
};

const confirmDelete = (contract: Contract) => {
  deleteTarget.value = contract;
  showConfirm.value = true;
};
const doDelete = async () => {
  if (!deleteTarget.value) return;
  deleting.value = true;
  try {
    await store.remove(deleteTarget.value.id);
    toast.success("تم حذف العقد");
    showConfirm.value = false;
  } catch (e) {
    toast.error(getErrorMessage(e));
  } finally {
    deleting.value = false;
  }
};

const openAttachmentsViewer = (contract: Contract) => {
  if (contract.attachments?.length) {
    currentContractAttachments.value = contract.attachments;
    attachmentsTitle.value = `مرفقات عقد: ${contract.employee?.fullName ?? "الموظف"}`;
    showAttachmentsModal.value = true;
  }
};

// ✅ منطق التصدير
const handleExport = async (type: "excel" | "pdf") => {
  exporting.value = type;
  try {
    await store.exportData(type);
    toast.success(`تم تصدير تقرير العقود بصيغة ${type.toUpperCase()} بنجاح`);
  } catch (e) {
    toast.error(getErrorMessage(e, "فشل في التصدير"));
  } finally {
    exporting.value = null;
  }
};

const toggleExportMenu = (id: string) => {
  activeExportMenu.value = activeExportMenu.value === id ? null : id;
};

const downloadContract = async (id: string, type: "excel" | "pdf") => {
  try {
    await store.exportSingle(id, type);
    toast.success(`تم تصدير ملف العقد بصيغة ${type.toUpperCase()} بنجاح`);
    activeExportMenu.value = null;
  } catch (e) {
    toast.error(getErrorMessage(e, "فشل في التصدير"));
  }
};

// ✅ Computed Property لعرض تاريخ نهاية فترة التجربة
const calculatedProbationEndDate = computed(() => {
  if (!form.startDate || form.probationPeriod === "بدون") return "";

  const months = form.probationPeriod === "6 شهور" ? 6 : 3;
  return addMonthsToDay(form.startDate, months);
});

// ✅ دالة حساب تواريخ العقد (نهاية العقد فقط)
const calculateContractDates = () => {
  if (!form.startDate) return;
  form.endDate =
    form.contractDurationMonths && form.contractDurationMonths > 0
      ? addMonthsToDay(form.startDate, Number(form.contractDurationMonths))
      : "";
};

// إغلاق القوائم عند النقر خارجها
onMounted(() => {
  document.addEventListener("click", (e) => {
    if (!(e.target as HTMLElement).closest(".export-dropdown"))
      activeExportMenu.value = null;
  });

  store.fetchAll();
  if (employeesStore.employees.length === 0) employeesStore.fetchAll();
});

// قادماً من ملف الموظف أو من تنبيه: ?edit=<id> يفتح التعديل، و?renew=<id> التجديد
const contractById = async (id: string) => {
  if (!store.contracts.length) await store.fetchAll();
  return store.contracts.find((c) => c.id === id) ?? null;
};
useOpenFromRoute(async (id) => {
  const contract = await contractById(id);
  if (contract) openEditModal(contract);
}, "edit");
useOpenFromRoute(async (id) => {
  renewTarget.value = await contractById(id);
}, "renew");
// من «محتاج متابعة»: موظف بلا عقد ‎?new=<employeeId>
useOpenFromRoute(async (id) => {
  if (!employeesStore.employees.length) await employeesStore.fetchAll();
  openCreateModal();
  form.employeeId = id;
  onEmployeeChange();
}, "new");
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
.empty-card .empty-state {
  padding: $space-10 $space-4;
  .empty-icon {
    color: $stb-text-muted;
    opacity: 0.4;
    margin-bottom: $space-3;
  }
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
.modal-lg {
  max-width: 700px;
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

// ✅ تنسيق خلية الإجراءات والقائمة المنسدلة
.actions-cell {
  display: flex;
  gap: $space-1;
  align-items: center;
  justify-content: flex-end;
}
.export-dropdown {
  position: relative;
  display: inline-block;
}
.renew-btn {
  gap: 4px;
  white-space: nowrap;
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

.attachments-cell {
  display: flex;
  justify-content: center;
}
.attachments-btn {
  gap: 6px;
  font-weight: 500;
  &:hover {
    background-color: rgba($stb-primary, 0.1);
    color: $stb-primary;
  }
}
.allowance-from {
  padding: $space-3 $space-4;
  border: 1px solid $stb-border;
  border-radius: $radius-md;
  background: $stb-surface-2;

  &__row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: $space-2;
    margin-bottom: $space-1;

    > :first-child {
      flex: 1 1 180px;
    }
  }
}
</style>
