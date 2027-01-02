<!--
  إعدادات الموارد البشرية: التأمينات، ضريبة الرواتب، حد خصم السلف والقروض وسقف القرض، مهلة
  الطلبات، دورة الاعتماد حسب الهيكل، تنبيه التأخر، ومدة سجل التدقيق.
-->
<template>
  <div class="page-container hr-settings">
    <div class="page-header">
      <div class="page-header__title">
        <h1>إعدادات الموارد البشرية</h1>
        <p>القواعد التي تُحسب بها الرواتب وتُقبل بها الطلبات وتُعتمد</p>
      </div>
      <div class="page-header__actions">
        <AuditButton
          v-if="auth.tenantId"
          entity="hr_settings"
          :entity-id="auth.tenantId"
          name="إعدادات الموارد البشرية"
        />
      </div>
    </div>

    <div v-if="!loaded" class="empty-state">
      <span v-if="!error" class="spinner spinner--lg" />
      <p v-else>{{ error }}</p>
    </div>

    <form v-else @submit.prevent="save">
      <InsuranceSettings v-if="law" v-model="insurance" :law="law" />

      <IncomeTaxSettings
        v-if="law?.salaryTax"
        v-model="form.incomeTaxEnabled"
        :law="law"
      />

      <section class="card">
        <h2>أجر اليوم</h2>
        <div class="grid">
          <div class="form-group">
            <label>يُحسب من</label>
            <select v-model="form.dayRateWage" class="form-select">
              <option value="basic">الراتب الأساسي</option>
              <option value="total">إجمالي الراتب بالبدلات</option>
            </select>
          </div>
          <div class="form-group">
            <label>أيام الشهر</label>
            <select v-model="form.dayRateDivisor" class="form-select">
              <option value="thirty">30 يوماً لكل شهر</option>
              <option value="calendar">أيام الشهر الفعلية</option>
            </select>
          </div>
        </div>
        <small>
          به يُخصم الغياب والإجازة بلا راتب، ويُصرف راتب من التحق أو أنهى خدمته
          خلال الشهر عن أيامه.
        </small>
      </section>

      <section class="card">
        <h2>السلف والقروض</h2>
        <div class="grid">
          <div class="form-group">
            <label>أقصى خصم شهري % من إجمالي الراتب</label>
            <StbNumberInput
              v-model="form.debtDeductionPercent"
              min="1"
              max="100"
              class="form-input"
              :placeholder="String(defaultDebtPercent)"
            />
            <small>السلف والقروض معاً</small>
            <small>{{ debtPercentHint }}</small>
          </div>
          <div class="form-group">
            <label>أقل قيمة لقرض ({{ currencyLabel() }})</label>
            <StbNumberInput
              v-model="form.minLoanAmount"
              min="0"
              class="form-input"
              :placeholder="law?.minLoan ? String(law.minLoan) : 'بلا حد'"
            />
            <small>{{ minLoanHint }}</small>
          </div>
        </div>
        <p id="debt-excess" class="modes-label">
          لو زادت أقساط الموظف عن الحد الشهري
        </p>
        <div class="modes" role="radiogroup" aria-labelledby="debt-excess">
          <label
            v-for="mode in DEBT_EXCESS"
            :key="mode.value"
            class="mode"
            :class="{ 'is-active': form.debtExcess === mode.value }"
          >
            <input
              v-model="form.debtExcess"
              type="radio"
              name="debt-excess"
              :value="mode.value"
            />
            <span>
              <strong>{{ mode.label }}</strong>
              <small>{{ mode.hint }}</small>
            </span>
          </label>
        </div>
        <HrNote v-if="form.debtExcess === 'deduct' && law?.loanDeduction">
          للعلم: قد يزيد ما يُخصم في الشهر على حد {{ law.countryName }} ({{
            law.loanDeduction.percent
          }}%).
        </HrNote>
        <p v-if="law && !law.eos?.accrues" class="hint">
          قانون {{ law.countryName }} لا يُراكم مكافأة نهاية خدمة على المنشأة،
          فلا يُقاس القرض عليها.
        </p>
        <label v-else class="switch">
          <input v-model="form.loanEosLimit" type="checkbox" />
          <span
            >القرض لا يتجاوز مكافأة نهاية الخدمة المستحقة — إلا لمن يملك صلاحية
            «تجاوز سقف القرض»</span
          >
        </label>
      </section>

      <section class="card">
        <h2>الطلبات ودورة اعتمادها</h2>
        <div class="grid">
          <div class="form-group">
            <label>يقدّم الموظف طلباته بعد (يوم من التحاقه)</label>
            <StbNumberInput
              v-model="form.requestEligibilityDays"
              min="0"
              max="365"
              class="form-input"
            />
            <small>وتُخصَّص لموظف بعينه من ملفه أو عند إنشائه</small>
          </div>
        </div>
        <div class="modes">
          <label
            v-for="mode in MODES"
            :key="mode.value"
            class="mode"
            :class="{ 'is-active': form.approvalMode === mode.value }"
          >
            <input
              v-model="form.approvalMode"
              type="radio"
              name="approval-mode"
              :value="mode.value"
            />
            <span>
              <strong>{{ mode.label }}</strong>
              <small>{{ mode.hint }}</small>
            </span>
          </label>
        </div>
        <div v-if="form.approvalMode === 'sequential'" class="grid">
          <div class="form-group">
            <label>كم مستوى من المديرين قبل الاعتماد النهائي</label>
            <StbNumberInput
              v-model="form.approvalLevels"
              min="1"
              max="5"
              class="form-input"
            />
          </div>
        </div>
        <label class="switch">
          <input v-model="form.departmentHeadApproves" type="checkbox" />
          <span
            >مدير القسم يعرض طلبات موظفي قسمه ويعتمدها — قسمه فقط. ويصله طلب من لا
            مدير مباشر له في الهيكل
            <small
              >يُحدَّد رئيس كل قسم من صفحة الأقسام، ويحتاج حساب دخول نشطاً. في
              الدورة المتتابعة يغني قراره عن مستويات المديرين تحته، ويبقى الاعتماد
              النهائي لصاحب الصلاحية</small
            ></span
          >
        </label>
        <DepartmentHeadsPanel :enabled="form.departmentHeadApproves" />
      </section>

      <section class="card">
        <h2>الحضور والتدقيق</h2>
        <label class="switch">
          <input v-model="form.notifyLate" type="checkbox" />
          <span
            >تنبيه المدير المباشر ومن يتابع الحضور بالموظف المتأخر أو الذي لم
            يحضر</span
          >
        </label>
        <div class="grid">
          <div class="form-group">
            <label>يبقى سجل التدقيق (شهر)</label>
            <StbNumberInput
              v-model="form.auditRetentionMonths"
              min="3"
              max="120"
              class="form-input"
            />
          </div>
        </div>
      </section>

      <section class="card">
        <h2>ملفات رواتب البنوك</h2>
        <p class="hint">
          بيانات المنشأة في نظام حماية الأجور: يطلبها ملف SIF الإماراتي، وتبقى
          فارغة لغيره.
        </p>
        <div class="grid">
          <div class="form-group">
            <label>رقم المنشأة في وزارة الموارد البشرية</label>
            <input
              v-model="form.wpsEmployerId"
              class="form-input"
              dir="ltr"
              inputmode="numeric"
              maxlength="13"
              placeholder="13 رقماً"
            />
          </div>
          <div class="form-group">
            <label>رمز توجيه بنك المنشأة</label>
            <input
              v-model="form.wpsRoutingCode"
              class="form-input"
              dir="ltr"
              inputmode="numeric"
              maxlength="9"
              placeholder="9 أرقام"
            />
          </div>
          <div class="form-group">
            <label>مرجع المنشأة (اختياري)</label>
            <input
              v-model="form.wpsReference"
              class="form-input"
              dir="ltr"
              maxlength="35"
            />
          </div>
        </div>
      </section>

      <div class="actions">
        <button class="btn btn--primary" :disabled="saving">
          <span v-if="saving" class="spinner spinner--sm" />
          <template v-else>حفظ الإعدادات</template>
        </button>
      </div>
    </form>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import IncomeTaxSettings from "@/components/hr/IncomeTaxSettings.vue";
import DepartmentHeadsPanel from "@/components/departments/DepartmentHeadsPanel.vue";
import HrNote from "@/components/hr/money/HrNote.vue";
import InsuranceSettings, {
  type InsuranceForm,
} from "@/components/hr/InsuranceSettings.vue";
import { useLaborStore } from "@/stores/labor";
import { useAuthStore } from "@/stores/auth";
import { useHrSettingsStore } from "@/stores/hrSettings";
import { useToast } from "@/composables/useToast";
import type { HrPolicy } from "@/types/hr";

definePageMeta({ middleware: "auth" });

const DEBT_EXCESS: {
  value: HrPolicy["debtExcess"];
  label: string;
  hint: string;
}[] = [
  {
    value: "defer",
    label: "يُرحَّل الزائد للشهر التالي",
    hint: "يُخصم من الراتب حتى الحد فقط، والباقي على المسير القادم",
  },
  {
    value: "deduct",
    label: "يُخصم كاملاً مع تنبيه",
    hint: "يُخصم القسط كله إن اتسع له الراتب، ويظهر تنبيه في مراجعة المسير",
  },
];
const MODES: { value: HrPolicy["approvalMode"]; label: string; hint: string }[] =
  [
    {
      value: "single",
      label: "قرار واحد يكفي",
      hint: "يقرر المدير المباشر (أو من فوقه في الهيكل) أو صاحب صلاحية الاعتماد، أيهما أسبق",
    },
    {
      value: "sequential",
      label: "المدير ثم صاحب الصلاحية",
      hint: "يوافق المدير المباشر أولاً، ثم يصل الطلب لصاحب صلاحية الاعتماد",
    },
  ];

const store = useHrSettingsStore();
const auth = useAuthStore();
const toast = useToast();

const loaded = ref(false);
const error = ref("");
const saving = ref(false);
const laborStore = useLaborStore();
const { law } = useLabor();

const insurance = ref<InsuranceForm>({
  insuranceEnabled: false,
  insuranceMode: "law",
  insuranceBase: null,
  citizenEmployeeRate: 0,
  citizenEmployerRate: 0,
  expatEmployeeRate: 0,
  expatEmployerRate: 0,
  insuranceMinBase: null,
  insuranceMaxBase: null,
});
const form = reactive({
  incomeTaxEnabled: false,
  minLoanAmount: null as number | string | null,
  dayRateWage: "basic" as HrPolicy["dayRateWage"],
  dayRateDivisor: "thirty" as HrPolicy["dayRateDivisor"],
  debtDeductionPercent: null as number | string | null,
  debtExcess: "defer" as HrPolicy["debtExcess"],
  loanEosLimit: true,
  requestEligibilityDays: 5,
  approvalMode: "single" as HrPolicy["approvalMode"],
  approvalLevels: 1,
  departmentHeadApproves: false,
  notifyLate: true,
  auditRetentionMonths: 24,
  wpsEmployerId: null as string | null,
  wpsRoutingCode: null as string | null,
  wpsReference: null as string | null,
});
const textOrNull = (value: string | null) => value?.trim() || null;

const orNull = (value: unknown): number | null =>
  value === "" || value === null || value === undefined ? null : Number(value);
/** بلا نسبة تحددها الشركة: حد قانون دولتها، أو 25% حيث لا حد */
const defaultDebtPercent = computed(
  () => law.value?.loanDeduction?.percent ?? 25,
);
const debtPercentHint = computed(() => {
  const own = orNull(form.debtDeductionPercent);
  const legal = law.value?.loanDeduction;
  if (own === null) {
    return legal
      ? `فارغ = حد ${law.value!.countryName}: ${legal.percent}% (${legal.law})`
      : `فارغ = ${defaultDebtPercent.value}%`;
  }
  return legal && own !== legal.percent
    ? `رقم شركتك. للعلم: حد ${law.value!.countryName} ${legal.percent}% (${legal.law})`
    : "رقم شركتك";
});
const minLoanHint = computed(() => {
  const own = orNull(form.minLoanAmount);
  if (own === 0) return "0 = يُقبل أي مبلغ";
  if (own !== null) return "رقم شركتك، بدل المعتاد في دولتك";
  return law.value?.minLoan
    ? `فارغ = المعتاد في ${law.value.countryName}: ${formatCurrency(law.value.minLoan)}`
    : "فارغ = يُقبل أي مبلغ";
});

const fill = (policy: HrPolicy) => {
  for (const key of Object.keys(insurance.value) as (keyof InsuranceForm)[]) {
    insurance.value = { ...insurance.value, [key]: policy[key] };
  }
  for (const key of Object.keys(form) as (keyof typeof form)[]) {
    Object.assign(form, { [key]: policy[key] });
  }
  if (policy.debtDeductionAuto) form.debtDeductionPercent = null;
};

onMounted(async () => {
  try {
    const [policy] = await Promise.all([
      store.fetch(true),
      laborStore.fetch(true),
    ]);
    fill(policy);
    loaded.value = true;
  } catch (e) {
    error.value = getErrorMessage(e, "تعذر تحميل الإعدادات");
  }
});

const save = async () => {
  saving.value = true;
  try {
    fill(
      await store.update({
        ...insurance.value,
        // بلا ضريبة يحسبها النظام لا يُرسل المفتاح: يبقى على قانون الدولة
        ...(law.value?.incomeTax && {
          incomeTaxEnabled: form.incomeTaxEnabled,
        }),
        minLoanAmount: orNull(form.minLoanAmount),
        dayRateWage: form.dayRateWage,
        dayRateDivisor: form.dayRateDivisor,
        debtDeductionPercent: orNull(form.debtDeductionPercent),
        debtExcess: form.debtExcess,
        loanEosLimit: form.loanEosLimit,
        requestEligibilityDays: Number(form.requestEligibilityDays),
        approvalMode: form.approvalMode,
        approvalLevels: Number(form.approvalLevels),
        departmentHeadApproves: form.departmentHeadApproves,
        notifyLate: form.notifyLate,
        auditRetentionMonths: Number(form.auditRetentionMonths),
        wpsEmployerId: textOrNull(form.wpsEmployerId),
        wpsRoutingCode: textOrNull(form.wpsRoutingCode),
        wpsReference: textOrNull(form.wpsReference),
      }),
    );
    // ما تعرضه بقية الشاشات من قانون الدولة يتبع ما حُفظ
    await laborStore.fetch(true);
    toast.success("حُفظت الإعدادات");
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر حفظ الإعدادات"));
  } finally {
    saving.value = false;
  }
};
</script>

<style lang="scss" scoped>
@use "~/assets/scss/mixins" as *;

.hr-settings {
  max-width: 920px;

  form {
    display: flex;
    flex-direction: column;
    gap: $space-4;
  }

  .card {
    display: flex;
    flex-direction: column;
    gap: $space-4;
    padding: $space-5;

    h2 {
      margin: 0;
      font-size: $font-size-base;
      font-weight: 600;
    }
  }

  .hint {
    margin: 0;
    color: $stb-text-muted;
    font-size: $font-size-sm;

    strong {
      color: $stb-text-primary;
      font-weight: 600;
    }
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
    gap: $space-4;
  }

  small {
    color: $stb-text-muted;
    font-size: $font-size-xs;

    &.is-warning {
      display: block;
      color: $stb-warning;
    }
  }

  .switch {
    @include flex(row, flex-start, flex-start, $space-3);
    font-size: $font-size-sm;
    cursor: pointer;

    input {
      margin-top: 4px;
      accent-color: $stb-primary;
    }
    small {
      display: block;
      margin-top: 2px;
      color: $stb-text-muted;
      font-size: $font-size-xs;
    }
  }

  .modes-label {
    margin: 0;
    font-weight: 600;
  }

  .modes {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
    gap: $space-3;
  }

  .mode {
    @include flex(row, flex-start, flex-start, $space-3);
    padding: $space-4;
    border: 1px solid $stb-border;
    border-radius: $radius-md;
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

    &.is-active {
      border-color: $stb-accent;
      background: $stb-brand-soft;
    }
  }

  .actions {
    @include flex(row, center, flex-start);
  }
}
</style>
