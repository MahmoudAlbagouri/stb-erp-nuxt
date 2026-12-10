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
                :disabled="saving || !validDuration || !reachesToday"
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
import { computed, ref, watch } from "vue";
import { CalendarCheck, RefreshCw, X } from "lucide-vue-next";
import { useContractsStore } from "@/stores/contracts";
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
const toast = useToast();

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
    });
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
