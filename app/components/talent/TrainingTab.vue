<!--
  التدريب (صفحة المواهب): الدورات بموعدها وعدد المسجلين ومن أتمّ، والتسجيل
  والنتائج، وإتمام الدورة أو إلغاؤها بسبب من قائمة ثابتة.
-->
<template>
  <div class="training">
    <div class="toolbar">
      <select v-model="status" class="form-select">
        <option value="">كل الدورات</option>
        <option v-for="(label, key) in COURSE_STATUS_LABELS" :key="key" :value="key">
          {{ label }}
        </option>
      </select>
      <HrViewSwitch v-model="view" />
      <button v-if="canManage" class="btn btn--primary" @click="openCourse(null)">
        <Plus :size="18" /><span>دورة تدريبية</span>
      </button>
    </div>

    <div v-if="store.loading && !store.courses.length" class="empty-state">
      <div class="spinner spinner--lg" />
    </div>
    <div v-else-if="!shown.length" class="card empty-state">
      <GraduationCap :size="36" />
      <p>لا دورات {{ status ? "بهذه الحالة" : "بعد" }}</p>
    </div>
    <div v-else class="card table-card" :class="{ 'is-cards': view === 'cards' }">
      <div class="table-responsive">
        <table class="data-table">
          <thead>
            <tr>
              <th>الدورة</th>
              <th>الموعد</th>
              <th>المسجلون</th>
              <th>التكلفة</th>
              <th>الحالة</th>
              <th />
            </tr>
          </thead>
          <tbody>
            <tr v-for="c in shown" :key="c.id">
              <td>
                <b>{{ c.title }}</b>
                <small class="text-muted">
                  {{ COURSE_MODE_LABELS[c.mode] }}<template v-if="c.provider"> · {{ c.provider }}</template>
                </small>
              </td>
              <td>
                {{ dayText(c.startsOn) }}
                <small v-if="c.endsOn !== c.startsOn" class="text-muted">حتى {{ dayText(c.endsOn) }}</small>
                <small v-if="c.hours !== null" class="text-muted">{{ c.hours }} ساعة</small>
              </td>
              <td>
                {{ c.enrolled }}
                <small v-if="c.completed" class="text-muted">أتمّها {{ c.completed }}</small>
              </td>
              <td>{{ c.cost !== null ? formatCurrency(c.cost) : "—" }}</td>
              <td>
                <span :class="['badge', talentBadge(c.status)]">{{ COURSE_STATUS_LABELS[c.status] }}</span>
                <small v-if="c.cancelReason" class="text-muted">{{ COURSE_CANCEL_LABELS[c.cancelReason] }}</small>
              </td>
              <td class="actions-cell">
                <button class="btn btn--ghost btn--sm" @click="openEnrollments(c)">
                  <Users :size="15" /> المسجلون
                </button>
                <template v-if="canManage && c.status === 'planned'">
                  <button class="btn btn--icon btn--ghost" aria-label="تعديل" @click="openCourse(c)">
                    <Pencil :size="15" />
                  </button>
                  <button class="btn btn--icon btn--ghost" aria-label="تمّت" @click="askComplete(c)">
                    <CheckCheck :size="15" />
                  </button>
                  <button class="btn btn--icon btn--ghost" aria-label="إلغاء" @click="askCancel(c)">
                    <Ban :size="15" />
                  </button>
                </template>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <CourseModal v-model="courseOpen" :course="editing" @saved="load" />
    <EnrollmentsModal
      v-model="enrollmentsOpen"
      :course="current"
      :can-manage="canManage"
      @changed="load"
    />
    <ConfirmDialog
      v-model="completeOpen"
      title="إتمام الدورة"
      :message="`تسجيل «${current?.title ?? ''}» كدورة تمّت؟ سجّل نتيجة كل مسجّل من «المسجلون».`"
      confirm-text="تمّت"
      :loading="busy"
      @confirm="complete"
    />
    <ConfirmDialog
      v-model="cancelOpen"
      title="إلغاء الدورة"
      :message="`إلغاء «${current?.title ?? ''}»؟`"
      confirm-text="إلغاء الدورة"
      :loading="busy"
      @confirm="cancel"
    >
      <select v-model="cancelReason" class="form-select">
        <option v-for="(label, key) in COURSE_CANCEL_LABELS" :key="key" :value="key">
          {{ label }}
        </option>
      </select>
    </ConfirmDialog>
  </div>
</template>

<script setup lang="ts">
import HrViewSwitch from "@/components/hr/HrViewSwitch.vue";
import { useViewMode } from "@/composables/useViewMode";
import { computed, onMounted, ref } from "vue";
import { Ban, CheckCheck, GraduationCap, Pencil, Plus, Users } from "lucide-vue-next";
import { useTalentStore } from "@/stores/talent";
import { useAccess } from "@/composables/useAccess";
import { useToast } from "@/composables/useToast";
import { getErrorMessage } from "@/utils/errors";
import CourseModal from "./CourseModal.vue";
import EnrollmentsModal from "./EnrollmentsModal.vue";
import ConfirmDialog from "@/components/global/ConfirmDialog.vue";
import type { CourseCancelReason, CourseStatus, TrainingCourse } from "@/types/talent";

const view = useViewMode("talent-training");

const store = useTalentStore();
const toast = useToast();
const { can, P } = useAccess();
const canManage = computed(() => can(P.TRAINING_MANAGE));

const status = ref<CourseStatus | "">("");
const shown = computed(() =>
  status.value ? store.courses.filter((c) => c.status === status.value) : store.courses,
);
const busy = ref(false);

const load = async () => {
  try {
    await store.fetchCourses();
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذّر تحميل الدورات"));
  }
};

const courseOpen = ref(false);
const editing = ref<TrainingCourse | null>(null);
const openCourse = (course: TrainingCourse | null) => {
  editing.value = course;
  courseOpen.value = true;
};

const current = ref<TrainingCourse | null>(null);
const enrollmentsOpen = ref(false);
const openEnrollments = (course: TrainingCourse) => {
  current.value = course;
  enrollmentsOpen.value = true;
};

const completeOpen = ref(false);
const askComplete = (course: TrainingCourse) => {
  current.value = course;
  completeOpen.value = true;
};
const cancelOpen = ref(false);
const cancelReason = ref<CourseCancelReason>("low_enrollment");
const askCancel = (course: TrainingCourse) => {
  current.value = course;
  cancelReason.value = "low_enrollment";
  cancelOpen.value = true;
};

const run = async (action: () => Promise<unknown>, done: string, after: () => void) => {
  busy.value = true;
  try {
    await action();
    toast.success(done);
    after();
    await load();
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذّر التنفيذ"));
  } finally {
    busy.value = false;
  }
};
const complete = () =>
  current.value &&
  run(() => store.completeCourse(current.value!.id), "سُجّلت الدورة كمكتملة", () => {
    completeOpen.value = false;
  });
const cancel = () =>
  current.value &&
  run(() => store.cancelCourse(current.value!.id, cancelReason.value), "أُلغيت الدورة", () => {
    cancelOpen.value = false;
  });

onMounted(load);
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.toolbar {
  @include flex(row, center, space-between, $space-3);
  margin-bottom: $space-4;
  .form-select {
    max-width: 200px;
  }
}
.data-table td small {
  display: block;
  font-size: $font-size-xs;
}
.actions-cell {
  white-space: nowrap;
  text-align: end;
}
.empty-state {
  @include flex(column, center, center, $space-2);
  padding: $space-8;
  color: $stb-text-muted;
}
</style>
