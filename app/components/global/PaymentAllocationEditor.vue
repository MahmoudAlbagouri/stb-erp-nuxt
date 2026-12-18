<!--
  توزيع دفعة على الحساب على فواتير الطرف (عميل أو مورد). الافتراضي تلقائي:
  السيرفر يغطي الرصيد الافتتاحي ثم الأقدم استحقاقاً. اليدوي يختار فواتير
  بعينها، وما لم يوزّعه المستخدم يكمله السيرفر تلقائياً.
-->
<template>
  <div class="alloc doc-grid__full">
    <div class="alloc__modes" role="radiogroup" aria-label="طريقة التوزيع">
      <label class="alloc__mode" :class="{ 'is-active': !manual }">
        <input
          type="radio"
          :checked="!manual"
          name="alloc-mode"
          @change="manual = false"
        />
        <span>تلقائي — الأقدم استحقاقاً أولاً</span>
      </label>
      <label
        class="alloc__mode"
        :class="{ 'is-active': manual, 'is-disabled': !invoices.length }"
      >
        <input
          type="radio"
          :checked="manual"
          name="alloc-mode"
          :disabled="!invoices.length"
          @change="manual = true"
        />
        <span>أختار الفواتير بنفسي</span>
      </label>
    </div>

    <div v-if="loading" class="alloc__empty">
      <span class="spinner" /> تحميل الفواتير المفتوحة...
    </div>
    <small v-else-if="!invoices.length" class="doc-hint">
      لا فواتير مفتوحة الآن — المبلغ يبقى رصيداً يُخصم من أول فاتورة قادمة
    </small>
    <small v-else-if="!manual" class="doc-hint">
      يغطي النظام الرصيد الافتتاحي ثم أقدم الفواتير المستحقة
      ({{ invoices.length }} فاتورة مفتوحة)، والزائد يبقى رصيداً
    </small>

    <template v-if="manual && invoices.length && !loading">
      <div class="doc-lines" style="--doc-cols: 1.3fr 1fr 1fr 1.2fr">
        <div class="doc-lines__head">
          <span>الفاتورة</span>
          <span>الاستحقاق</span>
          <span>المتبقي</span>
          <span>من هذه الدفعة</span>
        </div>
        <div v-for="inv in invoices" :key="inv.id" class="doc-lines__row">
          <div class="doc-cell">
            <code class="doc-code">{{ inv.number }}</code>
            <span class="doc-cell__sub">{{ formatDate(inv.invoiceDate) }}</span>
          </div>
          <div>
            <span class="doc-lines__label">الاستحقاق</span>
            <span class="doc-num">
              {{ inv.dueDate ? formatDate(inv.dueDate) : "—" }}
            </span>
          </div>
          <div>
            <span class="doc-lines__label">المتبقي</span>
            <span class="doc-money">{{ formatCurrency(inv.remaining) }}</span>
          </div>
          <div class="alloc__amount">
            <StbNumberInput
              :model-value="allocations[inv.id] ?? ''"
              class="form-input"
              min="0"
              :max="inv.remaining"
              :step="moneyStep()"
              placeholder="0"
              @update:model-value="setAmount(inv.id, $event)"
            />
            <button
              type="button"
              class="btn btn--sm btn--ghost"
              title="غطِّ المتبقي من الفاتورة"
              @click="fillInvoice(inv)"
            >
              كامل
            </button>
          </div>
        </div>
      </div>
      <div class="alloc__summary">
        <span>
          موزّع يدوياً: <strong>{{ formatCurrency(assigned) }}</strong>
        </span>
        <span v-if="leftover > 0">
          يوزّعه النظام تلقائياً: <strong>{{ formatCurrency(leftover) }}</strong>
        </span>
        <span v-if="overAssigned" class="alloc__error">
          الموزّع أكبر من مبلغ الدفعة
        </span>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import type { OpenInvoiceOption } from "@/types/settlements";

const props = defineProps<{
  invoices: OpenInvoiceOption[];
  /** مبلغ الدفعة كما في النموذج */
  amount: number | "";
  loading?: boolean;
}>();

const manual = defineModel<boolean>("manual", { default: false });
const allocations = defineModel<Record<string, number | "">>("allocations", {
  default: () => ({}),
});

const assigned = computed(() =>
  sumMoney(
    Object.values(allocations.value).map((value) => Number(value) || 0),
  ),
);
const leftover = computed(() =>
  Math.max(0, roundMoney(Number(props.amount || 0) - assigned.value)),
);
const overAssigned = computed(
  () => assigned.value > roundMoney(Number(props.amount || 0)),
);

const setAmount = (invoiceId: string, value: number | string | null) => {
  allocations.value = {
    ...allocations.value,
    [invoiceId]: value === null || value === "" ? "" : Number(value),
  };
};

/** يغطي المتبقي من الفاتورة بقدر ما بقي من الدفعة بلا توزيع */
const fillInvoice = (inv: OpenInvoiceOption) => {
  const current = Number(allocations.value[inv.id]) || 0;
  const free = roundMoney(leftover.value + current);
  setAmount(inv.id, Math.min(inv.remaining, free));
};
</script>

<style scoped lang="scss">
.alloc {
  display: flex;
  flex-direction: column;
  gap: $space-2;

  &__modes {
    display: flex;
    flex-wrap: wrap;
    gap: $space-2;
  }

  &__mode {
    display: inline-flex;
    align-items: center;
    gap: $space-2;
    padding: $space-2 $space-3;
    font-size: $font-size-sm;
    border: 1px solid $stb-border;
    border-radius: $radius-md;
    cursor: pointer;

    &.is-active {
      border-color: $stb-primary;
      background: $stb-surface-2;
    }

    &.is-disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
  }

  &__empty {
    display: flex;
    align-items: center;
    gap: $space-2;
    font-size: $font-size-sm;
    color: $stb-text-muted;
  }

  &__amount {
    display: flex;
    align-items: center;
    gap: $space-1;
  }

  &__summary {
    display: flex;
    flex-wrap: wrap;
    gap: $space-4;
    font-size: $font-size-sm;
    color: $stb-text-secondary;
  }

  &__error {
    color: $stb-danger;
    font-weight: 600;
  }
}
</style>
