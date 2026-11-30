<!--
  التأمينات الاجتماعية في نموذج الراتب: خاضع أم لا، ونسبة خاصة به إن وُجدت، مع
  معاينة ما يُخصم منه وما على المنشأة (من الأساسي وبدل السكن فقط).
-->
<template>
  <div v-if="policy" class="ins-fields">
    <label class="ins-fields__toggle">
      <input
        type="checkbox"
        :checked="enrolled"
        @change="
          emit('update:enrolled', ($event.target as HTMLInputElement).checked)
        "
      />
      <span>
        <strong>خاضع للتأمينات الاجتماعية</strong>
        <small>
          {{
            policy.insuranceEnabled
              ? "تُخصم نسبته من الأساسي وبدل السكن في كل مسير"
              : "التأمينات غير مفعّلة في إعدادات الموارد البشرية"
          }}
        </small>
      </span>
    </label>

    <template v-if="enrolled && policy.insuranceEnabled">
      <div class="ins-fields__rates">
        <div class="form-group">
          <label>نسبة الموظف %</label>
          <StbNumberInput
            :model-value="employeeRate ?? ''"
            min="0"
            max="50"
            step="0.25"
            class="form-input"
            :placeholder="String(defaults.employee)"
            @update:model-value="emit('update:employeeRate', toRate($event))"
          />
        </div>
        <div class="form-group">
          <label>نسبة المنشأة %</label>
          <StbNumberInput
            :model-value="employerRate ?? ''"
            min="0"
            max="50"
            step="0.25"
            class="form-input"
            :placeholder="String(defaults.employer)"
            @update:model-value="emit('update:employerRate', toRate($event))"
          />
        </div>
      </div>
      <p class="ins-fields__preview">
        الوعاء {{ formatCurrency(preview.base) }} — يُخصم منه
        <strong>{{ formatCurrency(preview.employee) }}</strong>
        وعلى المنشأة <strong>{{ formatCurrency(preview.employer) }}</strong>
        شهرياً
      </p>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted } from "vue";
import { useHrSettingsStore } from "@/stores/hrSettings";

const props = defineProps<{
  enrolled: boolean;
  employeeRate: number | null;
  employerRate: number | null;
  basic: number;
  housing: number;
  nationality: string;
}>();
const emit = defineEmits<{
  "update:enrolled": [value: boolean];
  "update:employeeRate": [value: number | null];
  "update:employerRate": [value: number | null];
}>();

const store = useHrSettingsStore();
const policy = computed(() => store.policy);
onMounted(() => {
  store.fetch().catch(() => undefined);
});

const toRate = (value: unknown): number | null =>
  value === "" || value === null || value === undefined || Number.isNaN(Number(value))
    ? null
    : Number(value);

const defaults = computed(() => {
  const p = policy.value;
  if (!p || props.nationality === "outside_sponsorship") {
    return { employee: 0, employer: 0 };
  }
  return props.nationality === "saudi"
    ? { employee: p.saudiEmployeeRate, employer: p.saudiEmployerRate }
    : { employee: p.nonSaudiEmployeeRate, employer: p.nonSaudiEmployerRate };
});

/** معاينة: السيرفر يعيد حسابها في المسير */
const preview = computed(() => {
  const p = policy.value;
  let base = props.basic + props.housing;
  if (!p || base <= 0 || props.nationality === "outside_sponsorship") {
    return { base: 0, employee: 0, employer: 0 };
  }
  if (p.insuranceMinBase !== null) base = Math.max(base, p.insuranceMinBase);
  if (p.insuranceMaxBase !== null) base = Math.min(base, p.insuranceMaxBase);
  const share = (rate: number) => roundMoney((base * rate) / 100);
  return {
    base,
    employee: share(props.employeeRate ?? defaults.value.employee),
    employer: share(props.employerRate ?? defaults.value.employer),
  };
});
</script>

<style lang="scss" scoped>
@use "~/assets/scss/mixins" as *;

.ins-fields {
  display: flex;
  flex-direction: column;
  gap: $space-3;
  padding: $space-3;
  border: 1px solid $stb-border;
  border-radius: $radius-md;
  background: $stb-surface;

  &__toggle {
    @include flex(row, flex-start, flex-start, $space-2);
    cursor: pointer;

    input {
      margin-top: 4px;
      accent-color: $stb-primary;
    }

    strong {
      display: block;
      font-size: $font-size-sm;
      font-weight: 600;
    }

    small {
      color: $stb-text-muted;
      font-size: $font-size-xs;
    }
  }

  &__rates {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: $space-3;
  }

  &__preview {
    margin: 0;
    color: $stb-text-secondary;
    font-size: $font-size-xs;
    font-variant-numeric: tabular-nums;

    strong {
      color: $stb-text-primary;
      font-weight: 600;
    }
  }
}
</style>
