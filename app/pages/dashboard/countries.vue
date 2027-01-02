<!--
  pages/dashboard/countries.vue — الدول والضرائب (مالك النظام): فتح التسجيل لكل
  دولة، شكل رقمها الضريبي، نسبها بتواريخ سريانها، مسميات الفاتورة والعطلة،
  وتحديث الشركات القائمة حين تتغير النسبة.
-->
<template>
  <div class="page-container">
    <div class="page-header">
      <div class="page-header__title">
        <h1>الدول والضرائب</h1>
        <p>كل شركة تعمل بقواعد دولتها: ضريبتها، رقمها الضريبي، وفاتورتها</p>
      </div>
    </div>

    <div v-if="!store.countries.length" class="empty-state">
      <template v-if="failed">
        <div class="empty-state__title">تعذر تحميل الدول</div>
        <button type="button" class="btn btn--primary" @click="load">
          إعادة المحاولة
        </button>
      </template>
      <div v-else class="spinner spinner--lg" />
    </div>

    <div v-else class="card table-card">
      <div class="table-responsive">
        <table class="data-table">
          <thead>
            <tr>
              <th>الدولة</th>
              <th>الضريبة اليوم</th>
              <th>الرقم الضريبي</th>
              <th>العطلة</th>
              <th>الشركات</th>
              <th>يحتاج انتباهاً</th>
              <th>التسجيل</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="c in store.countries" :key="c.code">
              <td>
                <div class="doc-cell">
                  <span class="doc-cell__main">{{ c.nameAr }}</span>
                  <span class="doc-cell__sub">{{ c.currencyNameAr }}</span>
                </div>
              </td>
              <td>{{ c.vatRate ? `${formatNumber(c.vatRate)}%` : "لا توجد" }}</td>
              <td>{{ c.current.taxNumber.hint || "أي شكل" }}</td>
              <td>{{ daysLabel(c.current.weeklyOffDays) }}</td>
              <td>{{ formatNumber(c.tenants) }}</td>
              <td>
                <span class="doc-cell__sub">{{ gapsOf(c) || "—" }}</span>
              </td>
              <td>
                <span
                  :class="['badge', c.isOpen ? 'badge--active' : 'badge--inactive']"
                >
                  {{ c.isOpen ? "مفتوح" : "مغلق" }}
                </span>
              </td>
              <td>
                <button
                  type="button"
                  class="btn btn--ghost btn--sm"
                  @click="open(c)"
                >
                  <Pencil :size="14" /> تعديل
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <SideDrawer
      v-model="showDrawer"
      :title="editing?.nameAr ?? ''"
      :icon="Globe"
      width="560px"
    >
      <form
        v-if="editing"
        id="country-form"
        class="doc-form"
        @submit.prevent="save"
      >
        <!-- ══ شركات على نسبة قديمة ══ -->
        <section v-for="group in stale" :key="group.fromRate" class="doc-note">
          <AlertTriangle :size="16" />
          <div class="country-stale">
            <span>
              {{ formatNumber(group.companies.length) }} شركة ما زالت تبيع بضريبة
              {{ formatNumber(group.fromRate) }}%، والسارية الآن
              {{ formatNumber(group.toRate) }}%:
              {{ group.companies.slice(0, 5).map((t) => t.companyName).join("، ")
              }}{{ group.companies.length > 5 ? "…" : "" }}
            </span>
            <button
              type="button"
              class="btn btn--sm btn--primary"
              @click="applying = group"
            >
              تحديثها إلى {{ formatNumber(group.toRate) }}%
            </button>
          </div>
        </section>

        <section class="doc-section">
          <h4 class="doc-section__title">التشغيل</h4>
          <label class="checkbox-label">
            <input v-model="form.isOpen" type="checkbox" />
            <span>تسجيل شركات جديدة بهذه الدولة</span>
          </label>
          <label v-if="editing.support.eInvoicing" class="checkbox-label">
            <input v-model="form.eInvoicingOpen" type="checkbox" />
            <span>ربط شركات جديدة مع هيئة الزكاة والضريبة</span>
          </label>
          <small class="doc-hint">
            الإغلاق لا يمسّ الشركات الموجودة ولا المربوطة.
          </small>
        </section>

        <section class="doc-section">
          <div class="country-head">
            <h4 class="doc-section__title">ضريبة القيمة المضافة</h4>
            <button
              type="button"
              class="btn btn--sm btn--ghost"
              @click="addRate"
            >
              <Plus :size="14" /> نسبة جديدة
            </button>
          </div>
          <p v-if="!form.vatRates.length" class="doc-hint">
            لا ضريبة قيمة مضافة في هذه الدولة.
          </p>
          <div v-for="(row, i) in form.vatRates" :key="row.key" class="country-rate">
            <div class="form-group">
              <label>تسري من</label>
              <StbDateInput
                v-model="row.from"
                class="form-input"
                required
              />
            </div>
            <div class="form-group">
              <label>النسبة %</label>
              <StbNumberInput
                v-model.number="row.rate"
                class="form-input"
                min="0"
                max="100"
                step="0.01"
                required
              />
            </div>
            <button
              type="button"
              class="btn btn--icon btn--ghost"
              aria-label="حذف النسبة"
              @click="form.vatRates.splice(i, 1)"
            >
              <Trash2 :size="16" />
            </button>
          </div>
          <small class="doc-hint">
            سجّل النسبة القادمة بتاريخها: تأخذها الشركات الجديدة من يومها، ثم
            يظهر هنا زر تحديث الشركات الموجودة. الفواتير الصادرة لا تتغير.
          </small>
        </section>

        <section class="doc-section">
          <h4 class="doc-section__title">الرقم الضريبي</h4>
          <div class="doc-grid">
            <div class="form-group">
              <label>اسمه في النماذج</label>
              <input
                v-model.trim="form.taxNumber.label"
                class="form-input"
                maxlength="60"
                required
              />
            </div>
            <div class="form-group">
              <label>شرح داخل الحقل</label>
              <input
                v-model.trim="form.taxNumber.hint"
                class="form-input"
                maxlength="100"
              />
            </div>
            <div class="form-group">
              <label>أقل عدد خانات</label>
              <StbNumberInput
                v-model.number="form.taxNumber.minLength"
                class="form-input"
                min="1"
                max="20"
                required
              />
            </div>
            <div class="form-group">
              <label>أكبر عدد خانات</label>
              <StbNumberInput
                v-model.number="form.taxNumber.maxLength"
                class="form-input"
                min="1"
                max="20"
                required
              />
            </div>
          </div>
          <label class="checkbox-label">
            <input v-model="form.taxNumber.digitsOnly" type="checkbox" />
            <span>أرقام فقط</span>
          </label>
        </section>

        <section class="doc-section">
          <h4 class="doc-section__title">عنوان الفاتورة المطبوعة</h4>
          <div class="doc-grid">
            <div class="form-group">
              <label>لمنشأة لها رقم ضريبي</label>
              <input
                v-model.trim="form.invoiceTitles.standard"
                class="form-input"
                maxlength="60"
                required
              />
            </div>
            <div class="form-group">
              <label>للأفراد</label>
              <input
                v-model.trim="form.invoiceTitles.simplified"
                class="form-input"
                maxlength="60"
                required
              />
            </div>
          </div>
        </section>

        <section class="doc-section">
          <h4 class="doc-section__title">العطلة الأسبوعية للشركات الجديدة</h4>
          <div class="country-days">
            <label v-for="(name, day) in DAYS" :key="day" class="checkbox-label">
              <input
                v-model="form.weeklyOffDays"
                type="checkbox"
                :value="day"
              />
              <span>{{ name }}</span>
            </label>
          </div>
        </section>

        <section class="doc-section">
          <h4 class="doc-section__title">ما يدعمه النظام هنا</h4>
          <ul class="country-support">
            <li v-for="row in supportOf(editing)" :key="row.label">
              <span>{{ row.label }}</span>
              <span :class="['badge', `badge--${row.tone}`]">{{ row.text }}</span>
            </li>
          </ul>
        </section>
      </form>

      <template #footer>
        <button
          v-if="editing?.customized.length"
          type="button"
          class="btn btn--ghost"
          :disabled="saving"
          @click="showRestore = true"
        >
          <RotateCcw :size="16" /> القيم الأصلية
        </button>
        <button
          type="submit"
          form="country-form"
          class="btn btn--primary"
          :class="{ 'btn--loading': saving }"
          :disabled="saving"
        >
          <Save :size="16" /> حفظ
        </button>
      </template>
    </SideDrawer>

    <ConfirmDialog
      v-model="showRestore"
      title="العودة للقيم الأصلية"
      message="تعود الضريبة والرقم الضريبي ومسميات الفاتورة والعطلة لهذه الدولة كما جاءت مع النظام."
      confirm-text="استعادة"
      tone="primary"
      :loading="saving"
      @confirm="restore"
    />
    <ConfirmDialog
      :model-value="!!applying"
      title="تحديث ضريبة الشركات"
      :message="applyMessage"
      confirm-text="تحديث الشركات"
      tone="primary"
      :loading="saving"
      @update:model-value="applying = null"
      @confirm="apply"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import {
  AlertTriangle,
  Globe,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from "lucide-vue-next";
import ConfirmDialog from "@/components/global/ConfirmDialog.vue";
import { useToast } from "@/composables/useToast";
import { useCountriesStore } from "@/stores/countries";
import type {
  CountryEditable,
  CountrySettings,
  CountryUpdate,
  StaleVat,
} from "@/types/countries";

definePageMeta({ middleware: "auth" });

const DAYS = [
  "الأحد",
  "الإثنين",
  "الثلاثاء",
  "الأربعاء",
  "الخميس",
  "الجمعة",
  "السبت",
];

const store = useCountriesStore();
const toast = useToast();

// ─── القائمة ────────────────────────────────────────
const failed = ref(false);
const load = async () => {
  failed.value = false;
  try {
    await store.fetchAll();
  } catch (e) {
    failed.value = true;
    toast.error(getErrorMessage(e, "تعذر تحميل الدول"));
  }
};
onMounted(load);

const daysLabel = (days: number[]) => days.map((d) => DAYS[d]).join("، ");

type Tone = "active" | "inactive" | "warning";
const supportOf = ({ support }: CountrySettings) => {
  const row = (label: string, tone: Tone, text: string) => ({
    label,
    tone,
    text,
  });
  return [
    support.eInvoicing
      ? row("الفاتورة الإلكترونية الحكومية", "active", "مدعومة")
      : row("الفاتورة الإلكترونية الحكومية", "inactive", "غير مربوطة"),
    {
      ready: row("التأمينات الاجتماعية", "active", "تُحسب"),
      needs_review: row("التأمينات الاجتماعية", "warning", "تراجعها الشركة"),
      none: row("التأمينات الاجتماعية", "inactive", "لا توجد"),
    }[support.insurance],
    {
      ready: row("ضريبة الرواتب", "active", "تُحسب"),
      none: row("ضريبة الرواتب", "inactive", "لا توجد في الدولة"),
      not_supported: row("ضريبة الرواتب", "warning", "لا يحسبها النظام بعد"),
    }[support.incomeTax],
    support.leaveTemplates
      ? row("أنواع الإجازات", "active", "حسب قانون الدولة")
      : row("أنواع الإجازات", "warning", "عامة — تراجعها الشركة"),
  ];
};

/** ما ينقص الدولة في سطر واحد، ليراه المالك قبل أن يبيع فيها */
const gapsOf = (country: CountrySettings) =>
  supportOf(country)
    .filter((row) => row.tone === "warning")
    .map((row) => row.label)
    .join("، ");

// ─── التعديل ────────────────────────────────────────
interface RateRow {
  key: number;
  from: string;
  rate: number | null;
}
const showDrawer = ref(false);
const saving = ref(false);
const editing = ref<CountrySettings | null>(null);
const form = reactive({
  isOpen: true,
  eInvoicingOpen: true,
  vatRates: [] as RateRow[],
  taxNumber: { label: "", hint: "", minLength: 1, maxLength: 20, digitsOnly: true },
  invoiceTitles: { standard: "", simplified: "" },
  weeklyOffDays: [] as number[],
});
let rateKey = 0;

const fill = (country: CountrySettings) => {
  editing.value = country;
  form.isOpen = country.isOpen;
  form.eInvoicingOpen = country.eInvoicingOpen;
  form.vatRates = country.current.vatRates.map((r) => ({
    key: ++rateKey,
    from: r.from,
    rate: r.rate,
  }));
  form.taxNumber = { ...country.current.taxNumber };
  form.invoiceTitles = { ...country.current.invoiceTitles };
  form.weeklyOffDays = [...country.current.weeklyOffDays];
};

const open = (country: CountrySettings) => {
  fill(country);
  showDrawer.value = true;
  void loadStale();
};

const addRate = () =>
  form.vatRates.push({ key: ++rateKey, from: "", rate: null });

/** ما تغيّر وحده يُرسل: ما لم يُلمس يبقى يتبع أصل النظام */
const changes = (country: CountrySettings): CountryUpdate => {
  const next: CountryEditable = {
    vatRates: form.vatRates
      .map(({ from, rate }) => ({ from, rate: Number(rate) }))
      .sort((a, b) => a.from.localeCompare(b.from)),
    taxNumber: { ...form.taxNumber },
    invoiceTitles: { ...form.invoiceTitles },
    weeklyOffDays: [...form.weeklyOffDays].sort((a, b) => a - b),
  };
  const rule = country.current.taxNumber;
  const same = {
    vatRates:
      JSON.stringify(next.vatRates) ===
      JSON.stringify(
        country.current.vatRates.map(({ from, rate }) => ({ from, rate })),
      ),
    taxNumber: (Object.keys(next.taxNumber) as (keyof typeof rule)[]).every(
      (key) => next.taxNumber[key] === rule[key],
    ),
    invoiceTitles:
      next.invoiceTitles.standard === country.current.invoiceTitles.standard &&
      next.invoiceTitles.simplified ===
        country.current.invoiceTitles.simplified,
    weeklyOffDays:
      next.weeklyOffDays.join() === country.current.weeklyOffDays.join(),
  };
  return {
    isOpen: form.isOpen,
    eInvoicingOpen: form.eInvoicingOpen,
    ...(same.vatRates ? {} : { vatRates: next.vatRates }),
    ...(same.taxNumber ? {} : { taxNumber: next.taxNumber }),
    ...(same.invoiceTitles ? {} : { invoiceTitles: next.invoiceTitles }),
    ...(same.weeklyOffDays ? {} : { weeklyOffDays: next.weeklyOffDays }),
  };
};

const run = async (action: () => Promise<void>, message: string) => {
  saving.value = true;
  try {
    await action();
  } catch (e) {
    toast.error(getErrorMessage(e, message));
  } finally {
    saving.value = false;
  }
};

const save = () =>
  run(async () => {
    const country = editing.value!;
    fill(await store.update(country.code, changes(country)));
    toast.success(`تم حفظ إعدادات ${country.nameAr}`);
    await loadStale();
    // شركات تنتظر النسبة الجديدة: يبقى الدرج مفتوحاً ليراها
    if (!stale.value.length) showDrawer.value = false;
  }, "تعذر حفظ إعدادات الدولة");

const showRestore = ref(false);
const restore = () =>
  run(async () => {
    const country = editing.value!;
    fill(
      await store.update(country.code, {
        taxNumber: null,
        vatRates: null,
        invoiceTitles: null,
        weeklyOffDays: null,
      }),
    );
    showRestore.value = false;
    toast.success("عادت القيم الأصلية");
    await loadStale();
  }, "تعذر استعادة القيم الأصلية");

// ─── الشركات على نسبة سابقة ─────────────────────────
const stale = ref<StaleVat[]>([]);
const applying = ref<StaleVat | null>(null);
const loadStale = async () => {
  const code = editing.value?.code;
  stale.value = [];
  if (!code) return;
  try {
    const groups = await store.fetchStaleVat(code);
    if (editing.value?.code === code) stale.value = groups;
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر فحص شركات الدولة"));
  }
};
const applyMessage = computed(() =>
  applying.value
    ? `تصير ضريبة أصناف ${formatNumber(applying.value.companies.length)} شركة ${formatNumber(applying.value.toRate)}% من الآن، ويصلها إشعار بذلك. الفواتير الصادرة لا تتغير.`
    : "",
);
const apply = () =>
  run(async () => {
    const group = applying.value!;
    const done = await store.applyVat(editing.value!.code, group.fromRate);
    applying.value = null;
    toast.success(`تم تحديث ${formatNumber(done.companies)} شركة`);
    await loadStale();
  }, "تعذر تحديث الشركات");
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.country-head {
  @include flex(row, center, space-between, $space-3);
}

.country-rate {
  display: grid;
  grid-template-columns: 1fr 1fr auto;
  align-items: end;
  gap: $space-3;
}

.country-days {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(110px, 1fr));
  gap: $space-2;
}

.country-stale {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: $space-2;
}

.country-support {
  display: flex;
  flex-direction: column;
  gap: $space-2;
  list-style: none;

  li {
    @include flex(row, center, space-between, $space-3);
    font-size: $font-size-sm;
  }
}
</style>
