<!--
  وظيفة شاغرة: المسمى والقسم والفرع والعدد المطلوب ونوع التوظيف والموعد
  المستهدف. تبدأ مسودة ثم تُفتح لاستقبال المرشحين.
-->
<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="open" class="modal-overlay" @click.self="close">
        <div class="modal modal-opening">
          <div class="modal__header">
            <h3>{{ opening ? "تعديل الوظيفة" : "وظيفة شاغرة جديدة" }}</h3>
            <button class="btn btn--icon btn--ghost" aria-label="إغلاق" @click="close">
              <X :size="20" />
            </button>
          </div>

          <form class="modal-form" @submit.prevent="save">
            <div class="form-group">
              <label>المسمى الوظيفي *</label>
              <input v-model="form.title" class="form-input" required minlength="2" maxlength="150" />
            </div>
            <div class="grid-2">
              <div v-if="departments.departments.length" class="form-group">
                <label>القسم</label>
                <select v-model="form.departmentId" class="form-select">
                  <option value="">—</option>
                  <option v-for="d in departments.departments" :key="d.id" :value="d.id">
                    {{ d.name }}
                  </option>
                </select>
              </div>
              <div v-if="branches.hasMany" class="form-group">
                <label>الفرع</label>
                <select v-model="form.branchId" class="form-select">
                  <option value="">الشركة كلها</option>
                  <option v-for="b in branches.activeOptions" :key="b.id" :value="b.id">
                    {{ b.name }}
                  </option>
                </select>
              </div>
              <div class="form-group">
                <label>العدد المطلوب</label>
                <StbNumberInput v-model="form.headcount" class="form-input" step="1" min="1" />
              </div>
              <div class="form-group">
                <label>نوع التوظيف</label>
                <select v-model="form.employmentType" class="form-select">
                  <option v-for="(label, key) in EMPLOYMENT_TYPE_LABELS" :key="key" :value="key">
                    {{ label }}
                  </option>
                </select>
              </div>
              <div class="form-group">
                <label>الموعد المستهدف للتعيين</label>
                <StbDateInput v-model="form.targetDate" type="date" class="form-input" />
              </div>
            </div>
            <div class="form-group">
              <label>الوصف والمتطلبات</label>
              <textarea v-model="form.description" class="form-input" rows="4" maxlength="5000" />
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
import { useDepartmentsStore } from "@/stores/departments";
import { useBranchesStore } from "@/stores/branches";
import { useToast } from "@/composables/useToast";
import { getErrorMessage } from "@/utils/errors";
import type { EmploymentType, JobOpening } from "@/types/talent";

type NumberField = number | string | null;

const props = defineProps<{ modelValue: boolean; opening: JobOpening | null }>();
const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  saved: [opening: JobOpening];
}>();

const store = useTalentStore();
const departments = useDepartmentsStore();
const branches = useBranchesStore();
const toast = useToast();
const saving = ref(false);
const open = computed(() => props.modelValue);

const form = reactive({
  title: "",
  departmentId: "",
  branchId: "",
  headcount: 1 as NumberField,
  employmentType: "full_time" as EmploymentType,
  targetDate: "",
  description: "",
});

watch(open, (value) => {
  if (!value) return;
  const o = props.opening;
  Object.assign(form, {
    title: o?.title ?? "",
    departmentId: o?.departmentId ?? "",
    branchId: o?.branchId ?? "",
    headcount: o?.headcount ?? 1,
    employmentType: o?.employmentType ?? "full_time",
    targetDate: o?.targetDate ?? "",
    description: o?.description ?? "",
  });
  if (!departments.departments.length) departments.fetchAll().catch(() => undefined);
  branches.fetchOptions().catch(() => undefined);
});

const close = () => emit("update:modelValue", false);

const save = async () => {
  saving.value = true;
  try {
    const payload = {
      title: form.title.trim(),
      departmentId: form.departmentId || null,
      branchId: form.branchId || null,
      headcount: Number(form.headcount) || 1,
      employmentType: form.employmentType,
      targetDate: form.targetDate || null,
      description: form.description.trim() || null,
    };
    const saved = props.opening
      ? await store.updateOpening(props.opening.id, payload)
      : await store.createOpening(payload);
    toast.success("حُفظت الوظيفة");
    emit("saved", saved);
    close();
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذّر حفظ الوظيفة"));
  } finally {
    saving.value = false;
  }
};
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.modal-opening {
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
