<!--
  تقييم الأداء (صفحة المواهب): دورات التقييم وحالتها وما سُلّم منها، وتقييمات
  الدورة المختارة. الفتح يُنشئ تقييماً لكل موظف نشط (أو قسم) يملؤه مديره
  المباشر؛ من بلا مدير يقيّمه مدير التقييمات.
-->
<template>
  <div class="performance">
    <div class="toolbar">
      <p class="text-muted">
        المدير المباشر يقيّم فريقه من ملفه الشخصي، والتقدير يصل للموظف بعد التسليم.
      </p>
      <button v-if="canManage" class="btn btn--primary" @click="openCycleModal(null)">
        <Plus :size="18" /><span>دورة تقييم</span>
      </button>
    </div>

    <div v-if="store.loading && !store.cycles.length" class="empty-state">
      <div class="spinner spinner--lg" />
    </div>
    <div v-else-if="!store.cycles.length" class="card empty-state">
      <ClipboardList :size="36" />
      <p>لا دورات تقييم بعد</p>
    </div>

    <div v-else class="layout">
      <ul class="cycles">
        <li
          v-for="c in store.cycles"
          :key="c.id"
          :class="['cycle', { active: selected?.id === c.id }]"
          @click="select(c)"
        >
          <div class="cycle__head">
            <b>{{ c.name }}</b>
            <span :class="['badge', talentBadge(c.status)]">{{ CYCLE_STATUS_LABELS[c.status] }}</span>
          </div>
          <small class="text-muted">
            {{ dayText(c.periodStart) }} — {{ dayText(c.periodEnd) }}
            <template v-if="c.dueOn"> · التسليم {{ dayText(c.dueOn) }}</template>
          </small>
          <small v-if="c.status !== 'draft'" class="progress-text">
            سُلّم {{ c.counts.submitted + c.counts.acknowledged }} من {{ c.counts.total }}
          </small>
        </li>
      </ul>

      <div v-if="selected" class="card detail">
        <div class="detail__head">
          <div>
            <h3>{{ selected.name }}</h3>
            <small class="text-muted">
              {{ selected.criteria.map((x) => `${x.name} (${x.weight}%)`).join("، ") }}
            </small>
          </div>
          <div v-if="canManage" class="detail__actions">
            <template v-if="selected.status === 'draft'">
              <button class="btn btn--ghost btn--sm" @click="openCycleModal(selected)">
                <Pencil :size="15" /> تعديل
              </button>
              <button class="btn btn--ghost btn--sm" @click="removeOpen = true">
                <Trash2 :size="15" /> حذف
              </button>
              <button class="btn btn--primary btn--sm" @click="askOpen">
                <Play :size="15" /> فتح للتقييم
              </button>
            </template>
            <button
              v-else-if="selected.status === 'open'"
              class="btn btn--warning btn--sm"
              @click="closeOpen = true"
            >
              <Lock :size="15" /> إغلاق الدورة
            </button>
          </div>
        </div>

        <p v-if="selected.status === 'draft'" class="text-muted draft-note">
          الدورة مسودة: افتحها ليُنشأ تقييم لكل موظف ويصل لمديره المباشر.
        </p>
        <template v-else>
          <div class="filters">
            <select v-model="status" class="form-select" @change="loadReviews">
              <option value="">كل التقييمات</option>
              <option v-for="(label, key) in REVIEW_STATUS_LABELS" :key="key" :value="key">
                {{ label }}
              </option>
            </select>
            <HrViewSwitch v-model="view" />
          </div>
          <div v-if="loadingReviews" class="empty-state"><div class="spinner" /></div>
          <div v-else-if="!reviews.length" class="empty-state">
            <p>لا تقييمات {{ status ? "بهذه الحالة" : "" }}</p>
          </div>
          <div v-else class="table-responsive" :class="{ 'is-cards': view === 'cards' }">
            <table class="data-table">
              <thead>
                <tr>
                  <th>الموظف</th>
                  <th>المقيّم</th>
                  <th>الحالة</th>
                  <th>التقدير</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                <tr v-for="r in reviews" :key="r.id">
                  <td>
                    <b>{{ r.employee?.fullName }}</b>
                    <small class="text-muted">{{ r.employee?.jobTitle || r.employee?.employeeCode }}</small>
                  </td>
                  <td>
                    <span v-if="r.reviewer">{{ r.reviewer.fullName }}</span>
                    <small v-else class="text-muted">بلا مدير مباشر</small>
                  </td>
                  <td>
                    <span :class="['badge', talentBadge(r.status)]">
                      {{ REVIEW_STATUS_LABELS[r.status] }}
                    </span>
                  </td>
                  <td>{{ r.rating ? RATING_LABELS[r.rating] : "—" }}</td>
                  <td class="actions-cell">
                    <button class="btn btn--ghost btn--sm" @click="show(r)">
                      {{ canManage && r.status === "pending" && selected.status === "open" ? "تقييم" : "عرض" }}
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>
      </div>
    </div>

    <CycleModal v-model="cycleOpen" :cycle="editingCycle" @saved="afterCycleSaved" />
    <ReviewModal
      v-model="reviewOpen"
      :review="shown"
      :can-edit="canManage"
      @saved="refresh"
    />
    <ConfirmDialog
      v-model="openOpen"
      title="فتح الدورة للتقييم"
      message="يُنشأ تقييم لكل موظف نشط ويصل لمديره المباشر. بعد الفتح لا تتغير المعايير ولا الفترة."
      confirm-text="فتح"
      :loading="busy"
      @confirm="openCycle"
    >
      <div v-if="departments.departments.length" class="scope">
        <label>من يُقيَّم</label>
        <select v-model="departmentId" class="form-select">
          <option value="">كل الموظفين النشطين في فروعك</option>
          <option v-for="d in departments.departments" :key="d.id" :value="d.id">
            قسم {{ d.name }}
          </option>
        </select>
      </div>
    </ConfirmDialog>
    <ConfirmDialog
      v-model="closeOpen"
      title="إغلاق الدورة"
      message="بعد الإغلاق لا يُسلَّم تقييم جديد. ما لم يُسلَّم يبقى معلّقاً."
      confirm-text="إغلاق"
      :loading="busy"
      @confirm="closeCycle"
    />
    <ConfirmDialog
      v-model="removeOpen"
      title="حذف الدورة"
      :message="`حذف «${selected?.name ?? ''}»؟ المسودة فقط تُحذف.`"
      confirm-text="حذف"
      :loading="busy"
      @confirm="removeCycle"
    />
  </div>
</template>

<script setup lang="ts">
import HrViewSwitch from "@/components/hr/HrViewSwitch.vue";
import { useViewMode } from "@/composables/useViewMode";
import { computed, onMounted, ref } from "vue";
import { ClipboardList, Lock, Pencil, Play, Plus, Trash2 } from "lucide-vue-next";
import { useTalentStore } from "@/stores/talent";
import { useDepartmentsStore } from "@/stores/departments";
import { useAccess } from "@/composables/useAccess";
import { useToast } from "@/composables/useToast";
import { getErrorMessage } from "@/utils/errors";
import CycleModal from "./CycleModal.vue";
import ReviewModal from "./ReviewModal.vue";
import ConfirmDialog from "@/components/global/ConfirmDialog.vue";
import type { PerformanceReview, ReviewCycle, ReviewStatus } from "@/types/talent";

const view = useViewMode("talent-reviews");

const store = useTalentStore();
const departments = useDepartmentsStore();
const toast = useToast();
const { can, P } = useAccess();
const canManage = computed(() => can(P.PERFORMANCE_MANAGE));

const selected = ref<ReviewCycle | null>(null);
const reviews = ref<PerformanceReview[]>([]);
const loadingReviews = ref(false);
const status = ref<ReviewStatus | "">("");
const busy = ref(false);

const loadCycles = async () => {
  try {
    await store.fetchCycles();
    const keep = store.cycles.find((c) => c.id === selected.value?.id);
    selected.value = keep ?? store.cycles[0] ?? null;
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذّر تحميل دورات التقييم"));
  }
};
const loadReviews = async () => {
  if (!selected.value || selected.value.status === "draft") {
    reviews.value = [];
    return;
  }
  loadingReviews.value = true;
  try {
    reviews.value = await store.reviews({
      cycleId: selected.value.id,
      status: status.value,
    });
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذّر تحميل التقييمات"));
  } finally {
    loadingReviews.value = false;
  }
};
const refresh = async () => {
  await loadCycles();
  await loadReviews();
};
const select = (cycle: ReviewCycle) => {
  selected.value = cycle;
  status.value = "";
  loadReviews();
};

const cycleOpen = ref(false);
const editingCycle = ref<ReviewCycle | null>(null);
const openCycleModal = (cycle: ReviewCycle | null) => {
  editingCycle.value = cycle;
  cycleOpen.value = true;
};
const afterCycleSaved = async (cycle: ReviewCycle) => {
  selected.value = cycle;
  await refresh();
};

const reviewOpen = ref(false);
const shown = ref<PerformanceReview | null>(null);
const show = (review: PerformanceReview) => {
  shown.value = review;
  reviewOpen.value = true;
};

const run = async (action: () => Promise<unknown>, done: string, after: () => void) => {
  busy.value = true;
  try {
    await action();
    toast.success(done);
    after();
    await refresh();
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذّر التنفيذ"));
  } finally {
    busy.value = false;
  }
};

const openOpen = ref(false);
const departmentId = ref("");
const askOpen = () => {
  departmentId.value = "";
  if (!departments.departments.length) departments.fetchAll().catch(() => undefined);
  openOpen.value = true;
};
const openCycle = () =>
  selected.value &&
  run(
    () =>
      store.openCycle(
        selected.value!.id,
        departmentId.value ? { departmentId: departmentId.value } : {},
      ),
    "فُتحت الدورة ووصلت التقييمات للمديرين",
    () => (openOpen.value = false),
  );

const closeOpen = ref(false);
const closeCycle = () =>
  selected.value &&
  run(() => store.closeCycle(selected.value!.id), "أُغلقت الدورة", () => (closeOpen.value = false));

const removeOpen = ref(false);
const removeCycle = () =>
  selected.value &&
  run(
    () => store.removeCycle(selected.value!.id),
    "حُذفت الدورة",
    () => {
      removeOpen.value = false;
      selected.value = null;
    },
  );

onMounted(refresh);
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.toolbar {
  @include flex(row, center, space-between, $space-3);
  margin-bottom: $space-4;
  p {
    margin: 0;
    font-size: $font-size-sm;
  }
}
.layout {
  display: grid;
  grid-template-columns: 280px 1fr;
  gap: $space-4;
  align-items: start;
  @include respond-to("md") {
    grid-template-columns: 1fr;
  }
}
.cycles {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: $space-2;
}
.cycle {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: $space-3;
  border: 1px solid $stb-border;
  border-radius: $radius-md;
  background: $stb-surface;
  cursor: pointer;
  &.active {
    border-color: $stb-primary;
  }
  &__head {
    @include flex(row, center, space-between, $space-2);
  }
  small {
    font-size: $font-size-xs;
  }
}
.progress-text {
  color: $stb-text-secondary;
}
.detail {
  padding: $space-4;
  &__head {
    @include flex(row, flex-start, space-between, $space-3);
    margin-bottom: $space-3;
    h3 {
      margin: 0 0 2px;
      font-size: $font-size-base;
    }
  }
  &__actions {
    @include flex(row, flex-end, center, $space-2);
    flex-wrap: wrap;
  }
}
.draft-note {
  font-size: $font-size-sm;
}
.filters {
  margin-bottom: $space-3;
  .form-select {
    max-width: 220px;
  }
}
.data-table td small {
  display: block;
  font-size: $font-size-xs;
}
.actions-cell {
  text-align: end;
}
.scope {
  display: flex;
  flex-direction: column;
  gap: $space-1;
  label {
    font-size: $font-size-sm;
    font-weight: 600;
  }
}
.empty-state {
  @include flex(column, center, center, $space-2);
  padding: $space-8;
  color: $stb-text-muted;
}
</style>
