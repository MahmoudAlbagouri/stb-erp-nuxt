// utils/sales-lines.ts — أسطر مستندات البيع في المكتب (أمر بيع، عرض سعر):
// تسعير الوحدة ومعاينة المبالغ أثناء الإدخال. المبالغ المحفوظة يحسبها السيرفر.
import type { SalesLinePayload } from "@/types/sales";
import { previewPurchaseLine, sumMoney } from "./purchasing";

export interface SalesEditorUnit {
  id: string;
  name: string;
  factor: number;
  /** سعر بيع الوحدة كما عُرّف في الصنف */
  price: number;
}

export interface SalesEditorLine {
  key: number;
  productId: string;
  name: string;
  sku: string;
  taxRate: number;
  /** سعر الصنف المعرّف شامل الضريبة؟ (للتحويل إلى أساس المستند) */
  productPriceIncludesTax: boolean;
  allowDiscount: boolean;
  units: SalesEditorUnit[];
  unitId: string;
  /** المتاح للبيع بوحدة الأساس وقت الإضافة. null = غير معروف (تعديل مسودة) */
  available: number | null;
  quantity: number | "";
  unitPrice: number | "";
  discount: number | "";
  /** غيّره المستخدم بيده (أو سطر محفوظ): قائمة الأسعار لا تكتب فوقه */
  priceManual?: boolean;
  /** من أين جاء السعر الحالي (للشارة الصغيرة تحت الصنف) */
  priceSource?: "list" | "adjustment" | "product";
}

let lineKey = 0;
export const nextSalesLineKey = () => ++lineKey;

/** سعر بأساس سعر الصنف ← أساس المستند (شامل / قبل الضريبة) */
export const toDocumentPrice = (
  price: number,
  line: Pick<SalesEditorLine, "taxRate" | "productPriceIncludesTax">,
  pricesIncludeTax: boolean,
): number => {
  const rate = 1 + line.taxRate / 100;
  let value = price;
  if (pricesIncludeTax && !line.productPriceIncludesTax) value *= rate;
  if (!pricesIncludeTax && line.productPriceIncludesTax) value /= rate;
  return Math.round(value * 10000) / 10000;
};

/** سعر الوحدة المختارة محوّلاً لأساس المستند (شامل / قبل الضريبة) */
export const salesLinePrice = (
  line: SalesEditorLine,
  pricesIncludeTax: boolean,
): number =>
  toDocumentPrice(
    line.units.find((u) => u.id === line.unitId)?.price ?? 0,
    line,
    pricesIncludeTax,
  );

/** شارة مصدر السعر تحت الصنف (بلا أرقام ولا معادلات) */
export const PRICE_SOURCE_LABEL: Record<string, string> = {
  list: "سعر القائمة",
  adjustment: "سعر القائمة",
};

export const salesLineAmounts = (
  line: SalesEditorLine,
  pricesIncludeTax: boolean,
) =>
  previewPurchaseLine({
    quantity: Number(line.quantity) || 0,
    unitPrice: Number(line.unitPrice) || 0,
    discount: Number(line.discount) || 0,
    taxRate: line.taxRate,
    pricesIncludeTax,
  });

export const salesLinesTotals = (
  lines: SalesEditorLine[],
  pricesIncludeTax: boolean,
) => {
  const amounts = lines.map((line) => salesLineAmounts(line, pricesIncludeTax));
  return {
    subtotal: sumMoney(amounts.map((a) => a.subtotal)),
    tax: sumMoney(amounts.map((a) => a.taxAmount)),
    total: sumMoney(amounts.map((a) => a.total)),
  };
};

/** الكمية المطلوبة (بوحدة الأساس) أكبر من المتاح؟ */
export const salesLineExceeds = (line: SalesEditorLine) => {
  if (line.available === null || line.quantity === "") return false;
  const factor = line.units.find((u) => u.id === line.unitId)?.factor ?? 1;
  return Number(line.quantity) * factor > line.available;
};

export const salesLinePayload = (line: SalesEditorLine): SalesLinePayload => ({
  productId: line.productId,
  unitId: line.unitId,
  quantity: Number(line.quantity),
  unitPrice: Number(line.unitPrice),
  discount: Number(line.discount) || 0,
});

/** سطر محفوظ ← سطر للتعديل (وحدته تبقى كما هي: لتغييرها يُحذف ويُضاف) */
export const salesLineFromSaved = (
  line: {
    productId: string;
    productName: string;
    sku: string;
    taxRate: number;
    unitId: string;
    unitName: string;
    factor: number;
    quantity: number;
    unitPrice: number;
    discount: number;
  },
  pricesIncludeTax: boolean,
): SalesEditorLine => ({
  key: nextSalesLineKey(),
  productId: line.productId,
  name: line.productName,
  sku: line.sku,
  taxRate: line.taxRate,
  productPriceIncludesTax: pricesIncludeTax,
  allowDiscount: true,
  units: [
    {
      id: line.unitId,
      name: line.unitName,
      factor: line.factor,
      price: line.unitPrice,
    },
  ],
  unitId: line.unitId,
  available: null,
  quantity: line.quantity,
  unitPrice: line.unitPrice,
  discount: line.discount || "",
  // سعره محفوظ بأساس المستند: لا يُعاد تسعيره تلقائياً
  priceManual: true,
});
