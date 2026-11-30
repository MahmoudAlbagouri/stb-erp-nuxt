<!--
  إعدادات الموارد البشرية: التأمينات، حد خصم السلف والقروض وسقف القرض، مهلة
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
      <section class="card">
        <h2>التأمينات الاجتماعية</h2>
        <p class="hint">
          تُخصم نسبة الموظف من <strong>الراتب الأساسي وبدل السكن</strong> في كل
          مسير، وتظهر في القسيمة والمحاسبة. النسب الافتراضية للسعودية (GOSI) —
          راجعها مع محاسبك: تختلف للملتحقين الجدد بالنظام بعد يوليو 2024.
        </p>
        <label class="switch">
          <input v-model="form.insuranceEnabled" type="checkbox" />
          <span>خصم التأمينات في مسير الرواتب</span>
        </label>
        <div v-if="form.insuranceEnabled" class="grid">
          <div class="form-group">
            <label>السعودي — حصته %</label>
            <StbNumberInput
              v-model="form.saudiEmployeeRate"
              min="0"
              max="50"
              step="0.25"
              class="form-input"
            />
          </div>
          <div class="form-group">
            <label>السعودي — حصة المنشأة %</label>
            <StbNumberInput
              v-model="form.saudiEmployerRate"
              min="0"
              max="50"
              step="0.25"
              class="form-input"
            />
          </div>
          <div class="form-group">
            <label>غير السعودي — حصته %</label>
            <StbNumberInput
              v-model="form.nonSaudiEmployeeRate"
              min="0"
              max="50"
              step="0.25"
              class="form-input"
            />
          </div>
          <div class="form-group">
            <label>غير السعودي — حصة المنشأة %</label>
            <StbNumberInput
              v-model="form.nonSaudiEmployerRate"
              min="0"
              max="50"
              step="0.25"
              class="form-input"
            />
          </div>
          <div class="form-group">
            <label>أقل وعاء (فارغ = بلا حد)</label>
            <StbNumberInput
              v-model="form.insuranceMinBase"
              min="0"
              class="form-input"
            />
          </div>
          <div class="form-group">
            <label>أقصى وعاء (فارغ = بلا حد)</label>
            <StbNumberInput
              v-model="form.insuranceMaxBase"
              min="0"
              class="form-input"
            />
          </div>
        </div>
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
            />
            <small>
              السلف والقروض معاً. ما زاد يُرحَّل تلقائياً للمسير التالي
            </small>
          </div>
        </div>
        <label class="switch">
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
import { onMounted, reactive, ref } from "vue";
import { useAuthStore } from "@/stores/auth";
import { useHrSettingsStore } from "@/stores/hrSettings";
import { useToast } from "@/composables/useToast";
import type { HrPolicy } from "@/types/hr";

definePageMeta({ middleware: "auth" });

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
const form = reactive({
  insuranceEnabled: false,
  saudiEmployeeRate: 0,
  saudiEmployerRate: 0,
  nonSaudiEmployeeRate: 0,
  nonSaudiEmployerRate: 0,
  insuranceMinBase: "" as number | "",
  insuranceMaxBase: "" as number | "",
  debtDeductionPercent: 25,
  loanEosLimit: true,
  requestEligibilityDays: 5,
  approvalMode: "single" as HrPolicy["approvalMode"],
  approvalLevels: 1,
  notifyLate: true,
  auditRetentionMonths: 24,
});

const fill = (policy: HrPolicy) => {
  const { insuranceAuto: _auto, ...rest } = policy;
  Object.assign(form, rest, {
    insuranceMinBase: policy.insuranceMinBase ?? "",
    insuranceMaxBase: policy.insuranceMaxBase ?? "",
  });
};

onMounted(async () => {
  try {
    fill(await store.fetch(true));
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
        insuranceEnabled: form.insuranceEnabled,
        saudiEmployeeRate: Number(form.saudiEmployeeRate),
        saudiEmployerRate: Number(form.saudiEmployerRate),
        nonSaudiEmployeeRate: Number(form.nonSaudiEmployeeRate),
        nonSaudiEmployerRate: Number(form.nonSaudiEmployerRate),
        insuranceMinBase:
          form.insuranceMinBase === "" ? null : Number(form.insuranceMinBase),
        insuranceMaxBase:
          form.insuranceMaxBase === "" ? null : Number(form.insuranceMaxBase),
        debtDeductionPercent: Number(form.debtDeductionPercent),
        loanEosLimit: form.loanEosLimit,
        requestEligibilityDays: Number(form.requestEligibilityDays),
        approvalMode: form.approvalMode,
        approvalLevels: Number(form.approvalLevels),
        notifyLate: form.notifyLate,
        auditRetentionMonths: Number(form.auditRetentionMonths),
      }),
    );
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
  }

  .switch {
    @include flex(row, flex-start, flex-start, $space-3);
    font-size: $font-size-sm;
    cursor: pointer;

    input {
      margin-top: 4px;
      accent-color: $stb-primary;
    }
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
