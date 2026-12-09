<template>
  <div
    class="stb-date-input"
    :class="[
      attrs.class,
      {
        'stb-date-input--empty': !text,
        'stb-date-input--locked': isLocked,
      },
    ]"
    :style="attrs.style as StyleValue"
  >
    <!--
      خانة نصية يكتب فيها المستخدم الأرقام بنفسه (الفواصل تُضاف تلقائياً)، بترتيب
      سنة/شهر/يوم والساعة 12 ساعة. لا نعرض الحقل الأصلي لأن المتصفحات العربية
      تعرضه بحروف معكوسة وأرقام هندية وبترتيب لغة الجهاز.
      ltr للمجموعة كلها: "02:30" ثم "PM" على يمينها كما تُقرأ.
    -->
    <div class="stb-date-input__field" dir="ltr">
      <input
        ref="textInput"
        class="stb-date-input__text"
        type="text"
        inputmode="numeric"
        autocomplete="off"
        :placeholder="mask.placeholder"
        v-bind="textAttrs"
        :value="text"
        @input="onTextInput"
        @focus="onFocus"
        @blur="onBlur"
        @keydown="onKeydown"
      />
      <!-- mousedown.prevent: الضغط لا يسحب التركيز من الخانة فلا يُطلق خروجاً وهمياً -->
      <button
        v-if="withMeridiem"
        type="button"
        class="stb-date-input__meridiem"
        tabindex="-1"
        :disabled="isLocked"
        title="اضغط للتبديل، أو اكتب a / p"
        :aria-label="meridiem === 'AM' ? 'صباحاً — اضغط للتبديل' : 'مساءً — اضغط للتبديل'"
        @mousedown.prevent
        @click="toggleMeridiem"
      >
        {{ meridiem }}
      </button>
    </div>

    <button
      type="button"
      class="stb-date-input__picker-btn"
      tabindex="-1"
      :disabled="isLocked"
      :aria-label="type === 'time' ? 'اختيار الوقت' : 'اختيار من التقويم'"
      @click="openPicker"
    >
      <component :is="type === 'time' ? Clock : Calendar" :size="16" />
    </button>

    <!-- الحقل الأصلي مخفي: نستخدمه لفتح التقويم/الساعة فقط -->
    <input
      ref="pickerInput"
      class="stb-date-input__picker"
      :type="type"
      :value="modelValue ?? ''"
      :min="min ?? undefined"
      :max="max ?? undefined"
      tabindex="-1"
      aria-hidden="true"
      @input="onPickerInput"
      @change="onPickerChange"
    />
  </div>
</template>

<script setup lang="ts">
import {
  computed,
  nextTick,
  onMounted,
  ref,
  useAttrs,
  watch,
  type StyleValue,
} from "vue";
import { Calendar, Clock } from "lucide-vue-next";
import {
  DATE_MASKS,
  applyDateMask,
  dateValueToText,
  digitsRespectingSeparators,
  formatDateValue,
  hasMeridiem,
  maskDigitCount,
  meridiemOf,
  normalizeTypedHour,
  parseDateText,
  toLatinDigits,
  type DateMaskType,
  type Meridiem,
} from "~/utils/date-mask";

type DateInputType = DateMaskType;
type Listener = (event: Event) => void;

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    modelValue?: string | null;
    type?: DateInputType;
    /** أقل قيمة مسموحة بصيغة القيمة نفسها (2026-12-09) */
    min?: string | null;
    /** أكبر قيمة مسموحة */
    max?: string | null;
  }>(),
  { modelValue: "", type: "date", min: undefined, max: undefined },
);

const emit = defineEmits<{ "update:modelValue": [value: string] }>();

const attrs = useAttrs();
const textInput = ref<HTMLInputElement | null>(null);
const pickerInput = ref<HTMLInputElement | null>(null);

const mask = computed(() => DATE_MASKS[props.type]);
const totalDigits = computed(() => maskDigitCount(props.type));
const applyMask = (digits: string) => applyDateMask(props.type, digits);
const toText = (value: string | null | undefined) => dateValueToText(props.type, value);
const parseText = (value: string) => parseDateText(props.type, value, meridiem.value);
const showValue = (value: string) => formatDateValue(props.type, value);
const withMeridiem = computed(() => hasMeridiem(props.type));

// class/style للحاوية، والمستمعون نستدعيهم يدوياً في توقيتهم الصحيح
// (input عند تغيّر القيمة فعلاً، change عند الخروج أو الاختيار من التقويم).
const textAttrs = computed(() => {
  const {
    class: _class,
    style: _style,
    onInput: _onInput,
    onChange: _onChange,
    onBlur: _onBlur,
    onFocus: _onFocus,
    ...rest
  } = attrs;
  return rest;
});

const isLocked = computed(
  () =>
    (attrs.readonly !== undefined && attrs.readonly !== false) ||
    (attrs.disabled !== undefined && attrs.disabled !== false),
);

const callListener = (
  name: "onInput" | "onChange" | "onBlur" | "onFocus",
  event: Event,
) => {
  const listener = attrs[name] as Listener | Listener[] | undefined;
  if (Array.isArray(listener)) listener.forEach((fn) => fn(event));
  else listener?.(event);
};

// ── الحالة ──────────────────────────────────────────────────────────────────

const text = ref(toText(props.modelValue));
/** صباحاً/مساءً منفصلة عن الأرقام؛ تبقى كما هي عند تفريغ الخانة */
const meridiem = ref<Meridiem>(meridiemOf(props.type, props.modelValue));
let valueAtFocus = props.modelValue ?? "";

/** رسالة التحقق التي يعرضها المتصفح عند الحفظ (required يتكفل به المتصفح) */
const updateValidity = () => {
  const el = textInput.value;
  if (!el) return;
  const parsed = parseText(text.value);
  let message = "";
  if (parsed === null) {
    message = `اكتب ${props.type === "time" ? "الوقت" : "التاريخ"} كاملاً: ${mask.value.hint}`;
  } else if (parsed) {
    const { min, max } = props;
    if (min && parsed < min) message = `يجب ألا يكون قبل ${showValue(min)}`;
    else if (max && parsed > max) message = `يجب ألا يكون بعد ${showValue(max)}`;
  }
  el.setCustomValidity(message);
};

/**
 * آخر قيمة أرسلناها أو وصلتنا. props.modelValue لا يتحدّث إلا بعد إعادة رسم
 * الأب، فنحتاج نسخة فورية للمقارنة داخل نفس الحدث (خروج يكمّل ثم يطلق change).
 */
let current = props.modelValue ?? "";

const emitValue = (value: string, event: Event) => {
  current = value;
  emit("update:modelValue", value);
  callListener("onInput", event);
};

// تغيّر القيمة من الخارج (تحميل سجل، حساب تلقائي، تفريغ النموذج…)
watch(
  () => props.modelValue,
  (value) => {
    current = value ?? "";
    if (parseText(text.value) !== current) {
      text.value = toText(value);
      if (value) meridiem.value = meridiemOf(props.type, value);
    }
    nextTick(updateValidity);
  },
);
watch(() => [props.min, props.max], () => nextTick(updateValidity));
onMounted(updateValidity);

// ── الكتابة ─────────────────────────────────────────────────────────────────

const onTextInput = (event: Event) => {
  const el = event.target as HTMLInputElement;
  // أرقام لوحة المفاتيح العربية (٠١٢…) تُقبل كأنها 012…
  const raw = toLatinDigits(el.value);
  const caret = el.selectionStart ?? raw.length;
  const caretAtEnd = caret >= raw.length;
  const digitsBeforeCaret = raw.slice(0, caret).replace(/\D/g, "").length;

  const { inputType, data } = event as InputEvent;
  const pasted = inputType === "insertFromPaste" || inputType === "insertFromDrop";
  const typedSeparator =
    inputType === "insertText" && !!data && /^[\s/\-.:]$/.test(data);
  let digits = (
    pasted
      ? // اللصق قيمة كاملة: نكمّل جزأه الأخير أيضاً ("2026-7-4" → 2026/07/04)
        digitsRespectingSeparators(props.type, `${raw} `)
      : typedSeparator
        ? digitsRespectingSeparators(props.type, raw)
        : raw.replace(/\D/g, "")
  ).slice(0, totalDigits.value);

  // عند الإضافة فقط (لا الحذف): "14" → "02" PM، و"9" → "09"
  if (!inputType || inputType.startsWith("insert")) {
    const normalized = normalizeTypedHour(props.type, digits);
    digits = normalized.digits.slice(0, totalDigits.value);
    if (normalized.meridiem) meridiem.value = normalized.meridiem;
  }

  const formatted = applyMask(digits);
  text.value = formatted;
  el.value = formatted;

  // المؤشر يبقى بعد نفس عدد الأرقام حتى لا يقفز لآخر الخانة عند التعديل في الوسط
  if (!caretAtEnd && !pasted) {
    let pos = 0;
    let seen = 0;
    while (pos < formatted.length && seen < digitsBeforeCaret) {
      if (/\d/.test(formatted.charAt(pos))) seen += 1;
      pos += 1;
    }
    el.setSelectionRange(pos, pos);
  }

  commitText(event, false);
  updateValidity();
};

/**
 * يرسل قيمة النص إن كان كاملاً وتغيّر. مع `complete` يكمّل أولاً جزءاً أخيراً
 * من رقم واحد ("2026/1/5" → 2026/01/05، "01:5" → 01:05).
 * false إن بقي النص ناقصاً أو غير صالح.
 */
const commitText = (event: Event, complete: boolean): boolean => {
  let parsed = parseText(text.value);
  if (parsed === null && complete) {
    const padded = applyMask(
      digitsRespectingSeparators(props.type, `${text.value} `).slice(0, totalDigits.value),
    );
    parsed = parseText(padded);
    if (parsed !== null) text.value = padded;
  }
  if (parsed === null) return false;
  if (parsed !== current) emitValue(parsed, event);
  return true;
};

const fireChangeIfChanged = (event: Event) => {
  if (current === valueAtFocus) return;
  valueAtFocus = current;
  callListener("onChange", event);
};

const onFocus = (event: FocusEvent) => {
  valueAtFocus = current;
  callListener("onFocus", event);
};

/** عند الخروج: نكمّل ما يمكن إكماله، والناقص يرجع لآخر قيمة صالحة — ما تراه هو ما سيُحفظ */
const onBlur = (event: FocusEvent) => {
  if (!commitText(event, true)) {
    text.value = toText(current);
    if (current) meridiem.value = meridiemOf(props.type, current);
  }
  nextTick(updateValidity);
  fireChangeIfChanged(event);
  callListener("onBlur", event);
};

/**
 * Enter: يكمّل ويطبّق القيمة فوراً (للفلاتر بلا نموذج). التحقق متزامن هنا لأن
 * الحفظ بـ Enter يحدث بعد هذا الحدث مباشرة. الناقص لا يُرجَع بل يمنع الحفظ برسالته.
 */
const onEnter = (event: KeyboardEvent) => {
  commitText(event, true);
  updateValidity();
  fireChangeIfChanged(event);
};

// ── صباحاً / مساءً ──────────────────────────────────────────────────────────

/** حروف تبديل AM/PM من الكيبورد الإنجليزي والعربي */
const MERIDIEM_KEYS: Record<string, Meridiem> = {
  a: "AM",
  A: "AM",
  ص: "AM",
  p: "PM",
  P: "PM",
  م: "PM",
};

const setMeridiem = (next: Meridiem, event: Event) => {
  meridiem.value = next;
  commitText(event, false);
  updateValidity();
};

const onKeydown = (event: KeyboardEvent) => {
  if (event.key === "Enter") return onEnter(event);
  if (!withMeridiem.value || event.ctrlKey || event.metaKey || event.altKey) return;
  const next = MERIDIEM_KEYS[event.key];
  if (!next) return;
  event.preventDefault();
  if (!isLocked.value) setMeridiem(next, event);
};

/** زر AM/PM: يركّز الخانة أولاً ليُطلق change عند الخروج منها كالمعتاد */
const toggleMeridiem = (event: MouseEvent) => {
  if (isLocked.value) return;
  if (document.activeElement !== textInput.value) textInput.value?.focus();
  setMeridiem(meridiem.value === "AM" ? "PM" : "AM", event);
};

// ── التقويم ─────────────────────────────────────────────────────────────────

const openPicker = () => {
  if (isLocked.value) return;
  try {
    pickerInput.value?.showPicker();
  } catch {
    // متصفحات لا تدعم showPicker: الكتابة من الكيبورد تكفي
    textInput.value?.focus();
  }
};

const onPickerInput = (event: Event) => {
  const value = (event.target as HTMLInputElement).value;
  text.value = toText(value);
  if (value) meridiem.value = meridiemOf(props.type, value);
  if (value !== current) emitValue(value, event);
  nextTick(updateValidity);
};

const onPickerChange = (event: Event) => {
  valueAtFocus = current;
  callListener("onChange", event);
};

defineExpose({ focus: () => textInput.value?.focus() });
</script>

<style lang="scss" scoped>
.stb-date-input {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: $space-2;

  &:focus-within {
    border-color: $stb-focus-ring;
  }

  &--locked {
    cursor: not-allowed;

    .stb-date-input__text {
      cursor: not-allowed;
    }
  }
}

.stb-date-input__field {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: $space-1;
}

.stb-date-input__text {
  flex: 1;
  min-width: 0;
  padding: 0;
  margin: 0;
  border: 0;
  outline: none;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: right;
  font-variant-numeric: tabular-nums;

  &::placeholder {
    color: inherit;
    opacity: 0.45;
  }
}

.stb-date-input__meridiem {
  flex-shrink: 0;
  padding: 1px $space-1;
  border: 1px solid $stb-border;
  border-radius: $radius-sm;
  background: $stb-surface-2;
  color: inherit;
  font: inherit;
  font-size: $font-size-xs;
  font-weight: 600;
  line-height: 1.4;
  cursor: pointer;

  .stb-date-input--empty & {
    opacity: 0.6;
  }

  &:hover:not(:disabled) {
    border-color: $stb-accent;
    color: $stb-accent;
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }
}

.stb-date-input__picker-btn {
  display: inline-flex;
  flex-shrink: 0;
  padding: 0;
  border: 0;
  background: none;
  color: $stb-accent;
  opacity: 0.8;
  cursor: pointer;

  &:hover:not(:disabled) {
    opacity: 1;
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.4;
  }
}

// مخفي تحت الخانة كلها: التقويم يفتح بمحاذاتها ولا يعترض الكتابة أو النقر
.stb-date-input__picker {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  padding: 0;
  border: 0;
  opacity: 0;
  pointer-events: none;
}
</style>
