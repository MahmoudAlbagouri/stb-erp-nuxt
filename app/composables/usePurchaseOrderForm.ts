// composables/usePurchaseOrderForm.ts — حالة شاشة إدخال أمر الشراء
// (الأسطر والأسعار في usePurchaseLines)
import { reactive } from "vue";
import { usePurchaseLines } from "@/composables/usePurchaseLines";
import { usePurchasingStore } from "@/stores/purchasing";
import type { PurchaseOrder, PurchaseOrderPayload } from "@/types/purchasing";

const blankForm = () => ({
  id: null as string | null,
  supplierId: "",
  warehouseId: "",
  orderDate: "",
  expectedDate: "",
  note: "",
  pricesIncludeTax: false,
  taxFree: false,
  lines: [] as PurchaseFormLine[],
});

export type PurchaseOrderForm = ReturnType<typeof blankForm>;

export const usePurchaseOrderForm = () => {
  const store = usePurchasingStore();
  const form = reactive<PurchaseOrderForm>(blankForm());
  const lines = usePurchaseLines(form, { ordering: true });

  const reset = (supplierId = "", warehouseId = "") => {
    Object.assign(form, blankForm(), {
      supplierId,
      warehouseId: warehouseId || lines.defaultWarehouse(),
      orderDate: companyToday(),
    });
  };

  /** مسودة للتعديل */
  const fill = async (order: PurchaseOrder) => {
    if (order.supplier) store.rememberSuppliers([order.supplier]);
    const rows = await lines.linesOf(order.lines);
    Object.assign(form, blankForm(), {
      id: order.id,
      supplierId: order.supplierId,
      warehouseId: order.warehouseId,
      orderDate: order.orderDate,
      expectedDate: order.expectedDate ?? "",
      note: order.note ?? "",
      pricesIncludeTax: order.pricesIncludeTax,
      taxFree: lines.detectTaxFree(rows),
      lines: rows,
    });
  };

  const copyFrom = async (order: PurchaseOrder) => {
    if (order.supplier) store.rememberSuppliers([order.supplier]);
    await lines.copyLines(order);
  };

  const applyDraft = (data: Partial<PurchaseOrderForm>) => {
    Object.assign(form, blankForm(), data, {
      lines: lines.draftLines(data.lines),
    });
  };

  const payload = (): PurchaseOrderPayload => ({
    supplierId: form.supplierId,
    warehouseId: form.warehouseId,
    orderDate: form.orderDate,
    // فارغ = يحسبه السيرفر من مدة توريد المورد
    expectedDate: form.expectedDate || null,
    pricesIncludeTax: form.pricesIncludeTax,
    note: form.note || null,
    lines: form.lines.map(orderLinePayload),
  });

  const save = async () => {
    const saved = form.id
      ? await store.updateOrder(form.id, payload())
      : await store.createOrder(payload());
    // من هنا فشل الاعتماد يُبقي المسودة محفوظة: نكمل عليها
    form.id = saved.id;
    return saved;
  };

  return { ...lines, form, reset, fill, copyFrom, applyDraft, save };
};
