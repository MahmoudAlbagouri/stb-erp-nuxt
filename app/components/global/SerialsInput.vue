<!--
  إدخال الأرقام التسلسلية (IMEI / سيريال) لسطر مستند: رقم في كل سطر، والماسح
  يكتب الرقم ثم Enter فينزل لسطر جديد. يُظهر العدد مقابل المطلوب.
  الأرقام تُنظَّف بنفس قاعدة السيرفر (utils/serials).
-->
<template>
  <div class="serial-input" :class="{ 'is-short': short }">
    <textarea
      v-model="text"
      class="form-input form-input--sm"
      rows="2"
      dir="ltr"
      :placeholder="placeholder"
      @blur="tidy"
    />
    <small class="serial-input__count">
      <ScanBarcode :size="12" />
      <template v-if="expected">
        {{ serials.length }} / {{ formatNumber(expected) }}
      </template>
      <template v-else>{{ serials.length }} رقم</template>
      <span v-if="required && short"> — مطلوبة كاملة</span>
    </small>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { ScanBarcode } from "lucide-vue-next";
import { splitSerials } from "@/utils/serials";

const props = withDefaults(
  defineProps<{
    modelValue?: string[] | null;
    /** العدد المطلوب (الكمية بوحدة الأساس) */
    expected?: number;
    /** إلزامية (الشراء) أم اختيارية (البيع والمرتجع) */
    required?: boolean;
    placeholder?: string;
  }>(),
  {
    modelValue: () => [],
    expected: 0,
    required: false,
    placeholder: "الأرقام التسلسلية — رقم في كل سطر",
  },
);

const emit = defineEmits<{ "update:modelValue": [value: string[]] }>();

const text = ref((props.modelValue ?? []).join("\n"));
const serials = computed(() => splitSerials(text.value));

const short = computed(
  () =>
    props.expected > 0 &&
    Number.isInteger(props.expected) &&
    serials.value.length !== props.expected,
);

watch(serials, (value) => emit("update:modelValue", value));

// قيمة من الخارج (تحميل مسودة) تختلف عمّا في الحقل
watch(
  () => props.modelValue,
  (value) => {
    const incoming = value ?? [];
    if (incoming.join("\n") !== serials.value.join("\n")) {
      text.value = incoming.join("\n");
    }
  },
);

/** عند الخروج من الحقل: الأرقام نظيفة ومرتبة سطراً سطراً */
const tidy = () => {
  text.value = serials.value.join("\n");
};
</script>
