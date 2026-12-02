<!--
  ضريبة الدخل في نموذج الراتب بقانون دولة الشركة: معاملته الضريبية، تأمينه الخاص،
  وما مضى من سنته قبل النظام — مع ضريبته وصافيه لشهر كامل من السيرفر (نفس حساب
  المسير). لا يظهر في دولة لا يحسب النظام ضريبة رواتبها.
-->
<template>
  <div v-if="tax" class="tax-fields">
    <div class="tax-fields__head">
      <strong>{{ tax.name }}</strong>
      <small>{{
        tax.enabled ? tax.law : "غير مفعّلة في إعدادات الموارد البشرية"
      }}</small>
    </div>

    <template v-if="tax.enabled">
      <div class="tax-fields__grid">
        <div class="form-group">
          <label>معاملته الضريبية</label>
          <select
            class="form-select"
            :value="category"
            @change="
              category = ($event.target as HTMLSelectElement)
                .value as TaxCategory
            "
          >
            <option
              v-for="(label, key) in TAX_CATEGORY_LABEL"
              :key="key"
              :value="key"
            >
              {{ label }}
            </option>
          </select>
          <small>{{ categoryHint }}</small>
        </div>
        <div v-if="cumulative" class="form-group">
          <label>تأمينه الخاص شهرياً</label>
          <StbNumberInput
            :model-value="privateInsurance ?? ''"
            min="0"
            class="form-input"
            placeholder="لا يوجد"
            @update:model-value="privateInsurance = orNull($event)"
          />
        </div>
      </div>

      <template v-if="cumulative">
        <label class="tax-fields__toggle">
          <input
            type="checkbox"
            :checked="!!opening"
            @change="
              toggleOpening(($event.target as HTMLInputElement).checked)
            "
          />
          <span>
            قبض رواتب هذه السنة قبل أول مسير بالضريبة
            <small
              >من شركته السابقة أو من مسيرات خارج النظام: بدونها يُحسب له إعفاء
              وشرائح شهور لا تخصه</small
            >
          </span>
        </label>
        <div v-if="opening" class="tax-fields__grid">
          <div class="form-group">
            <label>السنة</label>
            <StbNumberInput
              :model-value="opening.year"
              min="2000"
              max="2100"
              class="form-input"
              @update:model-value="setOpening({ year: Number($event) || 0 })"
            />
          </div>
          <div class="form-group">
            <label>أيام خدمته (الشهر 30)</label>
            <StbNumberInput
              :model-value="opening.days"
              min="0"
              max="360"
              class="form-input"
              @update:model-value="setOpening({ days: Number($event) || 0 })"
            />
          </div>
          <div class="form-group">
            <label>وعاؤه بعد التأمينات</label>
            <StbNumberInput
              :model-value="opening.base"
              min="0"
              class="form-input"
              @update:model-value="setOpening({ base: Number($event) || 0 })"
            />
          </div>
          <div class="form-group">
            <label>ضريبة خُصمت منه</label>
            <StbNumberInput
              :model-value="opening.tax"
              min="0"
              class="form-input"
              @update:model-value="setOpening({ tax: Number($event) || 0 })"
            />
          </div>
        </div>
      </template>

      <div v-if="preview?.tax" class="tax-fields__preview">
        <p>
          صافيه لشهر كامل <strong>{{ formatCurrency(preview.net) }}</strong>
        </p>
        <ul>
          <li>
            <span>إجمالي الراتب</span>
            <span>{{ formatCurrency(preview.tax.taxable) }}</span>
          </li>
          <li v-if="preview.insurance.employee">
            <span>{{ insuranceName }}</span>
            <span>{{ formatCurrency(preview.insurance.employee) }}</span>
          </li>
          <li>
            <span>
              {{ preview.tax.name }}
              <template v-if="cumulative"
                >(الخاضع في السنة
                {{ formatCurrency(preview.tax.annualNet, 0) }})</template
              >
            </span>
            <span>{{ formatCurrency(preview.tax.tax) }}</span>
          </li>
          <li v-for="levy in preview.levies" :key="levy.key">
            <span>{{ levy.name }}</span>
            <span>{{ formatCurrency(levy.amount) }}</span>
          </li>
        </ul>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { useLaborStore } from "@/stores/labor";
import type { PayPreview, TaxCategory, TaxOpening } from "@/types/labor";
import type { NationalityType } from "@/types";

/** الراتب كما في النموذج: منه المعاينة */
export interface DraftSalary {
  nationality: string;
  basic: number;
  housing: number;
  total: number;
  enrolled: boolean;
  cohort: string | null;
  wage: number | null;
  employeeRate: number | null;
  employerRate: number | null;
}

const props = defineProps<{ pay: DraftSalary }>();
const category = defineModel<TaxCategory>("category", { required: true });
const privateInsurance = defineModel<number | null>("privateInsurance", {
  required: true,
});
const opening = defineModel<TaxOpening | null>("opening", { required: true });

const store = useLaborStore();
const { law, insuranceName } = useLabor();
const tax = computed(() => law.value?.incomeTax ?? null);
/** تُحسب من أول السنة (لا نسبة واحدة ولا إعفاء) */
const cumulative = computed(
  () => category.value === "main" || category.value === "disabled",
);
const categoryHint = computed(() => {
  if (!tax.value) return "";
  if (category.value === "secondary") {
    return `${tax.value.secondaryRate}% من كل ما يقبضه هنا، بلا إعفاء ولا شرائح`;
  }
  if (category.value === "exempt") return "لا تُخصم منه ضريبة";
  const exemption =
    category.value === "disabled"
      ? tax.value.disabledExemption
      : tax.value.exemption;
  return `إعفاء سنوي ${formatCurrency(exemption, 0)}`;
});

const orNull = (value: unknown): number | null =>
  value === "" ||
  value === null ||
  value === undefined ||
  Number.isNaN(Number(value))
    ? null
    : Number(value);

const toggleOpening = (on: boolean) => {
  opening.value = on
    ? {
        year: Number(law.value?.month.slice(0, 4)) || new Date().getFullYear(),
        days: 0,
        base: 0,
        tax: 0,
      }
    : null;
};
const setOpening = (patch: Partial<TaxOpening>) => {
  if (opening.value) opening.value = { ...opening.value, ...patch };
};

// ─── المعاينة من السيرفر ───
const preview = ref<PayPreview | null>(null);
let timer: ReturnType<typeof setTimeout> | null = null;
let run = 0;
const load = async () => {
  const current = ++run;
  const { pay } = props;
  if (!tax.value?.enabled || !pay.nationality || !pay.total) {
    preview.value = null;
    return;
  }
  try {
    const result = await store.previewPay({
      nationalityType: pay.nationality as NationalityType,
      basicSalary: pay.basic,
      housingAllowance: pay.housing,
      totalSalary: pay.total,
      insuranceEnrolled: pay.enrolled,
      insuranceCohort: pay.cohort,
      insuranceWage: pay.wage,
      insuranceEmployeeRate: pay.employeeRate,
      insuranceEmployerRate: pay.employerRate,
      taxCategory: category.value,
      taxPrivateInsurance: privateInsurance.value,
    });
    if (current === run) preview.value = result;
  } catch {
    if (current === run) preview.value = null;
  }
};
watch(
  () => [
    tax.value,
    category.value,
    privateInsurance.value,
    ...Object.values(props.pay),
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

.tax-fields {
  display: flex;
  flex-direction: column;
  gap: $space-3;
  padding: $space-3;
  border: 1px solid $stb-border;
  border-radius: $radius-md;
  background: $stb-surface;

  small {
    color: $stb-text-muted;
    font-size: $font-size-xs;
  }

  &__head {
    strong {
      display: block;
      font-size: $font-size-sm;
      font-weight: 600;
    }
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: $space-3;
  }

  &__toggle {
    @include flex(row, flex-start, flex-start, $space-2);
    font-size: $font-size-sm;
    cursor: pointer;

    input {
      margin-top: 4px;
      accent-color: $stb-primary;
    }

    small {
      display: block;
    }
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
