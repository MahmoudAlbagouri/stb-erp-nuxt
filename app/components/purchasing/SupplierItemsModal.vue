<!-- أصناف اشتُريت من هذا المورد من قبل: اكتب الكميات وأضفها دفعة واحدة -->
<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="modelValue" class="modal-overlay" @click.self="close">
        <form class="modal doc-modal" @submit.prevent="add">
          <div class="modal__header">
            <h3>أصناف {{ supplierName }}</h3>
            <button
              type="button"
              class="btn btn--icon btn--ghost"
              aria-label="إغلاق"
              @click="close"
            >
              <X :size="20" />
            </button>
          </div>
          <div class="search-bar">
            <Search :size="16" class="search-bar__icon" />
            <input
              v-model="search"
              class="form-input"
              placeholder="ابحث بالاسم أو الكود..."
              @keydown.enter.prevent
            />
          </div>
          <div class="doc-lines items" :style="{ '--doc-cols': COLS }">
            <div class="doc-lines__head">
              <span>الصنف</span>
              <span>آخر سعر</span>
              <span>آخر شراء</span>
              <span>الكمية</span>
            </div>
            <div v-if="!shown.length" class="doc-lines__empty">
              لا أصناف مطابقة
            </div>
            <div
              v-for="item in shown"
              :key="item.productId"
              class="doc-lines__row"
            >
              <div class="doc-cell">
                <span class="doc-cell__main">{{ item.name }}</span>
                <span class="doc-cell__sub">{{ item.sku }}</span>
              </div>
              <div class="doc-cell">
                <span class="doc-money">{{ formatMoney(item.unitPrice) }}</span>
                <span class="doc-cell__sub">
                  {{ item.unitName }}
                  <template v-if="item.pricesIncludeTax">
                    · شامل الضريبة</template
                  >
                </span>
              </div>
              <div class="doc-cell">
                <span class="doc-num">{{ formatDate(item.invoiceDate) }}</span>
                <span class="doc-cell__sub">
                  الكمية {{ formatNumber(item.quantity) }}
                </span>
              </div>
              <div>
                <span class="doc-lines__label">الكمية</span>
                <StbNumberInput
                  v-model.number="quantities[item.productId]"
                  class="form-input"
                  min="0"
                  step="any"
                  :aria-label="`كمية ${item.name}`"
                  @keydown.enter.prevent="focusNext"
                />
              </div>
            </div>
          </div>
          <div class="modal__footer">
            <button type="button" class="btn btn--ghost" @click="close">
              إلغاء
            </button>
            <button
              type="submit"
              class="btn btn--primary"
              :disabled="!chosen.length"
            >
              <Plus :size="16" />
              {{
                chosen.length
                  ? `إضافة ${formatNumber(chosen.length)} للفاتورة`
                  : "اكتب الكميات"
              }}
            </button>
          </div>
        </form>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { Plus, Search, X } from "lucide-vue-next";
import type { PurchaseEntryItem } from "@/composables/usePurchaseInvoiceForm";
import type { SupplierItem } from "@/types/purchasing";

const props = defineProps<{
  modelValue: boolean;
  supplierName: string;
  items: SupplierItem[];
}>();
const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  add: [items: PurchaseEntryItem[]];
}>();

const COLS = "2fr 1fr 1fr 0.8fr";
const search = ref("");
const quantities = ref<Record<string, number | "">>({});

watch(
  () => props.modelValue,
  (open) => {
    if (!open) return;
    search.value = "";
    quantities.value = {};
  },
);

const shown = computed(() =>
  props.items.filter((item) =>
    matchesSearch(search.value, { text: [item.name], exact: [item.sku] }),
  ),
);
const chosen = computed(() =>
  props.items.filter((item) => Number(quantities.value[item.productId]) > 0),
);

/** Enter ينزل لكمية الصنف التالي */
const focusNext = (event: KeyboardEvent) => {
  const inputs = Array.from(
    (event.target as HTMLElement)
      .closest(".items")
      ?.querySelectorAll<HTMLInputElement>("input") ?? [],
  );
  inputs[inputs.indexOf(event.target as HTMLInputElement) + 1]?.focus();
};

const close = () => emit("update:modelValue", false);

const add = () => {
  emit(
    "add",
    chosen.value.map((item) => ({
      productId: item.productId,
      unitId: item.unitId,
      quantity: Number(quantities.value[item.productId]),
    })),
  );
  close();
};
</script>

<style lang="scss" scoped>
.items {
  max-height: 52vh;
  margin-top: $space-3;
  overflow-y: auto;
}
</style>
