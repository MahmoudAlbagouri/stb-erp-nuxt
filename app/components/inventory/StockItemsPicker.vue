<!--
  أصناف مستند مخزني (تحويل، جرد، تسوية): البحث والباركود واللصق من Excel،
  والإدخال بلوحة المفاتيح لما في الـ slot (‎.doc-lines‎، وكل سطر ‎data-line‎
  بمعرّف صنفه، وحقل كميته ‎data-column="quantity"‎).

  كل مسحة باركود تعدّ واحدة (وباركود الكرتونة يعدّ ما فيها)، والتركيز يبقى
  للمسحة التالية. الاختيار بالاسم يضيف الصنف وينتقل لخانة كميته.

  <StockItemsPicker
    :lines="form.lines" :warehouse-id="form.warehouseId"
    @add="addLine" @count="(line, quantity) => (line.quantity = quantity)"
  >
    <div class="doc-lines">…</div>
  </StockItemsPicker>
-->
<template>
  <div class="stock-items">
    <div class="entry__tools">
      <h4 class="doc-section__title">{{ title }}</h4>
      <div v-if="!readOnly" class="entry__tool-buttons">
        <slot name="tools" />
        <button
          type="button"
          class="btn btn--sm btn--ghost"
          :disabled="!warehouseId"
          @click="showPaste = true"
        >
          <ClipboardPaste :size="14" /> لصق من Excel
        </button>
      </div>
    </div>

    <StockProductPicker
      v-if="!readOnly"
      ref="picker"
      :warehouse-id="warehouseId"
      @pick="onPick"
    />

    <div
      ref="root"
      @focusin="selectCell"
      @keydown="onKey"
    >
      <slot />
    </div>

    <PasteItemsModal
      v-if="!readOnly"
      v-model="showPaste"
      :warehouse-id="warehouseId"
      :resolve="resolveCodes"
      :prices="false"
      :signed="sign === 0"
      @add="onPaste"
    />
  </div>
</template>

<script setup lang="ts" generic="L extends { productId: string }">
import { nextTick, ref } from "vue";
import { ClipboardPaste } from "lucide-vue-next";
import PasteItemsModal from "@/components/entry/PasteItemsModal.vue";
import type StockProductPicker from "@/components/global/StockProductPicker.vue";
import { useToast } from "@/composables/useToast";
import { useInventoryStore } from "@/stores/inventory";
import type { ResolvedProduct, StockLookupRow } from "@/types/inventory";

const props = withDefaults(
  defineProps<{
    lines: L[];
    warehouseId: string;
    /** كمية السطر الحالية */
    quantityOf: (line: L) => number | "";
    title?: string;
    /**
     * اتجاه الكمية: 1 زيادة، ‎-1 نقص (تالف: كل مسحة تنقص)، 0 غير معروف فلا
     * يُعدّ بالمسح وتُكتب الكمية بإشارتها
     */
    sign?: 1 | -1 | 0;
    /** Enter ينزل للسطر التالي (عدّ قائمة جاهزة) بدل الرجوع للبحث */
    enterNext?: boolean;
    /** عرض فقط: بلا بحث ولا لصق */
    readOnly?: boolean;
  }>(),
  { title: "الأصناف", sign: 1, enterNext: false, readOnly: false },
);

const emit = defineEmits<{
  /** صنف ليس في الأسطر، وكميته إن عُرفت */
  add: [row: StockLookupRow, quantity: number | ""];
  /** كمية جديدة لسطر موجود */
  count: [line: L, quantity: number];
}>();

const store = useInventoryStore();
const toast = useToast();

const root = ref<HTMLElement | null>(null);
const picker = ref<InstanceType<typeof StockProductPicker> | null>(null);
const showPaste = ref(false);

const onKey = (event: KeyboardEvent) =>
  onLineKey(
    event,
    props.enterNext ? undefined : () => picker.value?.focus(),
  );

const lineOf = (productId: string) =>
  props.lines.find((line) => line.productId === productId);

const rounded = (value: number) => Math.round(value * 10000) / 10000;

const increase = (line: L, by: number) =>
  emit("count", line, rounded(Number(props.quantityOf(line) || 0) + by));

const goTo = async (productId: string) => {
  await nextTick();
  focusLine(root.value, productId);
};

const onPick = (row: StockLookupRow) => {
  const line = lineOf(row.productId);
  const counted = row.scanned ? row.scanned.factor * props.sign : 0;
  if (!counted) {
    if (!line) emit("add", row, "");
    void goTo(row.productId);
    return;
  }
  if (line) increase(line, counted);
  else emit("add", row, rounded(counted));
};

// ─── اللصق ────────────────────────────────────────────────────────────────────
/** ما عُرف بكوده؛ ما اختاره المستخدم بالبحث يُحمَّل عند الإضافة */
const known = new Map<string, ResolvedProduct>();
const load = async (payload: { codes?: string[]; productIds?: string[] }) => {
  const result = await store.resolveProducts({
    ...payload,
    warehouseId: props.warehouseId,
  });
  result.products.forEach((product) => known.set(product.id, product));
  return result;
};
const resolveCodes = (payload: { codes: string[] }) => load(payload);

const rowOf = (product: ResolvedProduct): StockLookupRow => ({
  productId: product.id,
  name: product.name,
  sku: product.sku,
  unit: product.baseUnit?.name ?? null,
  allowsFractions: product.baseUnit?.allowsFractions ?? true,
  quantity: product.quantity ?? 0,
  avgCost: product.avgCost,
  trackLots: product.trackLots,
  tracksSerials: product.tracksSerials,
});

const onPaste = async (items: EntryItem[]) => {
  const missing = items
    .map((item) => item.productId)
    .filter((id) => !known.has(id));
  try {
    if (missing.length) await load({ productIds: [...new Set(missing)] });
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر تحميل بعض الأصناف — راجع الاتصال"));
  }

  let blank = "";
  for (const item of items) {
    const product = known.get(item.productId);
    if (!product) continue;
    const factor =
      product.units?.find((u) => u.unitId === item.unitId)?.factor ?? 1;
    const quantity =
      item.quantity === ""
        ? ("" as const)
        : rounded(Number(item.quantity) * factor * (props.sign || 1));
    const line = lineOf(product.id);
    if (!line) emit("add", rowOf(product), quantity);
    else if (quantity !== "") increase(line, quantity);
    if (quantity === "" && !blank) blank = product.id;
    // السطر التالي قد يكون لنفس الصنف: ينتظر وصول هذا للأسطر
    await nextTick();
  }
  known.clear();
  if (blank) void goTo(blank);
  else picker.value?.focus();
};
</script>

<style lang="scss" scoped>
.stock-items {
  display: flex;
  flex-direction: column;
  gap: $space-3;
}
</style>
