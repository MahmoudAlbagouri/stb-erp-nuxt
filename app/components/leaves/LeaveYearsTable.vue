<template>
  <div class="leave-years">
    <div class="leave-years__scroll">
      <table>
        <thead>
          <tr>
            <th>سنة الخدمة</th>
            <th class="num">المكتسب</th>
            <th class="num">إجازات</th>
            <th v-if="full.settledDays" class="num">صُرف نقداً</th>
            <th class="num">الباقي</th>
            <th v-if="values" class="num">القيمة</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(y, i) in full.years" :key="y.from">
            <td>
              <span class="year">{{ yearLabel(y.year) }}</span>
              <small>
                <span class="keep">{{ formatDate(y.from) }} –</span>{{ " "
                }}<span class="keep">{{ formatDate(y.to) }}</span>
              </small>
              <small v-if="y.unpaidDays" class="warn"
                >منها {{ y.unpaidDays }} بدون راتب لا يُحتسب عنها</small
              >
            </td>
            <td class="num" data-label="المكتسب">
              {{ formatNumber(y.earnedDays) }}
            </td>
            <td class="num" data-label="إجازات">{{ out(y.usedDays) }}</td>
            <td v-if="full.settledDays" class="num" data-label="صُرف نقداً">
              {{ out(y.settledDays) }}
            </td>
            <td class="num strong" data-label="الباقي">
              {{ formatNumber(y.remainingDays) }}
            </td>
            <td v-if="values" class="num" data-label="القيمة">
              {{ formatCurrency(values.yearValues[i] ?? 0) }}
            </td>
          </tr>
          <tr v-for="row in extras" :key="row.label">
            <td :colspan="full.settledDays ? 4 : 3">{{ row.label }}</td>
            <td class="num strong" data-label="يُضاف">
              +{{ formatNumber(row.days) }}
            </td>
            <td v-if="values" class="num" data-label="القيمة">
              {{ formatCurrency(row.value) }}
            </td>
          </tr>
        </tbody>
        <tfoot>
          <tr>
            <td>المجموع (يوم)</td>
            <td class="num" data-label="المكتسب">
              {{ formatNumber(full.earnedDays) }}
            </td>
            <td class="num" data-label="إجازات">{{ out(full.usedDays) }}</td>
            <td v-if="full.settledDays" class="num" data-label="صُرف نقداً">
              {{ out(full.settledDays) }}
            </td>
            <td class="num" data-label="الباقي">
              {{ formatNumber(full.totalDays) }}
            </td>
            <td v-if="values" class="num" data-label="القيمة">
              {{ formatCurrency(totalValue) }}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
    <p class="leave-years__note">
      الإجازات والصرف النقدي تُخصم من أقدم رصيد أولاً<template v-if="values"
        >، وكل يوم باقٍ قيمته بالراتب الساري وقت استحقاقه</template
      >.
    </p>
    <p v-if="full.paidUntil" class="leave-years__note">
      ما قبل {{ formatDate(full.paidUntil) }} دُفع في تسوية كاملة، والعدّ من بعدها.
    </p>
    <p v-if="full.totalDays < 0" class="leave-years__note warn">
      أخذ إجازات أكثر مما استحق حتى اليوم، ويُخصم الفرق مما يستحقه لاحقاً.
    </p>
  </div>
</template>

<script setup lang="ts">
/**
 * رصيد الإجازات سنةً سنة ومجموعه كما يعيده السيرفر: في صفحة الموظف، وفي التسوية
 * الكاملة (ما يُعرض هنا هو ما يُدفع). `values` (التسوية) يضيف قيمة الباقي من كل
 * سنة بالراتب الساري وقت استحقاقه — نتائج فقط بلا معادلات.
 */
import { computed } from "vue";
import type { FullLeaveBalance, LeaveBalanceValues } from "@/types";

const props = defineProps<{
  full: FullLeaveBalance;
  values?: LeaveBalanceValues;
}>();

const ORDINALS = [
  "الأولى",
  "الثانية",
  "الثالثة",
  "الرابعة",
  "الخامسة",
  "السادسة",
  "السابعة",
  "الثامنة",
  "التاسعة",
  "العاشرة",
];
const yearLabel = (year: number) =>
  `السنة ${ORDINALS[year - 1] ?? year.toString()}`;

/** ما خرج من الرصيد بإشارته، والصفر شرطة */
const out = (days: number) => (days ? `\u200E−${formatNumber(days)}` : "—");

const extras = computed(() =>
  [
    {
      label: "محجوز لإجازات اعتُمدت قبل آخر تسوية",
      days: props.full.reservedDays,
      value: props.values?.reservedValue ?? 0,
    },
    {
      label: "إجازات زائدة في سنة سابقة لم تُحسب عليه",
      days: props.full.adjustmentDays,
      value: props.values?.adjustmentValue ?? 0,
    },
  ].filter((row) => row.days > 0),
);

/** مجموع القيم كما قرّبها السيرفر (أجزاؤها تساوي المبلغ) */
const totalValue = computed(() => {
  const values = props.values;
  if (!values) return 0;
  const sum = [
    values.reservedValue,
    ...values.yearValues,
    values.adjustmentValue,
  ].reduce((total, value) => total + value, 0);
  return Math.round(sum * 1000) / 1000;
});
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.leave-years {
  &__scroll {
    overflow-x: auto;
  }

  &__note {
    margin: $space-2 0 0;
    color: $stb-text-muted;
    font-size: $font-size-xs;
  }
}

table {
  width: 100%;
  border-collapse: collapse;
  font-size: $font-size-sm;
}

th,
td {
  padding: $space-2;
  border-bottom: 1px solid $stb-border;
  text-align: start;
  vertical-align: top;
}

th {
  color: $stb-text-muted;
  font-size: $font-size-xs;
  font-weight: 600;
  white-space: nowrap;
}

.num {
  direction: ltr;
  text-align: left;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.strong {
  color: $stb-text-primary;
  font-weight: 600;
}

.year {
  color: $stb-text-primary;
}

small {
  display: block;
  margin-top: 2px;
  color: $stb-text-muted;
  font-size: $font-size-xs;
}

.keep {
  white-space: nowrap;
}

.warn {
  color: $stb-warning;
}

tfoot td {
  border-bottom: none;
  color: $stb-text-primary;
  font-weight: 600;

  &:last-child {
    color: $stb-accent;
  }
}

@include respond-to("sm") {
  // جوال: السنة ومدتها في سطر، وأرقامها تحتها بعناوينها
  thead {
    display: none;
  }

  tr {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(58px, 1fr));
    gap: $space-2;
    padding-block: $space-3;
    border-bottom: 1px solid $stb-border;
  }

  tfoot tr {
    border-bottom: none;
  }

  td {
    padding: 0;
    border: none;

    &:first-child {
      grid-column: 1 / -1;
    }
  }

  .num {
    direction: rtl;
    text-align: start;

    &::before {
      content: attr(data-label);
      display: block;
      color: $stb-text-muted;
      font-size: $font-size-xs;
      font-weight: 400;
    }
  }
}
</style>
