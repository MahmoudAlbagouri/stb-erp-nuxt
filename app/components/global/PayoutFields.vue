<!--
  خيار الصرف: مع مسير الرواتب، أو مباشرة بتاريخ (يأخذها الموظف في يومها بقيدها،
  وتظهر في المسير ملاحظة). مشترك بين المكافآت والخصومات والتسويات ونهاية الخدمة.
-->
<template>
  <fieldset class="payout">
    <legend>{{
      manual ? "طريقة السداد" : collect ? "طريقة الخصم" : "طريقة الصرف"
    }}</legend>
    <div class="payout__options">
      <label
        v-for="option in options"
        :key="option.value"
        class="payout__option"
        :class="{ 'is-active': method === option.value }"
      >
        <input
          type="radio"
          :name="groupName"
          :value="option.value"
          :checked="method === option.value"
          :disabled="disabled"
          @change="emit('update:method', option.value)"
        />
        <span>
          <strong>{{ option.label }}</strong>
          <small>{{ option.hint }}</small>
        </span>
      </label>
    </div>
    <div v-if="method === 'direct' && !manual" class="form-group">
      <label>{{ collect ? "حُصّل" : "يُدفع" }} من</label>
      <select
        class="form-select"
        :value="paymentMethod"
        :disabled="disabled"
        @change="
          emit(
            'update:paymentMethod',
            ($event.target as HTMLSelectElement).value as PayoutPaymentMethod,
          )
        "
      >
        <option value="cash">نقداً (الصندوق)</option>
        <option value="bank_transfer">تحويل بنكي</option>
      </select>
    </div>
  </fieldset>
</template>

<script setup lang="ts">
import { computed, useId } from "vue";
import type { PayoutMethod, PayoutPaymentMethod } from "@/types/hr";

const props = defineProps<{
  method: PayoutMethod;
  paymentMethod: PayoutPaymentMethod;
  /** تحصيل من الموظف (خصم) لا صرف له */
  collect?: boolean;
  /** قرض أو سلفة: يُسجَّل كل تحصيل حين يُستلم، لا بتاريخه تلقائياً */
  manual?: boolean;
  disabled?: boolean;
}>();
const emit = defineEmits<{
  "update:method": [value: PayoutMethod];
  "update:paymentMethod": [value: PayoutPaymentMethod];
}>();

const groupName = useId();
const options = computed<
  { value: PayoutMethod; label: string; hint: string }[]
>(() =>
  props.collect
    ? [
        {
          value: "payroll",
          label: "من مسير الرواتب",
          hint: props.manual
            ? "يُخصم من راتبه كل شهر حتى يكتمل السداد"
            : "يُخصم من صافي راتب شهره",
        },
        {
          value: "direct",
          label: props.manual ? "يدفعه الموظف مباشرة" : "تحصيل مباشر بتاريخه",
          hint: props.manual
            ? "خارج المسير: تسجّل كل مبلغ حين تستلمه منه"
            : "يدفعه الموظف في يومه بقيد محاسبي، ويظهر في المسير ملاحظة",
        },
      ]
    : [
        {
          value: "payroll",
          label: "مع مسير الرواتب",
          hint: "تُضاف لصافي راتب شهر تاريخها",
        },
        {
          value: "direct",
          label: "مباشرة بتاريخها",
          hint: "يأخذها الموظف في يومها بقيد محاسبي، وتظهر في المسير ملاحظة",
        },
      ],
);
</script>

<style lang="scss" scoped>
@use "~/assets/scss/mixins" as *;

.payout {
  display: flex;
  flex-direction: column;
  gap: $space-3;
  margin: 0;
  padding: 0;
  border: 0;

  legend {
    margin-bottom: 6px;
    padding: 0;
    font-size: 13px;
    font-weight: 500;
    color: $stb-text-secondary;
  }

  &__options {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: $space-2;
  }

  &__option {
    @include flex(row, flex-start, flex-start, $space-2);
    padding: $space-3;
    border: 1px solid $stb-border;
    border-radius: $radius-md;
    cursor: pointer;

    input {
      flex-shrink: 0;
      margin-top: 3px;
      accent-color: $stb-primary;
    }

    strong {
      display: block;
      font-size: $font-size-sm;
      font-weight: 600;
    }

    small {
      color: $stb-text-muted;
      font-size: $font-size-xs;
    }

    &.is-active {
      border-color: $stb-accent;
      background: $stb-brand-soft;
    }
  }
}
</style>
