<!--
  سبب إلغاء/تصحيح سند قبض أو سداد: قائمة ثابتة (يحللها النظام لاحقاً) + توضيح
  اختياري، إلزامي مع «سبب آخر».
-->
<template>
  <div class="reason-fields">
    <div class="form-group">
      <label>السبب *</label>
      <select v-model="reason" class="form-select" required>
        <option value="" disabled>اختر السبب...</option>
        <option v-for="r in options" :key="r" :value="r">
          {{ PAYMENT_CANCEL_REASON_LABELS[r] }}
        </option>
      </select>
    </div>
    <div class="form-group">
      <label>توضيح{{ reason === "other" ? " *" : "" }}</label>
      <input
        v-model.trim="note"
        class="form-input"
        maxlength="300"
        :required="reason === 'other'"
        placeholder="مثال: العميل دفع 13,420 فقط"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import type { PaymentCancelReason } from "@/types/settlements";

const props = defineProps<{
  /** الأسباب المعروضة (الافتراضي: كلها) */
  reasons?: PaymentCancelReason[];
}>();

const reason = defineModel<PaymentCancelReason | "">("reason", {
  required: true,
});
const note = defineModel<string>("note", { required: true });

const options = computed(
  () =>
    props.reasons ??
    (Object.keys(PAYMENT_CANCEL_REASON_LABELS) as PaymentCancelReason[]),
);
</script>

<style scoped lang="scss">
.reason-fields {
  display: flex;
  flex-direction: column;
  gap: $space-3;
  text-align: start;
}
</style>
