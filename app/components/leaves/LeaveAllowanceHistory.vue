<template>
  <section class="change-log">
    <header class="change-log__head">
      <span class="change-log__title">
        <CalendarHeart :size="16" /> سجل بدل الإجازة
      </span>
      <button
        v-can="'manage_leave_balance'"
        type="button"
        class="btn btn--ghost btn--sm"
        :disabled="!history"
        @click="openAdd"
      >
        <Plus :size="14" /> إضافة تغيير
      </button>
    </header>

    <div v-if="loading" class="change-log__empty">
      <span class="spinner spinner--sm" />
    </div>
    <p v-else-if="!changes.length" class="change-log__empty">
      لا يوجد سجل بعد.
    </p>
    <template v-else>
      <ol class="change-log__list">
        <li
          v-for="(change, i) in changes"
          :key="change.id"
          class="change-log__item"
          :class="`is-${change.status}`"
        >
          <div class="change-log__when">
            <strong>{{ formatDate(change.effectiveFrom) }}</strong>
            <span
              class="badge"
              :class="SALARY_CHANGE_STATUS[change.status].badge"
            >
              {{ SALARY_CHANGE_STATUS[change.status].label }}
            </span>
          </div>
          <div class="change-log__what">
            <div class="change-log__amount">
              <strong>{{ change.days }} يوم في السنة</strong>
              <span
                v-if="differenceOf(i)"
                class="change-log__diff"
                :class="differenceOf(i) > 0 ? 'is-up' : 'is-down'"
                >{{ differenceOf(i) > 0 ? "+" : "−"
                }}{{ Math.abs(differenceOf(i)) }}</span
              >
            </div>
            <small>
              {{ LEAVE_ALLOWANCE_REASON_LABEL[change.reason] }}
              <template v-if="change.createdByName">
                · {{ change.createdByName }}</template
              >
            </small>
            <small v-if="change.note" class="change-log__note">{{
              change.note
            }}</small>
          </div>
          <div v-can="'manage_leave_balance'" class="change-log__actions">
            <button
              type="button"
              class="btn btn--icon btn--ghost btn--sm"
              title="تعديل"
              @click="openEdit(change)"
            >
              <Pencil :size="14" />
            </button>
            <button
              v-if="changes.length > 1"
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
      <p v-if="history?.settledUntil" class="change-log__hint">
        ما قبل {{ formatDate(history.settledUntil) }} دُفع في تسوية كاملة، ولا
        يتغير بتعديل السجل.
      </p>
    </template>

    <Teleport to="body">
      <Transition name="fade">
        <div
          v-if="formOpen"
          class="modal-overlay"
          @click.self="formOpen = false"
        >
          <div class="modal allowance-modal">
            <div class="modal__header">
              <h3>
                <CalendarHeart :size="20" class="modal-icon" />
                {{ editing ? "تعديل بدل الإجازة" : "تغيير بدل الإجازة" }}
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
              <div class="grid-2">
                <div class="form-group">
                  <label>أيام الإجازة في السنة *</label>
                  <StbNumberInput
                    v-model.number="form.days"
                    class="form-input"
                    min="0"
                    max="365"
                    required
                  />
                </div>
                <div class="form-group">
                  <label>تسري من *</label>
                  <StbDateInput
                    v-model="form.effectiveFrom"
                    type="date"
                    class="form-input"
                  />
                </div>
                <div class="form-group">
                  <label>السبب *</label>
                  <select v-model="form.reason" class="form-select">
                    <option v-if="systemReason" :value="systemReason">
                      {{ LEAVE_ALLOWANCE_REASON_LABEL[systemReason] }}
                    </option>
                    <option
                      v-for="option in LEAVE_ALLOWANCE_REASONS"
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
              <p v-if="hint" class="allowance-hint">
                <Info :size="15" /> {{ hint }}
              </p>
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
                  :disabled="saving || !form.effectiveFrom || !validDays"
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
      title="حذف تغيير من السجل"
      :message="deleteMessage"
      confirm-text="حذف"
      :loading="saving"
      @confirm="doDelete"
    />
  </section>
</template>

<script setup lang="ts">
// أيام إجازة الموظف السنوية بتاريخ كل تغيير: كل يوم خدمة يُحسب بالأيام السارية
// فيه. يُضاف تغيير سابق لم يُسجَّل، أو قادم يُطبَّق في يومه.
import { computed, reactive, ref, watch } from "vue";
import {
  CalendarHeart,
  Info,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-vue-next";
import ConfirmDialog from "@/components/global/ConfirmDialog.vue";
import { useLeavesStore } from "@/stores/leaves";
import { useToast } from "@/composables/useToast";
import { getErrorMessage } from "@/utils/errors";
import { SALARY_CHANGE_STATUS } from "@/utils/salary-changes";
import {
  LEAVE_ALLOWANCE_REASONS,
  LEAVE_ALLOWANCE_REASON_LABEL,
} from "@/utils/leave-allowance";
import type {
  LeaveAllowanceChange,
  LeaveAllowanceHistory,
  LeaveAllowanceReason,
} from "@/types";

const props = defineProps<{ employeeId: string }>();
const emit = defineEmits<{ changed: [] }>();

const store = useLeavesStore();
const toast = useToast();

const history = ref<LeaveAllowanceHistory | null>(null);
const changes = computed(() => history.value?.changes ?? []);
const loading = ref(false);
const saving = ref(false);
const formOpen = ref(false);
const confirmOpen = ref(false);
const editing = ref<LeaveAllowanceChange | null>(null);
const deleting = ref<LeaveAllowanceChange | null>(null);

const form = reactive({
  effectiveFrom: "",
  days: 0,
  reason: "raise" as LeaveAllowanceReason,
  note: "",
});

const load = async () => {
  loading.value = true;
  try {
    history.value = await store.fetchAllowance(props.employeeId);
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر تحميل سجل بدل الإجازة"));
  } finally {
    loading.value = false;
  }
};
watch(() => props.employeeId, load, { immediate: true });
defineExpose({ reload: load });

/** الفرق عما قبله (القائمة من الأحدث) */
const differenceOf = (i: number): number => {
  const older = changes.value[i + 1];
  return older ? changes.value[i]!.days - older.days : 0;
};

const isSystem = (reason?: LeaveAllowanceReason) =>
  reason === "opening" || reason === "law";
/** سبب سجّله النظام يبقى ما لم يغيّره المستخدم */
const systemReason = computed(() =>
  isSystem(editing.value?.reason) ? editing.value!.reason : null,
);
const validDays = computed(
  () => Number.isInteger(form.days) && form.days >= 0 && form.days <= 365,
);
const hint = computed(() => {
  const day = form.effectiveFrom;
  const log = history.value;
  if (!day || !log) return "";
  if (day > log.today)
    return "مجدول: يُطبَّق في يومه، وما قبله يبقى كما هو.";
  if (log.settledUntil && day < log.settledUntil)
    return `ما قبل ${formatDate(log.settledUntil)} دُفع في تسوية كاملة: التغيير يؤثر على ما بعدها فقط.`;
  if (day < log.today)
    return "يُعاد حساب رصيد الموظف من هذا التاريخ، وما قبله يبقى كما هو.";
  return "";
});

const openAdd = () => {
  editing.value = null;
  Object.assign(form, {
    effectiveFrom: history.value!.today,
    days: changes.value.find((c) => c.status === "current")?.days ?? 0,
    reason: "raise",
    note: "",
  });
  formOpen.value = true;
};
const openEdit = (change: LeaveAllowanceChange) => {
  editing.value = change;
  Object.assign(form, {
    effectiveFrom: change.effectiveFrom,
    days: change.days,
    reason: change.reason,
    note: change.note ?? "",
  });
  formOpen.value = true;
};

const run = async (
  action: () => Promise<LeaveAllowanceHistory>,
  success: string,
  failure: string,
) => {
  saving.value = true;
  try {
    history.value = await action();
    formOpen.value = false;
    confirmOpen.value = false;
    toast.success(success);
    emit("changed");
  } catch (e) {
    toast.error(getErrorMessage(e, failure));
  } finally {
    saving.value = false;
  }
};

const save = () => {
  const { reason } = form;
  const payload = {
    effectiveFrom: form.effectiveFrom,
    days: form.days,
    note: form.note.trim(),
    // سبب النظام لا يُرسل: السيرفر يُبقيه
    ...(reason === "opening" || reason === "law" ? {} : { reason }),
  };
  return run(
    () =>
      editing.value
        ? store.updateAllowance(editing.value.id, payload)
        : store.addAllowance(props.employeeId, { reason: "other", ...payload }),
    "تم حفظ سجل بدل الإجازة",
    "تعذر حفظ التغيير",
  );
};

const deleteMessage = computed(() =>
  deleting.value
    ? `حذف ${deleting.value.days} يوم السارية من ${formatDate(deleting.value.effectiveFrom)}؟ ما قبلها يمتد مكانها، ويُعاد حساب الرصيد.`
    : "",
);
const askDelete = (change: LeaveAllowanceChange) => {
  deleting.value = change;
  confirmOpen.value = true;
};
const doDelete = () =>
  run(
    () => store.removeAllowance(deleting.value!.id),
    "تم حذف التغيير",
    "تعذر حذف التغيير",
  );
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.allowance-modal {
  max-width: 560px;
}

.modal-form {
  @include flex(column, stretch, flex-start, $space-4);
}

.modal-icon {
  color: $stb-accent;
  margin-left: $space-2;
}

.allowance-hint {
  @include flex(row, flex-start, flex-start, $space-2);
  margin: 0;
  color: $stb-text-secondary;
  font-size: $font-size-sm;

  svg {
    flex-shrink: 0;
    margin-top: 3px;
    color: $stb-accent;
  }
}
</style>
