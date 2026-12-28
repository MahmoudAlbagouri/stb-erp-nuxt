<!-- pages/salaries/index.vue -->
<template>
  <div class="page-container">
    <!-- ══ Page Header ══════════════════════════════════════════════════════ -->
    <div class="page-header">
      <div class="page-header__title">
        <h1>الرواتب</h1>
        <p>راتب كل موظف وبدلاته وطريقة صرفه</p>
      </div>
      <div class="page-header__actions">
        <button
          v-can="'view_salaries'"
          v-feature="'reports_export'"
          class="btn btn--outline"
          @click="handleExport('excel')"
          :disabled="!!exporting"
        >
          <span v-if="exporting === 'excel'" class="spinner spinner--sm" />
          <FileSpreadsheet v-else :size="18" /><span>Excel</span>
        </button>
        <button
          v-can="'view_salaries'"
          v-feature="'reports_export'"
          class="btn btn--outline"
          @click="handleExport('pdf')"
          :disabled="!!exporting"
        >
          <span v-if="exporting === 'pdf'" class="spinner spinner--sm" />
          <FileText v-else :size="18" /><span>PDF</span>
        </button>
        <button
          v-can="'manage_salary'"
          class="btn btn--primary"
          @click="openCreateModal"
        >
          <Plus :size="18" /><span>تعيين راتب</span>
        </button>
      </div>
    </div>

    <!-- ══ Stats Cards ══════════════════════════════════════════════════════ -->
    <div class="grid-3 stats-row">
      <div class="stat-card stat-total">
        <div class="stat-card__icon"><Banknote :size="24" /></div>
        <div class="stat-card__info">
          <div class="stat-card__value">
            {{ totalPayroll }} {{ currencyLabel() }}
          </div>
          <div class="stat-card__label">إجمالي الرواتب</div>
        </div>
      </div>
      <div class="stat-card stat-count">
        <div class="stat-card__icon"><Users :size="24" /></div>
        <div class="stat-card__info">
          <div class="stat-card__value">{{ store.salaries.length }}</div>
          <div class="stat-card__label">عدد الموظفين المسجلين</div>
        </div>
      </div>
      <div class="stat-card stat-avg">
        <div class="stat-card__icon"><TrendingUp :size="24" /></div>
        <div class="stat-card__info">
          <div class="stat-card__value">
            {{ avgSalary }} {{ currencyLabel() }}
          </div>
          <div class="stat-card__label">متوسط الأجر</div>
        </div>
      </div>
    </div>

    <HrListToolbar v-if="store.salaries.length" :list="list">
      <select v-model="list.filters.payment" class="form-select" aria-label="كل طرق الدفع">
        <option value="">كل طرق الدفع</option>
        <option value="BANK">تحويل بنكي</option>
        <option value="CASH">نقداً</option>
        <option value="missing">بنكي بلا حساب</option>
      </select>
      <template #actions><HrViewSwitch v-model="view" /></template>
    </HrListToolbar>

    <!-- ══ Loading State ════════════════════════════════════════════════════ -->
    <div v-if="store.loading && !store.salaries.length" class="empty-state">
      <div class="spinner spinner--lg" />
    </div>

    <!-- ═ Empty State ══════════════════════════════════════════════════════ -->
    <div v-else-if="!store.salaries.length" class="card empty-card">
      <div class="empty-state">
        <Wallet :size="40" class="empty-icon" />
        <div class="empty-state__title">لا توجد بيانات رواتب</div>
        <div class="empty-state__text">قم بتعيين الأجور للموظفين للبدء</div>
        <button
          v-can="'manage_salary'"
          class="btn btn--primary mt-4"
          @click="openCreateModal"
        >
          <Plus :size="16" /> تعيين أجر
        </button>
      </div>
    </div>

    <HrNoResults v-else-if="!list.total" :list="list" />

    <!-- ══ Salaries Table ═════════════════════════════════════════════════ -->
    <div v-else class="card table-card" :class="{ 'is-cards': view === 'cards' }">
      <div class="table-responsive">
        <table class="data-table">
          <thead>
            <tr>
              <th>الموظف</th>
              <th>الأجر الأساسي</th>
              <th>بدل السكن</th>
              <th>بدل النقل</th>
              <th>بدلات أخرى</th>
              <th>إجمالي الأجر</th>
              <th>طريقة الدفع</th>
              <th>الإجراءات</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="sal in list.rows" :key="sal.id">
              <td>
                <div class="employee-cell">
                  <span class="employee-name">{{
                    employeeName(sal.employee)
                  }}</span>
                  <span class="employee-job">{{
                    sal.employee?.jobTitle || "-"
                  }}</span>
                </div>
              </td>
              <td>{{ formatCurrency(sal.basicSalary) }}</td>
              <td>{{ formatCurrency(sal.housingAllowance) }}</td>
              <td>{{ formatCurrency(sal.transportAllowance) }}</td>
              <td>{{ formatCurrency(sal.otherAllowances) }}</td>
              <td class="total-cell">{{ formatCurrency(sal.totalSalary) }}</td>
              <td>
                <div class="payment-cell">
                  <span
                    class="payment-badge"
                    :class="
                      sal.paymentMethod === 'BANK'
                        ? 'payment-badge--bank'
                        : 'payment-badge--cash'
                    "
                  >
                    <Landmark v-if="sal.paymentMethod === 'BANK'" :size="12" />
                    <Banknote v-else :size="12" />
                    {{ paymentMethodLabel(sal.paymentMethod) }}
                  </span>
                  <span
                    v-if="sal.paymentMethod === 'BANK' && sal.iban"
                    class="payment-iban"
                    dir="ltr"
                    >{{ bankText(sal.iban) }}</span
                  >
                </div>
              </td>
              <td>
                <div class="actions-cell">
                  <AuditButton
                    entity="salary"
                    :entity-id="sal.id"
                    icon-only
                  />
                  <div class="export-dropdown">
                    <button
                      v-can="'view_salaries'"
                      v-feature="'reports_export'"
                      class="btn btn--ghost btn--sm export-btn"
                      @click="toggleExportMenu(sal.id)"
                    >
                      <Download :size="14" />
                    </button>
                    <Transition name="fade">
                      <div
                        v-if="activeExportMenu === sal.id"
                        class="dropdown-menu"
                      >
                        <button
                          v-can="'view_salaries'"
                          v-feature="'reports_export'"
                          @click="downloadSalary(sal.id, 'pdf')"
                        >
                          <FileText :size="14" /> ملف PDF
                        </button>
                        <button
                          v-can="'view_salaries'"
                          v-feature="'reports_export'"
                          @click="downloadSalary(sal.id, 'excel')"
                        >
                          <FileSpreadsheet :size="14" /> ملف Excel
                        </button>
                      </div>
                    </Transition>
                  </div>
                  <button
                    class="btn btn--ghost btn--sm"
                    title="فترات الراتب بتواريخ سريانها"
                    @click="historyOf = sal"
                  >
                    <TrendingUp :size="14" /> سجل الراتب
                  </button>
                  <button
                    v-can="'manage_salary'"
                    class="btn btn--accent btn--sm"
                    @click="openEditModal(sal)"
                    title="تعديل الأجر"
                  >
                    <Pencil :size="14" /> تعديل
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
      label="راتب"
      @change="list.page = $event"
    />

    <!-- ═ Salary Modal (Create & Edit) ═════════════════════════════════════ -->
    <Teleport to="body">
      <Transition name="fade">
        <div
          v-if="showModal"
          class="modal-overlay"
          @click.self="showModal = false"
        >
          <div class="modal modal-md">
            <div class="modal__header">
              <h3>
                <Wallet :size="20" class="modal-icon" />
                {{ isEditing ? "تعديل هيكل الأجر" : "تعيين أجر جديد" }}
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
                <div v-if="!isEditing" class="form-group full-width">
                  <label>الموظف *</label>
                  <EmployeePicker
                    v-model="form.employeeId"
                    required
                    :employees="availableEmployees"
                  />
                </div>
                <div class="form-group">
                  <label>الأجر الأساسي *</label
                  ><StbNumberInput
                    v-model.number="form.basicSalary"
                    class="form-input"
                    placeholder="0.00"
                    required
                    min="0"
                    :step="moneyStep()"
                  />
                </div>
                <div class="form-group">
                  <label>بدل السكن</label
                  ><StbNumberInput
                    v-model.number="form.housingAllowance"
                    class="form-input"
                    placeholder="0.00"
                    min="0"
                    :step="moneyStep()"
                  />
                </div>
                <div class="form-group">
                  <label>بدل النقل</label
                  ><StbNumberInput
                    v-model.number="form.transportAllowance"
                    class="form-input"
                    placeholder="0.00"
                    min="0"
                    :step="moneyStep()"
                  />
                </div>
                <div class="form-group">
                  <label>بدلات أخرى</label
                  ><StbNumberInput
                    v-model.number="form.otherAllowances"
                    class="form-input"
                    placeholder="0.00"
                    min="0"
                    :step="moneyStep()"
                  />
                </div>

                <!-- تغيير المبالغ يُسجَّل في سجل الراتب بتاريخ سريانه وسببه -->
                <template v-if="isEditing && amountsChanged">
                  <div class="form-group">
                    <label>يسري من *</label>
                    <StbDateInput
                      v-model="change.effectiveDate"
                      type="date"
                      class="form-input"
                      :min="currentFrom || undefined"
                      required
                    />
                    <small v-if="effectiveHint" class="text-muted">{{
                      effectiveHint
                    }}</small>
                  </div>
                  <div class="form-group">
                    <label>سبب التغيير *</label>
                    <select
                      v-model="change.reason"
                      class="form-select"
                      @change="reasonTouched = true"
                    >
                      <option
                        v-for="option in SALARY_CHANGE_REASONS"
                        :key="option.value"
                        :value="option.value"
                      >
                        {{ option.label }}
                      </option>
                    </select>
                  </div>
                  <div class="form-group full-width">
                    <label>ملاحظة</label>
                    <input
                      v-model="change.note"
                      type="text"
                      class="form-input"
                      maxlength="500"
                    />
                  </div>
                </template>

                <!-- التأمينات بقانون دولة الشركة، تُخصم في المسير -->
                <SalaryInsuranceFields
                  class="full-width"
                  v-model:enrolled="form.insuranceEnrolled"
                  v-model:employee-rate="form.insuranceEmployeeRate"
                  v-model:employer-rate="form.insuranceEmployerRate"
                  v-model:cohort="form.insuranceCohort"
                  v-model:wage="form.insuranceWage"
                  :basic="Number(form.basicSalary) || 0"
                  :housing="Number(form.housingAllowance) || 0"
                  :total="calculateTotal"
                  :nationality="insuranceNationality"
                />

                <!-- ضريبة الدخل بقانون دولة الشركة، وصافيه بعدها -->
                <SalaryTaxFields
                  class="full-width"
                  v-model:category="form.taxCategory"
                  v-model:private-insurance="form.taxPrivateInsurance"
                  v-model:opening="form.taxOpening"
                  :pay="{
                    nationality: insuranceNationality,
                    basic: Number(form.basicSalary) || 0,
                    housing: Number(form.housingAllowance) || 0,
                    total: calculateTotal,
                    enrolled: form.insuranceEnrolled,
                    cohort: form.insuranceCohort,
                    wage: form.insuranceWage,
                    employeeRate: form.insuranceEmployeeRate,
                    employerRate: form.insuranceEmployerRate,
                  }"
                />

                <!-- ✅ طريقة الدفع -->
                <div class="form-group full-width">
                  <label>طريقة الدفع *</label>
                  <select
                    v-model="form.paymentMethod"
                    class="form-select"
                    required
                  >
                    <option
                      v-for="opt in PAYMENT_METHOD_OPTIONS"
                      :key="opt.value"
                      :value="opt.value"
                    >
                      {{ opt.label }}
                    </option>
                  </select>
                </div>

                <!-- ✅ الحساب البنكي (آيبان أو رقم محلي حسب الدولة): عند الدفع البنكي -->
                <div
                  v-if="form.paymentMethod === 'BANK'"
                  class="form-group full-width"
                >
                  <label>{{ bankLabel }} *</label>
                  <input
                    v-model="form.iban"
                    type="text"
                    class="form-input"
                    :class="{ 'form-input--error': ibanError }"
                    :placeholder="bankHint"
                    dir="ltr"
                    maxlength="42"
                    autocomplete="off"
                    @input="onIbanInput"
                    @blur="validateIban"
                  />
                  <span v-if="ibanError" class="form-error">{{
                    ibanError
                  }}</span>
                </div>

                <!-- رمز توجيه البنك: يطلبه ملف حماية الأجور الإماراتي (SIF) -->
                <div
                  v-if="form.paymentMethod === 'BANK' && showRoutingCode"
                  class="form-group full-width"
                >
                  <label>رمز توجيه البنك (لملف حماية الأجور)</label>
                  <input
                    v-model="form.bankRoutingCode"
                    type="text"
                    class="form-input"
                    dir="ltr"
                    inputmode="numeric"
                    maxlength="9"
                    placeholder="9 أرقام"
                    autocomplete="off"
                    @input="
                      form.bankRoutingCode = (form.bankRoutingCode ?? '').replace(
                        /[^0-9]/g,
                        '',
                      )
                    "
                  />
                </div>


                <div class="summary-card full-width">
                  <div class="summary-content">
                    <span class="summary-label">إجمالي الأجر:</span
                    ><span class="summary-value">{{
                      formatCurrency(calculateTotal)
                    }}</span>
                  </div>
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
                    >{{ isEditing ? "حفظ التغييرات" : "تعيين الأجر" }}</span
                  >
                </button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- ═ سجل الراتب ═══════════════════════════════════════════════════════ -->
    <Teleport to="body">
      <Transition name="fade">
        <div
          v-if="historyOf"
          class="modal-overlay"
          @click.self="historyOf = null"
        >
          <div class="modal modal-md">
            <div class="modal__header">
              <h3>
                <TrendingUp :size="20" class="modal-icon" />
                {{ employeeName(historyOf.employee) }}
              </h3>
              <button
                class="btn btn--icon btn--ghost"
                aria-label="إغلاق"
                @click="historyOf = null"
              >
                <X :size="20" />
              </button>
            </div>
            <SalaryHistory :salary-id="historyOf.id" />
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import HrViewSwitch from "@/components/hr/HrViewSwitch.vue";
import { useViewMode } from "@/composables/useViewMode";
import { useListView } from "@/composables/useListView";
import HrNoResults from "@/components/hr/HrNoResults.vue";
import HrListToolbar from "@/components/hr/HrListToolbar.vue";
import EmployeePicker from "@/components/hr/EmployeePicker.vue";
import { ref, reactive, computed, watch, onMounted } from "vue";
import { useSalariesStore } from "@/stores/salaries";
import { useEmployeesStore } from "@/stores/employees";
import { useAuthStore } from "@/stores/auth";
import { useToast } from "../../composables/useToast";
import SalaryInsuranceFields from "@/components/employees/SalaryInsuranceFields.vue";
import SalaryTaxFields from "@/components/employees/SalaryTaxFields.vue";
import SalaryHistory from "@/components/salaries/SalaryHistory.vue";
import type {
  CreateSalaryPayload,
  UpdateSalaryPayload,
  Salary,
  SalaryChangeReason,
} from "@/types";
import { companyToday } from "@/utils/timezone";
import { SALARY_CHANGE_REASONS } from "@/utils/salary-changes";
import type { TaxCategory, TaxOpening } from "@/types/labor";
import {
  PAYMENT_METHOD_OPTIONS,
  paymentMethodLabel,
  normalizeIban,
} from "@/utils/payment";
import {
  Plus,
  Banknote,
  Landmark,
  Users,
  TrendingUp,
  Wallet,
  Pencil,
  X,
  FileSpreadsheet,
  FileText,
  Download,
} from "lucide-vue-next";

definePageMeta({ middleware: "auth" });

const view = useViewMode("salaries");

const store = useSalariesStore();
const employeesStore = useEmployeesStore();
const toast = useToast();

const list = useListView(() => store.salaries, {
  search: (row) => employeeSearch(row.employee),
  filters: {
    payment: (row, value) =>
      value === "missing"
        ? row.paymentMethod === "BANK" && !row.iban
        : row.paymentMethod === value,
  },
});
const { bankLabel, bankHint, bankError, bankText } = useLabor();
const auth = useAuthStore();

const showModal = ref(false);
const submitting = ref(false);
const isEditing = ref(false);
const editingId = ref<string | null>(null);
const exporting = ref<"excel" | "pdf" | null>(null);
const activeExportMenu = ref<string | null>(null);
const ibanError = ref("");
const historyOf = ref<Salary | null>(null);

const EMPTY_FORM: CreateSalaryPayload = {
  employeeId: "",
  basicSalary: 0,
  housingAllowance: 0,
  transportAllowance: 0,
  otherAllowances: 0,
  paymentMethod: "CASH",
  iban: "",
  bankRoutingCode: "",
};
/** الحقل للشركات الإماراتية، أو لمن حُفظ له رمز من قبل */
const showRoutingCode = computed(
  () => auth.country === "AE" || Boolean(form.bankRoutingCode),
);
const form = reactive({
  ...EMPTY_FORM,
  insuranceEnrolled: true,
  insuranceEmployeeRate: null as number | null,
  insuranceEmployerRate: null as number | null,
  insuranceCohort: null as string | null,
  insuranceWage: null as number | null,
  taxCategory: "main" as TaxCategory,
  taxPrivateInsurance: null as number | null,
  taxOpening: null as TaxOpening | null,
});
// تغيير المبالغ عند التعديل: يسري من تاريخ وبسبب يُحفظان في سجل الراتب
const change = reactive({
  effectiveDate: "",
  reason: "raise" as Exclude<SalaryChangeReason, "opening">,
  note: "",
});

// المبالغ كما فُتح بها التعديل، وبداية الفترة السارية (أقل تاريخ مسموح)
const AMOUNT_KEYS = [
  "basicSalary",
  "housingAllowance",
  "transportAllowance",
  "otherAllowances",
] as const;
const originalAmounts = ref<Record<(typeof AMOUNT_KEYS)[number], number>>({
  basicSalary: 0,
  housingAllowance: 0,
  transportAllowance: 0,
  otherAllowances: 0,
});
const currentFrom = ref("");
const reasonTouched = ref(false);
const amountsChanged = computed(() =>
  AMOUNT_KEYS.some(
    (key) => (Number(form[key]) || 0) !== originalAmounts.value[key],
  ),
);
const originalTotal = computed(() =>
  AMOUNT_KEYS.reduce((sum, key) => sum + originalAmounts.value[key], 0),
);
const effectiveHint = computed(() => {
  const day = change.effectiveDate;
  if (!day) return "";
  if (day > companyToday())
    return "مجدول: الراتب الحالي يبقى كما هو حتى هذا اليوم.";
  if (day === currentFrom.value) return "يصحّح مبالغ الفترة السارية نفسها.";
  return "";
});
const insuranceNationality = computed(
  () =>
    employeesStore.employees.find((e) => e.id === form.employeeId)
      ?.nationalityType ?? "",
);

const calculateTotal = computed(
  () =>
    (Number(form.basicSalary) || 0) +
    (Number(form.housingAllowance) || 0) +
    (Number(form.transportAllowance) || 0) +
    (Number(form.otherAllowances) || 0),
);
const totalPayroll = computed(() =>
  formatNumber(
    store.salaries.reduce((sum, s) => sum + Number(s.totalSalary), 0),
  ),
);
const avgSalary = computed(() => {
  if (!store.salaries.length) return 0;
  return formatNumber(
    Math.round(
      store.salaries.reduce((sum, s) => sum + Number(s.totalSalary), 0) /
        store.salaries.length,
    ),
  );
});
const availableEmployees = computed(() => {
  const ids = new Set(store.salaries.map((s) => s.employeeId));
  return employeesStore.employees.filter((e) => !ids.has(e.id));
});

// ── IBAN Validation ───────────────────────────────────────────────────────────
const getIbanError = (): string => {
  if (form.paymentMethod !== "BANK") return "";
  return bankError(form.iban);
};
const validateIban = () => {
  ibanError.value = getIbanError();
};
const onIbanInput = () => {
  form.iban = (form.iban ?? "").toUpperCase().replace(/[^A-Z0-9\s]/g, "");
  if (ibanError.value) validateIban();
};
// السبب الافتراضي يتبع اتجاه التغيير ما لم يختره المستخدم
watch(
  () => Math.sign(calculateTotal.value - originalTotal.value),
  (direction) => {
    if (!reasonTouched.value && direction)
      change.reason = direction < 0 ? "decrease" : "raise";
  },
);

watch(
  () => form.paymentMethod,
  (method) => {
    if (method !== "BANK") ibanError.value = "";
  },
);

const openCreateModal = () => {
  isEditing.value = false;
  editingId.value = null;
  Object.assign(form, EMPTY_FORM, {
    insuranceEnrolled: true,
    insuranceEmployeeRate: null,
    insuranceEmployerRate: null,
    insuranceCohort: null,
    insuranceWage: null,
    taxCategory: "main",
    taxPrivateInsurance: null,
    taxOpening: null,
  });
  ibanError.value = "";
  showModal.value = true;
};
const numberOrNull = (value: unknown) =>
  value === null || value === undefined || value === "" ? null : Number(value);
const openEditModal = (salary: Salary) => {
  isEditing.value = true;
  editingId.value = salary.id;
  Object.assign(form, {
    employeeId: salary.employeeId,
    // المبالغ تصل نصوصاً ("8400.000") والسيرفر لا يقبلها إلا أرقاماً
    basicSalary: Number(salary.basicSalary) || 0,
    housingAllowance: Number(salary.housingAllowance) || 0,
    transportAllowance: Number(salary.transportAllowance) || 0,
    otherAllowances: Number(salary.otherAllowances) || 0,
    insuranceEnrolled: salary.insuranceEnrolled ?? true,
    insuranceEmployeeRate: numberOrNull(salary.insuranceEmployeeRate),
    insuranceEmployerRate: numberOrNull(salary.insuranceEmployerRate),
    insuranceCohort: salary.insuranceCohort ?? null,
    insuranceWage: numberOrNull(salary.insuranceWage),
    taxCategory: salary.taxCategory ?? "main",
    taxPrivateInsurance: numberOrNull(salary.taxPrivateInsurance),
    taxOpening: salary.taxOpening ?? null,
    paymentMethod: salary.paymentMethod || "CASH",
    iban: bankText(salary.iban),
    bankRoutingCode: salary.bankRoutingCode ?? "",
  });
  Object.assign(change, {
    effectiveDate: companyToday(),
    reason: "raise",
    note: "",
  });
  originalAmounts.value = {
    basicSalary: form.basicSalary,
    housingAllowance: form.housingAllowance ?? 0,
    transportAllowance: form.transportAllowance ?? 0,
    otherAllowances: form.otherAllowances ?? 0,
  };
  reasonTouched.value = false;
  ibanError.value = "";
  showModal.value = true;
  // بداية الفترة السارية: التعديل من هنا لا يرجع قبلها (الأقدم من السجل)
  currentFrom.value = "";
  store
    .fetchHistory(salary.id)
    .then((history) => {
      currentFrom.value =
        history.changes.find((change) => change.status === "current")
          ?.effectiveFrom ?? "";
    })
    .catch(() => undefined);
};

const handleSubmit = async () => {
  // ✅ منع الإرسال إذا كان الدفع بنكياً والآيبان فارغاً/غير صالح
  if (form.paymentMethod === "BANK") {
    validateIban();
    if (ibanError.value) return;
  }

  submitting.value = true;
  try {
    // الآيبان يُرسل فقط عند الدفع البنكي
    const iban =
      form.paymentMethod === "BANK" ? normalizeIban(form.iban) : undefined;
    const bankRoutingCode =
      form.paymentMethod === "BANK" ? form.bankRoutingCode?.trim() || null : undefined;

    if (isEditing.value && editingId.value) {
      await store.update(editingId.value, {
        basicSalary: form.basicSalary,
        housingAllowance: form.housingAllowance,
        transportAllowance: form.transportAllowance,
        otherAllowances: form.otherAllowances,
        insuranceEnrolled: form.insuranceEnrolled,
        insuranceEmployeeRate: form.insuranceEmployeeRate,
        insuranceEmployerRate: form.insuranceEmployerRate,
        insuranceCohort: form.insuranceCohort,
        insuranceWage: form.insuranceWage,
        taxCategory: form.taxCategory,
        taxPrivateInsurance: form.taxPrivateInsurance,
        taxOpening: form.taxOpening,
        paymentMethod: form.paymentMethod,
        iban,
        bankRoutingCode,
        ...(amountsChanged.value && {
          effectiveDate: change.effectiveDate || undefined,
          changeReason: change.reason,
          changeNote: change.note.trim() || undefined,
        }),
      } as UpdateSalaryPayload);
      toast.success("تم تحديث الأجر بنجاح");
    } else {
      if (!form.employeeId) {
        toast.error("يرجى اختيار الموظف");
        return;
      }
      await store.create({
        ...form,
        iban,
        bankRoutingCode: bankRoutingCode || undefined,
      } as CreateSalaryPayload);
      toast.success("تم تعيين الأجر بنجاح");
    }
    showModal.value = false;
  } catch (e) {
    toast.error(getErrorMessage(e, "حدث خطأ أثناء الحفظ"));
  } finally {
    submitting.value = false;
  }
};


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
const downloadSalary = async (id: string, type: "excel" | "pdf") => {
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
  if (employeesStore.employees.length === 0) employeesStore.fetchAll();
});

// من «محتاج متابعة»: موظف بلا راتب ‎?new=<employeeId>
useOpenFromRoute(async (id) => {
  if (!employeesStore.employees.length) await employeesStore.fetchAll();
  openCreateModal();
  form.employeeId = id;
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
.stats-row {
  margin-bottom: $space-6;
}
.stat-card {
  &.stat-total .stat-card__icon {
    background: rgba($stb-success, 0.12);
    color: $stb-success;
  }
  &.stat-count .stat-card__icon {
    background: rgba($stb-info, 0.12);
    color: $stb-info;
  }
  &.stat-avg .stat-card__icon {
    background: rgba($stb-warning, 0.12);
    color: $stb-warning;
  }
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
.total-cell {
  font-weight: 600;
  color: $stb-success;
  font-size: $font-size-base;
}
.payment-cell {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: $space-1;
}
.payment-badge {
  display: inline-flex;
  align-items: center;
  gap: $space-1;
  padding: 2px $space-2;
  border-radius: $radius-sm;
  font-size: $font-size-xs;
  font-weight: 600;
  white-space: nowrap;
  &--cash {
    background: rgba($stb-warning, 0.12);
    color: $stb-warning;
  }
  &--bank {
    background: rgba($stb-info, 0.12);
    color: $stb-info;
  }
}
.payment-iban {
  font-family: monospace;
  font-size: $font-size-xs;
  color: $stb-text-muted;
  letter-spacing: 0.02em;
  white-space: nowrap;
}
.form-error {
  font-size: $font-size-xs;
  color: $stb-danger;
}
.form-input--error {
  border-color: $stb-danger !important;
}
.actions-cell {
  display: flex;
  gap: $space-1;
  align-items: center;
  justify-content: flex-start;
}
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
  max-width: 600px;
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
.summary-card {
  background: rgba($stb-success, 0.05);
  border: 1px solid rgba($stb-success, 0.2);
  border-radius: $radius-md;
  padding: $space-4;
}
.summary-content {
  @include flex(row, center, space-between);
  @include respond-to("md") {
    flex-direction: column;
    align-items: flex-start;
    gap: $space-2;
  }
}
.summary-label {
  font-size: $font-size-sm;
  color: $stb-text-secondary;
}
.summary-value {
  font-weight: 600;
  color: $stb-success;
  font-size: $font-size-xl;
}
.mt-4 {
  margin-top: $space-4 !important;
}
.modal-icon {
  color: $stb-accent;
  margin-left: $space-2;
}
</style>
