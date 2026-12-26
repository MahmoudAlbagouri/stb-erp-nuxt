<!--
  pages/dashboard/products/labels.vue — طباعة ملصقات الباركود على رول حراري أو
  أوراق A4 لاصقة. تمتلئ من فاتورة شراء (‎?invoiceId=، عدد كل صنف = كميته
  المستلمة)، أو عائلة متغيرات (‎?familyId=)، أو أصناف (‎?productIds=a,b).
  الصنف بلا باركود يأخذ باركوداً داخلياً (040…) بضغطة.
-->
<template>
  <div class="page-container">
    <div class="page-header">
      <div class="page-header__title">
        <h1>ملصقات الباركود</h1>
        <p>اطبع ملصقات الأصناف على طابعة رول حرارية أو أوراق A4 لاصقة</p>
      </div>
      <div class="page-header__actions">
        <button
          class="btn btn--primary"
          :disabled="!labelCount || preparing"
          :class="{ 'btn--loading': preparing }"
          @click="print"
        >
          <Printer :size="18" />
          <span>طباعة {{ labelCount ? formatNumber(labelCount) : "" }} ملصق</span>
        </button>
      </div>
    </div>

    <div class="labels-layout">
      <!-- ── الأصناف ── -->
      <div class="card labels-items">
        <CatalogProductPicker
          :types="['stocked', 'composite']"
          :exclude="rows.map((r) => r.product.id)"
          placeholder="أضف صنفاً بالاسم أو الكود أو الباركود..."
          @pick="(p) => addProducts([p.id])"
        />

        <div v-if="missingBarcode.length" class="doc-note">
          <Info :size="16" />
          <span>
            {{ formatNumber(missingBarcode.length) }} صنف بلا باركود — لن يُطبع له
            خطوط.
          </span>
          <button
            v-can="'update_product'"
            class="btn btn--sm btn--primary"
            :class="{ 'btn--loading': generating }"
            :disabled="generating"
            @click="generate"
          >
            <Barcode :size="14" /> توليد باركود داخلي
          </button>
        </div>

        <div v-if="loading" class="empty-state"><div class="spinner" /></div>
        <div v-else-if="!rows.length" class="empty-state">
          <Tag :size="36" class="empty-state__icon" />
          <div class="empty-state__title">أضف الأصناف التي تريد ملصقاتها</div>
          <p class="empty-state__text">
            أو افتح هذه الصفحة من فاتورة شراء معتمدة لتمتلئ بأصنافها وكمياتها.
          </p>
        </div>
        <div v-else class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>الصنف</th>
                <th>الباركود</th>
                <th>السعر</th>
                <th>عدد الملصقات</th>
                <th />
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in rows" :key="row.product.id">
                <td>
                  <span class="doc-cell">
                    <span class="doc-cell__main">{{ row.product.name }}</span>
                    <span class="doc-cell__sub">{{ row.product.sku }}</span>
                  </span>
                </td>
                <td>
                  <code v-if="barcodeOf(row.product)" class="sku">
                    {{ barcodeOf(row.product) }}
                  </code>
                  <span v-else class="text-warning">بلا باركود</span>
                </td>
                <td>{{ priceLabel(row.product) }}</td>
                <td>
                  <StbNumberInput
                    v-model.number="row.copies"
                    class="form-input copies-input"
                    min="0"
                    :max="MAX_COPIES"
                    step="1"
                  />
                </td>
                <td>
                  <button
                    class="btn btn--sm btn--danger btn--icon"
                    title="إزالة"
                    @click="removeRow(row.product.id)"
                  >
                    <Trash2 :size="14" />
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- ── الإعدادات والمعاينة ── -->
      <div class="labels-side">
        <div class="card doc-form">
          <div class="form-group">
            <label>المقاس</label>
            <select v-model="templateKey" class="form-select">
              <optgroup label="رول (طابعة حرارية)">
                <option
                  v-for="t in LABEL_TEMPLATES.filter((x) => x.kind === 'roll')"
                  :key="t.key"
                  :value="t.key"
                >
                  {{ t.label }}
                </option>
              </optgroup>
              <optgroup label="أوراق A4 لاصقة">
                <option
                  v-for="t in LABEL_TEMPLATES.filter((x) => x.kind === 'sheet')"
                  :key="t.key"
                  :value="t.key"
                >
                  {{ t.label }}
                </option>
              </optgroup>
            </select>
          </div>
          <div class="form-group">
            <label>السعر من</label>
            <select v-model="priceListId" class="form-select">
              <option value="">سعر الصنف</option>
              <option v-for="l in priceLists.active" :key="l.id" :value="l.id">
                قائمة {{ l.name }}
              </option>
            </select>
          </div>
          <div class="toggles">
            <label class="checkbox-label">
              <input v-model="options.showName" type="checkbox" /> اسم الصنف
            </label>
            <label class="checkbox-label">
              <input v-model="options.showPrice" type="checkbox" /> السعر
            </label>
            <label class="checkbox-label">
              <input v-model="withTax" type="checkbox" /> السعر شامل الضريبة
            </label>
            <label class="checkbox-label">
              <input v-model="options.showBarcodeText" type="checkbox" /> أرقام
              الباركود
            </label>
            <label class="checkbox-label">
              <input v-model="options.showSku" type="checkbox" /> كود الصنف
            </label>
            <label class="checkbox-label">
              <input v-model="showCompany" type="checkbox" /> اسم المنشأة
            </label>
          </div>
        </div>

        <div class="card preview-card">
          <div class="preview-card__head">
            <span>معاينة</span>
            <span v-if="labelCount > PREVIEW_LIMIT" class="doc-hint">
              أول {{ PREVIEW_LIMIT }} ملصقاً
            </span>
          </div>
          <iframe
            v-if="labelCount"
            class="preview-frame"
            :class="{ 'is-sheet': template.kind === 'sheet' }"
            :srcdoc="previewHtml"
            sandbox=""
            title="معاينة الملصقات"
          />
          <div v-else class="doc-hint">لا ملصقات بعد.</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { Barcode, Info, Printer, Tag, Trash2 } from "lucide-vue-next";
import { useCatalogStore } from "@/stores/catalog";
import { usePriceListsStore } from "@/stores/priceLists";
import { usePurchasingStore } from "@/stores/purchasing";
import { useCompanyStore } from "@/stores/company";
import { useToast } from "@/composables/useToast";
import type { Product } from "@/types/catalog";
import type { LabelData } from "@/utils/labels";

definePageMeta({ middleware: "auth" });

const MAX_COPIES = 999;
const MAX_LABELS = 3000;
const PREVIEW_LIMIT = 12;

const route = useRoute();
const catalog = useCatalogStore();
const priceLists = usePriceListsStore();
const purchasing = usePurchasingStore();
const company = useCompanyStore();
const toast = useToast();

interface Row {
  product: Product;
  copies: number | "";
}
const rows = ref<Row[]>([]);
const loading = ref(false);
const generating = ref(false);
const preparing = ref(false);

const templateKey = ref("roll-50x25");
const template = computed(
  () => LABEL_TEMPLATES.find((t) => t.key === templateKey.value)!,
);
const priceListId = ref("");
const withTax = ref(true);
const showCompany = ref(false);
const options = reactive({
  showName: true,
  showPrice: true,
  showSku: false,
  showBarcodeText: true,
});

/** سعر كل صنف من القائمة المختارة (بأساس سعر الصنف) */
const listPrices = ref(new Map<string, number>());

const barcodeOf = (product: Product) =>
  product.barcodes?.find((b) => !b.unitId)?.barcode ??
  product.barcodes?.[0]?.barcode ??
  null;

const missingBarcode = computed(() =>
  rows.value.filter((r) => !barcodeOf(r.product)).map((r) => r.product.id),
);

const priceOf = (product: Product): number => {
  let price = listPrices.value.get(product.id) ?? product.salePrice;
  // رف المحل يعرض السعر شاملاً الضريبة
  if (withTax.value && !product.priceIncludesTax) {
    price *= 1 + (product.taxRate?.rate ?? 0) / 100;
  }
  return roundMoney(price);
};
const priceLabel = (product: Product) => formatCurrency(priceOf(product));

const labelCount = computed(() =>
  Math.min(
    rows.value.reduce((sum, r) => sum + Math.max(Number(r.copies) || 0, 0), 0),
    MAX_LABELS,
  ),
);

const labelsData = (limit = MAX_LABELS) => {
  const out: LabelData[] = [];
  for (const row of rows.value) {
    const copies = Math.min(Math.max(Math.floor(Number(row.copies) || 0), 0), MAX_COPIES);
    const data: LabelData = {
      name: row.product.name,
      price: priceLabel(row.product),
      sku: row.product.sku,
      barcode: barcodeOf(row.product),
    };
    for (let i = 0; i < copies && out.length < limit; i++) out.push(data);
    if (out.length >= limit) break;
  }
  return out;
};

const labelOptions = computed(() => ({
  ...options,
  companyName: showCompany.value
    ? (company.branding?.companyName ?? undefined)
    : undefined,
}));

const previewHtml = computed(() =>
  buildLabelsHtml(template.value, labelsData(PREVIEW_LIMIT), labelOptions.value),
);

const print = () => {
  if (labelCount.value >= MAX_LABELS) {
    toast.info(`يُطبع أول ${formatNumber(MAX_LABELS)} ملصقاً في المرة الواحدة`);
  }
  preparing.value = true;
  try {
    printLabelsHtml(
      buildLabelsHtml(template.value, labelsData(), labelOptions.value),
    );
  } finally {
    preparing.value = false;
  }
};

// ─── الأصناف ──────────────────────────────────────────────────────────────────
/** يحمّل الأصناف كاملة (باركوداتها وضريبتها) بدفعات صغيرة متوازية */
const fetchProducts = async (ids: string[]): Promise<Product[]> => {
  const out: Product[] = [];
  for (let i = 0; i < ids.length; i += 8) {
    const batch = await Promise.all(
      ids.slice(i, i + 8).map((id) => catalog.getProduct(id).catch(() => null)),
    );
    out.push(...batch.filter((p): p is Product => !!p));
  }
  return out;
};

const addProducts = async (ids: string[], copies = new Map<string, number>()) => {
  const fresh = ids.filter((id) => !rows.value.some((r) => r.product.id === id));
  if (!fresh.length) return;
  loading.value = rows.value.length === 0;
  try {
    const products = await fetchProducts(fresh);
    rows.value.push(
      ...products
        .filter((p) => p.type !== "service")
        .map((product) => ({
          product,
          copies: Math.min(copies.get(product.id) ?? 1, MAX_COPIES),
        })),
    );
    await loadListPrices();
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر تحميل الأصناف"));
  } finally {
    loading.value = false;
  }
};

const removeRow = (id: string) => {
  rows.value = rows.value.filter((r) => r.product.id !== id);
};

const loadListPrices = async () => {
  if (!priceListId.value || !rows.value.length) {
    listPrices.value = new Map();
    return;
  }
  try {
    const resolved = await priceLists.resolveWithList(
      priceListId.value,
      rows.value.map((r) => ({ productId: r.product.id })),
    );
    listPrices.value = new Map(resolved.lines.map((l) => [l.productId, l.price]));
    if (!resolved.applied) {
      toast.info("القائمة موقوفة أو خارج فترة سريانها — السعر سعر الصنف");
    }
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر حساب أسعار القائمة"));
  }
};
watch(priceListId, loadListPrices);

const generate = async () => {
  generating.value = true;
  try {
    const result = await catalog.generateBarcodes(missingBarcode.value);
    const byId = new Map(result.products.map((p) => [p.id, p]));
    for (const row of rows.value) {
      const updated = byId.get(row.product.id);
      if (updated) row.product = { ...row.product, barcodes: updated.barcodes };
    }
    toast.success(`أُضيف باركود لـ ${formatNumber(result.generated)} صنف`);
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر توليد الباركود"));
  } finally {
    generating.value = false;
  }
};

// ─── الامتلاء من الرابط ───────────────────────────────────────────────────────
const prefill = async () => {
  const query = route.query;
  if (typeof query.invoiceId === "string" && query.invoiceId) {
    const invoice = await purchasing.getInvoice(query.invoiceId);
    const copies = new Map<string, number>();
    for (const line of invoice.lines ?? []) {
      // ملصق لكل قطعة مستلمة (بوحدة الأساس)
      const pieces = Math.ceil(Number(line.baseQuantity) || 0);
      copies.set(line.productId, (copies.get(line.productId) ?? 0) + pieces);
    }
    await addProducts([...copies.keys()], copies);
  } else if (typeof query.familyId === "string" && query.familyId) {
    const family = await catalog.getFamily(query.familyId);
    await addProducts(family.variants.filter((v) => v.isActive).map((v) => v.id));
  } else if (typeof query.productIds === "string" && query.productIds) {
    await addProducts(query.productIds.split(",").filter(Boolean));
  }
};

onMounted(async () => {
  try {
    await Promise.all([
      priceLists.fetchActive(),
      company.fetchBranding(),
      prefill(),
    ]);
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر تحميل البيانات"));
  }
});
</script>

<style lang="scss" scoped>
@use "~/assets/scss/mixins" as *;

.labels-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 340px;
  gap: $space-4;
  align-items: start;

  @include respond-to("md") {
    grid-template-columns: 1fr;
  }
}

.labels-items {
  display: flex;
  flex-direction: column;
  gap: $space-4;
}

.labels-side {
  display: flex;
  flex-direction: column;
  gap: $space-4;
}

.toggles {
  display: flex;
  flex-direction: column;
  gap: $space-2;
}

.copies-input {
  max-width: 100px;
}

.text-warning {
  font-size: $font-size-sm;
  color: $stb-warning;
}

.preview-card {
  display: flex;
  flex-direction: column;
  gap: $space-3;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-weight: 600;
  }
}

.preview-frame {
  width: 100%;
  height: 360px;
  background: #fff;
  border: 1px solid $stb-border;
  border-radius: $radius-md;

  &.is-sheet {
    height: 460px;
  }
}
</style>
