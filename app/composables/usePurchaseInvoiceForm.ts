// composables/usePurchaseInvoiceForm.ts — حالة شاشة إدخال فاتورة الشراء
//
// النموذج وأسطره، وآخر أسعار المورد، وإضافة الأصناف (بحث، باركود، لصق، أصناف
// المورد)، والتحميل والنسخ والحفظ. الحسابات نفسها في utils/purchase-entry.
import { computed, onScopeDispose, reactive, ref, watch } from "vue";
import { useCatalogStore } from "@/stores/catalog";
import { useCompanyStore } from "@/stores/company";
import { useInventoryStore } from "@/stores/inventory";
import { usePurchasingStore } from "@/stores/purchasing";
import type { FileRef } from "@/types";
import type { Product } from "@/types/catalog";
import type { StockLookupRow } from "@/types/inventory";
import type {
  PurchaseInvoice,
  PurchaseInvoicePayload,
  PurchaseReferenceMatch,
  Supplier,
  SupplierItems,
} from "@/types/purchasing";

type EntryProduct = Product & { avgCost?: number };

/** صنف يُضاف دفعة واحدة مع غيره */
export interface PurchaseEntryItem {
  productId: string;
  /** null = الوحدة المعتادة مع هذا المورد */
  unitId?: string | null;
  quantity: number | "";
  /** بدونه: السعر المقترح */
  unitPrice?: number | "";
  discount?: number | "";
}

/** أُنشئ بلا اتصال ولم يصل السيرفر بعد: لا يُسأل السيرفر عنه */
export const isTempId = (id: string | null | undefined): boolean =>
  !!id?.startsWith("tmp-");

const blankForm = () => ({
  id: null as string | null,
  number: "",
  supplierId: "",
  warehouseId: "",
  invoiceDate: "",
  dueDate: "",
  orderDate: "",
  supplierReference: "",
  note: "",
  pricesIncludeTax: false,
  /** فاتورة بلا ضريبة: كل الأسطر معفاة، والجديد منها كذلك */
  taxFree: false,
  /** الإجمالي المطبوع على فاتورة المورد */
  supplierTotal: "" as number | "",
  /** مسودة استلام على أمر شراء: المورد ثابت والأسطر المربوطة تُعاد بربطها */
  purchaseOrderId: null as string | null,
  purchaseOrderNumber: "",
  lines: [] as PurchaseFormLine[],
});

export type PurchaseForm = ReturnType<typeof blankForm>;

const addDays = (date: string, days: number) => {
  const result = new Date(`${date}T00:00:00Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
};

export const usePurchaseInvoiceForm = () => {
  const store = usePurchasingStore();
  const catalog = useCatalogStore();
  const inventory = useInventoryStore();
  const company = useCompanyStore();

  const form = reactive<PurchaseForm>(blankForm());
  const attachments = ref<FileRef[]>([]);
  /** لم تُلمس = لا تُرسل، فلا تُمسح مرفقات لم نستطع تحميلها */
  const attachmentsTouched = ref(false);
  /** مورد المسودة وإن لم يكن في قائمة الاختيار (موقوف، أو القائمة طويلة) */
  const extraSuppliers = ref<Supplier[]>([]);

  let lineKey = 0;
  const nextKey = () => ++lineKey;

  // ─── المورد ───────────────────────────────────────────────────────────────
  const suppliers = computed(() => {
    const known = new Set(store.supplierOptions.map((s) => s.id));
    return [
      ...store.supplierOptions,
      ...extraSuppliers.value.filter((s) => !known.has(s.id)),
    ];
  });
  const supplier = computed(
    () => suppliers.value.find((s) => s.id === form.supplierId) ?? null,
  );
  const rememberSuppliers = (rows: Supplier[]) => {
    const known = new Set(extraSuppliers.value.map((s) => s.id));
    extraSuppliers.value.push(...rows.filter((s) => !known.has(s.id)));
  };

  /** تاريخ الاستحقاق = تاريخ الفاتورة + مهلة سداد المورد */
  const suggestDueDate = () => {
    if (supplier.value && form.invoiceDate) {
      form.dueDate = addDays(
        form.invoiceDate,
        supplier.value.paymentTermsDays ?? 0,
      );
    }
  };

  // ─── آخر أسعار المورد ─────────────────────────────────────────────────────
  const bought = ref<SupplierItems | null>(null);
  const lastPrices = computed(
    () => new Map(bought.value?.items.map((item) => [item.productId, item])),
  );
  const lastOf = (line: PurchaseFormLine) => lastPrices.value.get(line.productId);

  /** آخر سعر من المورد بوحدة السطر وبمعنى أسعار الفاتورة */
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

  const repriceAll = () =>
    form.lines.forEach(reprice);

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
  watch([lastPrices, () => form.pricesIncludeTax], repriceAll);

  // ─── الضريبة ──────────────────────────────────────────────────────────────
  const taxRates = computed(() => catalog.taxRates.filter((r) => r.isActive));
  const zeroRate = computed(() => zeroTaxRate(catalog.taxRates));

  const setTaxFree = (taxFree: boolean) => {
    form.taxFree = taxFree && !!zeroRate.value;
    form.lines.forEach((line) =>
      setLineTax(line, form.taxFree ? zeroRate.value!.id : ""),
    );
  };
  const setLineTax = (line: PurchaseFormLine, taxRateId: string) => {
    applyTaxRate(line, taxRateId, catalog.taxRates);
    if (line.taxRateId !== zeroRate.value?.id) form.taxFree = false;
    reprice(line);
  };

  const reprice = (line: PurchaseFormLine) =>
    repriceLine(line, lastOf(line), priceContext.value);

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

  const newLine = (
    product: EntryProduct,
    avgCost: number,
    unitId?: string | null,
  ): PurchaseFormLine => {
    const line = lineFromProduct(product, nextKey(), avgCost);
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

  // الماسح أسرع من الشبكة: كل إضافة تنتظر ما قبلها، فلا يتكرر سطر ولا ينقلب ترتيب
  let queue: Promise<unknown> = Promise.resolve();
  const enqueue = <T>(job: () => Promise<T>): Promise<T> => {
    const run = queue.then(job);
    queue = run.catch(() => {});
    return run;
  };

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
  const addItems = (items: PurchaseEntryItem[], merge = false) =>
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

  // ─── الإجماليات والمطابقة ─────────────────────────────────────────────────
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

  /** ورقة المورد أكثر (+) أو أقل (−) مما أُدخل. null = لم يُكتب إجماليها */
  const paperDifference = computed(() =>
    form.supplierTotal === ""
      ? null
      : roundMoney(Number(form.supplierTotal) - totals.value.total),
  );

  const issuesOf = (line: PurchaseFormLine) =>
    lineIssues(line, lastOf(line), form.pricesIncludeTax);

  // ─── تكرار رقم فاتورة المورد ──────────────────────────────────────────────
  const duplicate = ref<PurchaseReferenceMatch | null>(null);
  let referenceTimer: ReturnType<typeof setTimeout> | null = null;

  watch(
    () => [form.supplierId, form.supplierReference, form.id] as const,
    ([supplierId, reference, id]) => {
      duplicate.value = null;
      if (referenceTimer) clearTimeout(referenceTimer);
      if (!supplierId || !reference || isTempId(supplierId)) return;
      referenceTimer = setTimeout(async () => {
        try {
          const result = await store.checkSupplierReference(
            supplierId,
            reference,
            id && !isTempId(id) ? id : undefined,
          );
          // رد متأخر، أو محفوظ على الجهاز لرقم آخر
          if (
            result.reference === form.supplierReference &&
            supplierId === form.supplierId
          ) {
            duplicate.value =
              result.duplicate?.id === form.id ? null : result.duplicate;
          }
        } catch {
          // السيرفر يفحصه مرة أخرى عند الحفظ
        }
      }, 400);
    },
  );

  // ─── الفتح والحفظ ─────────────────────────────────────────────────────────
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

  const reset = (supplierId = "", warehouseId = "") => {
    Object.assign(form, blankForm(), {
      supplierId,
      warehouseId: warehouseId || defaultWarehouse(),
      invoiceDate: companyToday(),
    });
    attachments.value = [];
    attachmentsTouched.value = false;
    suggestDueDate();
  };

  const linesOf = async (invoice: PurchaseInvoice, copy: boolean) => {
    const saved = invoice.lines ?? [];
    await loadProducts(saved.map((line) => line.productId));
    return saved.map((row) => {
      const product = products.get(row.productId);
      const line = lineFromInvoice(row, product, nextKey(), copy);
      line.avgCost = product?.avgCost ?? 0;
      // مسودة أُنشئت بلا اتصال: لا نسبة على سطرها بعد
      if (row.taxRateId && row.taxRate == null) {
        applyTaxRate(line, row.taxRateId, catalog.taxRates);
      }
      return line;
    });
  };

  const detectTaxFree = (lines: PurchaseFormLine[]) =>
    !!zeroRate.value &&
    lines.length > 0 &&
    lines.every((line) => line.taxRateId === zeroRate.value!.id);

  /** مسودة للتعديل */
  const fill = async (invoice: PurchaseInvoice) => {
    if (invoice.supplier) rememberSuppliers([invoice.supplier]);
    const lines = await linesOf(invoice, false);
    Object.assign(form, blankForm(), {
      id: invoice.id,
      number: invoice.number ?? "",
      supplierId: invoice.supplierId,
      warehouseId: invoice.warehouseId,
      invoiceDate: invoice.invoiceDate,
      dueDate: invoice.dueDate ?? "",
      orderDate: invoice.orderDate ?? "",
      supplierReference: invoice.supplierReference ?? "",
      note: invoice.note ?? "",
      pricesIncludeTax: invoice.pricesIncludeTax,
      taxFree: detectTaxFree(lines),
      supplierTotal: invoice.supplierTotal ?? "",
      purchaseOrderId: invoice.purchaseOrderId ?? null,
      purchaseOrderNumber: invoice.purchaseOrderNumber ?? "",
      lines,
    });
    attachments.value = invoice.attachments ?? [];
    attachmentsTouched.value = false;
  };

  /** أصناف فاتورة سابقة وأسعارها في الفاتورة المفتوحة (بلا دفعاتها وأرقامها) */
  const copyFrom = async (invoice: PurchaseInvoice) => {
    if (invoice.supplier) rememberSuppliers([invoice.supplier]);
    const lines = await linesOf(invoice, true);
    const changed = form.supplierId !== invoice.supplierId;
    form.supplierId = invoice.supplierId;
    form.pricesIncludeTax = invoice.pricesIncludeTax;
    form.lines = lines;
    form.taxFree = detectTaxFree(lines);
    if (!form.warehouseId) form.warehouseId = invoice.warehouseId;
    if (changed) suggestDueDate();
  };

  /** نسخة محفوظة على الجهاز (قد تسبق حقولاً أُضيفت بعدها) */
  const applyDraft = (data: Partial<PurchaseForm>) => {
    Object.assign(form, blankForm(), data, {
      lines: (data.lines ?? []).map((line) => lineFromDraft(line, nextKey())),
    });
  };

  const setAttachments = (files: FileRef[]) => {
    attachments.value = files;
    attachmentsTouched.value = true;
  };

  const payload = (): PurchaseInvoicePayload => ({
    supplierId: form.supplierId,
    warehouseId: form.warehouseId,
    // null يمسح القيمة السابقة عند تعديل المسودة
    supplierReference: form.supplierReference || null,
    invoiceDate: form.invoiceDate,
    dueDate: form.dueDate || null,
    orderDate: form.orderDate || null,
    pricesIncludeTax: form.pricesIncludeTax,
    note: form.note || null,
    supplierTotal:
      form.supplierTotal === "" ? null : Number(form.supplierTotal),
    ...(attachmentsTouched.value
      ? { attachmentFileIds: attachments.value.map((file) => file.id) }
      : {}),
    lines: form.lines.map(linePayload),
  });

  const save = async () => {
    const saved = form.id
      ? await store.updateInvoice(form.id, payload())
      : await store.createInvoice(payload());
    // من هنا فشل الاعتماد يُبقي المسودة محفوظة: نكمل عليها
    form.id = saved.id;
    form.number = saved.number ?? "";
    attachmentsTouched.value = false;
    return saved;
  };

  onScopeDispose(() => {
    if (referenceTimer) clearTimeout(referenceTimer);
  });

  return {
    form,
    attachments,
    setAttachments,
    suppliers,
    supplier,
    rememberSuppliers,
    suggestDueDate,
    bought,
    lastOf,
    lastPriceOf,
    taxRates,
    zeroRate,
    setTaxFree,
    setLineTax,
    reprice,
    addPicked,
    addProduct,
    addItems,
    totals,
    paperDifference,
    issuesOf,
    duplicate,
    activeWarehouses,
    reset,
    fill,
    copyFrom,
    applyDraft,
    save,
  };
};
