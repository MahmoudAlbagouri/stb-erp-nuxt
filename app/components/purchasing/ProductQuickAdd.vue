<!-- إضافة صنف مخزني دون مغادرة الفاتورة: الأساسي فقط، والباقي من بطاقته -->
<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="modelValue" class="modal-overlay" @click.self="close">
        <form class="modal doc-modal doc-modal--sm" @submit.prevent="save">
          <div class="modal__header">
            <h3>صنف جديد</h3>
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
              <label>اسم الصنف *</label>
              <input
                ref="nameInput"
                v-model.trim="form.name"
                class="form-input"
                maxlength="200"
                required
              />
            </div>
            <div class="form-group">
              <label>الباركود</label>
              <input
                v-model.trim="form.barcode"
                class="form-input"
                dir="ltr"
                maxlength="60"
                @keydown.enter.prevent
              />
            </div>
            <div class="form-group">
              <label>الوحدة *</label>
              <select v-model="form.baseUnitId" class="form-select" required>
                <option value="" disabled>اختر الوحدة...</option>
                <option v-for="u in units" :key="u.id" :value="u.id">
                  {{ u.name }}
                </option>
              </select>
            </div>
            <div class="form-group">
              <label>سعر البيع *</label>
              <StbNumberInput
                v-model.number="form.salePrice"
                class="form-input"
                min="0"
                :step="moneyStep()"
                required
              />
            </div>
            <div class="form-group">
              <label>الضريبة</label>
              <select v-model="form.taxRateId" class="form-select">
                <option v-for="r in taxRates" :key="r.id" :value="r.id">
                  {{ r.name }}
                </option>
              </select>
            </div>
            <label class="checkbox-label doc-grid__full">
              <input v-model="form.priceIncludesTax" type="checkbox" />
              <span>سعر البيع شامل الضريبة</span>
            </label>
          </div>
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
              إضافة للفاتورة
            </button>
          </div>
        </form>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from "vue";
import { X } from "lucide-vue-next";
import { useToast } from "@/composables/useToast";
import { useCatalogStore } from "@/stores/catalog";
import type { Product } from "@/types/catalog";

const props = defineProps<{
  modelValue: boolean;
  /** ما كُتب أو مُسح في البحث: رقم = باركود، وغيره اسم */
  search: string;
}>();
const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  saved: [product: Product];
}>();

const catalog = useCatalogStore();
const toast = useToast();
const saving = ref(false);
const nameInput = ref<HTMLInputElement | null>(null);
const form = reactive({
  name: "",
  barcode: "",
  baseUnitId: "",
  salePrice: "" as number | "",
  taxRateId: "",
  priceIncludesTax: true,
});

const units = computed(() => catalog.units.filter((u) => u.isActive));
const taxRates = computed(() => catalog.taxRates.filter((r) => r.isActive));

watch(
  () => props.modelValue,
  async (open) => {
    if (!open) return;
    const isBarcode = /^\d{6,}$/.test(props.search);
    Object.assign(form, {
      name: isBarcode ? "" : props.search,
      barcode: isBarcode ? props.search : "",
      baseUnitId: units.value.length === 1 ? units.value[0]!.id : "",
      salePrice: "",
      taxRateId:
        (taxRates.value.find((r) => r.isDefault) ?? taxRates.value[0])?.id ??
        "",
      priceIncludesTax: true,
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
    const created = await catalog.createProduct({
      name: form.name,
      type: "stocked",
      baseUnitId: form.baseUnitId,
      salePrice: Number(form.salePrice),
      priceIncludesTax: form.priceIncludesTax,
      ...(form.taxRateId ? { taxRateId: form.taxRateId } : {}),
      ...(form.barcode ? { barcodes: [{ barcode: form.barcode }] } : {}),
    });
    emit("saved", created);
    emit("update:modelValue", false);
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر إضافة الصنف"));
  } finally {
    saving.value = false;
  }
};
</script>
