<!--
  ضريبة الدخل على الرواتب بقانون دولة الشركة: تشغيلها، وشرائحها السارية (وجداولها
  لأصحاب الدخل الأعلى)، وما يُطرح قبلها، والاستقطاعات القانونية معها. لدولة لم
  يُبنَ حسابها بعد: تنبيه صريح بأن المسير لا يخصمها.
-->
<template>
  <section class="card tax">
    <header class="tax__head">
      <div>
        <h2>{{ tax?.name ?? "ضريبة الدخل على الرواتب" }}</h2>
        <p v-if="tax">{{ tax.law }}</p>
      </div>
    </header>

    <p v-if="!tax" class="tax__note">
      في {{ law.countryName }} ضريبة على الرواتب، والنظام
      <strong>لا يحسبها بعد</strong>: لا تُخصم في المسير. احسبها خارجه وسجّلها
      خصماً شهرياً على الموظف.
    </p>

    <template v-else>
      <label class="tax__switch">
        <input
          type="checkbox"
          :checked="enabled"
          @change="enabled = ($event.target as HTMLInputElement).checked"
        />
        <span>خصم الضريبة في مسير الرواتب</span>
      </label>
      <p v-if="!enabled" class="tax__note">
        إن صُرفت رواتب هذه السنة قبل التفعيل بلا ضريبة، فاكتب لكل موظف «ما مضى
        من السنة» في نموذج راتبه قبل أول مسير بها.
      </p>

      <dl class="tax__facts">
        <div>
          <dt>الإعفاء السنوي</dt>
          <dd>{{ formatCurrency(tax.exemption, 0) }}</dd>
        </div>
        <div>
          <dt>لذي الإعاقة</dt>
          <dd>{{ formatCurrency(tax.disabledExemption, 0) }}</dd>
        </div>
        <div>
          <dt>جهة عمل غير أصلية</dt>
          <dd>{{ tax.secondaryRate }}% بلا إعفاء</dd>
        </div>
        <div v-for="levy in tax.levies" :key="levy.name">
          <dt>{{ levy.name }}</dt>
          <dd>{{ levy.percent }}% من الأجر</dd>
        </div>
      </dl>

      <div class="tax__table">
        <div v-if="tax.tables.length > 1" class="form-group">
          <label for="tax-table">صافي دخله السنوي بعد الإعفاء</label>
          <select id="tax-table" v-model.number="picked" class="form-select">
            <option v-for="(t, i) in tax.tables" :key="i" :value="i">
              {{ rangeText(t.from, t.upTo) }}
            </option>
          </select>
        </div>
        <table>
          <thead>
            <tr>
              <th>الشريحة</th>
              <th>النسبة</th>
              <th>ضريبة الشريحة كاملة</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="slab in table.slabs" :key="slab.from">
              <td>{{ rangeText(slab.from, slab.upTo) }}</td>
              <td>{{ slab.rate }}%</td>
              <td>{{ slabTax(slab) }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <ul class="tax__notes">
        <li>
          تُطرح حصة الموظف في التأمينات كلها، وتأمينه الخاص بحد
          {{ tax.privateInsurance.percent }}% من صافيه أو
          {{ formatCurrency(tax.privateInsurance.max, 0) }} في السنة، أيهما أقل.
        </li>
        <li v-for="note in tax.notes" :key="note">{{ note }}</li>
      </ul>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import type { LaborLaw, TaxTable } from "@/types/labor";

const props = defineProps<{ law: LaborLaw }>();
const enabled = defineModel<boolean>({ required: true });

const tax = computed(() => props.law.incomeTax);
const picked = ref(0);
const table = computed<TaxTable>(
  () =>
    tax.value?.tables[picked.value] ?? { from: 0, upTo: null, slabs: [] },
);

const rangeText = (from: number, upTo: number | null): string => {
  if (upTo === null) {
    return from ? `أكثر من ${formatNumber(from, 0)}` : "كل الدخل";
  }
  return from
    ? `من ${formatNumber(from, 0)} إلى ${formatNumber(upTo, 0)}`
    : `حتى ${formatNumber(upTo, 0)}`;
};
const slabTax = (slab: TaxTable["slabs"][number]): string =>
  slab.upTo === null
    ? "—"
    : formatCurrency(((slab.upTo - slab.from) * slab.rate) / 100, 0);
</script>

<style lang="scss" scoped>
@use "~/assets/scss/mixins" as *;

.tax {
  display: flex;
  flex-direction: column;
  gap: $space-4;
  padding: $space-5;

  &__head {
    h2 {
      margin: 0;
      font-size: $font-size-base;
      font-weight: 600;
    }

    p {
      margin: 4px 0 0;
      color: $stb-text-muted;
      font-size: $font-size-sm;
    }
  }

  &__note {
    margin: 0;
    padding: $space-3;
    border-radius: $radius-md;
    background: $stb-surface;
    color: $stb-text-secondary;
    font-size: $font-size-sm;

    strong {
      font-weight: 600;
    }
  }

  &__switch {
    @include flex(row, center, flex-start, $space-3);
    font-size: $font-size-sm;
    cursor: pointer;

    input {
      accent-color: $stb-primary;
    }
  }

  &__facts {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: $space-4;
    margin: 0;

    dt {
      color: $stb-text-muted;
      font-size: $font-size-xs;
    }

    dd {
      margin: 2px 0 0;
      font-size: $font-size-sm;
      font-variant-numeric: tabular-nums;
    }
  }

  &__table {
    display: flex;
    flex-direction: column;
    gap: $space-3;
    max-width: 560px;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    font-size: $font-size-sm;
    font-variant-numeric: tabular-nums;
  }

  th,
  td {
    padding: $space-2;
    border-bottom: 1px solid $stb-border;
    text-align: start;
  }

  th {
    color: $stb-text-muted;
    font-size: $font-size-xs;
    font-weight: 500;
  }

  &__notes {
    margin: 0;
    padding-inline-start: $space-4;
    color: $stb-text-muted;
    font-size: $font-size-xs;

    li + li {
      margin-top: 4px;
    }
  }
}
</style>
