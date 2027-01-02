<!--
  NationalAddressFields — العنوان الوطني مفصّلاً (المنشأة، الفرع، العميل).
  اختياري عند الحفظ، ويُطلب كاملاً للفاتورة الضريبية لدى هيئة الزكاة.
-->
<template>
  <div class="doc-grid">
    <div class="form-group">
      <label>رقم المبنى</label>
      <input
        v-model.trim="model.buildingNumber"
        class="form-input"
        dir="ltr"
        inputmode="numeric"
        pattern="\d{4}"
        maxlength="4"
        title="4 أرقام"
        placeholder="4 أرقام"
      />
    </div>
    <div class="form-group">
      <label>الشارع</label>
      <input v-model.trim="model.street" class="form-input" maxlength="120" />
    </div>
    <div class="form-group">
      <label>الحي</label>
      <input v-model.trim="model.district" class="form-input" maxlength="120" />
    </div>
    <div class="form-group">
      <label>المدينة</label>
      <input v-model.trim="model.city" class="form-input" maxlength="120" />
    </div>
    <div class="form-group">
      <label>الرمز البريدي</label>
      <input
        v-model.trim="model.postalCode"
        class="form-input"
        dir="ltr"
        inputmode="numeric"
        pattern="\d{5}"
        maxlength="5"
        title="5 أرقام"
        placeholder="5 أرقام"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import type { NationalAddress } from "@/types/sales";

const model = defineModel<Required<NationalAddress>>({ required: true });
</script>
