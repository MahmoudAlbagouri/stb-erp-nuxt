<!--
  المسجلون في دورة: إضافة موظفين (يُبلَّغون)، ونتيجة كل موظف والساعات التي
  حضرها فعلاً، وحذف التسجيل الخطأ قبل نتيجته.
-->
<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="open && course" class="modal-overlay" @click.self="close">
        <div class="modal modal-enrollments">
          <div class="modal__header">
            <h3>{{ course.title }}</h3>
            <button class="btn btn--icon btn--ghost" aria-label="إغلاق" @click="close">
              <X :size="20" />
            </button>
          </div>

          <div class="subject">
            <small class="text-muted">
              {{ COURSE_MODE_LABELS[course.mode] }}
              · {{ dayText(course.startsOn) }}<template v-if="course.endsOn !== course.startsOn"> — {{ dayText(course.endsOn) }}</template>
              <template v-if="course.hours !== null"> · {{ course.hours }} ساعة</template>
            </small>
            <span :class="['badge', talentBadge(course.status)]">
              {{ COURSE_STATUS_LABELS[course.status] }}
            </span>
          </div>

          <div v-if="canManage && course.status === 'planned'" class="add">
            <select v-model="picked" class="form-select" multiple size="5">
              <option v-for="e in candidates" :key="e.id" :value="e.id">
                {{ e.fullName }} — {{ e.employeeCode }}
              </option>
            </select>
            <button class="btn btn--primary btn--sm" :disabled="!picked.length || busy" @click="enroll">
              <UserPlus :size="15" /> تسجيل {{ picked.length || "" }}
            </button>
          </div>

          <div v-if="loading" class="empty-state"><div class="spinner" /></div>
          <div v-else-if="!rows.length" class="empty-state">
            <p>لا مسجلين بعد</p>
          </div>
          <div v-else class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>الموظف</th>
                  <th>النتيجة</th>
                  <th>ساعات الحضور</th>
                  <th v-if="canManage" />
                </tr>
              </thead>
              <tbody>
                <tr v-for="r in rows" :key="r.id">
                  <td>
                    <b>{{ r.employee?.fullName }}</b>
                    <small class="text-muted">{{ r.employee?.employeeCode }}</small>
                  </td>
                  <td>
                    <select
                      v-if="canManage && course.status !== 'cancelled'"
                      :value="r.outcome"
                      class="form-select"
                      @change="record(r, { outcome: ($event.target as HTMLSelectElement).value as EnrollmentOutcome })"
                    >
                      <option v-for="(label, key) in ENROLLMENT_OUTCOME_LABELS" :key="key" :value="key">
                        {{ label }}
                      </option>
                    </select>
                    <span v-else :class="['badge', talentBadge(r.outcome)]">
                      {{ ENROLLMENT_OUTCOME_LABELS[r.outcome] }}
                    </span>
                  </td>
                  <td>
                    <StbNumberInput
                      v-if="canManage && course.status !== 'cancelled'"
                      :model-value="r.attendedHours"
                      class="form-input hours"
                      step="0.1"
                      @change="saveHours(r, $event)"
                    />
                    <span v-else>{{ r.attendedHours ?? "—" }}</span>
                  </td>
                  <td v-if="canManage" class="actions-cell">
                    <button
                      v-if="r.outcome === 'enrolled' && course.status !== 'cancelled'"
                      class="btn btn--icon btn--ghost"
                      aria-label="حذف التسجيل"
                      :disabled="busy"
                      @click="unenroll(r)"
                    >
                      <Trash2 :size="15" />
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="modal__footer">
            <button class="btn btn--ghost" @click="close">إغلاق</button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { Trash2, UserPlus, X } from "lucide-vue-next";
import { useTalentStore } from "@/stores/talent";
import { useEmployeesStore } from "@/stores/employees";
import { useToast } from "@/composables/useToast";
import { getErrorMessage } from "@/utils/errors";
import type {
  EnrollmentOutcome,
  EnrollmentResultPayload,
  TrainingCourse,
  TrainingEnrollment,
} from "@/types/talent";

const props = defineProps<{
  modelValue: boolean;
  course: TrainingCourse | null;
  canManage: boolean;
}>();
const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  changed: [];
}>();

const store = useTalentStore();
const employees = useEmployeesStore();
const toast = useToast();
const open = computed(() => props.modelValue);
const rows = ref<TrainingEnrollment[]>([]);
const loading = ref(false);
const busy = ref(false);
const picked = ref<string[]>([]);

/** من لم يُسجَّل بعد من الموظفين النشطين */
const candidates = computed(() => {
  const taken = new Set(rows.value.map((r) => r.employeeId));
  return employees.employees.filter((e) => e.status !== "terminated" && !taken.has(e.id));
});

const load = async () => {
  if (!props.course) return;
  loading.value = true;
  try {
    rows.value = await store.enrollments(props.course.id);
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذّر تحميل المسجلين"));
  } finally {
    loading.value = false;
  }
};

watch(open, (value) => {
  if (!value) return;
  picked.value = [];
  load();
  if (props.canManage && !employees.employees.length) {
    employees.fetchAll().catch(() => undefined);
  }
});

const enroll = async () => {
  if (!props.course) return;
  busy.value = true;
  try {
    rows.value = await store.enroll(props.course.id, picked.value);
    picked.value = [];
    toast.success("سُجّلوا وأُبلغوا بالدورة");
    emit("changed");
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذّر التسجيل"));
  } finally {
    busy.value = false;
  }
};

const record = async (row: TrainingEnrollment, payload: EnrollmentResultPayload) => {
  try {
    const saved = await store.recordEnrollment(row.id, payload);
    rows.value = rows.value.map((r) => (r.id === row.id ? { ...r, ...saved, employee: r.employee } : r));
    emit("changed");
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذّر حفظ النتيجة"));
    await load();
  }
};

/** الحقل يحفظ عند مغادرته (change الأصلي من الحقل الداخلي) */
const saveHours = (row: TrainingEnrollment, event: Event) => {
  const text = (event.target as HTMLInputElement).value.trim();
  const hours = text === "" ? null : Number(text);
  if (hours === row.attendedHours || (hours !== null && Number.isNaN(hours))) return;
  record(row, { outcome: row.outcome, attendedHours: hours });
};

const unenroll = async (row: TrainingEnrollment) => {
  busy.value = true;
  try {
    await store.unenroll(row.id);
    rows.value = rows.value.filter((r) => r.id !== row.id);
    emit("changed");
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذّر حذف التسجيل"));
  } finally {
    busy.value = false;
  }
};

const close = () => emit("update:modelValue", false);
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.modal-enrollments {
  max-width: 720px;
}
.subject {
  @include flex(row, space-between, center, $space-2);
  margin-bottom: $space-3;
}
.add {
  display: flex;
  gap: $space-2;
  align-items: flex-end;
  margin-bottom: $space-4;
  .form-select {
    flex: 1;
  }
}
.hours {
  max-width: 100px;
}
.data-table td small {
  display: block;
  font-size: $font-size-xs;
}
.actions-cell {
  text-align: end;
}
.empty-state {
  @include flex(column, center, center, $space-2);
  padding: $space-6;
  color: $stb-text-muted;
}
</style>
