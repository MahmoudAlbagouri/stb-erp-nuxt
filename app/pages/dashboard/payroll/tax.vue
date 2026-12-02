<!--
  كشف ضريبة الرواتب لسنة: ما يُورَّد عن كل شهر، وتسوية كل موظف (المستحق على ما
  قبضه فعلاً مقابل ما خُصم منه). من المسيرات المصروفة كما حُسبت وقتها.
-->
<template>
  <div class="page-container">
    <div class="page-header">
      <div class="page-header__title">
        <h1>{{ taxName }}</h1>
        <p>ما خُصم في المسيرات المصروفة ويُورَّد، وتسوية كل موظف عن السنة</p>
      </div>
      <div class="page-header__actions">
        <select
          v-model.number="year"
          class="form-select year"
          aria-label="السنة"
          @change="load"
        >
          <option v-for="y in years" :key="y" :value="y">{{ y }}</option>
        </select>
        <span v-if="statement?.rows.length" v-can="'export_payroll'" class="exports">
          <ReportExport
            :path="`/payroll-tax/${statement.year}/export`"
            :filename="`payroll_tax_${statement.year}`"
          />
        </span>
      </div>
    </div>

    <div v-if="loading && !statement" class="empty-state">
      <div class="spinner spinner--lg" />
    </div>
    <div v-else-if="error" class="empty-state">
      <div class="empty-state__title">{{ error }}</div>
    </div>
    <div v-else-if="!statement?.rows.length" class="empty-state">
      <div class="empty-state__title">لا ضريبة رواتب في {{ year }}</div>
      <div class="empty-state__text">{{ emptyText }}</div>
    </div>

    <template v-else>
      <div class="totals">
        <div>
          <span>خُصم من الموظفين</span>
          <strong>{{ formatCurrency(statement.totals.tax) }}</strong>
        </div>
        <div>
          <span>المستحق على ما قبضوه</span>
          <strong>{{ formatCurrency(statement.totals.due) }}</strong>
        </div>
        <div v-if="openingTotal">
          <span>خُصم قبل النظام</span>
          <strong>{{ formatCurrency(openingTotal) }}</strong>
        </div>
        <div v-if="Number(statement.totals.difference)">
          <span>{{
            Number(statement.totals.difference) > 0 ? "باقٍ عليهم" : "زاد خصمه"
          }}</span>
          <strong>{{
            formatCurrency(Math.abs(Number(statement.totals.difference)))
          }}</strong>
        </div>
        <div v-if="statement.levyName">
          <span>{{ statement.levyName }}</span>
          <strong>{{ formatCurrency(statement.totals.levies) }}</strong>
        </div>
      </div>

      <section class="card block">
        <h2>ما يُورَّد عن كل شهر</h2>
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>الشهر</th>
                <th>موظفون</th>
                <th>الإيراد الخاضع</th>
                <th>حصة التأمينات</th>
                <th>الوعاء</th>
                <th>الضريبة</th>
                <th v-if="statement.levyName">{{ statement.levyName }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="m in statement.months" :key="m.month">
                <td>{{ monthName(m.month) }}</td>
                <td><span class="doc-num">{{ m.employees }}</span></td>
                <td>
                  <span class="doc-num">{{ formatMoney(m.taxable) }}</span>
                </td>
                <td>
                  <span class="doc-num">{{ formatMoney(m.insurance) }}</span>
                </td>
                <td>
                  <span class="doc-num">{{ formatMoney(m.base) }}</span>
                </td>
                <td>
                  <span class="doc-num doc-num--strong">{{
                    formatMoney(m.tax)
                  }}</span>
                </td>
                <td v-if="statement.levyName">
                  <span class="doc-num">{{ formatMoney(m.levies) }}</span>
                </td>
              </tr>
            </tbody>
            <tfoot>
              <tr>
                <th colspan="2">الإجمالي</th>
                <th>
                  <span class="doc-num">{{
                    formatMoney(statement.totals.taxable)
                  }}</span>
                </th>
                <th>
                  <span class="doc-num">{{
                    formatMoney(statement.totals.insurance)
                  }}</span>
                </th>
                <th>
                  <span class="doc-num">{{
                    formatMoney(statement.totals.base)
                  }}</span>
                </th>
                <th>
                  <span class="doc-num">{{
                    formatMoney(statement.totals.tax)
                  }}</span>
                </th>
                <th v-if="statement.levyName">
                  <span class="doc-num">{{
                    formatMoney(statement.totals.levies)
                  }}</span>
                </th>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      <section class="card block">
        <header class="block__head">
          <h2>تسوية الموظفين</h2>
          <input
            v-model="query"
            type="search"
            class="form-input search"
            placeholder="بحث بالاسم أو الرقم الوظيفي..."
            aria-label="بحث في الموظفين"
          />
        </header>
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>الموظف</th>
                <th>المعاملة</th>
                <th>الأيام</th>
                <th>الوعاء</th>
                <th>خُصم منه</th>
                <th>المستحق</th>
                <th>الفرق</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in rows" :key="row.employeeId">
                <td>
                  <div>
                    {{ row.fullName }}
                    <span class="doc-cell__sub">
                      #{{ row.employeeCode }}
                      <template v-if="row.nationalId">
                        · <bdi dir="ltr">{{ row.nationalId }}</bdi>
                      </template>
                    </span>
                  </div>
                </td>
                <td>{{ TAX_CATEGORY_LABEL[row.category] }}</td>
                <td><span class="doc-num">{{ row.days }}</span></td>
                <td>
                  <div>
                    <span class="doc-num">{{ formatMoney(row.base) }}</span>
                    <span v-if="Number(row.openingBase)" class="doc-cell__sub"
                      >قبل النظام {{ formatMoney(row.openingBase) }}</span
                    >
                  </div>
                </td>
                <td>
                  <div>
                    <span class="doc-num">{{ formatMoney(row.tax) }}</span>
                    <span v-if="Number(row.openingTax)" class="doc-cell__sub"
                      >قبل النظام {{ formatMoney(row.openingTax) }}</span
                    >
                  </div>
                </td>
                <td>
                  <span class="doc-num">{{ formatMoney(row.due) }}</span>
                </td>
                <td>
                  <span v-if="!Number(row.difference)" class="text-muted"
                    >—</span
                  >
                  <div v-else>
                    <span class="doc-num">{{
                      formatMoney(Math.abs(Number(row.difference)))
                    }}</span>
                    <span class="doc-cell__sub">{{
                      Number(row.difference) > 0
                        ? "عليه"
                        : "له، يُستنفد من الأشهر التالية"
                    }}</span>
                  </div>
                </td>
              </tr>
              <tr v-if="!rows.length">
                <td colspan="7" class="empty-table">لا نتائج مطابقة</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { usePayrollStore } from "@/stores/payroll";
import { TAX_CATEGORY_LABEL } from "@/composables/useLabor";
import type { TaxStatement } from "@/types/labor";

definePageMeta({ middleware: "auth" });

const store = usePayrollStore();
const { law } = useLabor();

const thisYear = new Date().getFullYear();
const years = Array.from({ length: 6 }, (_, i) => thisYear - i);
const year = ref(thisYear);
const statement = ref<TaxStatement | null>(null);
const loading = ref(false);
const error = ref("");
const query = ref("");

const taxName = computed(
  () =>
    statement.value?.name ?? law.value?.incomeTax?.name ?? "ضريبة الرواتب",
);
const emptyText = computed(() => {
  const country = law.value;
  if (!country) return "";
  if (!country.salaryTax) {
    return `لا ضريبة دخل على الرواتب في ${country.countryName}.`;
  }
  if (!country.incomeTax) {
    return `النظام لا يحسب ضريبة الرواتب في ${country.countryName} بعد.`;
  }
  return country.incomeTax.enabled
    ? "يظهر الكشف بعد صرف أول مسير خُصمت فيه."
    : "فعّلها من إعدادات الموارد البشرية لتُخصم في المسير.";
});

const rows = computed(() => {
  const q = query.value.trim().toLowerCase();
  const list = statement.value?.rows ?? [];
  return q
    ? list.filter(
        (r) =>
          r.fullName.toLowerCase().includes(q) ||
          r.employeeCode.toLowerCase().includes(q),
      )
    : list;
});

/** ما خُصم خارج النظام من المستحق */
const openingTotal = computed(() =>
  roundMoney(
    (statement.value?.rows ?? []).reduce(
      (sum, row) => sum + Number(row.openingTax),
      0,
    ),
  ),
);

const monthName = (month: number) =>
  new Date(year.value, month - 1, 1).toLocaleDateString(
    "ar-u-nu-latn-ca-gregory",
    { month: "long" },
  );

const load = async () => {
  loading.value = true;
  error.value = "";
  try {
    statement.value = await store.taxStatement(year.value);
  } catch (e) {
    statement.value = null;
    error.value = getErrorMessage(e, "تعذر تحميل الكشف");
  } finally {
    loading.value = false;
  }
};
onMounted(load);
</script>

<style lang="scss" scoped>
@use "~/assets/scss/mixins" as *;

.year {
  width: auto;
  min-width: 110px;
}

.search {
  width: min(280px, 100%);
}

.page-header__actions {
  @include flex(row, center, flex-end, $space-2);
  flex-wrap: wrap;
}

.exports {
  @include flex(row, center, flex-start, $space-2);
}

// على الجوال الصفوف كروت، والإجمالي فوقها في الأرقام الكبيرة
tfoot {
  @include respond-to("sm") {
    display: none;
  }
}

.totals {
  @include flex(row, flex-start, flex-start, $space-8);
  flex-wrap: wrap;
  margin-bottom: $space-5;

  span {
    display: block;
    color: $stb-text-muted;
    font-size: $font-size-sm;
  }

  strong {
    font-size: $font-size-lg;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
}

.block {
  padding: $space-5;

  & + & {
    margin-top: $space-4;
  }

  &__head {
    @include flex(row, center, space-between, $space-3);
    flex-wrap: wrap;
    margin-bottom: $space-3;

    h2 {
      margin: 0;
    }
  }

  h2 {
    margin: 0 0 $space-3;
    font-size: $font-size-base;
    font-weight: 600;
  }

  .doc-cell__sub {
    display: block;
  }
}
</style>
