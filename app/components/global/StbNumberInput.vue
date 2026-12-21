<template>
  <input
    ref="inputEl"
    type="text"
    :inputmode="allowsDecimals ? 'decimal' : 'numeric'"
    autocomplete="off"
    @input="onInput"
  />
</template>

<script setup lang="ts">
/**
 * بديل <input type="number">: المتصفحات العربية تعرض حقل number الأصلي بأرقام
 * هندية (٣٠) ولا يمكن تغيير ذلك بالـ CSS أو lang. هذا الحقل نصّي يقبل الأرقام
 * فقط ويعرضها دائماً لاتينية، مع تحقق min / max / step / required.
 *
 * step هنا **دقة لا قفزة** (الحقل نصّي بلا أسهم): step="1" أو أكبر = عدد صحيح،
 * step="0.01" = خانتان عشريتان بحد أقصى، step="any" = بلا قيد. لا نطلب أن تكون
 * القيمة مضاعفاً للخطوة ولا نقيسها من min كالحقل الأصلي — ذلك كان يرفض 3257
 * مع step="100"، ويرفض كل عدد صحيح مع min="0.0001" و step="1".
 */
import { computed, onMounted, ref, useAttrs, watch } from "vue";

const props = defineProps<{ modelValue?: number | string | null }>();
const emit = defineEmits<{ "update:modelValue": [value: string] }>();

const attrs = useAttrs();
const inputEl = ref<HTMLInputElement | null>(null);

const toLimit = (value: unknown): number | null => {
  if (value === undefined || value === null || value === "") return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
};

const min = computed(() => toLimit(attrs.min));
const max = computed(() => toLimit(attrs.max));
// كالحقل الأصلي: الخطوة الافتراضية 1 (أعداد صحيحة) ما لم يُحدَّد step
const step = computed(() =>
  attrs.step === "any" ? null : (toLimit(attrs.step) ?? 1),
);
const allowsDecimals = computed(
  () => step.value === null || !Number.isInteger(step.value),
);
const allowsNegative = computed(() => min.value === null || min.value < 0);

const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

/** يحوّل الأرقام الهندية/الفارسية إلى لاتينية ويزيل أي محرف غير رقمي */
const sanitize = (raw: string): string => {
  let text = raw
    .replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String(PERSIAN_DIGITS.indexOf(d)))
    .replace(/[٫,،]/g, ".");

  const negative = allowsNegative.value && text.trim().startsWith("-");
  text = text.replace(allowsDecimals.value ? /[^0-9.]/g : /[^0-9]/g, "");

  const firstDot = text.indexOf(".");
  if (firstDot !== -1) {
    text =
      text.slice(0, firstDot + 1) + text.slice(firstDot + 1).replace(/\./g, "");
  }
  return negative ? `-${text}` : text;
};

/** خانات الدقة التي تسمح بها الخطوة: 1 أو 100 ← 0، و0.01 ← 2، و1e-7 ← 7 */
const stepDecimals = (stepValue: number): number => {
  const [mantissa = "", exponent = "0"] = String(stepValue)
    .toLowerCase()
    .split("e");
  const fraction = mantissa.split(".")[1] ?? "";
  return Math.max(0, fraction.length - Number(exponent));
};

/** خانات النص المكتوب بعد العلامة العشرية (بلا الأصفار الزائدة في آخره) */
const textDecimals = (text: string): number =>
  (text.split(".")[1] ?? "").replace(/0+$/, "").length;

const validationMessage = (text: string): string => {
  if (text === "") return ""; // required يتولاه المتصفح
  const value = Number(text);
  if (!Number.isFinite(value)) return "يرجى إدخال رقم صحيح";
  if (min.value !== null && value < min.value)
    return `يجب أن تكون القيمة ${min.value} أو أكثر`;
  if (max.value !== null && value > max.value)
    return `يجب أن تكون القيمة ${max.value} أو أقل`;
  if (step.value !== null) {
    // مقارنة نصية لا حسابية: لا أخطاء فاصلة عائمة مع المبالغ الكبيرة
    const allowed = stepDecimals(step.value);
    if (textDecimals(text) > allowed)
      return allowed === 0
        ? "يرجى إدخال عدد صحيح"
        : `أقصى عدد خانات بعد العلامة العشرية ${allowed}`;
  }
  return "";
};

const syncValidity = () => {
  const el = inputEl.value;
  if (el) el.setCustomValidity(validationMessage(el.value));
};

const onInput = (event: Event) => {
  const el = event.target as HTMLInputElement;
  const clean = sanitize(el.value);
  if (clean !== el.value) el.value = clean;
  syncValidity();
  emit("update:modelValue", clean);
};

/**
 * مزامنة القيمة القادمة من الأب مع الحقل. أثناء الكتابة لا نعيد كتابة النص إذا
 * كان يساوي القيمة عددياً — حتى لا تُحذف الفاصلة العشرية في "12." مع v-model.number
 */
const syncValue = () => {
  const el = inputEl.value;
  if (!el) return;
  const next =
    props.modelValue === null || props.modelValue === undefined
      ? ""
      : String(props.modelValue);
  const isTyping = document.activeElement === el;
  const sameNumber =
    el.value !== "" && next !== "" && Number(el.value) === Number(next);
  if (el.value !== next && !(isTyping && sameNumber)) el.value = next;
  syncValidity();
};

onMounted(syncValue);
watch(() => props.modelValue, syncValue, { flush: "post" });
watch([min, max, step], syncValidity, { flush: "post" });
</script>
