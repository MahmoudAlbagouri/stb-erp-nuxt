// composables/usePurchaseInvoiceForm.ts — حالة شاشة إدخال فاتورة الشراء
//
// رأس الفاتورة ومرفقاتها ومطابقتها لورقة المورد، والتحميل والنسخ والحفظ.
// الأسطر والأسعار في usePurchaseLines (مشتركة مع أمر الشراء).
import { computed, onScopeDispose, reactive, ref, watch } from "vue";
import { usePurchaseLines } from "@/composables/usePurchaseLines";
import { usePurchasingStore } from "@/stores/purchasing";
import type { FileRef } from "@/types";
import type {
  PurchaseInvoice,
  PurchaseInvoicePayload,
  PurchaseReferenceMatch,
} from "@/types/purchasing";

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

export const usePurchaseInvoiceForm = () => {
  const store = usePurchasingStore();

  const form = reactive<PurchaseForm>(blankForm());
  const lines = usePurchaseLines(form);
  const attachments = ref<FileRef[]>([]);
  /** لم تُلمس = لا تُرسل، فلا تُمسح مرفقات لم نستطع تحميلها */
  const attachmentsTouched = ref(false);

  /** تاريخ الاستحقاق = تاريخ الفاتورة + مهلة سداد المورد */
  const suggestDueDate = () => {
    if (lines.supplier.value && form.invoiceDate) {
      form.dueDate = addDays(
        form.invoiceDate,
        lines.supplier.value.paymentTermsDays ?? 0,
      );
    }
  };

  /** ورقة المورد أكثر (+) أو أقل (−) مما أُدخل. null = لم يُكتب إجماليها */
  const paperDifference = computed(() =>
    form.supplierTotal === ""
      ? null
      : roundMoney(Number(form.supplierTotal) - lines.totals.value.total),
  );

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
  const reset = (supplierId = "", warehouseId = "") => {
    Object.assign(form, blankForm(), {
      supplierId,
      warehouseId: warehouseId || lines.defaultWarehouse(),
      invoiceDate: companyToday(),
    });
    attachments.value = [];
    attachmentsTouched.value = false;
    suggestDueDate();
  };

  /** مسودة للتعديل */
  const fill = async (invoice: PurchaseInvoice) => {
    if (invoice.supplier) store.rememberSuppliers([invoice.supplier]);
    const rows = await lines.linesOf(invoice.lines);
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
      taxFree: lines.detectTaxFree(rows),
      supplierTotal: invoice.supplierTotal ?? "",
      purchaseOrderId: invoice.purchaseOrderId ?? null,
      purchaseOrderNumber: invoice.purchaseOrderNumber ?? "",
      lines: rows,
    });
    attachments.value = invoice.attachments ?? [];
    attachmentsTouched.value = false;
  };

  /** أصناف فاتورة سابقة وأسعارها في الفاتورة المفتوحة (بلا دفعاتها وأرقامها) */
  const copyFrom = async (invoice: PurchaseInvoice) => {
    if (invoice.supplier) store.rememberSuppliers([invoice.supplier]);
    const changed = form.supplierId !== invoice.supplierId;
    await lines.copyLines(invoice);
    if (changed) suggestDueDate();
  };

  /** نسخة محفوظة على الجهاز (قد تسبق حقولاً أُضيفت بعدها) */
  const applyDraft = (data: Partial<PurchaseForm>) => {
    Object.assign(form, blankForm(), data, {
      lines: lines.draftLines(data.lines),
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

  /** بلا اتصال: ما تعرضه القوائم حتى يحسبها السيرفر (لا يُرسل) */
  const preview = (): Partial<PurchaseInvoice> => ({
    subtotal: lines.totals.value.subtotal,
    taxTotal: lines.totals.value.tax,
    total: lines.totals.value.total,
    remaining: lines.totals.value.total,
    supplier: lines.supplier.value,
    warehouse: lines.activeWarehouses.value.find(
      (w) => w.id === form.warehouseId,
    ),
    lines: form.lines.map((line) => {
      const unit = line.units.find((u) => u.id === line.unitId);
      const factor = unit?.factor ?? 1;
      return {
        ...linePayload(line),
        ...lineAmounts(line, form.pricesIncludeTax),
        id: `line-${line.key}`,
        product: {
          id: line.productId,
          name: line.name,
          sku: line.sku,
          trackLots: line.trackLots,
          tracksSerials: line.tracksSerials,
        },
        unitId: line.unitId,
        unit: unit
          ? {
              id: unit.id,
              name: unit.name,
              allowsFractions: true,
              isActive: true,
            }
          : null,
        factor,
        discount: Number(line.discount) || 0,
        taxRate: line.taxRate,
        baseQuantity: round4((Number(line.quantity) || 0) * factor),
        unitCost: 0,
        returnedQuantity: 0,
      };
    }),
  });

  const save = async () => {
    const saved = form.id
      ? await store.updateInvoice(form.id, payload(), preview())
      : await store.createInvoice(payload(), preview());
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
    ...lines,
    form,
    attachments,
    setAttachments,
    suggestDueDate,
    paperDifference,
    duplicate,
    reset,
    fill,
    copyFrom,
    applyDraft,
    save,
  };
};
