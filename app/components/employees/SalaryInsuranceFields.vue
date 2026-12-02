<!--
  تأمينات الموظف في نموذج الراتب بقانون دولة الشركة: خاضع أم لا، نظامه (قديم أو
  جديد)، أجر اشتراكه المسجّل إن اختلف، ونسبة خاصة إن وُجدت — مع معاينة ما يُخصم منه
  وما على المنشأة من السيرفر (نفس حساب المسير).
-->
<template>
  <div v-if="insurance" class="ins-fields">
    <label class="ins-fields__toggle">
      <input
        type="checkbox"
        :checked="enrolled"
        @change="
          emit('update:enrolled', ($event.target as HTMLInputElement).checked)
        "
      />
      <span>
        <strong>مشترك في {{ insurance.name }}</strong>
        <small>
          {{
            insurance.enabled
              ? `تُخصم نسبته من ${WAGE_BASE_LABEL[wageBase]} في كل مسير`
              : "غير مفعّلة في إعدادات الموارد البشرية"
          }}
        </small>
      </span>
    </label>

    <template v-if="enrolled && insurance.enabled">
      <p v-if="noScheme" class="ins-fields__hint">
        {{ noScheme }}
      </p>
      <div v-if="cohorts.length > 1" class="form-group">
        <label>نظام التأمين</label>
        <select
          class="form-select"
          :value="cohort ?? cohorts[0]!.key"
          @change="
            emit('update:cohort', ($event.target as HTMLSelectElement).value)
          "
        >
          <option v-for="c in cohorts" :key="c.key" :value="c.key">
            {{ c.name }} ({{ c.employee }}% / {{ c.employer }}%)
          </option>
        </select>
        <small v-if="selected?.hint" class="ins-fields__hint">{{
          selected.hint
        }}</small>
      </div>

      <div class="ins-fields__rates">
        <div class="form-group">
          <label>أجر الاشتراك المسجّل</label>
          <StbNumberInput
            :model-value="wage ?? ''"
            min="0"
            class="form-input"
            :placeholder="
              preview?.base ? formatCurrency(preview.base) : 'من الراتب'
            "
            @update:model-value="emit('update:wage', toNumber($event))"
          />
        </div>
        <div class="form-group">
          <label>نسبة خاصة للموظف %</label>
          <StbNumberInput
            :model-value="employeeRate ?? ''"
            min="0"
            max="50"
            step="0.25"
            class="form-input"
            :placeholder="String(lawRates.employee)"
            @update:model-value="emit('update:employeeRate', toNumber($event))"
          />
        </div>
        <div class="form-group">
          <label>نسبة خاصة للمنشأة %</label>
          <StbNumberInput
            :model-value="employerRate ?? ''"
            min="0"
            max="50"
            step="0.25"
            class="form-input"
            :placeholder="String(lawRates.employer)"
            @update:model-value="emit('update:employerRate', toNumber($event))"
          />
        </div>
      </div>

      <div v-if="preview?.lines.length" class="ins-fields__preview">
        <p>
          يُخصم منه <strong>{{ formatCurrency(preview.employee) }}</strong> وعلى
          المنشأة
          <strong>{{ formatCurrency(preview.employer) }}</strong> شهرياً
        </p>
        <ul v-if="preview.lines.length > 1">
          <li v-for="line in preview.lines" :key="line.key">
            <span>{{ line.name }}</span>
            <span>
              <bdi dir="ltr"
                >{{ line.employeeRate }}% + {{ line.employerRate }}%</bdi
              >
              من {{ formatCurrency(line.base) }}
            </span>
          </li>
        </ul>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { useLaborStore } from "@/stores/labor";
import type { InsuranceShares } from "@/types/labor";
import type { NationalityType } from "@/types";

const props = defineProps<{
  enrolled: boolean;
  cohort: string | null;
  wage: number | null;
  employeeRate: number | null;
  employerRate: number | null;
  basic: number;
  housing: number;
  total: number;
  nationality: string;
}>();
const emit = defineEmits<{
  "update:enrolled": [value: boolean];
  "update:cohort": [value: string | null];
  "update:wage": [value: number | null];
  "update:employeeRate": [value: number | null];
  "update:employerRate": [value: number | null];
}>();

const store = useLaborStore();
const { law, nationalityLabel } = useLabor();
const insurance = computed(() => law.value?.insurance ?? null);
const custom = computed(() => insurance.value?.custom ?? null);

const group = computed<"citizen" | "expat" | null>(() =>
  props.nationality === "saudi"
    ? "citizen"
    : props.nationality === "non_saudi"
      ? "expat"
      : null,
);
const cohorts = computed(() =>
  group.value && !custom.value ? (insurance.value?.[group.value] ?? []) : [],
);
const selected = computed(
  () =>
    cohorts.value.find((c) => c.key === props.cohort) ??
    cohorts.value[0] ??
    null,
);
const wageBase = computed(
  () => custom.value?.base ?? insurance.value?.base ?? "total",
);
/** النسبة التي تحل الخاصة محلها */
const lawRates = computed(() =>
  custom.value && group.value
    ? custom.value[group.value]
    : { employee: selected.value?.employee ?? 0, employer: selected.value?.employer ?? 0 },
);
const noScheme = computed(() => {
  if (!props.nationality || custom.value || cohorts.value.length) return "";
  return group.value
    ? `${nationalityLabel(props.nationality)}: لا تأمينات عليه في ${law.value?.countryName}. إن كان مشتركاً بنظام دولته (مثل الخليجي) فاكتب نسبتيه.`
    : "ليس على تأمينات المنشأة.";
});

const toNumber = (value: unknown): number | null =>
  value === "" ||
  value === null ||
  value === undefined ||
  Number.isNaN(Number(value))
    ? null
    : Number(value);

// الفئة تغيّرت: نظام الفئة الأخرى لا يخصه
watch(group, (_next, before) => {
  if (before !== undefined && props.cohort) emit("update:cohort", null);
});

// ─── المعاينة من السيرفر ───
const preview = ref<InsuranceShares | null>(null);
let timer: ReturnType<typeof setTimeout> | null = null;
let run = 0;
const load = async () => {
  const current = ++run;
  if (!insurance.value?.enabled || !props.enrolled || !group.value) {
    preview.value = null;
    return;
  }
  try {
    const shares = await store.previewInsurance({
      nationalityType: props.nationality as NationalityType,
      basicSalary: props.basic,
      housingAllowance: props.housing,
      totalSalary: props.total,
      insuranceCohort: props.cohort,
      insuranceWage: props.wage,
      insuranceEmployeeRate: props.employeeRate,
      insuranceEmployerRate: props.employerRate,
    });
    if (current === run) preview.value = shares;
  } catch {
    if (current === run) preview.value = null;
  }
};
watch(
  () => [
    insurance.value,
    props.enrolled,
    props.cohort,
    props.wage,
    props.employeeRate,
    props.employerRate,
    props.basic,
    props.housing,
    props.total,
    props.nationality,
  ],
  () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(load, 350);
  },
  { immediate: true },
);
onBeforeUnmount(() => {
  if (timer) clearTimeout(timer);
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
    grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
    gap: $space-3;
  }

  &__hint {
    margin: 0;
    color: $stb-text-muted;
    font-size: $font-size-xs;
  }

  &__preview {
    color: $stb-text-secondary;
    font-size: $font-size-sm;

    p {
      margin: 0;
    }

    strong {
      color: $stb-text-primary;
      font-weight: 600;
    }

    ul {
      margin: $space-2 0 0;
      padding: 0;
      list-style: none;
    }

    li {
      @include flex(row, baseline, space-between, $space-3);
      padding: 3px 0;
      color: $stb-text-muted;
      font-size: $font-size-xs;
      font-variant-numeric: tabular-nums;
    }
  }
}
</style>
