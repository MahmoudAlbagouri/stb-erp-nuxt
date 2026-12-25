<!--
  تقييم أداء موظف: المقيّم (المدير المباشر أو مدير التقييمات) يختار لكل معيار
  وصفاً من ممتاز إلى ضعيف، ويحفظ جزئياً ثم يسلّم مرة واحدة. بعد التسليم يُعرض
  التقدير النهائي وتعليق الموظف فقط — الحساب على السيرفر ولا يظهر.
-->
<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="open && review" class="modal-overlay" @click.self="close">
        <div class="modal modal-review">
          <div class="modal__header">
            <h3>تقييم {{ review.employee?.fullName ?? "" }}</h3>
            <button class="btn btn--icon btn--ghost" aria-label="إغلاق" @click="close">
              <X :size="20" />
            </button>
          </div>

          <div class="subject">
            <b>{{ review.cycle?.name }}</b>
            <small class="text-muted">
              {{ dayText(review.cycle?.periodStart) }} — {{ dayText(review.cycle?.periodEnd) }}
              <template v-if="review.reviewer"> · المقيّم: {{ review.reviewer.fullName }}</template>
            </small>
            <span :class="['badge', talentBadge(review.status)]">
              {{ REVIEW_STATUS_LABELS[review.status] }}
            </span>
          </div>

          <div v-if="review.rating" class="result">
            <span>التقدير</span>
            <strong>{{ RATING_LABELS[review.rating] }}</strong>
            <small v-if="review.overallScore !== null" class="text-muted">
              {{ Number(review.overallScore).toFixed(2) }} من 5
            </small>
          </div>

          <form class="modal-form" @submit.prevent="submit">
            <div v-for="c in criteria" :key="c.key" class="criterion">
              <div class="criterion__head">
                <b>{{ c.name }}</b>
                <small class="text-muted">وزنه {{ c.weight }}%</small>
              </div>
              <template v-if="editable">
                <div class="scores">
                  <label
                    v-for="o in SCORE_OPTIONS"
                    :key="o.value"
                    :class="['score', { active: form.scores[c.key] === o.value }]"
                  >
                    <input v-model="form.scores[c.key]" type="radio" :value="o.value" />
                    {{ o.label }}
                  </label>
                </div>
                <input
                  v-model="form.comments[c.key]"
                  class="form-input"
                  maxlength="500"
                  placeholder="ملاحظة على هذا المعيار (اختيارية)"
                />
              </template>
              <template v-else>
                <span class="chosen">{{ scoreLabel(c.key) }}</span>
                <small v-if="commentOf(c.key)" class="text-muted">{{ commentOf(c.key) }}</small>
              </template>
            </div>

            <div class="form-group">
              <label>نقاط القوة</label>
              <textarea
                v-if="editable"
                v-model="form.strengths"
                class="form-input"
                rows="2"
                maxlength="2000"
              />
              <p v-else class="text">{{ review.strengths || "—" }}</p>
            </div>
            <div class="form-group">
              <label>ما يحتاج تطويراً</label>
              <textarea
                v-if="editable"
                v-model="form.improvements"
                class="form-input"
                rows="2"
                maxlength="2000"
              />
              <p v-else class="text">{{ review.improvements || "—" }}</p>
            </div>

            <div v-if="review.status === 'acknowledged'" class="form-group">
              <label>تعليق الموظف</label>
              <p class="text">{{ review.employeeComment || "اطّلع دون تعليق" }}</p>
            </div>
            <div v-else-if="acknowledgeable" class="form-group">
              <label>تعليقك (اختياري)</label>
              <textarea v-model="form.employeeComment" class="form-input" rows="2" maxlength="2000" />
            </div>

            <div class="modal__footer">
              <button type="button" class="btn btn--ghost" @click="close">إغلاق</button>
              <template v-if="editable">
                <button type="button" class="btn btn--secondary" :disabled="busy" @click="save">
                  حفظ دون تسليم
                </button>
                <button type="submit" class="btn btn--primary" :disabled="busy || !complete">
                  <span v-if="busy" class="spinner spinner--sm" />
                  تسليم التقييم
                </button>
              </template>
              <button
                v-else-if="acknowledgeable"
                type="button"
                class="btn btn--primary"
                :disabled="busy"
                @click="acknowledge"
              >
                <span v-if="busy" class="spinner spinner--sm" />
                أقرّ بالاطلاع
              </button>
            </div>
            <small v-if="editable" class="text-muted footnote">
              التسليم نهائي: يصل التقييم للموظف ولا يُعدَّل بعده.
            </small>
          </form>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import { X } from "lucide-vue-next";
import { useTalentStore } from "@/stores/talent";
import { useToast } from "@/composables/useToast";
import { getErrorMessage } from "@/utils/errors";
import type { PerformanceReview, SaveReviewPayload } from "@/types/talent";

const props = defineProps<{
  modelValue: boolean;
  review: PerformanceReview | null;
  /** المقيّم أو مدير التقييمات والدورة مفتوحة */
  canEdit?: boolean;
  /** صاحب التقييم يقرّ بالاطلاع */
  asEmployee?: boolean;
}>();
const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  saved: [review: PerformanceReview];
}>();

const store = useTalentStore();
const toast = useToast();
const busy = ref(false);
const open = computed(() => props.modelValue);
const criteria = computed(() => props.review?.cycle?.criteria ?? []);
const editable = computed(
  () =>
    !!props.canEdit &&
    props.review?.status === "pending" &&
    props.review.cycle?.status === "open",
);
const acknowledgeable = computed(
  () => !!props.asEmployee && props.review?.status === "submitted",
);

const form = reactive({
  scores: {} as Record<string, number | undefined>,
  comments: {} as Record<string, string>,
  strengths: "",
  improvements: "",
  employeeComment: "",
});

watch(
  () => [open.value, props.review?.id] as const,
  ([value]) => {
    if (!value || !props.review) return;
    form.scores = Object.fromEntries(props.review.scores.map((s) => [s.key, s.score]));
    form.comments = Object.fromEntries(
      props.review.scores.map((s) => [s.key, s.comment ?? ""]),
    );
    form.strengths = props.review.strengths ?? "";
    form.improvements = props.review.improvements ?? "";
    form.employeeComment = "";
  },
  { immediate: true },
);

const complete = computed(() =>
  criteria.value.every((c) => form.scores[c.key] !== undefined),
);
const scoreLabel = (key: string) => {
  const score = props.review?.scores.find((s) => s.key === key)?.score;
  return SCORE_OPTIONS.find((o) => o.value === score)?.label ?? "—";
};
const commentOf = (key: string) =>
  props.review?.scores.find((s) => s.key === key)?.comment ?? null;

const payload = (): SaveReviewPayload => ({
  scores: criteria.value
    .filter((c) => form.scores[c.key] !== undefined)
    .map((c) => ({
      key: c.key,
      score: Number(form.scores[c.key]),
      comment: form.comments[c.key]?.trim() || null,
    })),
  strengths: form.strengths.trim() || null,
  improvements: form.improvements.trim() || null,
});

const close = () => emit("update:modelValue", false);

const run = async (action: () => Promise<PerformanceReview>, done: string) => {
  busy.value = true;
  try {
    const saved = await action();
    toast.success(done);
    emit("saved", saved);
    close();
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذّر الحفظ"));
  } finally {
    busy.value = false;
  }
};

const save = () =>
  props.review && run(() => store.saveReview(props.review!.id, payload()), "حُفظ التقييم");
const submit = () =>
  props.review &&
  run(() => store.submitReview(props.review!.id, payload()), "سُلّم التقييم ووصل للموظف");
const acknowledge = () =>
  props.review &&
  run(
    () =>
      store.acknowledgeReview(props.review!.id, form.employeeComment.trim() || null),
    "سُجّل اطلاعك على التقييم",
  );
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.modal-review {
  max-width: 680px;
}
.subject {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  margin-bottom: $space-3;
  padding: $space-3;
  border-radius: $radius-md;
  background: $stb-surface-2;
}
.result {
  @include flex(row, flex-start, baseline, $space-3);
  margin-bottom: $space-3;
  padding: $space-3;
  border: 1px solid $stb-border;
  border-radius: $radius-md;
  span {
    color: $stb-text-muted;
    font-size: $font-size-sm;
  }
  strong {
    font-size: $font-size-lg;
    color: $stb-text-primary;
  }
}
.modal-form {
  display: flex;
  flex-direction: column;
  gap: $space-4;
}
.criterion {
  display: flex;
  flex-direction: column;
  gap: $space-2;
  padding-bottom: $space-3;
  border-bottom: 1px solid $stb-border;
  &__head {
    @include flex(row, space-between, baseline, $space-2);
  }
}
.scores {
  display: flex;
  flex-wrap: wrap;
  gap: $space-2;
}
.score {
  padding: $space-1 $space-3;
  border: 1px solid $stb-border;
  border-radius: $radius-full;
  font-size: $font-size-sm;
  cursor: pointer;
  input {
    display: none;
  }
  &.active {
    border-color: $stb-primary;
    background: $stb-primary;
    color: #fff;
  }
}
.chosen {
  font-weight: 600;
  color: $stb-text-primary;
}
.form-group {
  display: flex;
  flex-direction: column;
  gap: $space-1;
  label {
    font-size: $font-size-sm;
    font-weight: 600;
    color: $stb-text-secondary;
  }
}
.text {
  margin: 0;
  white-space: pre-line;
  color: $stb-text-primary;
}
.footnote {
  font-size: $font-size-xs;
}
</style>
