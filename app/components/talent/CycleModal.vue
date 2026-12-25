<!--
  دورة تقييم (مسودة): الاسم والفترة وموعد التسليم، والمعايير بأوزانها (مجموعها
  100). بعد الفتح لا تتغير المعايير ولا الفترة: التقييمات تقرؤها.
-->
<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="open" class="modal-overlay" @click.self="close">
        <div class="modal modal-cycle">
          <div class="modal__header">
            <h3>{{ cycle ? "تعديل دورة التقييم" : "دورة تقييم جديدة" }}</h3>
            <button class="btn btn--icon btn--ghost" aria-label="إغلاق" @click="close">
              <X :size="20" />
            </button>
          </div>

          <form class="modal-form" @submit.prevent="save">
            <div class="form-group">
              <label>الاسم *</label>
              <input
                v-model="form.name"
                class="form-input"
                required
                minlength="2"
                maxlength="120"
                placeholder="مثل: التقييم السنوي 2026"
              />
            </div>
            <div class="grid-3">
              <div class="form-group">
                <label>بداية الفترة *</label>
                <StbDateInput v-model="form.periodStart" type="date" class="form-input" required />
              </div>
              <div class="form-group">
                <label>نهاية الفترة *</label>
                <StbDateInput v-model="form.periodEnd" type="date" class="form-input" required />
              </div>
              <div class="form-group">
                <label>موعد التسليم</label>
                <StbDateInput v-model="form.dueOn" type="date" class="form-input" />
              </div>
            </div>

            <div class="criteria">
              <div class="criteria__head">
                <b>المعايير وأوزانها</b>
                <small :class="weightsOk ? 'text-muted' : 'warn'">
                  {{ weightsOk ? "الأوزان مكتملة" : `الأوزان الآن ${weightsTotal} من 100` }}
                </small>
              </div>
              <div v-for="(c, i) in form.criteria" :key="i" class="criterion">
                <input
                  v-model="c.name"
                  class="form-input"
                  required
                  minlength="2"
                  maxlength="80"
                  placeholder="اسم المعيار"
                />
                <StbNumberInput v-model="c.weight" class="form-input weight" placeholder="الوزن" />
                <button
                  type="button"
                  class="btn btn--icon btn--ghost"
                  aria-label="حذف المعيار"
                  :disabled="form.criteria.length === 1"
                  @click="form.criteria.splice(i, 1)"
                >
                  <Trash2 :size="16" />
                </button>
              </div>
              <button
                v-if="form.criteria.length < 15"
                type="button"
                class="btn btn--ghost btn--sm add"
                @click="form.criteria.push({ name: '', weight: null })"
              >
                <Plus :size="16" /> معيار
              </button>
            </div>

            <div class="modal__footer">
              <button type="button" class="btn btn--ghost" @click="close">إلغاء</button>
              <button type="submit" class="btn btn--primary" :disabled="saving || !weightsOk">
                <span v-if="saving" class="spinner spinner--sm" />
                حفظ
              </button>
            </div>
          </form>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import { Plus, Trash2, X } from "lucide-vue-next";
import { useTalentStore } from "@/stores/talent";
import { useToast } from "@/composables/useToast";
import { getErrorMessage } from "@/utils/errors";
import type { ReviewCycle } from "@/types/talent";

type NumberField = number | string | null;

const props = defineProps<{ modelValue: boolean; cycle: ReviewCycle | null }>();
const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  saved: [cycle: ReviewCycle];
}>();

const store = useTalentStore();
const toast = useToast();
const saving = ref(false);
const open = computed(() => props.modelValue);

/** معايير مقترحة لدورة جديدة (تُعدَّل بحرية) */
const suggested = () => [
  { name: "جودة العمل", weight: 40 as NumberField },
  { name: "الالتزام والانضباط", weight: 30 as NumberField },
  { name: "التعاون والعمل الجماعي", weight: 30 as NumberField },
];

const form = reactive({
  name: "",
  periodStart: "",
  periodEnd: "",
  dueOn: "",
  criteria: suggested(),
});

watch(open, (value) => {
  if (!value) return;
  const c = props.cycle;
  Object.assign(form, {
    name: c?.name ?? "",
    periodStart: c?.periodStart ?? "",
    periodEnd: c?.periodEnd ?? "",
    dueOn: c?.dueOn ?? "",
    criteria: c
      ? c.criteria.map((x) => ({ name: x.name, weight: x.weight as NumberField }))
      : suggested(),
  });
});

const weightsTotal = computed(() =>
  form.criteria.reduce((sum, c) => sum + (Number(c.weight) || 0), 0),
);
const weightsOk = computed(() => weightsTotal.value === 100);

const close = () => emit("update:modelValue", false);

const save = async () => {
  saving.value = true;
  try {
    const payload = {
      name: form.name.trim(),
      periodStart: form.periodStart,
      periodEnd: form.periodEnd,
      dueOn: form.dueOn || null,
      criteria: form.criteria.map((c) => ({
        name: c.name.trim(),
        weight: Number(c.weight),
      })),
    };
    const saved = props.cycle
      ? await store.updateCycle(props.cycle.id, payload)
      : await store.createCycle(payload);
    toast.success("حُفظت دورة التقييم");
    emit("saved", saved);
    close();
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذّر حفظ الدورة"));
  } finally {
    saving.value = false;
  }
};
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.modal-cycle {
  max-width: 640px;
}
.modal-form {
  display: flex;
  flex-direction: column;
  gap: $space-4;
}
.grid-3 {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: $space-3;
  @include respond-to("md") {
    grid-template-columns: 1fr;
  }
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
.criteria {
  display: flex;
  flex-direction: column;
  gap: $space-2;
  &__head {
    @include flex(row, space-between, baseline, $space-2);
  }
}
.criterion {
  display: grid;
  grid-template-columns: 1fr 110px auto;
  gap: $space-2;
  align-items: center;
}
.add {
  align-self: flex-start;
}
.warn {
  color: $stb-warning;
  font-size: $font-size-sm;
}
</style>
