<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="open" class="modal-overlay" @click.self="close">
        <div class="modal renew-modal">
          <div class="modal__header">
            <h3>
              <RefreshCw :size="20" class="modal-icon" />
              تجديد عقد {{ employeeName }}
            </h3>
            <button
              class="btn btn--icon btn--ghost"
              aria-label="إغلاق"
              @click="close"
            >
              <X :size="20" />
            </button>
          </div>

          <form class="modal-form" @submit.prevent="submit">
            <div class="renew-current">
              <div>
                <span class="renew-current__label">ينتهي العقد الحالي</span>
                <strong>{{ formatDate(currentEnd) }}</strong>
              </div>
              <span class="badge" :class="status.badge">{{ status.label }}</span>
            </div>

            <div class="form-group">
              <label>مدة التجديد</label>
              <div class="durations">
                <button
                  v-for="months in RENEWAL_DURATIONS"
                  :key="months"
                  type="button"
                  class="duration"
                  :class="{ 'is-active': !custom && duration === months }"
                  @click="pick(months)"
                >
                  {{ durationLabel(months) }}
                  <small>{{ months }} شهر</small>
                </button>
                <button
                  type="button"
                  class="duration"
                  :class="{ 'is-active': custom }"
                  @click="custom = true"
                >
                  مدة أخرى
                  <small>بالشهور</small>
                </button>
              </div>
              <StbNumberInput
                v-if="custom"
                v-model.number="duration"
                class="form-input"
                min="1"
                :max="MAX_RENEWAL_MONTHS"
                placeholder="عدد الشهور (1 – 120)"
              />
            </div>

            <div class="renew-result" :class="{ 'is-invalid': !reachesToday }">
              <CalendarCheck :size="18" />
              <span v-if="!validDuration">اختر مدة من شهر إلى 120 شهراً</span>
              <span v-else-if="!reachesToday">
                التجديد {{ duration }} شهراً ينتهي في
                {{ formatDate(newEnd) }} — قبل اليوم. اختر مدة أطول.
              </span>
              <span v-else>
                يمتد العقد من {{ formatDate(currentEnd) }} حتى
                <strong>{{ formatDate(newEnd) }}</strong>
              </span>
            </div>

            <!-- راتب جديد مع التجديد: يسري من أول يوم في المدة الجديدة -->
            <div v-if="can(P.SALARY_MANAGE)" class="renew-salary">
              <label class="renew-salary__toggle">
                <input v-model="withSalary" type="checkbox" />
                <span>راتب جديد مع التجديد</span>
              </label>
              <template v-if="withSalary">
                <p v-if="salaryLoading" class="text-muted">
                  <span class="spinner spinner--sm" />
                </p>
                <p v-else-if="!currentSalary" class="renew-salary__note">
                  لا يوجد راتب مسجّل لهذا الموظف بعد.
                </p>
                <template v-else>
                  <div class="grid-2">
                    <div class="form-group">
                      <label>الأجر الأساسي *</label>
                      <StbNumberInput
                        v-model.number="salary.basicSalary"
                        class="form-input"
                        min="0"
                        required
                      />
                    </div>
                    <div class="form-group">
                      <label>بدل السكن</label>
                      <StbNumberInput
                        v-model.number="salary.housingAllowance"
                        class="form-input"
                        min="0"
                      />
                    </div>
                    <div class="form-group">
                      <label>بدل النقل</label>
                      <StbNumberInput
                        v-model.number="salary.transportAllowance"
                        class="form-input"
                        min="0"
                      />
                    </div>
                    <div class="form-group">
                      <label>بدلات أخرى</label>
                      <StbNumberInput
                        v-model.number="salary.otherAllowances"
                        class="form-input"
                        min="0"
                      />
                    </div>
                  </div>
                  <div class="renew-salary__result">
                    <span>
                      يسري من {{ formatDate(salaryFrom) }}
                      <span
                        v-if="salaryFrom > companyToday()"
                        class="badge badge--pending"
                        >مجدول</span
                      >
                    </span>
                    <strong>{{ formatCurrency(salaryTotal) }}</strong>
                  </div>
                </template>
              </template>
            </div>

            <!-- بدل إجازة جديد: من أول يوم في المدة الجديدة، وما قبله كما هو -->
            <div class="renew-salary">
              <label class="renew-salary__toggle">
                <input v-model="withLeaveDays" type="checkbox" />
                <span>تغيير أيام الإجازة السنوية</span>
              </label>
              <template v-if="withLeaveDays">
                <div class="form-group">
                  <label>أيام الإجازة في السنة *</label>
                  <StbNumberInput
                    v-model.number="leaveDays"
                    class="form-input"
                    min="0"
                    max="365"
                    required
                  />
                </div>
                <div class="renew-salary__result">
                  <span>
                    تسري من {{ formatDate(salaryFrom) }}
                    <span
                      v-if="salaryFrom > companyToday()"
                      class="badge badge--pending"
                      >مجدول</span
                    >
                  </span>
                  <span class="text-muted"
                    >حالياً {{ contract?.annualLeaveDays }} يوم</span
                  >
                </div>
              </template>
            </div>

            <div class="form-group">
              <label>ملاحظة (اختياري)</label>
              <input
                v-model="notes"
                type="text"
                class="form-input"
                maxlength="500"
                placeholder="سبب التجديد، تعديل متفق عليه…"
              />
            </div>

            <div v-if="history.length" class="renew-history">
              <span class="renew-history__title">تجديدات سابقة</span>
              <ul>
                <li v-for="renewal in history" :key="renewal.id">
                  <span>
                    {{ formatDate(renewal.previousEndDate) }} ←
                    {{ formatDate(renewal.newEndDate) }}
                  </span>
                  <span class="text-muted">
                    {{ durationLabel(renewal.durationMonths) }}
                    <template v-if="renewal.renewedByName">
                      · {{ renewal.renewedByName }}
                    </template>
                    · {{ formatDate(renewal.createdAt) }}
                  </span>
                </li>
              </ul>
            </div>

            <div class="modal__footer">
              <button type="button" class="btn btn--ghost" @click="close">
                إلغاء
              </button>
              <button
                type="submit"
                class="btn btn--primary"
                :disabled="
                  saving ||
                  !validDuration ||
                  !reachesToday ||
                  !salaryReady ||
                  !leaveDaysReady
                "
              >
                <span v-if="saving" class="spinner spinner--sm" />
                <span v-else>تجديد العقد</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
// تجديد عقد: يمتد من تاريخ انتهائه الحالي بالمدة المختارة (بلا فجوة)، ويُسجَّل
// في سجل تجديداته على السيرفر. المدة المقترحة مدة العقد كما أُدخلت.
import { computed, reactive, ref, watch } from "vue";
import { CalendarCheck, RefreshCw, X } from "lucide-vue-next";
import { useContractsStore } from "@/stores/contracts";
import { useSalariesStore } from "@/stores/salaries";
import { useAccess } from "@/composables/useAccess";
import { useToast } from "@/composables/useToast";
import { getErrorMessage } from "@/utils/errors";
import { companyToday } from "@/utils/timezone";
import {
  MAX_RENEWAL_MONTHS,
  RENEWAL_DURATIONS,
  addMonthsToDay,
  contractStatus,
  dayOf,
  durationLabel,
  nextDay,
  suggestedRenewalMonths,
} from "@/utils/contracts";
import type { Contract, ContractRenewal } from "@/types";

const props = defineProps<{
  /** العقد المراد تجديده؛ null يغلق النافذة */
  contract: Contract | null;
  employeeName?: string;
}>();
const emit = defineEmits<{
  close: [];
  renewed: [contract: Contract];
}>();

const store = useContractsStore();
const salaries = useSalariesStore();
const toast = useToast();
const { can, P } = useAccess();

const open = computed(() => !!props.contract);
const duration = ref(12);
const custom = ref(false);
const notes = ref("");
const saving = ref(false);
const history = ref<ContractRenewal[]>([]);

const currentEnd = computed(() => dayOf(props.contract?.endDate) ?? "");
const status = computed(() => contractStatus(props.contract?.endDate));
const validDuration = computed(
  () =>
    Number.isInteger(duration.value) &&
    duration.value >= 1 &&
    duration.value <= MAX_RENEWAL_MONTHS,
);
const newEnd = computed(() =>
  currentEnd.value && validDuration.value
    ? addMonthsToDay(currentEnd.value, duration.value)
    : "",
);
// نفس قاعدة السيرفر: التجديد يصل لما بعد اليوم
const reachesToday = computed(
  () => !validDuration.value || newEnd.value > companyToday(),
);

// ─── راتب جديد مع التجديد (يُسجَّل في سجل الراتب بسبب «تجديد العقد») ──────
const withSalary = ref(false);
const salaryLoading = ref(false);
const salary = reactive({
  basicSalary: 0,
  housingAllowance: 0,
  transportAllowance: 0,
  otherAllowances: 0,
});
const currentSalary = computed(() =>
  salaries.salaries.find((s) => s.employeeId === props.contract?.employeeId),
);
const salaryFrom = computed(() =>
  currentEnd.value ? nextDay(currentEnd.value) : "",
);
const salaryTotal = computed(
  () =>
    (Number(salary.basicSalary) || 0) +
    (Number(salary.housingAllowance) || 0) +
    (Number(salary.transportAllowance) || 0) +
    (Number(salary.otherAllowances) || 0),
);
const salaryReady = computed(
  () => !withSalary.value || (!!currentSalary.value && salary.basicSalary > 0),
);
const fillSalary = () => {
  const current = currentSalary.value;
  Object.assign(salary, {
    basicSalary: Number(current?.basicSalary ?? 0),
    housingAllowance: Number(current?.housingAllowance ?? 0),
    transportAllowance: Number(current?.transportAllowance ?? 0),
    otherAllowances: Number(current?.otherAllowances ?? 0),
  });
};
// الرواتب تُجلب عند الحاجة فقط، ويبدأ النموذج بالراتب الحالي
watch(withSalary, async (on) => {
  if (!on) return;
  if (!currentSalary.value) {
    salaryLoading.value = true;
    try {
      await salaries.fetchAll();
    } catch {
      // بلا صلاحية عرض أو اتصال: تظهر رسالة «لا يوجد راتب»
    } finally {
      salaryLoading.value = false;
    }
  }
  fillSalary();
});

// ─── أيام إجازة جديدة مع التجديد (تُسجَّل في سجل بدل الإجازة) ──────────────
const withLeaveDays = ref(false);
const leaveDays = ref(0);
const leaveDaysReady = computed(
  () =>
    !withLeaveDays.value ||
    (Number.isInteger(leaveDays.value) &&
      leaveDays.value >= 0 &&
      leaveDays.value <= 365),
);

const pick = (months: number) => {
  custom.value = false;
  duration.value = months;
};

watch(
  () => props.contract,
  async (contract) => {
    if (!contract) return;
    const suggested = suggestedRenewalMonths(contract);
    duration.value = suggested;
    custom.value = !(RENEWAL_DURATIONS as readonly number[]).includes(
      suggested,
    );
    notes.value = "";
    withSalary.value = false;
    withLeaveDays.value = false;
    leaveDays.value = contract.annualLeaveDays;
    history.value = contract.renewals ?? [];
    // السجل وأحدث تاريخ انتهاء من السيرفر (القائمة لا تحمل التجديدات)
    try {
      const fresh = await store.fetchOne(contract.id);
      if (props.contract?.id === contract.id) {
        history.value = fresh.renewals ?? [];
      }
    } catch {
      // بلا اتصال: يكفي ما في القائمة
    }
  },
  { immediate: true },
);

const close = () => {
  if (!saving.value) emit("close");
};

const submit = async () => {
  if (!props.contract || !validDuration.value || !reachesToday.value) return;
  saving.value = true;
  try {
    const renewed = await store.renew(props.contract.id, {
      durationMonths: duration.value,
      notes: notes.value.trim() || undefined,
      annualLeaveDays: withLeaveDays.value ? leaveDays.value : undefined,
      salary:
        withSalary.value && currentSalary.value
          ? {
              basicSalary: Number(salary.basicSalary) || 0,
              housingAllowance: Number(salary.housingAllowance) || 0,
              transportAllowance: Number(salary.transportAllowance) || 0,
              otherAllowances: Number(salary.otherAllowances) || 0,
            }
          : undefined,
    });
    // الراتب الحالي قد يتغيّر (تجديد بعد انتهاء العقد)
    if (withSalary.value) salaries.fetchAll().catch(() => undefined);
    toast.success(`تم تجديد العقد حتى ${formatDate(renewed.endDate)}`);
    emit("renewed", renewed);
    emit("close");
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر تجديد العقد"));
  } finally {
    saving.value = false;
  }
};
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;

.renew-modal {
  max-width: 540px;
}
.modal-form {
  display: flex;
  flex-direction: column;
  gap: $space-4;
}
.modal-icon {
  color: $stb-accent;
  margin-left: $space-2;
}
.renew-salary {
  display: flex;
  flex-direction: column;
  gap: $space-3;
  padding: $space-3 $space-4;
  border: 1px solid $stb-border;
  border-radius: $radius-md;

  &__toggle {
    display: flex;
    align-items: center;
    gap: $space-2;
    font-weight: 600;
    cursor: pointer;
  }
  &__note {
    margin: 0;
    font-size: $font-size-sm;
    color: $stb-text-muted;
  }
  &__result {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: $space-3;
    font-size: $font-size-sm;

    strong {
      font-variant-numeric: tabular-nums;
    }
  }
}
.renew-current {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: $space-3;
  padding: $space-3 $space-4;
  border: 1px solid $stb-border;
  border-radius: $radius-md;
  background: $stb-surface-2;

  > div {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  &__label {
    font-size: $font-size-xs;
    color: $stb-text-muted;
  }
}
.durations {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: $space-2;
  margin-bottom: $space-2;

  @media (max-width: 520px) {
    grid-template-columns: repeat(2, 1fr);
  }
}
.duration {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: $space-2 $space-3;
  border: 1px solid $stb-border;
  border-radius: $radius-md;
  background: transparent;
  color: $stb-text-primary;
  font-weight: 600;
  cursor: pointer;

  small {
    font-weight: 400;
    font-size: $font-size-xs;
    color: $stb-text-muted;
  }
  &.is-active {
    border-color: $stb-accent;
    background: rgba($stb-accent, 0.08);
    color: $stb-accent;
  }
}
.renew-result {
  display: flex;
  align-items: center;
  gap: $space-2;
  padding: $space-3 $space-4;
  border-radius: $radius-md;
  background: rgba($stb-success, 0.08);
  color: $stb-text-primary;

  svg {
    color: $stb-success;
    flex-shrink: 0;
  }
  &.is-invalid {
    background: rgba($stb-warning, 0.1);
    svg {
      color: $stb-warning;
    }
  }
}
.renew-history {
  border-top: 1px solid $stb-border;
  padding-top: $space-3;

  &__title {
    font-size: $font-size-xs;
    color: $stb-text-muted;
  }
  ul {
    list-style: none;
    margin: $space-2 0 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: $space-2;
  }
  li {
    display: flex;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: $space-2;
    font-size: $font-size-sm;
  }
}
</style>
