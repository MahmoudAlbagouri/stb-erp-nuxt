<!-- إضافة عميل دون مغادرة المستند: الأساسي فقط، والباقي من صفحة العملاء -->
<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="modelValue" class="modal-overlay" @click.self="close">
        <form class="modal doc-modal doc-modal--sm" @submit.prevent="save">
          <div class="modal__header">
            <h3>عميل جديد</h3>
            <button
              type="button"
              class="btn btn--icon btn--ghost"
              aria-label="إغلاق"
              @click="close"
            >
              <X :size="20" />
            </button>
          </div>
          <div class="doc-grid">
            <div class="form-group doc-grid__full">
              <label>اسم العميل *</label>
              <input
                ref="nameInput"
                v-model.trim="form.name"
                class="form-input"
                maxlength="200"
                required
              />
            </div>
            <div class="form-group">
              <label>الهاتف</label>
              <StbPhoneInput v-model="form.phone" />
            </div>
            <div class="form-group">
              <label>مهلة السداد (أيام)</label>
              <StbNumberInput
                v-model.number="form.paymentTermsDays"
                class="form-input"
                min="0"
                max="365"
                placeholder="0"
              />
            </div>
            <div class="form-group doc-grid__full">
              <label>الرقم الضريبي</label>
              <input
                v-model.trim="form.taxNumber"
                class="form-input"
                dir="ltr"
                maxlength="15"
                pattern="\d{15}"
                title="15 رقماً"
                placeholder="اتركه فارغاً إن كان غير مسجّل"
              />
            </div>
          </div>
          <template v-if="auth.country === 'SA' && form.taxNumber">
            <h4 class="doc-section__title">العنوان الوطني للمنشأة</h4>
            <small class="doc-hint">
              يُكتب في فاتورتها الضريبية لدى هيئة الزكاة والضريبة.
            </small>
            <NationalAddressFields v-model="form.nationalAddress" />
          </template>
          <div class="modal__footer">
            <button type="button" class="btn btn--ghost" @click="close">
              إلغاء
            </button>
            <button
              type="submit"
              class="btn btn--primary"
              :class="{ 'btn--loading': saving }"
              :disabled="saving"
            >
              إضافة
            </button>
          </div>
        </form>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { nextTick, reactive, ref, watch } from "vue";
import { X } from "lucide-vue-next";
import { useToast } from "@/composables/useToast";
import { useAuthStore } from "@/stores/auth";
import { useSalesStore } from "@/stores/sales";
import type { Customer } from "@/types/sales";
import { addressPayload, emptyAddress } from "@/utils/zatca";

const props = defineProps<{
  modelValue: boolean;
  /** ما كُتب في البحث */
  name: string;
}>();
const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  saved: [customer: Customer];
}>();

const store = useSalesStore();
const auth = useAuthStore();
const toast = useToast();
const saving = ref(false);
const nameInput = ref<HTMLInputElement | null>(null);
const form = reactive({
  name: "",
  phone: "",
  taxNumber: "",
  paymentTermsDays: "" as number | "",
  nationalAddress: emptyAddress(),
});

watch(
  () => props.modelValue,
  async (open) => {
    if (!open) return;
    Object.assign(form, {
      name: props.name,
      phone: "",
      taxNumber: "",
      paymentTermsDays: "",
      nationalAddress: emptyAddress(),
    });
    await nextTick();
    nameInput.value?.focus();
  },
);

const close = () => {
  if (!saving.value) emit("update:modelValue", false);
};

const save = async () => {
  saving.value = true;
  try {
    const customer = await store.createCustomer({
      name: form.name,
      phone: form.phone || undefined,
      taxNumber: form.taxNumber || undefined,
      paymentTermsDays: Number(form.paymentTermsDays) || 0,
      ...(form.taxNumber
        ? { nationalAddress: addressPayload(form.nationalAddress) }
        : {}),
    });
    emit("saved", customer);
    emit("update:modelValue", false);
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر إضافة العميل"));
  } finally {
    saving.value = false;
  }
};
</script>
