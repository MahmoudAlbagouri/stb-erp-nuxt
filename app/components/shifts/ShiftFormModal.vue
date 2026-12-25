<!--
  نافذة الوردية: موعدها، وشكلها (عادية، بفترتين، مرنة)، واستراحتها، ويوم قصير من
  الأسبوع، وموعد رمضان. تعديل المواعيد يسري من يوم تختاره: ما قبله يبقى على
  المواعيد القديمة في كل التقارير والمسيرات.
-->
<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="open" class="modal-overlay" @click.self="close">
        <div class="modal modal-shift">
          <div class="modal__header">
            <h3>
              <Clock :size="20" class="modal-icon" />
              {{ shift ? "تعديل الوردية" : "إضافة وردية" }}
            </h3>
            <button
              class="btn btn--icon btn--ghost"
              aria-label="إغلاق"
              @click="close"
            >
              <X :size="20" />
            </button>
          </div>

          <form class="modal-form" @submit.prevent="submit">
            <div class="form-group">
              <label>اسم الوردية *</label>
              <input
                v-model="form.name"
                class="form-input"
                required
                maxlength="100"
                placeholder="مثال: الصباحية"
              />
            </div>

            <div class="form-group">
              <label>شكل الوردية</label>
              <div class="kinds">
                <label
                  v-for="k in KINDS"
                  :key="k.value"
                  :class="['kind', { active: kind === k.value }]"
                >
                  <input v-model="kind" type="radio" :value="k.value" />
                  <strong>{{ k.label }}</strong>
                  <small>{{ k.hint }}</small>
                </label>
              </div>
            </div>

            <div class="grid-2">
              <div class="form-group">
                <label>{{
                  kind === "flexible" ? "أول موعد حضور *" : "البداية *"
                }}</label>
                <StbDateInput
                  v-model="form.startTime"
                  type="time"
                  class="form-input"
                  required
                />
              </div>
              <div class="form-group">
                <label>{{
                  kind === "flexible" ? "آخر موعد انصراف *" : "النهاية *"
                }}</label>
                <StbDateInput
                  v-model="form.endTime"
                  type="time"
                  class="form-input"
                  required
                />
              </div>
            </div>

            <div v-if="kind === 'split'" class="grid-2">
              <div class="form-group">
                <label>بداية الفترة الثانية *</label>
                <StbDateInput
                  v-model="form.secondStart"
                  type="time"
                  class="form-input"
                  required
                />
              </div>
              <div class="form-group">
                <label>نهاية الفترة الثانية *</label>
                <StbDateInput
                  v-model="form.secondEnd"
                  type="time"
                  class="form-input"
                  required
                />
              </div>
            </div>

            <div v-if="kind === 'flexible'" class="grid-2">
              <div class="form-group">
                <label>آخر موعد حضور *</label>
                <StbDateInput
                  v-model="form.latestStart"
                  type="time"
                  class="form-input"
                  required
                />
                <small class="form-hint">بعده يُحسب تأخيراً</small>
              </div>
              <div class="form-group">
                <label>ساعات العمل المطلوبة *</label>
                <StbNumberInput
                  v-model="requiredHours"
                  min="1"
                  max="24"
                  step="0.5"
                  class="form-input"
                  required
                />
              </div>
            </div>

            <div class="grid-2">
              <div class="form-group">
                <label>فترة السماح (دقائق)</label>
                <StbNumberInput
                  v-model.number="form.gracePeriod"
                  min="0"
                  max="120"
                  class="form-input"
                  required
                />
              </div>
              <div class="form-group">
                <label>استراحة غير مدفوعة (دقائق)</label>
                <StbNumberInput
                  v-model.number="form.breakMinutes"
                  min="0"
                  max="240"
                  class="form-input"
                />
                <small class="form-hint">
                  لا تُحسب عملاً في يوم أطول من خمس ساعات
                </small>
              </div>
            </div>

            <div class="form-group">
              <label>أيام الراحة</label>
              <select v-model="offDaysMode" class="form-select">
                <option value="company">أيام راحة الشركة</option>
                <option value="custom">أيام خاصة بهذه الوردية</option>
              </select>
              <div v-if="offDaysMode === 'custom'" class="days">
                <label
                  v-for="d in WEEKDAYS"
                  :key="d.value"
                  class="checkbox-label day"
                >
                  <input
                    v-model="form.offDays"
                    type="checkbox"
                    :value="d.value"
                  />
                  {{ d.label }}
                </label>
              </div>
            </div>

            <!-- يوم قصير -->
            <div v-if="kind !== 'flexible'" class="form-group">
              <div class="row-head">
                <label>موعد مختلف ليوم من الأسبوع</label>
                <button
                  v-if="weekdayRows.length < 6"
                  type="button"
                  class="btn btn--sm btn--ghost"
                  @click="addWeekday"
                >
                  <Plus :size="14" /> يوم
                </button>
              </div>
              <div v-for="(row, i) in weekdayRows" :key="i" class="weekday-row">
                <select v-model.number="row.day" class="form-select">
                  <option v-for="d in WEEKDAYS" :key="d.value" :value="d.value">
                    {{ d.label }}
                  </option>
                </select>
                <StbDateInput
                  v-model="row.start"
                  type="time"
                  class="form-input"
                  required
                />
                <StbDateInput
                  v-model="row.end"
                  type="time"
                  class="form-input"
                  required
                />
                <button
                  type="button"
                  class="btn btn--icon btn--ghost"
                  aria-label="حذف"
                  @click="weekdayRows.splice(i, 1)"
                >
                  <Trash2 :size="14" />
                </button>
              </div>
              <small v-if="!weekdayRows.length" class="form-hint">
                مثل خميس ينتهي مبكراً. يكون اليوم بفترة واحدة.
              </small>
            </div>

            <!-- رمضان -->
            <div class="form-group">
              <label>موعد رمضان</label>
              <div class="grid-2">
                <StbDateInput
                  v-model="form.ramadanStart"
                  type="time"
                  class="form-input"
                />
                <StbDateInput
                  v-model="form.ramadanEnd"
                  type="time"
                  class="form-input"
                />
              </div>
              <small class="form-hint">
                يسري في فترة رمضان المسجلة في إعدادات الحضور، بفترة واحدة وبلا
                استراحة. اتركهما لنفس الموعد.
              </small>
            </div>

            <div v-if="shift && timesChanged" class="form-group apply-from">
              <label>تسري المواعيد الجديدة من</label>
              <StbDateInput
                v-model="applyFrom"
                type="date"
                class="form-input"
                :max="today"
                required
              />
              <small class="form-hint">
                الأيام قبله تبقى على المواعيد القديمة. يوم في فترة مقفلة أو شهر
                صُرف راتبه لا يتغير.
              </small>
            </div>

            <div v-if="overnight" class="info-note">
              <Info :size="15" />
              <span>وردية ليلية: تمتد لليوم التالي وتُحسب ليومها الأول.</span>
            </div>

            <div class="modal__footer">
              <button type="button" class="btn btn--ghost" @click="close">
                إلغاء
              </button>
              <button
                type="submit"
                class="btn btn--primary"
                :disabled="submitting"
              >
                <span v-if="submitting" class="spinner spinner--sm" />
                <span v-else>{{ shift ? "حفظ" : "إضافة" }}</span>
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
import { Clock, Info, Plus, Trash2, X } from "lucide-vue-next";
import {
  useShiftsStore,
  type CreateShiftPayload,
  type Shift,
  type WeekdayTime,
} from "@/stores/shifts";
import { useToast } from "@/composables/useToast";

const props = defineProps<{ open: boolean; shift: Shift | null }>();
const emit = defineEmits<{ close: []; saved: [Shift] }>();

const store = useShiftsStore();
const toast = useToast();

type Kind = "fixed" | "split" | "flexible";
const KINDS: { value: Kind; label: string; hint: string }[] = [
  { value: "fixed", label: "عادية", hint: "موعد حضور وانصراف" },
  { value: "split", label: "بفترتين", hint: "صباحية ومسائية" },
  { value: "flexible", label: "مرنة", hint: "ساعات مطلوبة بموعد مرن" },
];

const today = companyToday();
const kind = ref<Kind>("fixed");
const offDaysMode = ref<"company" | "custom">("company");
const requiredHours = ref<number | string>(8);
const applyFrom = ref(today);
const submitting = ref(false);
const weekdayRows = ref<{ day: number; start: string; end: string }[]>([]);

const blank = () => ({
  name: "",
  startTime: "",
  endTime: "",
  gracePeriod: 15,
  breakMinutes: 0,
  offDays: [] as number[],
  secondStart: "",
  secondEnd: "",
  latestStart: "",
  ramadanStart: "",
  ramadanEnd: "",
});
const form = reactive(blank());

const fill = (shift: Shift | null) => {
  Object.assign(form, blank());
  weekdayRows.value = [];
  applyFrom.value = today;
  if (!shift) {
    kind.value = "fixed";
    offDaysMode.value = "company";
    requiredHours.value = 8;
    return;
  }
  Object.assign(form, {
    name: shift.name,
    startTime: shift.startTime.slice(0, 5),
    endTime: shift.endTime.slice(0, 5),
    gracePeriod: shift.gracePeriod,
    breakMinutes: shift.breakMinutes ?? 0,
    offDays: [...(shift.offDays ?? [])],
    secondStart: shift.secondStart?.slice(0, 5) ?? "",
    secondEnd: shift.secondEnd?.slice(0, 5) ?? "",
    latestStart: shift.latestStart?.slice(0, 5) ?? "",
    ramadanStart: shift.ramadanStart?.slice(0, 5) ?? "",
    ramadanEnd: shift.ramadanEnd?.slice(0, 5) ?? "",
  });
  kind.value = shift.flexible ? "flexible" : shift.secondStart ? "split" : "fixed";
  offDaysMode.value = shift.offDays == null ? "company" : "custom";
  requiredHours.value = shift.requiredMinutes ? shift.requiredMinutes / 60 : 8;
  weekdayRows.value = Object.entries(shift.weekdayTimes ?? {})
    .filter((entry): entry is [string, WeekdayTime] => !!entry[1])
    .map(([day, t]) => ({
      day: Number(day),
      start: t.start.slice(0, 5),
      end: t.end.slice(0, 5),
    }));
};

watch(
  () => [props.open, props.shift] as const,
  ([open]) => {
    if (open) fill(props.shift);
  },
  { immediate: true },
);

const addWeekday = () => {
  const used = new Set(weekdayRows.value.map((r) => r.day));
  const day = [4, 3, 2, 1, 0, 6, 5].find((d) => !used.has(d)) ?? 4;
  weekdayRows.value.push({ day, start: form.startTime, end: "" });
};

const orNull = (value: string) => value || null;

const payload = computed<CreateShiftPayload>(() => {
  const weekdayTimes: Record<string, WeekdayTime> = {};
  for (const row of weekdayRows.value) {
    weekdayTimes[String(row.day)] = { start: row.start, end: row.end };
  }
  return {
    name: form.name.trim(),
    startTime: form.startTime,
    endTime: form.endTime,
    gracePeriod: Number(form.gracePeriod) || 0,
    breakMinutes: Number(form.breakMinutes) || 0,
    offDays: offDaysMode.value === "custom" ? form.offDays : null,
    secondStart: kind.value === "split" ? orNull(form.secondStart) : null,
    secondEnd: kind.value === "split" ? orNull(form.secondEnd) : null,
    flexible: kind.value === "flexible",
    latestStart: kind.value === "flexible" ? orNull(form.latestStart) : null,
    requiredMinutes:
      kind.value === "flexible"
        ? Math.round(Number(requiredHours.value) * 60)
        : null,
    weekdayTimes:
      kind.value !== "flexible" && weekdayRows.value.length
        ? weekdayTimes
        : null,
    ramadanStart: orNull(form.ramadanStart),
    ramadanEnd: orNull(form.ramadanEnd),
  };
});

/** ما يغيّر حساب الأيام (لا الاسم): يحتاج تاريخ سريان */
const TIME_KEYS = [
  "startTime",
  "endTime",
  "gracePeriod",
  "breakMinutes",
  "offDays",
  "secondStart",
  "secondEnd",
  "flexible",
  "latestStart",
  "requiredMinutes",
  "weekdayTimes",
  "ramadanStart",
  "ramadanEnd",
] as const;
const timesChanged = computed(() => {
  if (!props.shift) return false;
  const before: Record<string, unknown> = {
    ...props.shift,
    startTime: props.shift.startTime.slice(0, 5),
    endTime: props.shift.endTime.slice(0, 5),
  };
  const norm = (v: unknown) =>
    JSON.stringify(typeof v === "string" ? v.slice(0, 5) : (v ?? null));
  return TIME_KEYS.some(
    (key) => norm(before[key]) !== norm(payload.value[key]),
  );
});

const overnight = computed(
  () => !!form.startTime && !!form.endTime && form.endTime <= form.startTime,
);

const close = () => emit("close");

const submit = async () => {
  if (offDaysMode.value === "custom" && form.offDays.length === 7) {
    toast.error("لا بد من يوم عمل واحد على الأقل في الأسبوع");
    return;
  }
  const days = weekdayRows.value.map((r) => r.day);
  if (new Set(days).size !== days.length) {
    toast.error("كل يوم من الأسبوع مرة واحدة");
    return;
  }
  submitting.value = true;
  try {
    const saved = props.shift
      ? await store.update(props.shift.id, {
          ...payload.value,
          ...(timesChanged.value ? { applyFrom: applyFrom.value } : {}),
        })
      : await store.create(payload.value);
    toast.success(props.shift ? "حُفظت الوردية" : "أُضيفت الوردية");
    emit("saved", saved);
    close();
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر حفظ الوردية"));
  } finally {
    submitting.value = false;
  }
};
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.modal-shift {
  max-width: 560px;
  max-height: 92vh;
  overflow-y: auto;
  @include scrollbar;
}
.modal-form {
  display: flex;
  flex-direction: column;
  gap: $space-4;
}
.modal-icon {
  color: $stb-accent;
  margin-left: $space-2;
}
.grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: $space-3;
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
.form-hint {
  color: $stb-text-muted;
  font-size: $font-size-xs;
}
.kinds {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: $space-2;
}
.kind {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: $space-2 $space-3;
  border: 1px solid $stb-border;
  border-radius: $radius-md;
  cursor: pointer;
  input {
    display: none;
  }
  strong {
    font-size: $font-size-sm;
    color: $stb-text-primary;
  }
  small {
    font-size: $font-size-xs;
    color: $stb-text-muted;
  }
  &.active {
    border-color: $stb-accent;
    background: rgba($stb-accent, 0.06);
  }
}
.days {
  display: flex;
  flex-wrap: wrap;
  gap: $space-2;
  margin-top: $space-2;
}
.day {
  padding: $space-1 $space-3;
  border: 1px solid $stb-border;
  border-radius: $radius-md;
}
.row-head {
  @include flex(row, center, space-between, $space-2);
}
.weekday-row {
  display: grid;
  grid-template-columns: 1.2fr 1fr 1fr auto;
  gap: $space-2;
  align-items: center;
}
.apply-from {
  padding: $space-3;
  border: 1px dashed rgba($stb-accent, 0.4);
  border-radius: $radius-md;
}
.info-note {
  @include flex(row, flex-start, flex-start, $space-2);
  padding: $space-3;
  background: rgba($stb-accent, 0.06);
  border: 1px solid rgba($stb-accent, 0.2);
  border-radius: $radius-md;
  font-size: $font-size-sm;
  color: $stb-text-secondary;
  svg {
    flex-shrink: 0;
    color: $stb-accent;
  }
}
</style>
