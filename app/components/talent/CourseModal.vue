<!--
  دورة تدريبية: العنوان والجهة والنوع والموعد، والساعات والتكلفة يوم الحدث
  (تكلفة التدريب لكل موظف تُقرأ منها لاحقاً).
-->
<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="open" class="modal-overlay" @click.self="close">
        <div class="modal modal-course">
          <div class="modal__header">
            <h3>{{ course ? "تعديل الدورة" : "دورة تدريبية جديدة" }}</h3>
            <button class="btn btn--icon btn--ghost" aria-label="إغلاق" @click="close">
              <X :size="20" />
            </button>
          </div>

          <form class="modal-form" @submit.prevent="save">
            <div class="form-group">
              <label>العنوان *</label>
              <input v-model="form.title" class="form-input" required minlength="2" maxlength="150" />
            </div>
            <div class="grid-2">
              <div class="form-group">
                <label>الجهة المدرّبة</label>
                <input v-model="form.provider" class="form-input" maxlength="150" />
              </div>
              <div class="form-group">
                <label>النوع</label>
                <select v-model="form.mode" class="form-select">
                  <option v-for="(label, key) in COURSE_MODE_LABELS" :key="key" :value="key">
                    {{ label }}
                  </option>
                </select>
              </div>
              <div class="form-group">
                <label>تبدأ *</label>
                <StbDateInput v-model="form.startsOn" type="date" class="form-input" required />
              </div>
              <div class="form-group">
                <label>تنتهي *</label>
                <StbDateInput v-model="form.endsOn" type="date" class="form-input" required />
              </div>
              <div class="form-group">
                <label>عدد الساعات</label>
                <StbNumberInput v-model="form.hours" class="form-input" />
              </div>
              <div class="form-group">
                <label>التكلفة الإجمالية</label>
                <StbNumberInput v-model="form.cost" class="form-input" />
              </div>
            </div>
            <div class="form-group">
              <label>المكان</label>
              <input v-model="form.location" class="form-input" maxlength="150" />
            </div>
            <div class="form-group">
              <label>ملاحظات</label>
              <textarea v-model="form.notes" class="form-input" rows="2" maxlength="2000" />
            </div>

            <div class="modal__footer">
              <button type="button" class="btn btn--ghost" @click="close">إلغاء</button>
              <button type="submit" class="btn btn--primary" :disabled="saving">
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
import { X } from "lucide-vue-next";
import { useTalentStore } from "@/stores/talent";
import { useToast } from "@/composables/useToast";
import { getErrorMessage } from "@/utils/errors";
import type { CourseMode, TrainingCourse } from "@/types/talent";

type NumberField = number | string | null;

const props = defineProps<{ modelValue: boolean; course: TrainingCourse | null }>();
const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  saved: [course: TrainingCourse];
}>();

const store = useTalentStore();
const toast = useToast();
const saving = ref(false);
const open = computed(() => props.modelValue);

const form = reactive({
  title: "",
  provider: "",
  mode: "internal" as CourseMode,
  startsOn: "",
  endsOn: "",
  hours: null as NumberField,
  cost: null as NumberField,
  location: "",
  notes: "",
});

watch(open, (value) => {
  if (!value) return;
  const c = props.course;
  Object.assign(form, {
    title: c?.title ?? "",
    provider: c?.provider ?? "",
    mode: c?.mode ?? "internal",
    startsOn: c?.startsOn ?? "",
    endsOn: c?.endsOn ?? "",
    hours: c?.hours ?? null,
    cost: c?.cost ?? null,
    location: c?.location ?? "",
    notes: c?.notes ?? "",
  });
});

const numberOrNull = (value: NumberField) =>
  value === null || value === "" ? null : Number(value);

const close = () => emit("update:modelValue", false);

const save = async () => {
  saving.value = true;
  try {
    const payload = {
      title: form.title.trim(),
      provider: form.provider.trim() || null,
      mode: form.mode,
      startsOn: form.startsOn,
      endsOn: form.endsOn,
      hours: numberOrNull(form.hours),
      cost: numberOrNull(form.cost),
      location: form.location.trim() || null,
      notes: form.notes.trim() || null,
    };
    const saved = props.course
      ? await store.updateCourse(props.course.id, payload)
      : await store.createCourse(payload);
    toast.success("حُفظت الدورة");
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

.modal-course {
  max-width: 600px;
}
.modal-form {
  display: flex;
  flex-direction: column;
  gap: $space-4;
}
.grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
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
</style>
