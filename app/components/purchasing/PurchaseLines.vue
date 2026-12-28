<!--
  أسطر فاتورة الشراء، مهيأة للإدخال بلوحة المفاتيح: Enter من الكمية للسعر ثم
  للبحث عن الصنف التالي، والأسهم ↑ ↓ تنقل بين الأسطر في نفس العمود. ما ينقص
  السطر يظهر عليه. على الفون كل سطر بطاقة.
-->
<template>
  <div ref="rootEl" class="doc-lines" :style="{ '--doc-cols': COLS }">
    <div class="doc-lines__head">
      <span>الصنف</span>
      <span>الوحدة</span>
      <span>الكمية</span>
      <span>السعر</span>
      <span>خصم</span>
      <span>الضريبة</span>
      <span>الإجمالي</span>
      <span />
    </div>
    <div v-if="!lines.length" class="doc-lines__empty">
      لم تُضف أصناف بعد — ابحث عن صنف بالأعلى أو امسح الباركود
    </div>
    <div
      v-for="{ line, issues, change, last } in rows"
      :key="line.key"
      class="doc-lines__row"
      :class="{ 'has-error': issues.some((i) => i.level !== 'warn') }"
      :data-line="line.key"
    >
      <div class="doc-cell">
        <span class="doc-cell__main">{{ line.name }}</span>
        <span class="doc-cell__sub">
          {{ line.sku }}
          <template v-if="line.purchaseOrderLineId"> · من أمر الشراء</template>
        </span>
        <div v-if="line.trackLots" class="lot-inputs">
          <input
            v-model.trim="line.lotNumber"
            class="form-input form-input--sm"
            dir="ltr"
            maxlength="60"
            placeholder="رقم الدفعة (فارغ = رقم الفاتورة)"
          />
          <StbDateInput
            v-model="line.expiryDate"
            class="form-input form-input--sm"
            title="تاريخ الانتهاء (فارغ = من مدة الصلاحية)"
          />
        </div>
        <SerialsInput
          v-if="line.tracksSerials"
          v-model="line.serials"
          :expected="baseQuantityOf(line)"
          required
        />
        <span
          v-for="issue in issues"
          :key="issue.text"
          class="line-issue"
          :class="`line-issue--${issue.level}`"
        >
          {{ issue.text }}
        </span>
      </div>
      <div>
        <span class="doc-lines__label">الوحدة</span>
        <select
          v-model="line.unitId"
          class="form-select"
          aria-label="الوحدة"
          :disabled="!!line.purchaseOrderLineId || line.units.length < 2"
          @change="emit('unit', line)"
        >
          <option v-for="u in line.units" :key="u.id" :value="u.id">
            {{ u.name }}
          </option>
        </select>
      </div>
      <div>
        <span class="doc-lines__label">الكمية</span>
        <StbNumberInput
          v-model.number="line.quantity"
          class="form-input"
          data-column="quantity"
          aria-label="الكمية"
          min="0"
          step="any"
          @focus="selectAll"
          @keydown="onKey($event, line, 'quantity')"
        />
      </div>
      <div>
        <span class="doc-lines__label">السعر</span>
        <StbNumberInput
          v-model.number="line.unitPrice"
          class="form-input"
          data-column="price"
          aria-label="السعر"
          min="0"
          step="any"
          @focus="selectAll"
          @input="markPriceTyped(line)"
          @keydown="onKey($event, line, 'price')"
        />
        <span
          v-if="change !== null && last"
          class="price-change"
          :class="{ 'is-big': Math.abs(change) >= PRICE_JUMP_PERCENT }"
          :title="`من فاتورة ${last.invoiceNumber ?? ''} بتاريخ ${formatDate(last.invoiceDate)}`"
        >
          <component :is="change > 0 ? TrendingUp : TrendingDown" :size="12" />
          {{ formatNumber(Math.abs(change), 1) }}% · آخر سعر
          {{ formatNumber(lastPriceOf(line) ?? 0) }}
        </span>
      </div>
      <div>
        <span class="doc-lines__label">خصم</span>
        <StbNumberInput
          v-model.number="line.discount"
          class="form-input"
          data-column="discount"
          aria-label="الخصم"
          min="0"
          :step="moneyStep()"
          placeholder="0"
          @focus="selectAll"
          @keydown="onKey($event, line, 'discount')"
        />
      </div>
      <div>
        <span class="doc-lines__label">الضريبة</span>
        <select
          class="form-select"
          aria-label="الضريبة"
          :value="line.taxRateId"
          @change="
            emit('tax', line, ($event.target as HTMLSelectElement).value)
          "
        >
          <option value="">{{ formatNumber(line.productTaxRate) }}%</option>
          <option v-for="rate in taxRates" :key="rate.id" :value="rate.id">
            {{ rate.name }}
          </option>
          <option
            v-if="
              line.taxRateId && !taxRates.some((r) => r.id === line.taxRateId)
            "
            :value="line.taxRateId"
          >
            {{ formatNumber(line.taxRate) }}%
          </option>
        </select>
      </div>
      <div>
        <span class="doc-lines__label">الإجمالي</span>
        <span class="doc-money doc-money--strong">
          {{ formatCurrency(lineAmounts(line, includesTax).total) }}
        </span>
      </div>
      <button
        type="button"
        class="btn btn--sm btn--ghost btn--icon"
        title="حذف السطر"
        tabindex="-1"
        @click="emit('remove', line)"
      >
        <Trash2 :size="14" />
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref } from "vue";
import { Trash2, TrendingDown, TrendingUp } from "lucide-vue-next";
import type { TaxRate } from "@/types/catalog";
import type { SupplierItem } from "@/types/purchasing";

type Column = "quantity" | "price" | "discount";

const props = defineProps<{
  lines: PurchaseFormLine[];
  taxRates: TaxRate[];
  includesTax: boolean;
  lastOf: (line: PurchaseFormLine) => SupplierItem | undefined;
  lastPriceOf: (line: PurchaseFormLine) => number | null;
  issuesOf: (line: PurchaseFormLine) => LineIssue[];
  /** بعد أول محاولة حفظ: الناقص يظهر بالأحمر (قبلها السطر ما زال يُكتب) */
  showErrors: boolean;
}>();

const emit = defineEmits<{
  unit: [line: PurchaseFormLine];
  tax: [line: PurchaseFormLine, taxRateId: string];
  remove: [line: PurchaseFormLine];
  /** اكتمل السطر: إلى البحث عن الصنف التالي */
  done: [];
}>();

const COLS =
  "minmax(170px, 2.2fr) 0.9fr 0.8fr 1fr 0.7fr minmax(110px, 1.2fr) minmax(90px, 1fr) auto";

const rootEl = ref<HTMLElement | null>(null);

const rows = computed(() =>
  props.lines.map((line) => {
    const last = props.lastOf(line);
    return {
      line,
      last,
      change: priceChangeOf(line, last, props.includesTax),
      issues: props
        .issuesOf(line)
        .filter(
          (issue) =>
            !issue.onPrice && (issue.level !== "save" || props.showErrors),
        ),
    };
  }),
);

const selectAll = (event: FocusEvent) =>
  (event.target as HTMLInputElement).select();

const focus = async (key: number, column: Column = "quantity") => {
  await nextTick();
  const row = rootEl.value?.querySelector<HTMLElement>(`[data-line="${key}"]`);
  row?.querySelector<HTMLInputElement>(`[data-column="${column}"]`)?.focus();
  row?.scrollIntoView({ block: "nearest" });
};

const onKey = (
  event: KeyboardEvent,
  line: PurchaseFormLine,
  column: Column,
) => {
  if (event.ctrlKey || event.metaKey || event.isComposing) return;
  if (event.key === "Enter") {
    event.preventDefault();
    if (column === "quantity") void focus(line.key, "price");
    else emit("done");
    return;
  }
  const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
  if (!step) return;
  event.preventDefault();
  const target = props.lines[props.lines.indexOf(line) + step];
  if (target) void focus(target.key, column);
};

defineExpose({ focus });
</script>

<style lang="scss" scoped>
@use "~/assets/scss/mixins" as *;

.doc-lines__row {
  align-items: start;

  &.has-error {
    box-shadow: inset 3px 0 0 $stb-danger;
  }

  .form-select {
    min-width: 0;
    padding-inline: $space-2 $space-6;
    text-overflow: ellipsis;
  }

  > div > .doc-money {
    display: inline-block;
    padding-block: $space-2;
  }
}

.line-issue {
  font-size: $font-size-xs;
  color: $stb-danger;

  &--warn {
    color: $stb-warning;
  }
}

.price-change {
  display: block;
  margin-top: 2px;
  font-size: $font-size-xs;
  color: $stb-text-muted;
  cursor: help;

  &.is-big {
    font-weight: 600;
    color: $stb-warning;
  }
}

@include respond-to("lg") {
  .doc-lines {
    overflow-x: auto;
  }
}

// بطاقة لكل صنف: الاسم وزر الحذف بالأعلى، والحقول تحته
@include respond-to("sm") {
  .doc-lines__row {
    position: relative;
    grid-template-columns: 1fr 1fr 1fr;

    > :first-child {
      padding-inline-end: $space-8;
    }

    > .btn {
      position: absolute;
      top: $space-2;
      inset-inline-end: $space-2;
    }
  }
}
</style>
