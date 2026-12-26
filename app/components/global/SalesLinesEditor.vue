<!-- components/global/SalesLinesEditor.vue — محرر أسطر مستند بيع في المكتب
     (أمر بيع، عرض سعر): بحث الصنف، الوحدة وسعرها، المتاح، الخصم، والإجماليات.

     <SalesLinesEditor
       ref="editor"
       v-model:lines="form.lines"
       v-model:prices-include-tax="form.pricesIncludeTax"
       v-model:price-list-id="form.priceListId"
       :customer-id="form.customerId"
       :warehouse-id="form.warehouseId"
       :vat-registered="vatRegistered"
     />

     قائمة الأسعار: عند اختيار العميل يستدعي الأب editor.applyCustomer() فتصبح
     قائمته قائمة المستند وتُسعَّر الأسطر منها. الصنف المضاف وتغيير الوحدة
     والكمية (شرائح) يُسعَّرون بالقائمة المختارة. السعر المكتوب باليد لا يُكتب فوقه.
-->
<template>
  <section class="doc-section">
    <div class="section-head">
      <h4 class="doc-section__title">{{ title }}</h4>
      <label v-if="vatRegistered" class="checkbox-label">
        <input v-model="pricesIncludeTax" type="checkbox" />
        <span>الأسعار شاملة الضريبة</span>
      </label>
      <span v-else class="doc-hint">
        المنشأة غير مسجّلة في الضريبة — بلا ضريبة
      </span>
    </div>

    <div class="price-list-row">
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

    <StockProductPicker :warehouse-id="warehouseId" @pick="addLine" />

    <div class="doc-lines" :style="{ '--doc-cols': COLS }">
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
      <div v-for="(line, index) in lines" :key="line.key" class="doc-lines__row">
        <div class="doc-cell">
          <span class="doc-cell__main">{{ line.name }}</span>
          <span class="doc-cell__sub">
            {{ line.sku }}
            <template v-if="line.priceSource && PRICE_SOURCE_LABEL[line.priceSource]">
              · <span class="price-tag">{{ PRICE_SOURCE_LABEL[line.priceSource] }}</span>
            </template>
            <template v-if="line.available !== null">
              · المتاح
              <span
                class="doc-num"
                :class="{ 'doc-num--out': salesLineExceeds(line) }"
              >
                {{ formatNumber(line.available) }}
              </span>
            </template>
          </span>
        </div>
        <div>
          <span class="doc-lines__label">الوحدة</span>
          <select
            v-model="line.unitId"
            class="form-select"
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
            min="0.0001"
            step="any"
            required
            @update:model-value="onQuantityChange(line)"
          />
        </div>
        <div>
          <span class="doc-lines__label">السعر</span>
          <StbNumberInput
            v-model.number="line.unitPrice"
            class="form-input"
            min="0"
            step="any"
            required
            @input="markManual(line)"
          />
        </div>
        <div>
          <span class="doc-lines__label">خصم</span>
          <StbNumberInput
            v-model.number="line.discount"
            class="form-input"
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
          class="btn btn--sm btn--danger btn--icon"
          title="حذف"
          @click="lines.splice(index, 1)"
        >
          <Trash2 :size="14" />
        </button>
      </div>
    </div>

    <div class="doc-totals doc-totals--box">
      <div>
        <span>قبل الضريبة</span>
        <span class="doc-money">{{ formatCurrency(totals.subtotal) }}</span>
      </div>
      <div>
        <span>الضريبة</span>
        <span class="doc-money">{{ formatCurrency(totals.tax) }}</span>
      </div>
      <div class="is-grand">
        <span>الإجمالي</span>
        <span class="doc-money">{{ formatCurrency(totals.total) }}</span>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { Trash2 } from "lucide-vue-next";
import { useCatalogStore } from "@/stores/catalog";
import { useLinePricing } from "@/composables/useLinePricing";
import { useToast } from "@/composables/useToast";
import type { StockLookupRow } from "@/types/inventory";
import type { SalesEditorLine } from "@/utils/sales-lines";

const props = withDefaults(
  defineProps<{
    warehouseId: string;
    vatRegistered?: boolean;
    title?: string;
    /** العميل: قائمته تُطبَّق عند applyCustomer() */
    customerId?: string | null;
    /** تاريخ المستند (لفترة سريان القائمة) */
    date?: string;
  }>(),
  {
    vatRegistered: true,
    title: "الأصناف",
    customerId: null,
    date: undefined,
  },
);

const lines = defineModel<SalesEditorLine[]>("lines", { required: true });
const pricesIncludeTax = defineModel<boolean>("pricesIncludeTax", {
  required: true,
});
/** قائمة أسعار المستند ("" = سعر الصنف) */
const priceListId = defineModel<string>("priceListId", { default: "" });

const COLS = "2fr 1fr 0.9fr 1fr 0.8fr 1fr auto";

const catalog = useCatalogStore();
const toast = useToast();

const totals = computed(() =>
  salesLinesTotals(lines.value, pricesIncludeTax.value),
);

// ─── قائمة الأسعار ────────────────────────────────────────────────────────────
const {
  canListPriceLists,
  listOptions,
  listName,
  listNotice,
  applyCustomer,
  onListChange,
  priceNewLine,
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

defineExpose({ applyCustomer });

const addLine = async (row: StockLookupRow) => {
  try {
    // التفاصيل الكاملة: وحدات البيع وأسعارها ونسبة الضريبة وقواعد الخصم
    const product = await catalog.getProduct(row.productId);
    const line: SalesEditorLine = {
      key: nextSalesLineKey(),
      productId: product.id,
      name: product.name,
      sku: product.sku,
      // منشأة غير مسجّلة: بلا ضريبة (السيرفر يفرض نفس القاعدة)
      taxRate: props.vatRegistered ? (product.taxRate?.rate ?? 0) : 0,
      productPriceIncludesTax: product.priceIncludesTax,
      allowDiscount: product.allowDiscount,
      units: [
        {
          id: product.baseUnitId,
          name: product.baseUnit?.name ?? "وحدة الأساس",
          factor: 1,
          price: product.salePrice,
        },
        ...(product.units ?? []).map((u) => ({
          id: u.unitId,
          name: u.unit?.name ?? "",
          factor: u.factor,
          price: u.salePrice ?? product.salePrice * u.factor,
        })),
      ],
      unitId: product.baseUnitId,
      // المحجوز لأوامر بيع مؤكدة ليس متاحاً لطلب جديد
      available: row.availableQuantity ?? row.quantity,
      quantity: 1,
      unitPrice: "",
      discount: "",
    };
    line.unitPrice = salesLinePrice(line, pricesIncludeTax.value);
    line.priceSource = "product";
    lines.value.push(line);
    // الصنف الجديد بقائمة المستند (المرجع من المصفوفة ليتفاعل التحديث)
    await priceNewLine(lines.value[lines.value.length - 1]!);
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر إضافة الصنف"));
  }
};
</script>

<style lang="scss" scoped>
.price-list-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: $space-2 $space-3;

  &__label {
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

.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: $space-2 $space-4;
}
</style>
