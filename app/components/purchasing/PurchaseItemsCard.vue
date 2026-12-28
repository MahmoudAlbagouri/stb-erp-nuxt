<!--
  PurchaseItemsCard — أصناف مستند الشراء (فاتورة أو أمر): البحث والباركود،
  أصناف المورد، اللصق من Excel، إضافة صنف جديد، والأسطر بلوحة المفاتيح.
-->
<template>
  <section class="card entry__card">
    <div class="entry__tools">
      <h4 class="doc-section__title">
        الأصناف
        <span v-if="form.lines.length" class="doc-hint">
          {{ formatNumber(form.lines.length) }}
        </span>
      </h4>
      <div class="entry__tool-buttons">
        <button
          v-if="entry.bought.value?.items.length"
          type="button"
          class="btn btn--sm btn--ghost"
          @click="showItems = true"
        >
          <History :size="14" /> أصناف هذا المورد
        </button>
        <button
          type="button"
          class="btn btn--sm btn--ghost"
          :disabled="!form.warehouseId"
          @click="showPaste = true"
        >
          <ClipboardPaste :size="14" /> لصق من Excel
        </button>
      </div>
    </div>

    <StockProductPicker
      ref="picker"
      :warehouse-id="form.warehouseId"
      @pick="onPick"
    >
      <template #empty="{ search, close }">
        <button
          v-if="search"
          v-can="'create_product'"
          type="button"
          class="btn btn--sm btn--secondary"
          @click="
            close();
            openProductAdd(search);
          "
        >
          <Plus :size="14" /> إضافة «{{ search }}» صنفاً جديداً
        </button>
      </template>
    </StockProductPicker>

    <div class="entry__checks">
      <label class="checkbox-label">
        <input v-model="form.pricesIncludeTax" type="checkbox" />
        <span>الأسعار شاملة الضريبة</span>
      </label>
      <label v-if="entry.zeroRate.value" class="checkbox-label">
        <input
          type="checkbox"
          :checked="form.taxFree"
          @change="
            entry.setTaxFree(($event.target as HTMLInputElement).checked)
          "
        />
        <span>بلا ضريبة</span>
      </label>
      <small v-if="suggestTaxFree" class="doc-hint">
        هذا المورد بلا رقم ضريبي — فاتورته غالباً بلا ضريبة
      </small>
    </div>

    <PurchaseLines
      ref="linesEl"
      :lines="form.lines"
      :tax-rates="entry.taxRates.value"
      :includes-tax="form.pricesIncludeTax"
      :last-of="entry.lastOf"
      :last-price-of="entry.lastPriceOf"
      :issues-of="entry.issuesOf"
      :show-errors="showErrors"
      @unit="entry.reprice"
      @tax="entry.setLineTax"
      @remove="entry.removeLine"
      @done="picker?.focus()"
    />
    <p class="doc-hint entry__keys">
      Enter ينقلك من الكمية للسعر ثم للصنف التالي، والأسهم بين الأسطر،
      وCtrl+Enter للاعتماد
    </p>

    <ProductQuickAdd
      v-model="showProductAdd"
      :search="quickName"
      @saved="onProductAdded"
    />
    <KnownItemsModal
      v-model="showItems"
      :party-name="entry.supplier.value?.name ?? ''"
      date-label="آخر شراء"
      :items="entry.bought.value?.items ?? []"
      @add="(items) => addMany(items, true)"
    />
    <PasteItemsModal
      v-model="showPaste"
      :warehouse-id="form.warehouseId"
      :resolve="store.resolveProducts"
      @add="(items) => addMany(items)"
    />
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { ClipboardPaste, History, Plus } from "lucide-vue-next";
import type StockProductPicker from "@/components/global/StockProductPicker.vue";
import KnownItemsModal from "@/components/entry/KnownItemsModal.vue";
import PasteItemsModal from "@/components/entry/PasteItemsModal.vue";
import ProductQuickAdd from "@/components/purchasing/ProductQuickAdd.vue";
import PurchaseLines from "@/components/purchasing/PurchaseLines.vue";
import type { PurchaseLinesEntry } from "@/composables/usePurchaseLines";
import { useToast } from "@/composables/useToast";
import { usePurchasingStore } from "@/stores/purchasing";
import type { Product } from "@/types/catalog";
import type { StockLookupRow } from "@/types/inventory";

const props = defineProps<{
  entry: PurchaseLinesEntry;
  showErrors: boolean;
}>();

// النموذج التفاعلي نفسه الذي تملكه الصفحة
const form = props.entry.form;
const store = usePurchasingStore();
const toast = useToast();

const picker = ref<InstanceType<typeof StockProductPicker> | null>(null);
const linesEl = ref<InstanceType<typeof PurchaseLines> | null>(null);
const showItems = ref(false);
const showPaste = ref(false);
const showProductAdd = ref(false);
const quickName = ref("");

const focusLine = (key: number) => void linesEl.value?.focus(key);

const suggestTaxFree = computed(
  () =>
    !!props.entry.supplier.value &&
    !props.entry.supplier.value.taxNumber &&
    !form.taxFree &&
    !!props.entry.zeroRate.value &&
    form.lines.some((line) => line.taxRate > 0),
);

const openProductAdd = (name: string) => {
  quickName.value = name;
  showProductAdd.value = true;
};
const onProductAdded = async (product: Product) =>
  focusLine((await props.entry.addProduct(product)).key);

const onPick = async (row: StockLookupRow, typed: string) => {
  try {
    const { line, scanned } = await props.entry.addPicked(row, typed);
    // الماسح يكمل صنفاً بعد صنف؛ والاختيار بالاسم تُكتب كميته
    if (scanned) picker.value?.focus();
    else focusLine(line.key);
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر إضافة الصنف"));
  }
};

const addMany = async (items: EntryItem[], merge = false) => {
  const missed = await props.entry.addItems(items, merge);
  if (missed) {
    toast.error(`تعذر تحميل ${formatNumber(missed)} من الأصناف — راجع الاتصال`);
  }
  const incomplete = form.lines.find((line) => line.quantity === "");
  if (incomplete) focusLine(incomplete.key);
  else picker.value?.focus();
};

defineExpose({ focusSearch: () => picker.value?.focus(), focusLine });
</script>
