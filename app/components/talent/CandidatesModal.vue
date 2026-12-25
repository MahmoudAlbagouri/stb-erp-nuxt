<!--
  مرشحو وظيفة: مسار المراحل (تقدّم ← فرز ← مقابلة ← عرض ← تعيين)، والرفض بسبب
  من القائمة أو الانسحاب. كل انتقال يُسجَّل بتاريخه (زمن كل مرحلة يُقاس منه
  لاحقاً)، والتعيين نهائي ويغلق الوظيفة عند اكتمال عددها.
-->
<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="open && opening" class="modal-overlay" @click.self="close">
        <div class="modal modal-candidates">
          <div class="modal__header">
            <h3>مرشحو «{{ opening.title }}»</h3>
            <button class="btn btn--icon btn--ghost" aria-label="إغلاق" @click="close">
              <X :size="20" />
            </button>
          </div>

          <form v-if="canManage && opening.status === 'open'" class="add" @submit.prevent="add">
            <input v-model="draft.fullName" class="form-input" required minlength="2" maxlength="150" placeholder="اسم المرشح" />
            <StbPhoneInput v-model="draft.phone" class="form-input" />
            <select v-model="draft.source" class="form-select">
              <option v-for="(label, key) in CANDIDATE_SOURCE_LABELS" :key="key" :value="key">
                {{ label }}
              </option>
            </select>
            <button type="submit" class="btn btn--primary btn--sm" :disabled="busy">
              <UserPlus :size="15" /> إضافة
            </button>
          </form>
          <p v-else-if="opening.status !== 'open'" class="text-muted note">
            الوظيفة {{ OPENING_STATUS_LABELS[opening.status] }}: لا مرشحين جدد.
          </p>

          <div v-if="loading" class="empty-state"><div class="spinner" /></div>
          <div v-else-if="!rows.length" class="empty-state"><p>لا مرشحين بعد</p></div>
          <div v-else class="board">
            <section v-for="group in groups" :key="group.stage" class="column">
              <header>
                <b>{{ CANDIDATE_STAGE_LABELS[group.stage] }}</b>
                <small class="text-muted">{{ group.items.length }}</small>
              </header>
              <article v-for="c in group.items" :key="c.id" class="candidate">
                <b>{{ c.fullName }}</b>
                <small class="text-muted">
                  {{ CANDIDATE_SOURCE_LABELS[c.source] }}
                  <template v-if="c.phone"> · <span dir="ltr">{{ c.phone }}</span></template>
                </small>
                <small v-if="c.rejectReason" class="reason">{{ REJECT_REASON_LABELS[c.rejectReason] }}</small>
                <small class="text-muted">منذ {{ dayText(c.stageChangedAt) }}</small>
                <select
                  v-if="canManage && c.stage !== 'hired'"
                  class="form-select"
                  :value="c.stage"
                  @change="askMove(c, ($event.target as HTMLSelectElement).value as CandidateStage, $event)"
                >
                  <option v-for="s in stagesFor(c)" :key="s" :value="s">
                    {{ CANDIDATE_STAGE_LABELS[s] }}
                  </option>
                </select>
              </article>
            </section>
          </div>

          <div class="modal__footer">
            <button class="btn btn--ghost" @click="close">إغلاق</button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>

  <ConfirmDialog
    v-model="moveOpen"
    :title="moving ? `${moving.candidate.fullName}: ${CANDIDATE_STAGE_LABELS[moving.stage]}` : ''"
    :message="moveMessage"
    confirm-text="تأكيد"
    :loading="busy"
    @confirm="move"
  >
    <select v-if="moving?.stage === 'rejected'" v-model="rejectReason" class="form-select">
      <option v-for="(label, key) in REJECT_REASON_LABELS" :key="key" :value="key">
        {{ label }}
      </option>
    </select>
    <select v-else-if="moving?.stage === 'hired'" v-model="hiredEmployeeId" class="form-select">
      <option value="">بلا ربط بملف موظف الآن</option>
      <option v-for="e in recentEmployees" :key="e.id" :value="e.id">
        {{ e.fullName }} — {{ e.employeeCode }}
      </option>
    </select>
  </ConfirmDialog>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import { UserPlus, X } from "lucide-vue-next";
import { useTalentStore } from "@/stores/talent";
import { useEmployeesStore } from "@/stores/employees";
import { useToast } from "@/composables/useToast";
import { getErrorMessage } from "@/utils/errors";
import ConfirmDialog from "@/components/global/ConfirmDialog.vue";
import type {
  CandidateSource,
  CandidateStage,
  JobCandidate,
  JobOpening,
  RejectReason,
} from "@/types/talent";

const props = defineProps<{
  modelValue: boolean;
  opening: JobOpening | null;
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
const rows = ref<JobCandidate[]>([]);
const loading = ref(false);
const busy = ref(false);

const ALL_STAGES: CandidateStage[] = [...PIPELINE_STAGES, "rejected", "withdrawn"];
const groups = computed(() =>
  ALL_STAGES.map((stage) => ({
    stage,
    items: rows.value.filter((c) => c.stage === stage),
  })).filter((g) => g.items.length),
);
/** الوظيفة المغلقة: الرفض أو الانسحاب فقط */
const stagesFor = (c: JobCandidate): CandidateStage[] =>
  props.opening?.status === "closed"
    ? [c.stage, ...(["rejected", "withdrawn"] as CandidateStage[]).filter((s) => s !== c.stage)]
    : ALL_STAGES;

const blankDraft = () => ({ fullName: "", phone: "", source: "referral" as CandidateSource });
const draft = reactive(blankDraft());

const load = async () => {
  if (!props.opening) return;
  loading.value = true;
  try {
    rows.value = await store.candidates(props.opening.id);
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذّر تحميل المرشحين"));
  } finally {
    loading.value = false;
  }
};

watch(open, (value) => {
  if (!value) return;
  Object.assign(draft, blankDraft());
  load();
});

const add = async () => {
  if (!props.opening) return;
  busy.value = true;
  try {
    await store.addCandidate(props.opening.id, {
      fullName: draft.fullName.trim(),
      phone: draft.phone.trim() || null,
      source: draft.source,
    });
    Object.assign(draft, blankDraft());
    await load();
    emit("changed");
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذّر إضافة المرشح"));
  } finally {
    busy.value = false;
  }
};

const moveOpen = ref(false);
const moving = ref<{ candidate: JobCandidate; stage: CandidateStage } | null>(null);
const rejectReason = ref<RejectReason>("qualifications");
const hiredEmployeeId = ref("");
/** للربط بملف موظف أُنشئ للمعيَّن: الأحدث أولاً */
const recentEmployees = computed(() =>
  [...employees.employees]
    .filter((e) => e.status !== "terminated")
    .sort((a, b) => String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? "")))
    .slice(0, 50),
);
const moveMessage = computed(() => {
  if (moving.value?.stage === "rejected") return "اختر سبب الرفض";
  if (moving.value?.stage === "hired")
    return "التعيين نهائي ويُحسب من العدد المطلوب. اربطه بملف الموظف إن أُنشئ.";
  return "نقل المرشح لهذه المرحلة؟";
});

const askMove = (candidate: JobCandidate, stage: CandidateStage, event: Event) => {
  // القائمة ترجع لمرحلته الحالية حتى يؤكَّد النقل
  (event.target as HTMLSelectElement).value = candidate.stage;
  moving.value = { candidate, stage };
  rejectReason.value = "qualifications";
  hiredEmployeeId.value = "";
  if (stage === "hired" && !employees.employees.length) {
    employees.fetchAll().catch(() => undefined);
  }
  moveOpen.value = true;
};

const move = async () => {
  if (!moving.value) return;
  busy.value = true;
  try {
    const { candidate, stage } = moving.value;
    await store.moveCandidate(candidate.id, {
      stage,
      ...(stage === "rejected" && { reason: rejectReason.value }),
      ...(stage === "hired" && hiredEmployeeId.value && { employeeId: hiredEmployeeId.value }),
    });
    moveOpen.value = false;
    await load();
    emit("changed");
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذّر نقل المرشح"));
  } finally {
    busy.value = false;
  }
};

const close = () => emit("update:modelValue", false);
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.modal-candidates {
  max-width: 1000px;
}
.add {
  display: grid;
  grid-template-columns: 2fr 1.5fr 1.2fr auto;
  gap: $space-2;
  margin-bottom: $space-4;
  @include respond-to("md") {
    grid-template-columns: 1fr;
  }
}
.note {
  font-size: $font-size-sm;
}
.board {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(200px, 1fr);
  gap: $space-3;
  overflow-x: auto;
  padding-bottom: $space-2;
}
.column {
  display: flex;
  flex-direction: column;
  gap: $space-2;
  padding: $space-2;
  border-radius: $radius-md;
  background: $stb-surface-2;
  header {
    @include flex(row, space-between, center, $space-2);
    padding: $space-1 $space-2;
  }
}
.candidate {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: $space-3;
  border: 1px solid $stb-border;
  border-radius: $radius-md;
  background: $stb-surface;
  small {
    font-size: $font-size-xs;
  }
  .form-select {
    margin-top: $space-2;
  }
}
.reason {
  color: $stb-danger;
}
.empty-state {
  @include flex(column, center, center, $space-2);
  padding: $space-6;
  color: $stb-text-muted;
}
</style>
