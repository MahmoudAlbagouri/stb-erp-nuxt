<template>
  <section class="eos-breakdown">
    <header>
      <span>المستحق بالقانون</span>
      <strong>{{ formatCurrency(preview.amount) }}</strong>
    </header>

    <dl>
      <div>
        <dt>مدة الخدمة</dt>
        <dd>
          {{ spanText(preview.period) }}
          <small
            >من {{ formatDate(preview.serviceFrom) }} حتى
            {{ formatDate(preview.serviceUntil) }}</small
          >
        </dd>
      </div>
      <div v-if="totalMonthsText(preview.period) !== spanText(preview.period)">
        <dt>إجمالي الشهور</dt>
        <dd>{{ totalMonthsText(preview.period) }}</dd>
      </div>
      <div v-if="preview.basis">
        <dt>أجر الشهر</dt>
        <dd>
          {{ formatCurrency(preview.wage) }}
          <small>{{ WAGE_BASE_LABEL[preview.basis] }}</small>
        </dd>
      </div>
    </dl>

    <!-- النتائج وحدها بلا معادلات (قرار صاحب المشروع)، وتظهر حين تزيد على المبلغ نفسه -->
    <ul v-if="hasSteps">
      <li v-for="line in preview.lines" :key="line.fromYear">
        <span>{{ tierRangeText(line.fromYear, line.toYear) }}</span>
        <span>{{ formatCurrency(line.amount) }}</span>
      </li>
      <li v-if="isCapped || preview.lines.length > 1" class="subtotal">
        <span>{{ isCapped ? "المجموع بعد السقف القانوني" : "المجموع" }}</span>
        <span>{{ formatCurrency(preview.gross) }}</span>
      </li>
      <li v-if="preview.factor < 1" class="subtotal">
        <span>المستحق بعد الاستقالة</span>
        <span>{{ formatCurrency(preview.amount) }}</span>
      </li>
    </ul>

    <p v-if="preview.totalServiceYears" class="is-note">
      سُجّلت له نهاية خدمة حتى {{ formatDate(preview.serviceFrom) }}، فهذه عن
      المدة التي بعدها فقط، وبشريحة خدمته الكاملة ({{
        formatNumber(preview.totalServiceYears, 2)
      }}
      سنة).
    </p>
    <p v-if="preview.contractEnded" class="is-note">
      انتهى العقد في {{ formatDate(preview.serviceUntil) }}، والخدمة محسوبة حتى
      نهايته. إن استمر الموظف بعدها فجدّد عقده أولاً ليُحسب ما بعدها.
    </p>
    <p v-if="note" class="is-note">{{ note }}</p>
    <p v-for="n in preview.notes" :key="n">{{ n }}</p>
    <p v-if="preview.law">{{ preview.law }}</p>
  </section>
</template>

<script setup lang="ts">
/** معاينة نهاية الخدمة: المدة والأجر، ثم مبلغ كل شريحة حتى المستحق — نتائج بلا معادلات */
import { computed } from "vue";
import { WAGE_BASE_LABEL } from "@/composables/useLabor";
import type { EosPreview } from "@/types/labor";
import { spanText, tierRangeText, totalMonthsText } from "@/utils/duration";

const props = defineProps<{ preview: EosPreview }>();

const isCapped = computed(
  () =>
    props.preview.lines.reduce((total, line) => total + line.months, 0) -
      props.preview.months >
    0.01,
);

/** شريحة واحدة بلا سقف ولا استقالة: مبلغها هو المستحق، فلا تفصيل */
const hasSteps = computed(
  () =>
    props.preview.lines.length > 1 ||
    (props.preview.lines.length === 1 &&
      (isCapped.value || props.preview.factor < 1)),
);

/** أثر الاستقالة له سطره في الحساب: لا تُكرَّر ملاحظته */
const note = computed(() =>
  props.preview.factor < 1 && hasSteps.value ? null : props.preview.note,
);
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.eos-breakdown {
  border: 1px solid $stb-border;
  border-radius: $radius-md;
  background: $stb-surface;
  padding: $space-4;

  header {
    @include flex(row, baseline, space-between, $space-3);
    color: $stb-text-secondary;
    font-size: $font-size-sm;

    strong {
      color: $stb-text-primary;
      font-size: $font-size-lg;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }
  }

  p {
    margin: $space-2 0 0;
    color: $stb-text-muted;
    font-size: $font-size-xs;
    line-height: 1.7;
  }

  small {
    display: block;
    margin-top: 2px;
    color: $stb-text-muted;
    font-size: $font-size-xs;
    font-weight: 400;
  }

  .is-note {
    color: $stb-warning;
  }
}

dl {
  display: grid;
  grid-template-columns: 1.6fr 1.1fr 1fr;
  gap: $space-3;
  margin: $space-3 0 0;
  padding-top: $space-3;
  border-top: 1px solid $stb-border;

  @include respond-to("sm") {
    grid-template-columns: 1fr 1fr;
  }
}

dt {
  color: $stb-text-muted;
  font-size: $font-size-xs;
}

dd {
  margin: 2px 0 0;
  color: $stb-text-primary;
  font-size: $font-size-sm;
  font-weight: 600;
}

ul {
  margin: $space-3 0 0;
  padding: 0;
  list-style: none;
}

li {
  @include flex(row, flex-start, space-between, $space-3);
  padding: $space-2 0;
  border-bottom: 1px solid $stb-border;
  color: $stb-text-primary;
  font-size: $font-size-sm;

  &:last-child {
    border-bottom: none;
  }

  &.subtotal {
    font-weight: 600;
  }

  > span {
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
}
</style>
