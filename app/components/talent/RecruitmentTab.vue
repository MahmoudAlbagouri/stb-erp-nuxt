<!--
  التوظيف (صفحة المواهب): الوظائف الشاغرة بحالتها وعدد مرشحيها في كل مرحلة،
  وفتحها وتعليقها وإغلاقها بسبب. المرشحون ومسارهم في نافذة الوظيفة.
-->
<template>
  <div class="recruitment">
    <div class="toolbar">
      <p class="text-muted">التعيين يكمّل العدد المطلوب، واكتماله يغلق الوظيفة تلقائياً.</p>
      <HrViewSwitch v-model="view" />
      <button v-if="canManage" class="btn btn--primary" @click="openOpening(null)">
        <Plus :size="18" /><span>وظيفة شاغرة</span>
      </button>
    </div>

    <div v-if="store.loading && !store.openings.length" class="empty-state">
      <div class="spinner spinner--lg" />
    </div>
    <div v-else-if="!store.openings.length" class="card empty-state">
      <Briefcase :size="36" />
      <p>لا وظائف شاغرة بعد</p>
    </div>
    <div v-else-if="view === 'table'" class="card table-card">
      <div class="table-responsive">
        <table class="data-table">
          <thead>
            <tr>
              <th>الوظيفة</th>
              <th>عُيّن</th>
              <th>المرشحون</th>
              <th>التاريخ المستهدف</th>
              <th>الحالة</th>
              <th class="actions-col"><span class="sr-only">إجراءات</span></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="o in store.openings" :key="o.id">
              <td>
                <strong>{{ o.title }}</strong>
                <small class="cell-sub">
                  {{ EMPLOYMENT_TYPE_LABELS[o.employmentType] }}
                  <template v-if="o.department"> · {{ o.department.name }}</template>
                  <template v-if="o.branch"> · {{ o.branch.name }}</template>
                </small>
              </td>
              <td class="nowrap">{{ o.hired }} من {{ o.headcount }}</td>
              <td>
                <div v-if="Object.keys(o.stages).length" class="stages">
                  <span v-for="s in stagesOf(o)" :key="s.stage" class="stage">
                    {{ CANDIDATE_STAGE_LABELS[s.stage] }} <b>{{ s.count }}</b>
                  </span>
                </div>
                <template v-else>—</template>
              </td>
              <td class="nowrap">{{ o.targetDate ? dayText(o.targetDate) : "—" }}</td>
              <td>
                <span :class="['badge', talentBadge(o.status)]">{{ OPENING_STATUS_LABELS[o.status] }}</span>
                <small v-if="o.closeReason" class="cell-sub">{{ OPENING_CLOSE_LABELS[o.closeReason] }}</small>
              </td>
              <td class="actions-col">
                <div class="row-actions">
                  <button
                    class="btn btn--ghost btn--sm"
                    title="المرشحون"
                    aria-label="المرشحون"
                    @click="openCandidates(o)"
                  >
                    <Users :size="14" /> المرشحون
                  </button>
                  <template v-if="canManage && o.status !== 'closed'">
                  <button
                    class="btn btn--ghost btn--sm"
                    title="تعديل"
                    aria-label="تعديل"
                    @click="openOpening(o)"
                  >
                    <Pencil :size="14" />
                  </button>
                  <button
                    v-if="o.status !== 'open'"
                    :disabled="busy"
                    class="btn btn--ghost btn--sm"
                    title="فتح"
                    aria-label="فتح"
                    @click="setStatus(o, 'open')"
                  >
                    <Play :size="14" />
                  </button>
                  <button
                    v-else
                    :disabled="busy"
                    class="btn btn--ghost btn--sm"
                    title="تعليق"
                    aria-label="تعليق"
                    @click="setStatus(o, 'on_hold')"
                  >
                    <Pause :size="14" />
                  </button>
                  <button
                    class="btn btn--ghost btn--sm"
                    title="إغلاق"
                    aria-label="إغلاق"
                    @click="askClose(o)"
                  >
                    <Lock :size="14" />
                  </button>
                  </template>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div v-else class="openings">
      <article v-for="o in store.openings" :key="o.id" class="card opening">
        <div class="opening__head">
          <div>
            <b>{{ o.title }}</b>
            <small class="text-muted">
              {{ EMPLOYMENT_TYPE_LABELS[o.employmentType] }}
              <template v-if="o.department"> · {{ o.department.name }}</template>
              <template v-if="o.branch"> · {{ o.branch.name }}</template>
            </small>
          </div>
          <span :class="['badge', talentBadge(o.status)]">{{ OPENING_STATUS_LABELS[o.status] }}</span>
        </div>

        <div class="opening__numbers">
          <span>عُيّن {{ o.hired }} من {{ o.headcount }}</span>
          <span v-if="activeCount(o)">قيد الإجراء {{ activeCount(o) }}</span>
          <span v-if="o.targetDate">المستهدف {{ dayText(o.targetDate) }}</span>
        </div>
        <div v-if="Object.keys(o.stages).length" class="stages">
          <span v-for="s in stagesOf(o)" :key="s.stage" class="stage">
            {{ CANDIDATE_STAGE_LABELS[s.stage] }} <b>{{ s.count }}</b>
          </span>
        </div>
        <small v-if="o.closeReason" class="text-muted">
          أُغلقت: {{ OPENING_CLOSE_LABELS[o.closeReason] }}
        </small>

        <div class="opening__actions">
          <button class="btn btn--ghost btn--sm" @click="openCandidates(o)">
            <Users :size="15" /> المرشحون
          </button>
          <template v-if="canManage && o.status !== 'closed'">
            <button class="btn btn--icon btn--ghost" aria-label="تعديل" @click="openOpening(o)">
              <Pencil :size="15" />
            </button>
            <button
              v-if="o.status !== 'open'"
              class="btn btn--ghost btn--sm"
              :disabled="busy"
              @click="setStatus(o, 'open')"
            >
              <Play :size="15" /> فتح
            </button>
            <button
              v-else
              class="btn btn--ghost btn--sm"
              :disabled="busy"
              @click="setStatus(o, 'on_hold')"
            >
              <Pause :size="15" /> تعليق
            </button>
            <button class="btn btn--ghost btn--sm" @click="askClose(o)">
              <Lock :size="15" /> إغلاق
            </button>
          </template>
        </div>
      </article>
    </div>

    <OpeningModal v-model="openingOpen" :opening="editing" @saved="load" />
    <CandidatesModal
      v-model="candidatesOpen"
      :opening="current"
      :can-manage="canManage"
      @changed="load"
    />
    <ConfirmDialog
      v-model="closeOpen"
      title="إغلاق الوظيفة"
      :message="`إغلاق «${current?.title ?? ''}»؟ الإغلاق نهائي: لا مرشحين جدد ولا تعيين بعده.`"
      confirm-text="إغلاق"
      :loading="busy"
      @confirm="close"
    >
      <select v-model="closeReason" class="form-select">
        <option v-for="(label, key) in OPENING_CLOSE_LABELS" :key="key" :value="key">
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
import { Briefcase, Lock, Pause, Pencil, Play, Plus, Users } from "lucide-vue-next";
import { useTalentStore } from "@/stores/talent";
import { useAccess } from "@/composables/useAccess";
import { useToast } from "@/composables/useToast";
import { getErrorMessage } from "@/utils/errors";
import OpeningModal from "./OpeningModal.vue";
import CandidatesModal from "./CandidatesModal.vue";
import ConfirmDialog from "@/components/global/ConfirmDialog.vue";
import type {
  CandidateStage,
  JobOpening,
  OpeningCloseReason,
  OpeningStatus,
} from "@/types/talent";

const view = useViewMode("talent-recruitment", "cards");

const store = useTalentStore();
const toast = useToast();
const { can, P } = useAccess();
const canManage = computed(() => can(P.RECRUITMENT_MANAGE));
const busy = ref(false);

const ORDER: CandidateStage[] = [...PIPELINE_STAGES, "rejected", "withdrawn"];
const stagesOf = (o: JobOpening) =>
  ORDER.filter((s) => o.stages[s]).map((stage) => ({ stage, count: o.stages[stage]! }));
/** المرشحون في المسار الجاري (قبل التعيين أو الرفض) */
const activeCount = (o: JobOpening) =>
  (["applied", "screening", "interview", "offer"] as CandidateStage[]).reduce(
    (sum, s) => sum + (o.stages[s] ?? 0),
    0,
  );

const load = async () => {
  try {
    await store.fetchOpenings();
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذّر تحميل الوظائف"));
  }
};

const openingOpen = ref(false);
const editing = ref<JobOpening | null>(null);
const openOpening = (opening: JobOpening | null) => {
  editing.value = opening;
  openingOpen.value = true;
};

const current = ref<JobOpening | null>(null);
const candidatesOpen = ref(false);
const openCandidates = (opening: JobOpening) => {
  current.value = opening;
  candidatesOpen.value = true;
};

const setStatus = async (
  opening: JobOpening,
  status: OpeningStatus,
  reason?: OpeningCloseReason,
) => {
  busy.value = true;
  try {
    await store.setOpeningStatus(opening.id, status, reason);
    toast.success(
      status === "open" ? "فُتحت الوظيفة" : status === "on_hold" ? "عُلّقت الوظيفة" : "أُغلقت الوظيفة",
    );
    closeOpen.value = false;
    await load();
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذّر تغيير الحالة"));
  } finally {
    busy.value = false;
  }
};

const closeOpen = ref(false);
const closeReason = ref<OpeningCloseReason>("cancelled");
const askClose = (opening: JobOpening) => {
  current.value = opening;
  closeReason.value = "cancelled";
  closeOpen.value = true;
};
const close = () => current.value && setStatus(current.value, "closed", closeReason.value);

onMounted(load);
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
.openings {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: $space-3;
}
.opening {
  display: flex;
  flex-direction: column;
  gap: $space-2;
  padding: $space-4;
  &__head {
    @include flex(row, flex-start, space-between, $space-2);
    small {
      display: block;
      font-size: $font-size-xs;
    }
  }
  &__numbers {
    display: flex;
    flex-wrap: wrap;
    gap: $space-3;
    font-size: $font-size-sm;
    color: $stb-text-secondary;
  }
  &__actions {
    @include flex(row, flex-start, center, $space-1);
    flex-wrap: wrap;
    margin-top: auto;
    padding-top: $space-2;
    border-top: 1px solid $stb-border;
  }
}
.stages {
  display: flex;
  flex-wrap: wrap;
  gap: $space-1;
}
.stage {
  padding: 2px $space-2;
  border-radius: $radius-full;
  background: $stb-surface-2;
  font-size: $font-size-xs;
}
.empty-state {
  @include flex(column, center, center, $space-2);
  padding: $space-8;
  color: $stb-text-muted;
}
</style>
