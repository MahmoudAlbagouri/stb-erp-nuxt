<template>
  <div class="page-container">
    <!-- ═ Page Header ══════════════════════════════════════════════════════ -->
    <div class="page-header">
      <div class="page-header__title">
        <h1>إدارة نهاية الخدمة</h1>
        <p>
          {{
            law?.eos
              ? `حساب المكافآت وتسجيلها وفق ${law.eos.law}`
              : law
                ? `قانون ${law.countryName} لا يفرض مكافأة نهاية خدمة: يُسجَّل المبلغ المتفق عليه`
                : "حساب المكافآت وتسجيلها بقانون دولة الشركة"
          }}
        </p>
      </div>
      <button
        v-can="'create_eos'"
        class="btn btn--primary"
        @click="openModal()"
      >
        <FileCheck :size="16" /> تسجيل نهاية خدمة جديدة
      </button>
    </div>

    <!-- ══ Stats Bar ════════════════════════════════════════════════════════ -->
    <div class="stats-bar">
      <div class="stat-pill">
        <Users :size="13" />
        <span
          >إجمالي الحالات: <strong>{{ store.records.length }}</strong></span
        >
      </div>
      <div class="stat-pill stat-pill--accent">
        <Banknote :size="13" />
        <span
          >إجمالي المكافآت:
          <strong>{{ formatCurrency(totalAmount) }}</strong></span
        >
      </div>
      <div class="stat-pill">
        <CalendarDays :size="13" />
        <span
          >آخر صرف: <strong>{{ lastPayoutLabel }}</strong></span
        >
      </div>
    </div>

    <!-- ══ Loading State ════════════════════════════════════════════════════ -->
    <div v-if="store.loading" class="loading-grid">
      <div v-for="i in 4" :key="i" class="eos-card eos-card--skeleton">
        <div class="skeleton skeleton--line"></div>
        <div class="skeleton skeleton--line-sm"></div>
      </div>
    </div>

    <!-- ═ Empty State ═════════════════════════════════════════════════════ -->
    <div v-else-if="!store.records.length" class="empty-wrapper">
      <div class="empty-state">
        <div class="empty-state__illustration"><FileCheck :size="32" /></div>
        <div class="empty-state__title">لا توجد سجلات نهاية خدمة</div>
        <div class="empty-state__text">
          سجل مكافآت نهاية الخدمة للموظفين المنهية خدماتهم
        </div>
        <button
          v-can="'create_eos'"
          class="btn btn--primary mt-4"
          @click="openModal()"
        >
          <Plus :size="15" /> تسجيل جديد
        </button>
      </div>
    </div>

    <!-- ══ EOS Grid ═════════════════════════════════════════════════════════ -->
    <div v-else class="emp-grid">
      <div v-for="record in store.records" :key="record.id" class="eos-card">
        <div class="eos-card__header">
          <div class="eos-icon"><FileCheck :size="22" /></div>
          <div class="eos-card__meta">
            <h3>{{ record.employee?.fullName || "—" }}</h3>
            <!-- ✅ عرض النص العربي بناءً على المفتاح الإنجليزي القادم من الباك-إند -->
            <span class="eos-card__sub"
              >{{ getReasonLabel(record.reason) }} •
              {{ record.employee?.employeeCode }}</span
            >
          </div>
          <div class="eos-amount">{{ formatCurrency(record.eosAmount) }}</div>
        </div>

        <div class="eos-card__body">
          <div class="eos-stat">
            <span class="label"
              ><CalendarDays :size="12" /> تاريخ انتهاء الخدمة</span
            >
            <span class="value">{{ formatDate(record.terminationDate) }}</span>
          </div>
          <div class="eos-stat">
            <span class="label"><Clock :size="12" /> مدة الخدمة</span>
            <span class="value value--accent"
              >{{ record.serviceYears }} سنة</span
            >
            <span v-if="record.calculation?.serviceFrom" class="label">
              {{ formatDate(record.calculation.serviceFrom) }} –
              {{ formatDate(record.calculation.serviceUntil!) }}
            </span>
          </div>
          <div class="eos-stat">
            <span class="label"
              ><Banknote :size="12" /> الراتب الأساسي الأخير</span
            >
            <span class="value">{{
              formatCurrency(record.lastBasicSalary)
            }}</span>
          </div>
          <div class="eos-stat">
            <span class="label"><CalendarRange :size="12" /> تاريخ الصرف</span>
            <span class="value">{{ formatDate(record.payoutDate) }}</span>
          </div>
          <div class="eos-stat">
            <span class="label"><Banknote :size="12" /> طريقة الصرف</span>
            <span class="value">{{
              record.isDisbursed
                ? `صُرفت ${formatDate(record.disbursedAt!)}`
                : PAYOUT_METHOD_LABEL[record.payoutMethod ?? "payroll"]
            }}</span>
          </div>
          <div class="eos-stat" v-if="record.notes">
            <span class="label"><FileText :size="12" /> ملاحظات</span>
            <span class="value value--muted">{{
              truncateNotes(record.notes)
            }}</span>
          </div>
        </div>

        <div class="eos-card__footer">
          <AuditButton
            entity="eos"
            :entity-id="record.id"
            :name="record.employee?.fullName"
            icon-only
          />
          <button
            v-if="!record.isDisbursed"
            v-can="'update_eos'"
            class="btn btn--warning-outline btn--sm"
            :disabled="disbursingId === record.id"
            title="صرف المكافأة الآن خارج المسير بقيدها"
            @click="handleDisburse(record.id)"
          >
            <span
              v-if="disbursingId === record.id"
              class="spinner spinner--sm"
            />
            <template v-else><Banknote :size="13" /> صرف الآن</template>
          </button>
          <button
            v-if="!record.isDisbursed"
            v-can="'update_eos'"
            class="btn btn--ghost btn--sm"
            @click="openModal(record)"
          >
            <Edit :size="13" /> تعديل
          </button>
          <button
            v-can="'delete_eos'"
            class="btn btn--danger-outline btn--sm"
            @click="confirmDelete(record.id)"
          >
            <Trash2 :size="13" /> حذف
          </button>
        </div>
      </div>
    </div>

    <!-- ══ Create/Edit Modal ════════════════════════════════════════════════ -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showModal" class="modal-overlay" @click.self="closeModal">
          <div class="modal modal--md">
            <div class="modal__header">
              <h3>
                {{
                  isEditing ? "تعديل نهاية الخدمة" : "تسجيل نهاية خدمة جديدة"
                }}
              </h3>
              <button class="btn btn--icon btn--ghost" @click="closeModal">
                <X :size="18" />
              </button>
            </div>

            <form @submit.prevent="handleSubmit" class="modal-form">
              <div class="form-group">
                <label>الموظف *</label>
                <select v-model="form.employeeId" class="form-select" required>
                  <option value="" disabled>اختر موظفاً...</option>
                  <option
                    v-for="emp in employees"
                    :key="emp.id"
                    :value="emp.id"
                  >
                    {{ emp.fullName }} ({{ emp.employeeCode }})
                  </option>
                </select>
              </div>

              <!-- اليوم، أو نهاية عقده، أو تاريخ سابق — لا المستقبل -->
              <SettlementDatePicker
                v-model="form.terminationDate"
                label="تاريخ انتهاء الخدمة"
                :contract-end-date="selectedContractEnd"
              />

              <div class="grid-2">
                <div class="form-group">
                  <label>سبب الإنهاء *</label>
                  <!-- ✅ استخدام Keys الإنجليزية للـ Value والنص العربي للعرض -->
                  <select v-model="form.reason" class="form-select" required>
                    <!-- ✅ key هو المفتاح الإنجليزي للـ Vue، value هو النص العربي للإرسال -->
                    <option
                      v-for="(label, key) in EOSReason"
                      :key="key"
                      :value="label"
                    >
                      {{ label }}
                    </option>
                  </select>
                </div>
              </div>

              <div class="form-group">
                <label>تاريخ صرف المكافأة *</label>
                <StbDateInput
                  v-model="form.payoutDate"
                  type="date"
                  class="form-input"
                  required
                />
              </div>

              <!-- المبلغ بقانون الدولة، وكيف حُسب -->
              <div v-if="preview" class="eos-preview">
                <div class="eos-preview__amount">
                  <span>المستحق بالقانون</span>
                  <strong>{{ formatCurrency(preview.amount) }}</strong>
                </div>
                <p v-if="preview.amount > 0">
                  خدمة {{ formatNumber(preview.serviceYears, 2) }} سنة ←
                  {{ formatNumber(preview.months, 2) }} شهراً من
                  {{ preview.basis ? WAGE_BASE_LABEL[preview.basis] : "الراتب" }}
                  ({{ formatCurrency(preview.wage) }}){{
                    preview.factor < 1
                      ? ` × ${formatNumber(preview.factor * 100, 1)}%`
                      : ""
                  }}
                </p>
                <p class="is-hint">
                  الخدمة من {{ formatDate(preview.serviceFrom) }} حتى
                  {{ formatDate(preview.serviceUntil) }}
                </p>
                <p v-if="preview.totalServiceYears" class="is-note">
                  سُجّلت له نهاية خدمة حتى {{ formatDate(preview.serviceFrom) }}،
                  فهذه عن المدة التي بعدها فقط، وبشريحة خدمته الكاملة ({{
                    formatNumber(preview.totalServiceYears, 2)
                  }}
                  سنة).
                </p>
                <p v-if="preview.contractEnded" class="is-note">
                  انتهى العقد في {{ formatDate(preview.serviceUntil) }}، والخدمة
                  محسوبة حتى نهايته. إن استمر الموظف بعدها فجدّد عقده أولاً ليُحسب
                  ما بعدها.
                </p>
                <p v-if="preview.note" class="is-note">{{ preview.note }}</p>
                <p v-for="n in preview.notes" :key="n" class="is-hint">
                  {{ n }}
                </p>
              </div>
              <p v-else-if="previewError" class="eos-preview__error">
                {{ previewError }}
              </p>
              <div class="form-group">
                <label>مبلغ تحدده الإدارة (فارغ = المستحق بالقانون)</label>
                <StbNumberInput
                  v-model="form.amount"
                  min="0"
                  class="form-input"
                  :placeholder="
                    preview ? formatNumber(preview.amount, 2) : ''
                  "
                />
              </div>

              <PayoutFields
                v-model:method="form.payoutMethod"
                v-model:payment-method="form.payoutPaymentMethod"
              />

              <div v-if="form.payoutMethod === 'payroll'" class="alert-info">
                <Info :size="14" />
                <span
                  >سيتم احتساب هذه المكافأة تلقائياً في مسير رواتب شهر
                  {{ getPayoutMonthLabel() }}</span
                >
              </div>

              <div class="form-group">
                <label>ملاحظات</label>
                <textarea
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
                  <span v-if="submitting" class="spinner spinner--sm" />
                  <span v-else>{{
                    isEditing ? "حفظ التعديلات" : "تسجيل نهاية الخدمة"
                  }}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- ✅ إصلاح مشكلة عدم اختفاء مودال الحذف -->
    <ConfirmDialog
      v-model="showDeleteConfirm"
      @update:model-value="showDeleteConfirm = $event"
      title="حذف سجل نهاية الخدمة"
      message="هل أنت متأكد؟ سيتم حذف السجل ولن يظهر في المسيرات القادمة."
      confirm-text="حذف"
      @confirm="handleDelete"
    />
  </div>
</template>

<script setup lang="ts">
import SettlementDatePicker from "@/components/hr/SettlementDatePicker.vue";
import { companyToday } from "@/utils/timezone";
import type { EndOfService } from "@/types";
import { ref, reactive, computed, onMounted, watch } from "vue";
import type { EosPreview } from "@/types/labor";
import { useEOSStore, EOSReason } from "@/stores/eos";
import { useEmployeesStore } from "@/stores/employees";
import { useToast } from "@/composables/useToast";
import PayoutFields from "@/components/global/PayoutFields.vue";
import { PAYOUT_METHOD_LABEL } from "@/utils/requests";
import type { PayoutMethod, PayoutPaymentMethod } from "@/types/hr";
import {
  Plus,
  Edit,
  Trash2,
  X,
  FileCheck,
  Banknote,
  CalendarDays,
  CalendarRange,
  FileText,
  Clock,
  Users,
  Info,
} from "lucide-vue-next";
import ConfirmDialog from "@/components/global/ConfirmDialog.vue";

definePageMeta({ middleware: "auth" });

const store = useEOSStore();
const employeeStore = useEmployeesStore();
const toast = useToast();

const showModal = ref(false);
const showDeleteConfirm = ref(false);
const submitting = ref(false);
const isEditing = ref(false);
const currentId = ref<string | null>(null);

const form = reactive({
  employeeId: "",
  terminationDate: companyToday(),
  reason: EOSReason.RESIGNATION,
  payoutDate: new Date().toISOString().split("T")[0],
  notes: "",
  payoutMethod: "payroll" as PayoutMethod,
  payoutPaymentMethod: "cash" as PayoutPaymentMethod,
  /** مبلغ تحدده الإدارة بدل المستحق بالقانون */
  amount: "" as number | "",
});

// ─── المعاينة من السيرفر بقانون الدولة ───
const { law } = useLabor();
const preview = ref<EosPreview | null>(null);
const previewError = ref("");
let previewRun = 0;
let previewTimer: ReturnType<typeof setTimeout> | null = null;
const loadPreview = async () => {
  const run = ++previewRun;
  preview.value = null;
  previewError.value = "";
  if (!showModal.value || !form.employeeId || !form.terminationDate) return;
  try {
    const result = await store.preview({
      employeeId: form.employeeId,
      terminationDate: form.terminationDate,
      reason: form.reason,
      ...(isEditing.value ? { eosId: currentId.value! } : {}),
    });
    if (run === previewRun) preview.value = result;
  } catch (e) {
    if (run === previewRun) previewError.value = getErrorMessage(e);
  }
};
watch(
  () => [showModal.value, form.employeeId, form.terminationDate, form.reason],
  () => {
    if (previewTimer) clearTimeout(previewTimer);
    previewTimer = setTimeout(loadPreview, 300);
  },
);

const disbursingId = ref<string | null>(null);
const handleDisburse = async (id: string) => {
  disbursingId.value = id;
  try {
    await store.disburse(id);
    toast.success("صُرفت مكافأة نهاية الخدمة");
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر الصرف"));
  } finally {
    disbursingId.value = null;
  }
};

/** نهاية عقد الموظف المختار: خيار "نهاية العقد" في تاريخ انتهاء الخدمة */
const selectedContractEnd = computed(
  () =>
    employeeStore.employees.find((e) => e.id === form.employeeId)?.contract
      ?.endDate ?? null,
);

const employees = computed(() =>
  employeeStore.employees.filter((e) => e.status === "active"),
);

const totalAmount = computed(() =>
  store.records.reduce((sum, r) => sum + Number(r.eosAmount), 0),
);

const lastPayoutLabel = computed(() => {
  if (!store.records.length) return "—";
  const sorted = [...store.records].sort(
    (a, b) =>
      new Date(b.payoutDate).getTime() - new Date(a.payoutDate).getTime(),
  );
  return sorted[0] ? formatDate(sorted[0].payoutDate) : "—";
});

// ✅ دالة لعرض النص العربي في البطاقات بناءً على المفتاح الإنجليزي
const getReasonLabel = (key: string) => {
  return (EOSReason as Record<string, string>)[key] || key;
};

const openModal = (record?: EndOfService) => {
  if (record) {
    isEditing.value = true;
    currentId.value = record.id;
    form.employeeId = record.employeeId;
    form.terminationDate = record.terminationDate.slice(0, 10);
    // ✅ التأكد من تعيين النص العربي الصحيح عند التعديل
    form.reason = getReasonLabel(record.reason) as EOSReason;
    form.payoutDate = record.payoutDate.split("T")[0];
    form.notes = record.notes || "";
    form.payoutMethod = record.payoutMethod ?? "payroll";
    form.payoutPaymentMethod = record.payoutPaymentMethod ?? "cash";
    form.amount =
      record.calculatedAmount !== null &&
      record.calculatedAmount !== undefined &&
      Number(record.calculatedAmount) !== Number(record.eosAmount)
        ? Number(record.eosAmount)
        : "";
  } else {
    isEditing.value = false;
    currentId.value = null;
    form.payoutMethod = "payroll";
    form.payoutPaymentMethod = "cash";
    form.amount = "";
    form.employeeId = "";
    form.terminationDate = companyToday();
    form.reason = EOSReason.RESIGNATION;
    form.payoutDate = new Date().toISOString().split("T")[0];
    form.notes = "";
  }
  showModal.value = true;
};

const handleSubmit = async () => {
  submitting.value = true;
  try {
    const payload = {
      ...form,
      amount: form.amount === "" ? undefined : Number(form.amount),
    };
    if (isEditing.value) await store.update(currentId.value!, payload);
    else await store.create(payload);
    toast.success(
      isEditing.value ? "تم تحديث السجل بنجاح" : "تم تسجيل نهاية الخدمة بنجاح",
    );
    closeModal();
  } catch (e) {
    toast.error(getErrorMessage(e));
  } finally {
    submitting.value = false;
  }
};

const confirmDelete = (id: string) => {
  currentId.value = id;
  showDeleteConfirm.value = true;
};

const handleDelete = async () => {
  try {
    await store.remove(currentId.value!);
    toast.success("تم حذف السجل");
    // ✅ إغلاق المودال يدوياً بعد النجاح لضمان اختفائه
    showDeleteConfirm.value = false;
  } catch (e) {
    toast.error(getErrorMessage(e));
  }
};

const closeModal = () => (showModal.value = false);

const truncateNotes = (notes: string) =>
  notes.length > 40 ? notes.slice(0, 40) + "..." : notes;

const getPayoutMonthLabel = () => {
  const d = new Date(form.payoutDate!);
  const months = [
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
  ];
  return `${months[d.getMonth()]} ${d.getFullYear()}`;
};

onMounted(() => {
  store.fetchAll();
  employeeStore.fetchAll();
});
</script>

<style lang="scss" scoped>
/* نفس الستايل السابق تماماً */
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.eos-preview {
  padding: $space-3;
  border: 1px solid $stb-border;
  border-radius: $radius-md;
  background: $stb-surface;

  &__amount {
    @include flex(row, baseline, space-between, $space-3);
    font-size: $font-size-sm;

    strong {
      font-size: $font-size-base;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }
  }

  p {
    margin: 4px 0 0;
    color: $stb-text-secondary;
    font-size: $font-size-xs;
  }

  .is-note {
    color: $stb-warning;
  }

  .is-hint {
    color: $stb-text-muted;
  }

  &__error {
    margin: 0;
    color: $stb-danger;
    font-size: $font-size-sm;
  }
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
  grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
  gap: $space-4;
}
.eos-card {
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
  }
  &--skeleton {
    @include flex(row, center, flex-start, $space-3);
    padding: $space-5;
    pointer-events: none;
    min-height: 80px;
  }
}
.eos-icon {
  width: auto;
  height: auto;
  border-radius: $radius-lg;
  color: $stb-accent;
  @include flex(row, center, center);
  flex-shrink: 0;
}
.eos-amount {
  font-size: $font-size-lg;
  font-weight: 600;
  color: $stb-success;
  white-space: nowrap;
}
.eos-stat {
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
    &--accent {
      color: $stb-accent;
    }
  }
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
  padding: $space-4 $space-5;
}
.modal-form {
  display: flex;
  flex-direction: column;
  gap: $space-4;
  padding: $space-5;
}
</style>
