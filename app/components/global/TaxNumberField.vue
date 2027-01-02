<!--
  حقل الرقم الضريبي بشكل دولة الشركة (طوله واسمه من السيرفر: auth.tax).
  الرقم المحفوظ من قبل لا يُعاد فحصه ما لم يتغير: لا يمنع حفظ باقي النموذج.
    <TaxNumberField v-model="form.taxNumber" />
-->
<template>
  <div class="form-group">
    <label :for="id">{{ rule.label }}</label>
    <input
      :id="id"
      ref="input"
      :value="modelValue"
      class="form-input"
      dir="ltr"
      :inputmode="rule.digitsOnly ? 'numeric' : 'text'"
      maxlength="30"
      :placeholder="placeholder ?? rule.hint"
      @input="onInput"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, useId, watch } from "vue";
import { useAuthStore } from "@/stores/auth";
import { isValidTaxNumber, taxNumberError } from "@/utils/tax";

const props = defineProps<{
  modelValue: string;
  /** بدل شرح الدولة (مثال: اتركه فارغاً إن كان غير مسجّل) */
  placeholder?: string;
}>();
const emit = defineEmits<{ "update:modelValue": [value: string] }>();

const auth = useAuthStore();
const rule = computed(() => auth.tax.taxNumber);
const id = useId();
const input = ref<HTMLInputElement | null>(null);

/** القيمة عند فتح النموذج، أو بعد أن يملأه صاحب الصفحة */
let initial = props.modelValue;
let typed = false;

/** رسالة المتصفح نفسها التي تظهر عند الحفظ */
const check = () => {
  const value = props.modelValue.trim();
  const ok =
    !value || value === initial || isValidTaxNumber(value, rule.value);
  input.value?.setCustomValidity(ok ? "" : taxNumberError(rule.value));
};
const onInput = (event: Event) => {
  typed = true;
  emit("update:modelValue", (event.target as HTMLInputElement).value.trim());
};

onMounted(check);
watch(
  () => [props.modelValue, rule.value] as const,
  () => {
    if (!typed) initial = props.modelValue;
    typed = false;
    check();
  },
  { flush: "post" },
);
</script>
