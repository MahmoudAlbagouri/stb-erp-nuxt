<!--
  تأكيد إجراء بحقوله (مع useConfirmAction): سبب الرفض أو الإلغاء من قائمة ثابتة،
  ومن الصندوق أو البنك للتسليم والصرف.
-->
<template>
  <!-- eslint-disable vue/no-mutating-props -->
  <ConfirmDialog
    v-model="ask.open"
    v-bind="ask.dialog"
    dismiss-text="رجوع"
    @confirm="ask.run"
  >
    <template v-if="ask.fields.reason || ask.fields.payment" #default>
      <div class="action-fields">
        <div v-if="ask.fields.payment" class="form-group">
          <label :for="`${uid}-pay`">{{ ask.fields.payment }}</label>
          <select
            :id="`${uid}-pay`"
            v-model="ask.values.paymentMethod"
            class="form-select"
          >
            <option value="cash">نقداً (الصندوق)</option>
            <option value="bank_transfer">تحويل بنكي</option>
          </select>
        </div>
        <template v-if="ask.fields.reason">
          <div class="form-group">
            <label :for="`${uid}-reason`">{{ ask.fields.reason }} *</label>
            <select
              :id="`${uid}-reason`"
              v-model="ask.values.reasonCode"
              class="form-select"
            >
              <option value="" disabled>اختر السبب</option>
              <option
                v-for="(label, key) in REJECT_REASON_LABEL"
                :key="key"
                :value="key"
              >
                {{ label }}
              </option>
            </select>
          </div>
          <div class="form-group">
            <label :for="`${uid}-notes`">ملاحظة</label>
            <textarea
              :id="`${uid}-notes`"
              v-model="ask.values.notes"
              class="form-input"
              rows="2"
              maxlength="1000"
            />
          </div>
        </template>
      </div>
    </template>
  </ConfirmDialog>
</template>

<script setup lang="ts">
import { useId } from "vue";
import ConfirmDialog from "@/components/global/ConfirmDialog.vue";
import type { useConfirmAction } from "@/composables/useConfirmAction";
import { REJECT_REASON_LABEL } from "@/utils/requests";

defineProps<{ ask: ReturnType<typeof useConfirmAction> }>();
const uid = useId();
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;

.action-fields {
  display: flex;
  flex-direction: column;
  gap: $space-3;
  text-align: start;
}
</style>
