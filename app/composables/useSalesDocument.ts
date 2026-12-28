// composables/useSalesDocument.ts — ما تشترك فيه صفحات إدخال مستندات البيع
// (فاتورة، أمر، عرض): العميل، والمخازن، والضريبة، والإجماليات، وتحميل الأسطر.
import { computed } from "vue";
import { useCatalogStore } from "@/stores/catalog";
import { useInventoryStore } from "@/stores/inventory";
import { useSalesStore } from "@/stores/sales";
import type { ResolvedProduct } from "@/types/inventory";
import type { SalesEditorLine, SavedSalesLine } from "@/utils/sales-lines";

/**
 * أصناف كاملة بوحداتها ورصيدها في المخزن بطلب واحد؛ وبلا اتصال من المحفوظ على
 * الجهاز بلا رصيد.
 */
export const useResolvedProducts = () => {
  const catalog = useCatalogStore();
  const inventory = useInventoryStore();

  return async (
    ids: string[],
    warehouseId: string,
  ): Promise<Map<string, ResolvedProduct>> => {
    const productIds = [...new Set(ids)];
    if (!productIds.length) return new Map();
    let found: ResolvedProduct[];
    try {
      const result = await inventory.resolveProducts({
        productIds,
        warehouseId: warehouseId || undefined,
      });
      found = result.products;
    } catch {
      const unknown = { avgCost: 0, quantity: null, availableQuantity: null };
      const loaded = await Promise.allSettled(
        productIds.map((id) => catalog.getProduct(id)),
      );
      found = loaded.flatMap((result) =>
        result.status === "fulfilled" ? [{ ...result.value, ...unknown }] : [],
      );
    }
    return new Map(found.map((product) => [product.id, product]));
  };
};

export const useSalesDocument = (form: {
  customerId: string;
  warehouseId: string;
  pricesIncludeTax: boolean;
  lines: SalesEditorLine[];
}) => {
  const store = useSalesStore();
  const inventory = useInventoryStore();
  const loadProducts = useResolvedProducts();

  const customer = computed(
    () => store.customers.find((c) => c.id === form.customerId) ?? null,
  );
  /** المنشأة مسجّلة في ضريبة القيمة المضافة (قبل تحميل الإعدادات: نعم) */
  const vatRegistered = computed(() => store.settings?.vatRegistered !== false);
  const totals = computed(() =>
    salesLinesTotals(form.lines, form.pricesIncludeTax),
  );

  const activeWarehouses = computed(() =>
    inventory.warehouses.filter((w) => w.isActive),
  );
  const warehouseName = computed(
    () => activeWarehouses.value.find((w) => w.id === form.warehouseId)?.name,
  );
  const defaultWarehouse = () =>
    (
      activeWarehouses.value.find((w) => w.type === "main") ??
      activeWarehouses.value[0]
    )?.id ?? "";

  /** أساس الأسعار من إعدادات الفوترة */
  const defaultIncludesTax = () => store.settings?.pricesIncludeTax ?? true;

  /** أسطر مسودة بوحداتها ورصيدها الحالي وأسعارها كما حُفظت */
  const loadLines = async (document: {
    warehouseId: string;
    pricesIncludeTax: boolean;
    lines?: SavedSalesLine[];
  }): Promise<SalesEditorLine[]> => {
    const saved = document.lines ?? [];
    const products = await loadProducts(
      saved.map((line) => line.productId),
      document.warehouseId,
    );
    return saved.map((line) =>
      salesLineFromSaved(
        line,
        document.pricesIncludeTax,
        products.get(line.productId),
      ),
    );
  };

  /** أسطر نسخة على الجهاز بمفاتيح جديدة */
  const draftLines = (lines: SalesEditorLine[] = []): SalesEditorLine[] =>
    lines.map((line) => ({ ...line, key: nextSalesLineKey() }));

  /** ما تحتاجه الصفحة قبل فتح النموذج */
  const prepare = () =>
    Promise.allSettled([
      store.fetchCustomerOptions(true),
      store.fetchSettings(),
      inventory.fetchWarehouses(),
    ]);

  return {
    customer,
    vatRegistered,
    totals,
    activeWarehouses,
    warehouseName,
    defaultWarehouse,
    defaultIncludesTax,
    loadLines,
    draftLines,
    prepare,
  };
};
