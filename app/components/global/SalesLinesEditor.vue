<!-- components/global/SalesLinesEditor.vue — محرر أسطر مستند بيع في المكتب
     (فاتورة، أمر بيع، عرض سعر): البحث والباركود، الوحدة وسعرها، المتاح، آخر
     سعر للعميل، أصنافه السابقة، اللصق من Excel، والإدخال بلوحة المفاتيح.

     <SalesLinesEditor
       ref="editor"
       v-model:lines="form.lines"
       v-model:prices-include-tax="form.pricesIncludeTax"
       v-model:price-list-id="form.priceListId"
       :customer-id="form.customerId"
       :warehouse-id="form.warehouseId"
       :vat-registered="vatRegistered"
       :show-errors="flow.showErrors.value"
     />

     قائمة الأسعار: عند اختيار العميل يستدعي الأب editor.applyCustomer() فتصبح
     قائمته قائمة المستند وتُسعَّر الأسطر منها. الصنف المضاف وتغيير الوحدة
     والكمية (شرائح) يُسعَّرون بالقائمة المختارة. السعر المكتوب باليد لا يُكتب فوقه.
     الأب يعرض الإجماليات (salesLinesTotals) ويقرأ ‎problems‎ قبل الحفظ.
-->
<template>
  <section class="card entry__card">
    <div class="entry__tools">
      <h4 class="doc-section__title">
        الأصناف
        <span v-if="lines.length" class="doc-hint">
          {{ formatNumber(lines.length) }}
        </span>
      </h4>
      <div class="entry__tool-buttons">
        <button
          v-if="sold.length"
          type="button"
          class="btn btn--sm btn--ghost"
          @click="showItems = true"
        >
          <History :size="14" /> أصناف هذا العميل
        </button>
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
      ref="picker"
      :warehouse-id="warehouseId"
      @pick="onPick"
    />

    <div class="price-list-row">
      <label v-if="vatRegistered" class="checkbox-label">
        <input
          v-model="pricesIncludeTax"
          type="checkbox"
          @change="onTaxBasisChange"
        />
        <span>الأسعار شاملة الضريبة</span>
      </label>
      <span v-else class="doc-hint">
        المنشأة غير مسجّلة في الضريبة — بلا ضريبة
      </span>
      <label class="price-list-row__label">قائمة الأسعار</label>
      <select
        v-if="canListPriceLists"
        v-model="priceListId"
        class="form-select price-list-row__select"
        @change="onListChange"
      >
        <option value="">سعر الصنف</option>
        <option v-for="l in listOptions" :key="l.id" :value="l.id">
          {{ l.name }}
        </option>
      </select>
      <span v-else class="doc-hint">{{ listName || "سعر الصنف" }}</span>
      <span v-if="listNotice" class="doc-hint price-list-row__notice">
        {{ listNotice }}
      </span>
    </div>

    <div
      ref="root"
      class="doc-lines entry-lines"
      :style="{ '--doc-cols': COLS }"
      @focusin="selectCell"
      @keydown="onLineKey($event, () => picker?.focus())"
    >
      <div class="doc-lines__head">
        <span>الصنف</span>
        <span>الوحدة</span>
        <span>الكمية</span>
        <span>السعر</span>
        <span>خصم</span>
        <span>الإجمالي</span>
        <span />
      </div>
      <div v-if="!lines.length" class="doc-lines__empty">
        لم تُضف أصناف بعد — ابحث عن صنف بالأعلى أو امسح الباركود
      </div>
      <div
        v-for="{ line, issues, lastPrice } in rows"
        :key="line.key"
        class="doc-lines__row"
        :class="{ 'has-error': issues.some((i) => i.level === 'save') }"
        :data-line="line.key"
      >
        <div class="doc-cell">
          <span class="doc-cell__main">{{ line.name }}</span>
          <span class="doc-cell__sub">
            {{ line.sku }}
            <template v-if="line.salesOrderLineId"> · من أمر البيع</template>
            <template v-if="line.priceSource && PRICE_SOURCE_LABEL[line.priceSource]">
              · <span class="price-tag">{{ PRICE_SOURCE_LABEL[line.priceSource] }}</span>
            </template>
            <template v-if="line.available !== null">
              · المتاح
              <span
                class="doc-num"
                :class="{ 'doc-num--out': salesLineExceeds(line, lines) }"
              >
                {{ formatNumber(line.available) }}
              </span>
            </template>
          </span>
          <SerialsInput
            v-if="serials && line.tracksSerials"
            :model-value="line.serials ?? []"
            :expected="salesLineBase(line)"
            placeholder="الأرقام التسلسلية المبيعة (اختياري)"
            @update:model-value="line.serials = $event"
          />
          <span
            v-for="issue in issues"
            :key="issue.text"
            class="line-issue"
            :class="`line-issue--${issue.level}`"
          >
            {{ issue.text }}
          </span>
        </div>
        <div>
          <span class="doc-lines__label">الوحدة</span>
          <select
            v-model="line.unitId"
            class="form-select"
            aria-label="الوحدة"
            :disabled="!!line.salesOrderLineId || line.units.length < 2"
            @change="onUnitChange(line)"
          >
            <option v-for="u in line.units" :key="u.id" :value="u.id">
              {{ u.name }}
            </option>
          </select>
        </div>
        <div>
          <span class="doc-lines__label">الكمية</span>
          <StbNumberInput
            v-model.number="line.quantity"
            class="form-input"
            data-column="quantity"
            aria-label="الكمية"
            min="0"
            step="any"
            @update:model-value="onQuantityChange(line)"
          />
        </div>
        <div>
          <span class="doc-lines__label">السعر</span>
          <StbNumberInput
            v-model.number="line.unitPrice"
            class="form-input"
            data-column="price"
            aria-label="السعر"
            min="0"
            step="any"
            @input="markManual(line)"
          />
          <button
            v-if="lastPrice !== null"
            type="button"
            class="entry-link last-price"
            title="استعمال آخر سعر بيع لهذا العميل"
            tabindex="-1"
            @click="useLastPrice(line, lastPrice)"
          >
            آخر سعر له {{ formatNumber(lastPrice) }}
          </button>
        </div>
        <div>
          <span class="doc-lines__label">خصم</span>
          <StbNumberInput
            v-model.number="line.discount"
            class="form-input"
            data-column="discount"
            aria-label="الخصم"
            min="0"
            :step="moneyStep()"
            placeholder="0"
            :disabled="!line.allowDiscount"
            :title="line.allowDiscount ? '' : 'هذا الصنف لا يُسمح بالخصم عليه'"
          />
        </div>
        <div>
          <span class="doc-lines__label">الإجمالي</span>
          <span class="doc-money doc-money--strong">
            {{ formatCurrency(salesLineAmounts(line, pricesIncludeTax).total) }}
          </span>
        </div>
        <button
          type="button"
          class="btn btn--sm btn--ghost btn--icon"
          title="حذف السطر"
          tabindex="-1"
          @click="lines.splice(lines.indexOf(line), 1)"
        >
          <Trash2 :size="14" />
        </button>
      </div>
    </div>

    <p class="doc-hint entry__keys">
      Enter ينقلك من الكمية للسعر ثم للصنف التالي، والأسهم بين الأسطر،
      وCtrl+Enter للمتابعة
    </p>

    <KnownItemsModal
      v-model="showItems"
      :party-name="customerName"
      date-label="آخر بيع"
      :items="sold"
      @add="(items) => addMany(items, true)"
    />
    <PasteItemsModal
      v-model="showPaste"
      :warehouse-id="warehouseId"
      :resolve="(payload) => inventory.resolveProducts({ ...payload, warehouseId })"
      @add="(items) => addMany(items)"
    />
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import { ClipboardPaste, History, Trash2 } from "lucide-vue-next";
import KnownItemsModal from "@/components/entry/KnownItemsModal.vue";
import PasteItemsModal from "@/components/entry/PasteItemsModal.vue";
import type StockProductPicker from "@/components/global/StockProductPicker.vue";
import { useCatalogStore } from "@/stores/catalog";
import { useInventoryStore } from "@/stores/inventory";
import { useSalesStore } from "@/stores/sales";
import { useLinePricing } from "@/composables/useLinePricing";
import { useResolvedProducts } from "@/composables/useSalesDocument";
import { useToast } from "@/composables/useToast";
import type { StockLookupRow } from "@/types/inventory";
import type { CustomerItem } from "@/types/sales";
import type { SalesEditorLine, SavedSalesLine } from "@/utils/sales-lines";

const props = withDefaults(
  defineProps<{
    warehouseId: string;
    vatRegistered?: boolean;
    /** العميل: قائمته تُطبَّق عند applyCustomer() */
    customerId?: string | null;
    customerName?: string;
    /** تاريخ المستند (لفترة سريان القائمة) */
    date?: string;
    /** الأرقام التسلسلية المبيعة تُكتب هنا (الفاتورة وحدها) */
    serials?: boolean;
    /** بعد أول محاولة حفظ: الناقص يظهر على سطره */
    showErrors?: boolean;
  }>(),
  {
    vatRegistered: true,
    customerId: null,
    customerName: "",
    date: undefined,
    serials: false,
    showErrors: false,
  },
);

const lines = defineModel<SalesEditorLine[]>("lines", { required: true });
const pricesIncludeTax = defineModel<boolean>("pricesIncludeTax", {
  required: true,
});
/** قائمة أسعار المستند ("" = سعر الصنف) */
const priceListId = defineModel<string>("priceListId", { default: "" });

const COLS = "minmax(170px, 2.2fr) 1fr 0.9fr 1fr 0.8fr 1fr auto";

const catalog = useCatalogStore();
const inventory = useInventoryStore();
const sales = useSalesStore();
const toast = useToast();

const root = ref<HTMLElement | null>(null);
const picker = ref<InstanceType<typeof StockProductPicker> | null>(null);
const showItems = ref(false);
const showPaste = ref(false);

const focusLineByKey = async (key: number) => {
  await nextTick();
  focusLine(root.value, key);
};

// ─── قائمة الأسعار ────────────────────────────────────────────────────────────
const {
  canListPriceLists,
  listOptions,
  listName,
  listNotice,
  applyCustomer,
  onListChange,
  priceNewLines,
  onTaxBasisChange,
  onUnitChange,
  markManual,
  onQuantityChange,
} = useLinePricing({
  lines: () => lines.value,
  pricesIncludeTax: () => pricesIncludeTax.value,
  priceListId,
  customerId: () => props.customerId,
  date: () => props.date,
});

// ─── ما اشتراه العميل من قبل ──────────────────────────────────────────────────
const sold = ref<CustomerItem[]>([]);
watch(
  () => props.customerId,
  async (customerId) => {
    sold.value = [];
    if (!customerId || isTempId(customerId)) return;
    try {
      const items = await sales.fetchCustomerItems(customerId);
      if (props.customerId === customerId) sold.value = items;
    } catch {
      // مساعدة للإدخال: غيابها لا يعطله
    }
  },
  { immediate: true },
);
const lastSold = computed(
  () => new Map(sold.value.map((item) => [item.productId, item])),
);

/** آخر سعر له إن اختلف عن سعر السطر */
const lastPriceOf = (line: SalesEditorLine): number | null => {
  const last = lastSold.value.get(line.productId);
  if (!last || line.salesOrderLineId) return null;
  const price = lastSoldPrice(line, last, pricesIncludeTax.value);
  return roundMoney(price) === roundMoney(Number(line.unitPrice || 0))
    ? null
    : price;
};
const useLastPrice = (line: SalesEditorLine, price: number) => {
  line.unitPrice = price;
  markManual(line);
};

// ─── الأسطر ومشاكلها ──────────────────────────────────────────────────────────
const issuesOf = (line: SalesEditorLine) =>
  salesLineIssues(line, lines.value, pricesIncludeTax.value);

const rows = computed(() =>
  lines.value.map((line) => ({
    line,
    lastPrice: lastPriceOf(line),
    issues: issuesOf(line).filter(
      (issue) => issue.level !== "save" || props.showErrors,
    ),
  })),
);
const problems = computed<EntryProblem[]>(() =>
  lines.value.flatMap((line) =>
    issuesOf(line).map((issue) => ({
      key: `${line.key}-${issue.text}`,
      line: line.key,
      level: issue.level,
      text: `${line.name}: ${issue.text}`,
    })),
  ),
);

// ─── إضافة الأصناف ────────────────────────────────────────────────────────────
const enqueue = createQueue();
const loadProducts = useResolvedProducts();

const pushNew = (
  product: Parameters<typeof salesLineFromProduct>[0],
  available: number | null,
  unitId?: string | null,
): SalesEditorLine => {
  lines.value.push(
    salesLineFromProduct(product, {
      vatRegistered: props.vatRegistered,
      pricesIncludeTax: pricesIncludeTax.value,
      available,
      unitId,
    }),
  );
  // المرجع من المصفوفة ليتفاعل التحديث
  return lines.value[lines.value.length - 1]!;
};

/** سطر الصنف الذي تُضاف إليه الكمية (سطر أمر البيع كميته من الأمر) */
const existingLine = (productId: string, unitId?: string | null) =>
  lines.value.find(
    (line) =>
      line.productId === productId &&
      !line.salesOrderLineId &&
      (!unitId || line.unitId === unitId),
  );

const increase = (line: SalesEditorLine, quantity: number) => {
  line.quantity = round4(Number(line.quantity || 0) + quantity);
  onQuantityChange(line);
};

/**
 * الباركود الممسوح يزيد كمية سطره بوحدته، والماسح يكمل؛ والاختيار بالاسم يذهب
 * لكمية السطر لتُكتب.
 */
const onPick = async (row: StockLookupRow, typed: string) => {
  try {
    const { line, scanned } = await enqueue(async () => {
      // التفاصيل الكاملة: وحدات البيع وأسعارها ونسبة الضريبة وقواعد الخصم
      const product = await catalog.getProduct(row.productId);
      const barcode = typed
        ? product.barcodes?.find((item) => item.barcode === typed)
        : undefined;
      const unitId = barcode ? (barcode.unitId ?? product.baseUnitId) : null;
      const known = existingLine(product.id, unitId);
      if (known) {
        if (barcode) increase(known, 1);
        return { line: known, scanned: !!barcode };
      }
      // المحجوز لأوامر بيع مؤكدة ليس متاحاً لبيع جديد
      const added = pushNew(
        product,
        row.availableQuantity ?? row.quantity,
        unitId,
      );
      await priceNewLines([added]);
      return { line: added, scanned: !!barcode };
    });
    if (scanned) picker.value?.focus();
    else void focusLineByKey(line.key);
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر إضافة الصنف"));
  }
};

/** `merge`: الكمية تُضاف لسطر الصنف إن وُجد. يعيد عدد ما لم يُضف */
const addItems = (items: EntryItem[], merge = false): Promise<number> =>
  enqueue(async () => {
    const products = await loadProducts(
      items.map((item) => item.productId),
      props.warehouseId,
    );
    const added: SalesEditorLine[] = [];
    let missed = 0;
    for (const item of items) {
      const product = products.get(item.productId);
      if (!product) {
        missed++;
        continue;
      }
      const known = merge
        ? existingLine(product.id, item.unitId ?? product.baseUnitId)
        : undefined;
      if (known) {
        increase(known, Number(item.quantity || 0));
        continue;
      }
      const line = pushNew(product, product.availableQuantity, item.unitId);
      line.quantity = item.quantity;
      if (line.allowDiscount) line.discount = item.discount ?? "";
      if (item.unitPrice !== undefined && item.unitPrice !== "") {
        line.unitPrice = item.unitPrice;
        markManual(line);
      }
      added.push(line);
    }
    if (added.length) await priceNewLines(added);
    return missed;
  });

const addMany = async (items: EntryItem[], merge = false) => {
  const missed = await addItems(items, merge);
  if (missed) {
    toast.error(`تعذر تحميل ${formatNumber(missed)} من الأصناف — راجع الاتصال`);
  }
  const incomplete = lines.value.find((line) => line.quantity === "");
  if (incomplete) void focusLineByKey(incomplete.key);
  else picker.value?.focus();
};

// ─── للصفحة ───────────────────────────────────────────────────────────────────
/** أصناف مستند سابق بكمياتها وبأسعار اليوم (قائمة العميل) بدل المكتوبة */
const copyLines = async (saved: SavedSalesLine[]) => {
  lines.value = [];
  await addMany(
    saved.map(({ productId, unitId, quantity }) => ({
      productId,
      unitId,
      quantity,
    })),
  );
};

defineExpose({
  applyCustomer,
  problems,
  copyLines,
  focusSearch: () => picker.value?.focus(),
  focusLine: (key: number) => void focusLineByKey(key),
});
</script>

<style lang="scss" scoped>
@use "~/assets/scss/mixins" as *;

.price-list-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: $space-2 $space-3;

  &__label {
    margin-inline-start: auto;
    font-size: $font-size-sm;
    font-weight: 600;
    color: $stb-text-secondary;
  }

  &__select {
    max-width: 240px;
  }

  &__notice {
    color: $stb-warning;
  }
}

.price-tag {
  color: $stb-accent;
}

.last-price {
  margin-top: 2px;
}
</style>
