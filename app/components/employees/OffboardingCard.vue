<template>
  <div id="offboarding" class="card detail-card offboarding-card">
    <div class="card-header">
      <LogOut :size="18" /> <span>إنهاء الخدمة</span>
      <button
        v-if="!termination && employee.status !== 'terminated'"
        v-can="'terminate_employee'"
        class="btn btn--outline btn--sm btn--danger-outline card-header__action"
        @click="openForm"
      >
        إنهاء الخدمة
      </button>
    </div>

    <div class="card-body">
      <p v-if="loading" class="text-muted">
        <span class="spinner spinner--sm" />
      </p>

      <p v-else-if="!termination" class="text-muted">
        على رأس العمل. إنهاء الخدمة يحدد آخر يوم عمل وسببه؛ بعده يتوقف حسابه
        في النظام ويُحذف من أجهزة البصمة، ويُصرف راتبه عن أيامه فقط.
      </p>

      <template v-else>
        <div class="termination-head">
          <div>
            <span class="termination-head__label">آخر يوم عمل</span>
            <strong>{{ formatDate(termination.lastWorkingDay) }}</strong>
          </div>
          <span
            class="badge"
            :class="termination.scheduled ? 'badge--pending' : 'badge--terminated'"
          >
            {{ termination.scheduled ? "مجدول" : "نُفّذ" }}
          </span>
        </div>
        <div class="grid-2">
          <div class="info-item">
            <label>السبب</label><span>{{ termination.reasonLabel ?? "—" }}</span>
          </div>
          <div class="info-item">
            <label>سجّله</label>
            <span>
              {{ termination.decidedByName ?? "—" }}
              <template v-if="termination.decidedAt">
                · {{ formatDate(termination.decidedAt) }}
              </template>
            </span>
          </div>
          <div v-if="termination.note" class="info-item full-width">
            <label>ملاحظة</label><span>{{ termination.note }}</span>
          </div>
        </div>
        <button
          v-if="termination.scheduled"
          v-can="'terminate_employee'"
          class="btn btn--ghost btn--sm"
          :disabled="busy"
          @click="cancel"
        >
          إلغاء الإنهاء المجدول
        </button>

        <!-- إخلاء الطرف: ما تم وما بقي -->
        <div class="clearance">
          <div class="clearance__title">
            إخلاء الطرف
            <span
              class="badge"
              :class="checklist?.cleared ? 'badge--active' : 'badge--pending'"
            >
              {{ checklist?.cleared ? "مكتمل" : "لم يكتمل" }}
            </span>
          </div>
          <ul>
            <li
              v-for="item in checklist?.items ?? []"
              :key="item.key"
              :class="{ 'is-done': item.done }"
            >
              <CheckCircle2 v-if="item.done" :size="16" />
              <Circle v-else :size="16" />
              <div>
                <strong>{{ item.label }}</strong>
                <small v-if="item.detail">{{ item.detail }}</small>
              </div>
            </li>
          </ul>
        </div>
      </template>
    </div>

    <!-- نافذة الإنهاء -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="formOpen" class="modal-overlay" @click.self="formOpen = false">
          <div class="modal">
            <div class="modal__header">
              <h3>إنهاء خدمة {{ employee.fullName }}</h3>
              <button
                class="btn btn--icon btn--ghost"
                aria-label="إغلاق"
                @click="formOpen = false"
              >
                <X :size="20" />
              </button>
            </div>
            <form class="modal-form" @submit.prevent="submit">
              <div class="grid-2">
                <div class="form-group">
                  <label>آخر يوم عمل *</label>
                  <StbDateInput
                    v-model="form.lastWorkingDay"
                    type="date"
                    class="form-input"
                    required
                  />
                </div>
                <div class="form-group">
                  <label>السبب *</label>
                  <select v-model="form.reason" class="form-select" required>
                    <option
                      v-for="(label, key) in TERMINATION_REASON_LABELS"
                      :key="key"
                      :value="key"
                    >
                      {{ label }}
                    </option>
                  </select>
                </div>
              </div>
              <div class="form-group">
                <label>ملاحظة (اختياري)</label>
                <textarea
                  v-model="form.note"
                  class="form-input"
                  rows="2"
                  maxlength="1000"
                />
              </div>
              <label v-if="employee.user" class="checkbox-line">
                <input v-model="form.keepAccount" type="checkbox" />
                <span>يبقى حسابه في النظام فعّالاً بعد آخر يوم</span>
              </label>
              <p class="form-hint">
                <template v-if="isFuture">
                  يبقى على رأس العمل حتى نهاية {{ formatDate(form.lastWorkingDay) }}،
                  ثم يُنفَّذ الإنهاء تلقائياً.
                </template>
                <template v-else>
                  يُنفَّذ الإنهاء الآن: يُوقف حسابه ويُحذف من أجهزة البصمة.
                </template>
              </p>
              <div class="modal__footer">
                <button
                  type="button"
                  class="btn btn--ghost"
                  @click="formOpen = false"
                >
                  رجوع
                </button>
                <button
                  type="submit"
                  class="btn btn--danger"
                  :disabled="busy || !form.lastWorkingDay"
                >
                  <span v-if="busy" class="spinner spinner--sm" />
                  <span v-else>إنهاء الخدمة</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
// إنهاء الخدمة كإجراء: آخر يوم عمل وسببه (قائمة ثابتة)، يُنفَّذ في يومه، ومعه
// قائمة إخلاء الطرف كما يحسبها السيرفر (لا أرقام هنا).
import { computed, onMounted, reactive, ref } from "vue";
import { CheckCircle2, Circle, LogOut, X } from "lucide-vue-next";
import { useEmployeesStore } from "@/stores/employees";
import { useToast } from "@/composables/useToast";
import { getErrorMessage } from "@/utils/errors";
import { companyToday } from "@/utils/timezone";
import {
  TERMINATION_REASON_LABELS,
  type Employee,
  type OffboardingChecklist,
  type TerminationReason,
} from "@/types";

const props = defineProps<{ employee: Employee }>();
const emit = defineEmits<{ changed: [] }>();

const store = useEmployeesStore();
const toast = useToast();

const loading = ref(true);
const busy = ref(false);
const checklist = ref<OffboardingChecklist | null>(null);
// المسجَّل فقط (سجل بلا آخر يوم = على رأس العمل)
const termination = computed(() =>
  checklist.value?.termination.lastWorkingDay
    ? checklist.value.termination
    : null,
);

const load = async () => {
  loading.value = true;
  try {
    checklist.value = await store.offboarding(props.employee.id);
  } catch {
    checklist.value = null;
  } finally {
    loading.value = false;
  }
};
onMounted(load);

const formOpen = ref(false);
const form = reactive({
  lastWorkingDay: "",
  reason: "resignation" as TerminationReason,
  note: "",
  keepAccount: false,
});
const isFuture = computed(
  () => !!form.lastWorkingDay && form.lastWorkingDay > companyToday(),
);
const openForm = () => {
  Object.assign(form, {
    lastWorkingDay: companyToday(),
    reason: "resignation",
    note: "",
    keepAccount: false,
  });
  formOpen.value = true;
};

const submit = async () => {
  busy.value = true;
  try {
    await store.terminate(props.employee.id, {
      lastWorkingDay: form.lastWorkingDay,
      reason: form.reason,
      note: form.note.trim() || undefined,
      keepAccount: form.keepAccount || undefined,
    });
    toast.success(
      isFuture.value ? "جُدول إنهاء الخدمة" : "أُنهيت خدمة الموظف",
    );
    formOpen.value = false;
    await load();
    emit("changed");
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذّر إنهاء الخدمة"));
  } finally {
    busy.value = false;
  }
};

const cancel = async () => {
  busy.value = true;
  try {
    await store.cancelTermination(props.employee.id);
    toast.success("أُلغي الإنهاء المجدول");
    await load();
    emit("changed");
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذّر الإلغاء"));
  } finally {
    busy.value = false;
  }
};
</script>

<style scoped lang="scss">
@use "~/assets/scss/variables" as *;

.offboarding-card {
  .card-header {
    display: flex;
    align-items: center;
    gap: $space-2;
    padding: $space-4;
    font-weight: 600;
    border-bottom: 1px solid $stb-border;
  }
  .card-body {
    padding: $space-4;
  }
  .card-header__action {
    margin-inline-start: auto;
  }
}

.termination-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: $space-3;

  &__label {
    display: block;
    font-size: $font-size-xs;
    color: $stb-text-muted;
  }
}

.clearance {
  margin-top: $space-4;
  border-top: 1px solid $stb-border;
  padding-top: $space-3;

  &__title {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-weight: 600;
    margin-bottom: $space-2;
  }

  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: $space-2;
  }

  li {
    display: flex;
    gap: $space-2;
    align-items: flex-start;
    color: $stb-text-muted;

    &.is-done {
      color: $stb-success;
    }

    strong {
      display: block;
      color: $stb-text-primary;
      font-weight: 500;
    }

    small {
      color: $stb-text-muted;
    }
  }
}

.checkbox-line {
  display: flex;
  align-items: center;
  gap: $space-2;
  margin-bottom: $space-3;
}

.form-hint {
  font-size: $font-size-sm;
  color: $stb-text-muted;
}
</style>
