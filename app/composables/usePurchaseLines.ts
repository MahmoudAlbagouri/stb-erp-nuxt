// composables/usePurchaseLines.ts — أسطر مستند شراء (فاتورة أو أمر شراء)
//
// آخر أسعار المورد، والضريبة، وإضافة الأصناف (بحث، باركود، لصق، أصناف المورد)،
// والإجماليات ومشاكل كل سطر. الحسابات نفسها في utils/purchase-entry.
import { computed, ref, watch } from "vue";
import { useCatalogStore } from "@/stores/catalog";
import { useCompanyStore } from "@/stores/company";
import { useInventoryStore } from "@/stores/inventory";
import { usePurchasingStore } from "@/stores/purchasing";
import type { Product } from "@/types/catalog";
import type { ResolvedProduct, StockLookupRow } from "@/types/inventory";
import type { SupplierItems } from "@/types/purchasing";

type EntryProduct = Product & Partial<Pick<ResolvedProduct, "avgCost">>;

/** ما تحتاجه الأسطر من نموذج المستند */
export interface PurchaseLinesForm {
  supplierId: string;
  warehouseId: string;
  pricesIncludeTax: boolean;
  /** مستند بلا ضريبة: كل الأسطر معفاة، والجديد منها كذلك */
  taxFree: boolean;
  lines: PurchaseFormLine[];
}

/** مستند شراء محفوظ يُملأ منه النموذج */
export interface SavedPurchase {
  supplierId: string;
  warehouseId: string;
  pricesIncludeTax: boolean;
  lines?: SavedPurchaseLine[];
}

export const usePurchaseLines = (
  form: PurchaseLinesForm,
  /** أمر الشراء: الدفعات والأرقام التسلسلية تُكتب عند الاستلام */
  options: { ordering?: boolean } = {},
) => {
  const store = usePurchasingStore();
  const catalog = useCatalogStore();
  const inventory = useInventoryStore();
  const company = useCompanyStore();

  let lineKey = 0;
  const nextKey = () => ++lineKey;

  const supplier = computed(
    () => store.suppliers.find((s) => s.id === form.supplierId) ?? null,
  );

  // ─── آخر أسعار المورد ─────────────────────────────────────────────────────
  const bought = ref<SupplierItems | null>(null);
  const lastPrices = computed(
    () => new Map(bought.value?.items.map((item) => [item.productId, item])),
  );
  const lastOf = (line: PurchaseFormLine) => lastPrices.value.get(line.productId);

  /** آخر سعر من المورد بوحدة السطر وبمعنى أسعار المستند */
  const lastPriceOf = (line: PurchaseFormLine) => {
    const last = lastOf(line);
    return last ? lastPriceFor(line, last, priceContext.value) : null;
  };

  const priceContext = computed<PriceContext>(() => ({
    pricesIncludeTax: form.pricesIncludeTax,
    vatRegistered:
      bought.value?.vatRegistered ??
      company.branding?.seller?.vatRegistered ??
      true,
  }));

  const reprice = (line: PurchaseFormLine) =>
    repriceLine(line, lastOf(line), priceContext.value);

  let boughtLoad: Promise<void> = Promise.resolve();
  const loadBought = (supplierId: string) => {
    bought.value = null;
    if (!supplierId || isTempId(supplierId)) return;
    boughtLoad = store
      .fetchSupplierItems(supplierId)
      .then((result) => {
        if (form.supplierId === supplierId) bought.value = result;
      })
      // مساعدة للإدخال: بلا اتصال نقترح من متوسط التكلفة
      .catch(() => {});
  };

  watch(() => form.supplierId, loadBought);
  // المورد، أو معنى الأسعار، أو وصول آخر الأسعار: الاقتراحات وحدها تتغير
  watch([lastPrices, () => form.pricesIncludeTax], () =>
    form.lines.forEach(reprice),
  );

  // ─── الضريبة ──────────────────────────────────────────────────────────────
  const taxRates = computed(() => catalog.taxRates.filter((r) => r.isActive));
  const zeroRate = computed(() => zeroTaxRate(catalog.taxRates));

  const setLineTax = (line: PurchaseFormLine, taxRateId: string) => {
    applyTaxRate(line, taxRateId, catalog.taxRates);
    if (line.taxRateId !== zeroRate.value?.id) form.taxFree = false;
    reprice(line);
  };
  const setTaxFree = (taxFree: boolean) => {
    form.taxFree = taxFree && !!zeroRate.value;
    form.lines.forEach((line) =>
      setLineTax(line, form.taxFree ? zeroRate.value!.id : ""),
    );
  };
  const detectTaxFree = (lines: PurchaseFormLine[]) =>
    !!zeroRate.value &&
    lines.length > 0 &&
    lines.every((line) => line.taxRateId === zeroRate.value!.id);

  // ─── الأصناف ──────────────────────────────────────────────────────────────
  const products = new Map<string, EntryProduct>();

  const loadProduct = async (id: string) => {
    const known = products.get(id);
    if (known) return known;
    // التفاصيل الكاملة: وحدات الشراء ونسبة الضريبة والباركودات
    const product = await catalog.getProduct(id);
    products.set(id, product);
    return product;
  };

  /** أصناف كثيرة بطلب واحد؛ وبلا اتصال من المحفوظ على الجهاز واحداً واحداً */
  const loadProducts = async (ids: string[]) => {
    const missing = [...new Set(ids)].filter((id) => !products.has(id));
    if (!missing.length) return;
    try {
      const found = await store.resolveProducts({ productIds: missing });
      found.products.forEach((product) => products.set(product.id, product));
    } catch {
      await Promise.allSettled(missing.map(loadProduct));
    }
  };

  const withoutTracking = (line: PurchaseFormLine): PurchaseFormLine =>
    options.ordering
      ? Object.assign(line, { trackLots: false, tracksSerials: false })
      : line;

  const newLine = (
    product: EntryProduct,
    avgCost: number,
    unitId?: string | null,
  ): PurchaseFormLine => {
    const line = withoutTracking(lineFromProduct(product, nextKey(), avgCost));
    const wanted = unitId ?? lastPrices.value.get(product.id)?.unitId;
    if (wanted && line.units.some((unit) => unit.id === wanted)) {
      line.unitId = wanted;
    }
    if (form.taxFree && zeroRate.value) {
      applyTaxRate(line, zeroRate.value.id, catalog.taxRates);
    }
    line.unitPrice = suggestPrice(line, lastOf(line), priceContext.value);
    return line;
  };

  /** السطر كما صار في النموذج (نسخته التفاعلية) */
  const push = (line: PurchaseFormLine) => {
    form.lines.push(line);
    return form.lines[form.lines.length - 1]!;
  };

  const enqueue = createQueue();

  /**
   * صنف من البحث. الباركود الممسوح يزيد كمية سطره بوحدته، والاختيار بالاسم
   * يعيد السطر لتُكتب كميته.
   */
  const addPicked = (row: StockLookupRow, typed: string) =>
    enqueue(async () => {
      const product = await loadProduct(row.productId);
      await boughtLoad;
      const barcode = typed
        ? product.barcodes?.find((item) => item.barcode === typed)
        : undefined;
      const unitId = barcode ? (barcode.unitId ?? product.baseUnitId) : null;
      const line =
        findMergeable(form.lines, product.id, unitId) ??
        push(newLine(product, row.avgCost, unitId));
      if (barcode) line.quantity = round4(Number(line.quantity || 0) + 1);
      return { line, scanned: !!barcode };
    });

  /** صنف أُنشئ للتو من الشاشة */
  const addProduct = (product: Product) =>
    enqueue(async () => {
      products.set(product.id, product);
      return push(newLine(product, 0));
    });

  /** `merge`: الكمية تُضاف لسطر الصنف إن وُجد. يعيد عدد ما لم يُضف */
  const addItems = (items: EntryItem[], merge = false) =>
    enqueue(async () => {
      await Promise.all([
        loadProducts(items.map((item) => item.productId)),
        boughtLoad,
      ]);
      let missed = 0;
      for (const item of items) {
        const product = products.get(item.productId);
        if (!product) {
          missed++;
          continue;
        }
        const fresh = newLine(product, product.avgCost ?? 0, item.unitId);
        const existing = merge
          ? findMergeable(form.lines, product.id, fresh.unitId)
          : undefined;
        if (existing) {
          existing.quantity = round4(
            Number(existing.quantity || 0) + Number(item.quantity || 0),
          );
          continue;
        }
        const line = push(fresh);
        line.quantity = item.quantity;
        line.discount = item.discount ?? "";
        if (item.unitPrice !== undefined && item.unitPrice !== "") {
          line.unitPrice = item.unitPrice;
          markPriceTyped(line);
        }
      }
      return missed;
    });

  const removeLine = (line: PurchaseFormLine) => {
    form.lines.splice(form.lines.indexOf(line), 1);
  };

  // ─── الإجماليات والمشاكل ──────────────────────────────────────────────────
  const totals = computed(() => {
    const amounts = form.lines.map((line) =>
      lineAmounts(line, form.pricesIncludeTax),
    );
    return {
      subtotal: sumMoney(amounts.map((a) => a.subtotal)),
      tax: sumMoney(amounts.map((a) => a.taxAmount)),
      total: sumMoney(amounts.map((a) => a.total)),
    };
  });

  const issuesOf = (line: PurchaseFormLine) =>
    lineIssues(line, lastOf(line), form.pricesIncludeTax);

  /** مشاكل كل الأسطر باسم الصنف ومفتاح سطره (للمراجعة قبل الاعتماد) */
  const problems = computed(() =>
    form.lines.flatMap((line) =>
      issuesOf(line).map((issue) => ({
        key: `${line.key}-${issue.text}`,
        line: line.key,
        level: issue.level,
        text: `${line.name}: ${issue.text}`,
      })),
    ),
  );

  // ─── الفتح والنسخ ─────────────────────────────────────────────────────────
  const activeWarehouses = computed(() =>
    inventory.warehouses.filter((w) => w.isActive),
  );
  const defaultWarehouse = () =>
    (
      activeWarehouses.value.find((w) => w.type === "main") ??
      (activeWarehouses.value.length === 1
        ? activeWarehouses.value[0]
        : undefined)
    )?.id ?? "";

  /** أسطر مستند محفوظ. `copy`: بلا دفعاتها وأرقامها وربطها */
  const linesOf = async (saved: SavedPurchaseLine[] = [], copy = false) => {
    await loadProducts(saved.map((line) => line.productId));
    return saved.map((row) => {
      const product = products.get(row.productId);
      const line = withoutTracking(
        lineFromSaved(row, product, nextKey(), copy),
      );
      line.avgCost = product?.avgCost ?? 0;
      // مسودة أُنشئت بلا اتصال: لا نسبة على سطرها بعد
      if (row.taxRateId && row.taxRate == null) {
        applyTaxRate(line, row.taxRateId, catalog.taxRates);
      }
      return line;
    });
  };

  /** أصناف مستند سابق وأسعارها في النموذج المفتوح */
  const copyLines = async (saved: SavedPurchase) => {
    const lines = await linesOf(saved.lines, true);
    form.supplierId = saved.supplierId;
    form.pricesIncludeTax = saved.pricesIncludeTax;
    form.lines = lines;
    form.taxFree = detectTaxFree(lines);
    if (!form.warehouseId) form.warehouseId = saved.warehouseId;
  };

  /** أسطر نسخة محفوظة على الجهاز (قد تسبق حقولاً أُضيفت بعدها) */
  const draftLines = (lines: Partial<PurchaseFormLine>[] = []) =>
    lines.map((line) => withoutTracking(lineFromDraft(line, nextKey())));

  return {
    form,
    supplier,
    bought,
    lastOf,
    lastPriceOf,
    taxRates,
    zeroRate,
    setTaxFree,
    setLineTax,
    detectTaxFree,
    reprice,
    addPicked,
    addProduct,
    addItems,
    removeLine,
    totals,
    issuesOf,
    problems,
    activeWarehouses,
    defaultWarehouse,
    linesOf,
    copyLines,
    draftLines,
  };
};

export type PurchaseLinesEntry = ReturnType<typeof usePurchaseLines>;
