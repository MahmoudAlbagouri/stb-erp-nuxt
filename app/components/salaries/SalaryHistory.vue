<template>
  <section class="salary-history">
    <header class="salary-history__head">
      <span class="salary-history__title">
        <TrendingUp :size="16" /> سجل الراتب
      </span>
      <button
        v-can="'manage_salary'"
        type="button"
        class="btn btn--ghost btn--sm"
        @click="openAdd"
      >
        <Plus :size="14" /> إضافة فترة
      </button>
    </header>

    <div v-if="loading" class="salary-history__empty">
      <span class="spinner spinner--sm" />
    </div>
    <p v-else-if="!changes.length" class="salary-history__empty">
      لا يوجد سجل بعد.
    </p>
    <ol v-else class="timeline">
      <li
        v-for="(change, i) in changes"
        :key="change.id"
        class="timeline__item"
        :class="`is-${change.status}`"
      >
        <div class="timeline__when">
          <strong>{{ formatDate(change.effectiveFrom) }}</strong>
          <span class="badge" :class="SALARY_CHANGE_STATUS[change.status].badge">
            {{ SALARY_CHANGE_STATUS[change.status].label }}
          </span>
        </div>
        <div class="timeline__what">
          <div class="timeline__amount">
            <strong>{{ formatCurrency(change.totalSalary) }}</strong>
            <span
              v-if="differenceOf(i)"
              class="timeline__diff"
              :class="differenceOf(i)! > 0 ? 'is-up' : 'is-down'"
              >{{ differenceOf(i)! > 0 ? "+" : "−"
              }}{{ formatCurrency(Math.abs(differenceOf(i)!)) }}</span
            >
          </div>
          <small>
            {{ SALARY_CHANGE_REASON_LABEL[change.reason] }}
            <template v-if="change.createdByName">
              · {{ change.createdByName }}</template
            >
          </small>
          <small v-if="change.note" class="timeline__note">{{
            change.note
          }}</small>
        </div>
        <div v-can="'manage_salary'" class="timeline__actions">
          <button
            type="button"
            class="btn btn--icon btn--ghost btn--sm"
            title="تعديل"
            @click="openEdit(change)"
          >
            <Pencil :size="14" />
          </button>
          <button
            type="button"
            class="btn btn--icon btn--ghost btn--sm"
            title="حذف"
            @click="askDelete(change)"
          >
            <Trash2 :size="14" />
          </button>
        </div>
      </li>
    </ol>

    <Teleport to="body">
      <Transition name="fade">
        <div v-if="formOpen" class="modal-overlay" @click.self="formOpen = false">
          <div class="modal change-modal">
            <div class="modal__header">
              <h3>
                <TrendingUp :size="20" class="modal-icon" />
                {{ editing ? "تعديل فترة في السجل" : "إضافة فترة للسجل" }}
              </h3>
              <button
                class="btn btn--icon btn--ghost"
                aria-label="إغلاق"
                @click="formOpen = false"
              >
                <X :size="20" />
              </button>
            </div>
            <form class="modal-form" @submit.prevent="save">
              <div class="form-group">
                <label>يسري من *</label>
                <StbDateInput
                  v-model="form.effectiveFrom"
                  type="date"
                  class="form-input"
                />
                <small v-if="dateHint" class="text-muted">{{ dateHint }}</small>
              </div>
              <div class="grid-2">
                <div class="form-group">
                  <label>الأجر الأساسي *</label>
                  <StbNumberInput
                    v-model.number="form.basicSalary"
                    class="form-input"
                    min="0"
                    required
                  />
                </div>
                <div class="form-group">
                  <label>بدل السكن</label>
                  <StbNumberInput
                    v-model.number="form.housingAllowance"
                    class="form-input"
                    min="0"
                  />
                </div>
                <div class="form-group">
                  <label>بدل النقل</label>
                  <StbNumberInput
                    v-model.number="form.transportAllowance"
                    class="form-input"
                    min="0"
                  />
                </div>
                <div class="form-group">
                  <label>بدلات أخرى</label>
                  <StbNumberInput
                    v-model.number="form.otherAllowances"
                    class="form-input"
                    min="0"
                  />
                </div>
              </div>
              <div class="grid-2">
                <div class="form-group">
                  <label>السبب *</label>
                  <select v-model="form.reason" class="form-select">
                    <option v-if="editing?.reason === 'opening'" value="opening">
                      {{ SALARY_CHANGE_REASON_LABEL.opening }}
                    </option>
                    <option
                      v-for="option in SALARY_CHANGE_REASONS"
                      :key="option.value"
                      :value="option.value"
                    >
                      {{ option.label }}
                    </option>
                  </select>
                </div>
                <div class="form-group">
                  <label>ملاحظة</label>
                  <input
                    v-model="form.note"
                    type="text"
                    class="form-input"
                    maxlength="500"
                  />
                </div>
              </div>
              <div class="change-total">
                <span>الإجمالي الشهري</span>
                <strong>{{ formatCurrency(total) }}</strong>
              </div>
              <div class="modal__footer">
                <button
                  type="button"
                  class="btn btn--ghost"
                  @click="formOpen = false"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  class="btn btn--primary"
                  :disabled="saving || !form.effectiveFrom"
                >
                  <span v-if="saving" class="spinner spinner--sm" />
                  <span v-else>حفظ</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <ConfirmDialog
      v-model="confirmOpen"
      title="حذف فترة من السجل"
      :message="deleteMessage"
      confirm-text="حذف"
      :loading="saving"
      @confirm="doDelete"
    />
  </section>
</template>

<script setup lang="ts">
// سجل راتب الموظف: كل فترة بتاريخ سريانها وسببها ومن سجّلها. الإضافة لراتب
// سابق (قبل النظام) أو تغيير قادم يُجدول؛ بدل الإجازة يُسعَّر من هذه الفترات.
import { computed, reactive, ref, watch } from "vue";
import { Pencil, Plus, Trash2, TrendingUp, X } from "lucide-vue-next";
import { useSalariesStore } from "@/stores/salaries";
import { useToast } from "@/composables/useToast";
import { getErrorMessage } from "@/utils/errors";
import { companyToday } from "@/utils/timezone";
import {
  SALARY_CHANGE_REASONS,
  SALARY_CHANGE_REASON_LABEL,
  SALARY_CHANGE_STATUS,
} from "@/utils/salary-changes";
import type {
  SalaryChange,
  SalaryChangePayload,
  SalaryChangeReason,
} from "@/types";

const props = defineProps<{ salaryId: string }>();
const emit = defineEmits<{ changed: [] }>();

const store = useSalariesStore();
const toast = useToast();

const changes = ref<SalaryChange[]>([]);
const loading = ref(false);
const saving = ref(false);
const formOpen = ref(false);
const confirmOpen = ref(false);
const editing = ref<SalaryChange | null>(null);
const deleting = ref<SalaryChange | null>(null);

type ChangeForm = Omit<SalaryChangePayload, "reason" | "note"> & {
  reason: SalaryChangeReason;
  note: string;
};
const emptyForm = (): ChangeForm => ({
  effectiveFrom: companyToday(),
  basicSalary: 0,
  housingAllowance: 0,
  transportAllowance: 0,
  otherAllowances: 0,
  reason: "raise",
  note: "",
});
const form = reactive(emptyForm());

const load = async () => {
  loading.value = true;
  try {
    changes.value = (await store.fetchHistory(props.salaryId)).changes;
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر تحميل سجل الراتب"));
  } finally {
    loading.value = false;
  }
};
watch(() => props.salaryId, load, { immediate: true });

/** الفرق عن الفترة التي قبلها (القائمة من الأحدث) */
const differenceOf = (i: number): number | null => {
  const change = changes.value[i];
  const older = changes.value[i + 1];
  if (!change || !older) return null;
  const diff =
    Math.round(
      (Number(change.totalSalary) - Number(older.totalSalary)) * 1000,
    ) / 1000;
  return diff || null;
};

const total = computed(
  () =>
    (Number(form.basicSalary) || 0) +
    (Number(form.housingAllowance) || 0) +
    (Number(form.transportAllowance) || 0) +
    (Number(form.otherAllowances) || 0),
);

const current = computed(() =>
  changes.value.find((change) => change.status === "current"),
);
const dateHint = computed(() => {
  const day = form.effectiveFrom;
  if (!day) return "";
  if (day > companyToday()) return "مجدول: يُطبَّق على الراتب في يومه.";
  if (current.value && day < current.value.effectiveFrom && !editing.value)
    return "فترة سابقة: لا تغيّر الراتب الحالي.";
  return "";
});

const openAdd = () => {
  editing.value = null;
  const base = current.value;
  Object.assign(form, emptyForm(), {
    basicSalary: Number(base?.basicSalary ?? 0),
    housingAllowance: Number(base?.housingAllowance ?? 0),
    transportAllowance: Number(base?.transportAllowance ?? 0),
    otherAllowances: Number(base?.otherAllowances ?? 0),
  });
  formOpen.value = true;
};

const openEdit = (change: SalaryChange) => {
  editing.value = change;
  Object.assign(form, {
    effectiveFrom: change.effectiveFrom,
    basicSalary: Number(change.basicSalary),
    housingAllowance: Number(change.housingAllowance),
    transportAllowance: Number(change.transportAllowance),
    otherAllowances: Number(change.otherAllowances),
    reason: change.reason,
    note: change.note ?? "",
  });
  formOpen.value = true;
};

const save = async () => {
  saving.value = true;
  // سبب «بدء السجل» لا يُرسل: السيرفر يُبقيه كما هو
  const reason = form.reason === "opening" ? undefined : form.reason;
  const payload = {
    effectiveFrom: form.effectiveFrom,
    basicSalary: Number(form.basicSalary) || 0,
    housingAllowance: Number(form.housingAllowance) || 0,
    transportAllowance: Number(form.transportAllowance) || 0,
    otherAllowances: Number(form.otherAllowances) || 0,
    // النص الفارغ يمسح الملاحظة عند التعديل
    note: form.note.trim(),
  };
  try {
    const history = editing.value
      ? await store.updateChange(editing.value.id, { ...payload, reason })
      : await store.addChange(props.salaryId, {
          ...payload,
          reason: reason ?? "other",
        });
    changes.value = history.changes;
    formOpen.value = false;
    toast.success("تم حفظ سجل الراتب");
    emit("changed");
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر حفظ الفترة"));
  } finally {
    saving.value = false;
  }
};

const deleteMessage = computed(() =>
  deleting.value
    ? `حذف راتب ${formatCurrency(deleting.value.totalSalary)} الساري من ${formatDate(deleting.value.effectiveFrom)}؟` +
      (deleting.value.status === "current"
        ? " يعود الراتب الحالي لما قبله."
        : "")
    : "",
);
const askDelete = (change: SalaryChange) => {
  deleting.value = change;
  confirmOpen.value = true;
};
const doDelete = async () => {
  if (!deleting.value) return;
  saving.value = true;
  try {
    changes.value = (await store.removeChange(deleting.value.id)).changes;
    confirmOpen.value = false;
    toast.success("تم حذف الفترة");
    emit("changed");
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر حذف الفترة"));
  } finally {
    saving.value = false;
  }
};
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.salary-history {
  &__head {
    @include flex(row, center, space-between, $space-3);
    margin-bottom: $space-3;
  }

  &__title {
    @include flex(row, center, flex-start, $space-2);
    color: $stb-text-primary;
    font-weight: 600;
  }

  &__empty {
    margin: 0;
    padding: $space-4 0;
    color: $stb-text-muted;
    font-size: $font-size-sm;
    text-align: center;
  }
}

.timeline {
  margin: 0;
  padding: 0;
  list-style: none;

  &__item {
    display: grid;
    grid-template-columns: minmax(120px, 160px) minmax(0, 1fr) auto;
    gap: $space-3;
    align-items: start;
    padding: $space-3 0;
    border-bottom: 1px solid $stb-border;

    &:last-child {
      border-bottom: none;
    }

    &.is-past {
      opacity: 0.85;
    }

    @include respond-to("sm") {
      grid-template-columns: minmax(0, 1fr) auto;

      .timeline__what {
        grid-column: 1 / -1;
        grid-row: 2;
      }
    }
  }

  &__when {
    @include flex(column, flex-start, flex-start, $space-1);
    font-size: $font-size-sm;
    font-variant-numeric: tabular-nums;
  }

  &__what {
    @include flex(column, flex-start, flex-start, 2px);
    min-width: 0;

    small {
      color: $stb-text-muted;
      font-size: $font-size-xs;
    }
  }

  &__amount {
    @include flex(row, baseline, flex-start, $space-2);
    font-variant-numeric: tabular-nums;

    strong {
      color: $stb-text-primary;
    }
  }

  &__diff {
    font-size: $font-size-xs;
    font-weight: 600;

    &.is-up {
      color: $stb-success;
    }

    &.is-down {
      color: $stb-danger;
    }
  }

  &__note {
    overflow-wrap: anywhere;
  }

  &__actions {
    @include flex(row, center, flex-end, $space-1);
  }
}

.change-modal {
  max-width: 560px;
}

.modal-form {
  @include flex(column, stretch, flex-start, $space-4);
}

.modal-icon {
  color: $stb-accent;
  margin-left: $space-2;
}

.change-total {
  @include flex(row, baseline, space-between, $space-3);
  padding: $space-3 $space-4;
  border: 1px solid $stb-border;
  border-radius: $radius-md;
  background: $stb-surface-2;
  font-size: $font-size-sm;

  strong {
    font-variant-numeric: tabular-nums;
  }
}
</style>
