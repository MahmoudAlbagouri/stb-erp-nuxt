<!--
  EmployeePicker — اختيار موظف بالبحث (الاسم أو الكود) بدل القائمة المنسدلة
  الطويلة. القائمة المختصرة من مخزن الموظفين (تعمل بلا صلاحية «عرض الموظفين»)،
  أو من ‎employees‎ حين تكون للنموذج قائمته (من لم يُضف لهم عقد مثلاً). منتهي
  الخدمة لا يظهر إلا بـ include-former.

  <EmployeePicker v-model="form.employeeId" required />
-->
<template>
  <PosPartyPicker
    ref="picker"
    inline
    :model-value="modelValue ?? ''"
    :options="options"
    :placeholder="placeholder"
    :allow-empty="allowEmpty"
    :empty-label="emptyLabel"
    :required="required"
    :disabled="disabled"
    @update:model-value="pick"
  />
  <small v-if="store.optionsError" class="form-hint text-danger">
    {{ store.optionsError }}
  </small>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from "vue";
import PosPartyPicker from "@/components/global/PosPartyPicker.vue";
import { useEmployeesStore } from "@/stores/employees";

interface PickableEmployee {
  id: string;
  fullName: string;
  employeeCode?: string | null;
  jobTitle?: string | null;
  status?: string | null;
}

const props = withDefaults(
  defineProps<{
    modelValue: string | null | undefined;
    employees?: PickableEmployee[];
    /** يستبعده من القائمة (الموظف نفسه عند اختيار مديره) */
    excludeId?: string | null;
    includeFormer?: boolean;
    placeholder?: string;
    allowEmpty?: boolean;
    emptyLabel?: string;
    required?: boolean;
    disabled?: boolean;
  }>(),
  {
    employees: undefined,
    excludeId: null,
    includeFormer: false,
    placeholder: "ابحث باسم الموظف أو كوده...",
    allowEmpty: false,
    emptyLabel: "بلا اختيار",
    required: false,
    disabled: false,
  },
);

const emit = defineEmits<{
  "update:modelValue": [id: string];
  /** اختاره المستخدم بيده */
  change: [id: string];
}>();

const store = useEmployeesStore();
const picker = ref<InstanceType<typeof PosPartyPicker> | null>(null);

const options = computed(() =>
  ((props.employees ?? store.options) as PickableEmployee[])
    .filter(
      (e) =>
        e.id === props.modelValue ||
        (e.id !== props.excludeId &&
          (props.includeFormer || e.status !== "terminated")),
    )
    .map((e) => ({
      id: e.id,
      name: e.fullName,
      phone: null,
      code: e.employeeCode ?? null,
      sub: [e.employeeCode, e.jobTitle].filter(Boolean).join(" · "),
    })),
);

const pick = async (id: string) => {
  emit("update:modelValue", id);
  await nextTick();
  emit("change", id);
};

onMounted(() => {
  void store.fetchOptions();
});

defineExpose({ focus: () => picker.value?.focus() });
</script>
