<template>
  <div class="form-group settle-date">
    <label>{{ label }} *</label>
    <div class="choices">
      <button
        type="button"
        class="choice"
        :class="{ 'is-active': mode === 'today' }"
        :disabled="disabled"
        @click="choose('today')"
      >
        اليوم
        <small>{{ formatDate(today) }}</small>
      </button>
      <button
        type="button"
        class="choice"
        :class="{ 'is-active': mode === 'contract' }"
        :disabled="disabled || !contractUsable"
        :title="contractHint"
        @click="choose('contract')"
      >
        نهاية العقد
        <small>{{ contractEnd ? formatDate(contractEnd) : "العقد مفتوح" }}</small>
      </button>
      <button
        type="button"
        class="choice"
        :class="{ 'is-active': mode === 'custom' }"
        :disabled="disabled"
        @click="choose('custom')"
      >
        تاريخ آخر
        <small>اليوم أو قبله</small>
      </button>
    </div>
    <StbDateInput
      v-if="mode === 'custom'"
      :model-value="modelValue"
      type="date"
      class="form-input"
      :max="today"
      :disabled="disabled"
      required
      @update:model-value="onCustom"
    />
    <small v-if="contractHint && !contractUsable" class="hint">
      {{ contractHint }}
    </small>
  </div>
</template>

<script setup lang="ts">
// تاريخ تسوية (نهاية الخدمة أو بدل الإجازة): اليوم، أو نهاية العقد، أو تاريخ
// سابق. لا يكون في المستقبل — السيرفر يرفضه أيضاً، فالحساب لما انقضى فعلاً.
import { computed, ref, watch } from "vue";
import { companyToday } from "@/utils/timezone";
import { dayOf } from "@/utils/contracts";

type Mode = "today" | "contract" | "custom";

const props = withDefaults(
  defineProps<{
    modelValue: string;
    /** تاريخ انتهاء عقد الموظف (إن وُجد) */
    contractEndDate?: string | null;
    label?: string;
    disabled?: boolean;
  }>(),
  { contractEndDate: null, label: "التاريخ", disabled: false },
);
const emit = defineEmits<{ "update:modelValue": [value: string] }>();

const today = companyToday();
const contractEnd = computed(() => dayOf(props.contractEndDate));
const contractUsable = computed(
  () => !!contractEnd.value && contractEnd.value <= today,
);
const contractHint = computed(() => {
  if (!contractEnd.value) return "";
  return contractEnd.value > today
    ? `ينتهي العقد في ${formatDate(contractEnd.value)} — تاريخ في المستقبل لا يُختار`
    : "";
});

const modeOf = (value: string): Mode => {
  if (!value || value === today) return "today";
  if (value === contractEnd.value && contractUsable.value) return "contract";
  return "custom";
};
const mode = ref<Mode>(modeOf(props.modelValue));

const choose = (next: Mode) => {
  mode.value = next;
  if (next === "today") emit("update:modelValue", today);
  else if (next === "contract" && contractEnd.value) {
    emit("update:modelValue", contractEnd.value);
  } else if (props.modelValue > today) {
    emit("update:modelValue", today);
  }
};

const onCustom = (value: string) => {
  // الكتابة باليد لا تتجاوز اليوم
  emit("update:modelValue", value && value > today ? today : value);
};

// موظف آخر: نهاية عقده تختلف — "نهاية العقد" تتبعه أو تعود لليوم
watch(contractEnd, () => {
  if (mode.value !== "contract") return;
  if (contractUsable.value && contractEnd.value) {
    emit("update:modelValue", contractEnd.value);
  } else {
    choose("today");
  }
});

// قيمة وصلت من خارج (فتح سجل للتعديل)
watch(
  () => props.modelValue,
  (value) => {
    const derived = modeOf(value);
    if (derived !== "custom" || mode.value !== "custom") mode.value = derived;
  },
);
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;

.choices {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: $space-2;
  margin-bottom: $space-2;
}
.choice {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: $space-2 $space-3;
  border: 1px solid $stb-border;
  border-radius: $radius-md;
  background: transparent;
  color: $stb-text-primary;
  font-weight: 600;
  cursor: pointer;

  small {
    font-weight: 400;
    font-size: $font-size-xs;
    color: $stb-text-muted;
  }
  &.is-active {
    border-color: $stb-accent;
    background: rgba($stb-accent, 0.08);
    color: $stb-accent;
  }
  &:disabled {
    cursor: not-allowed;
    opacity: 0.5;
  }
}
.hint {
  color: $stb-text-muted;
  font-size: $font-size-xs;
}
</style>
