// utils/sales-lines.ts — أسطر مستندات البيع في المكتب (فاتورة، أمر، عرض سعر):
// تسعير الوحدة ومعاينة المبالغ أثناء الإدخال. المبالغ المحفوظة يحسبها السيرفر.
import type { Product } from "@/types/catalog";
import type {
  CustomerItem,
  SalesInvoice,
  SalesLinePayload,
} from "@/types/sales";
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
  /** أقل سعر بيع لوحدة الأساس بأساس سعر الصنف. null = بلا حد */
  minPrice?: number | null;
  /** سطر أمر البيع الذي يسلّمه (يُعاد كما هو عند الحفظ): وحدته ثابتة */
  salesOrderLineId?: string | null;
  /** صنف يتتبع أرقامه التسلسلية: الأرقام المبيعة (اختيارية) */
  tracksSerials?: boolean;
  serials?: string[];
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

export const salesLineFactor = (line: SalesEditorLine): number =>
  line.units.find((u) => u.id === line.unitId)?.factor ?? 1;

/** الكمية بوحدة الأساس */
export const salesLineBase = (line: SalesEditorLine): number =>
  Math.round(Number(line.quantity || 0) * salesLineFactor(line) * 10000) /
  10000;

/** سطر جديد من صنف كامل. منشأة غير مسجّلة: بلا ضريبة (السيرفر يفرضها أيضاً) */
export const salesLineFromProduct = (
  product: Product,
  options: {
    vatRegistered: boolean;
    pricesIncludeTax: boolean;
    available: number | null;
    unitId?: string | null;
  },
): SalesEditorLine => {
  const units: SalesEditorUnit[] = [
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
  ];
  const line: SalesEditorLine = {
    key: nextSalesLineKey(),
    productId: product.id,
    name: product.name,
    sku: product.sku,
    taxRate: options.vatRegistered ? (product.taxRate?.rate ?? 0) : 0,
    productPriceIncludesTax: product.priceIncludesTax,
    allowDiscount: product.allowDiscount,
    units,
    unitId: units.some((u) => u.id === options.unitId)
      ? options.unitId!
      : product.baseUnitId,
    available: product.type === "stocked" ? options.available : null,
    quantity: 1,
    unitPrice: "",
    discount: "",
    priceSource: "product",
    minPrice: product.minSalePrice ?? null,
    tracksSerials: !!product.tracksSerials,
    serials: [],
  };
  line.unitPrice = salesLinePrice(line, options.pricesIncludeTax);
  return line;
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

/** المطلوب من الصنف في كل أسطره (بوحدة الأساس) أكبر من المتاح؟ */
export const salesLineExceeds = (
  line: SalesEditorLine,
  lines: SalesEditorLine[],
): boolean =>
  line.available !== null &&
  lines
    .filter((l) => l.productId === line.productId && l.available !== null)
    .reduce((sum, l) => sum + salesLineBase(l), 0) > line.available;

/** آخر سعر بيع لهذا العميل، بوحدة السطر وأساس المستند */
export const lastSoldPrice = (
  line: SalesEditorLine,
  last: CustomerItem,
  pricesIncludeTax: boolean,
): number =>
  toDocumentPrice(
    (last.unitPrice / last.factor) * salesLineFactor(line),
    { taxRate: line.taxRate, productPriceIncludesTax: last.pricesIncludeTax },
    pricesIncludeTax,
  );

/** السعر بعد خصمه أقل من أقل سعر مسموح للصنف؟ */
const belowMinimum = (
  line: SalesEditorLine,
  pricesIncludeTax: boolean,
): boolean => {
  if (line.minPrice == null || line.unitPrice === "") return false;
  const minimum = toDocumentPrice(
    line.minPrice * salesLineFactor(line),
    line,
    pricesIncludeTax,
  );
  const discount = Number(line.discount || 0) / (Number(line.quantity) || 1);
  return Number(line.unitPrice) - discount < minimum - 0.0001;
};

/** مشاكل السطر: save تمنع الحفظ، والباقي للمراجعة قبل الإصدار */
export const salesLineIssues = (
  line: SalesEditorLine,
  lines: SalesEditorLine[],
  pricesIncludeTax: boolean,
): Pick<EntryProblem, "level" | "text">[] => {
  const issues: Pick<EntryProblem, "level" | "text">[] = [];
  if (!(Number(line.quantity) > 0)) {
    issues.push({ level: "save", text: "اكتب الكمية" });
  }
  if (line.unitPrice === "") {
    issues.push({ level: "save", text: "اكتب السعر" });
  } else if (
    Number(line.discount || 0) >
    Number(line.quantity || 0) * Number(line.unitPrice)
  ) {
    issues.push({ level: "save", text: "الخصم أكبر من قيمة السطر" });
  } else if (Number(line.unitPrice) === 0) {
    issues.push({ level: "warn", text: "السعر صفر" });
  } else if (belowMinimum(line, pricesIncludeTax)) {
    issues.push({ level: "warn", text: "السعر أقل من أقل سعر بيع للصنف" });
  }
  if (salesLineExceeds(line, lines)) {
    issues.push({ level: "warn", text: "الكمية أكبر من المتاح" });
  }
  if (line.serials?.length && line.serials.length !== salesLineBase(line)) {
    issues.push({
      level: "warn",
      text: "عدد الأرقام التسلسلية لا يطابق الكمية",
    });
  }
  return issues;
};

export const salesLinePayload = (line: SalesEditorLine): SalesLinePayload => ({
  productId: line.productId,
  unitId: line.unitId,
  quantity: Number(line.quantity),
  unitPrice: Number(line.unitPrice),
  discount: Number(line.discount) || 0,
});

/** سطر فاتورة: معه ربطه بأمر البيع وأرقامه التسلسلية */
export const salesInvoiceLinePayload = (
  line: SalesEditorLine,
): SalesLinePayload => ({
  ...salesLinePayload(line),
  ...(line.salesOrderLineId ? { salesOrderLineId: line.salesOrderLineId } : {}),
  ...(line.tracksSerials && line.serials?.length
    ? { serials: line.serials }
    : {}),
});

/**
 * ما تعرضه القوائم والنوافذ لفاتورة حُفظت بلا اتصال حتى يحسبها السيرفر: مبالغها
 * وأسطرها بأسماء أصنافها. على الجهاز فقط — لا يُرسل.
 */
export const salesInvoicePreview = (
  lines: SalesEditorLine[],
  pricesIncludeTax: boolean,
): Partial<SalesInvoice> => {
  const totals = salesLinesTotals(lines, pricesIncludeTax);
  return {
    subtotal: totals.subtotal,
    taxTotal: totals.tax,
    total: totals.total,
    remaining: totals.total,
    lines: lines.map((line) => ({
      ...salesInvoiceLinePayload(line),
      ...salesLineAmounts(line, pricesIncludeTax),
      id: `line-${line.key}`,
      productName: line.name,
      sku: line.sku,
      isStocked: line.available !== null,
      unitId: line.unitId,
      unitName: line.units.find((u) => u.id === line.unitId)?.name ?? "",
      factor: salesLineFactor(line),
      discount: Number(line.discount) || 0,
      taxRate: line.taxRate,
      baseQuantity: salesLineBase(line),
      unitCost: 0,
      returnedQuantity: 0,
      tracksSerials: line.tracksSerials,
    })),
  };
};

export interface SavedSalesLine {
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
  salesOrderLineId?: string | null;
  tracksSerials?: boolean;
  serials?: string[] | null;
}

/**
 * سطر محفوظ ← سطر للتعديل. `product` بوحداته ورصيده إن أمكن تحميله؛ بدونه
 * (بلا اتصال، أو صنف حُذف) يبقى السطر بوحدته وحدها.
 */
export const salesLineFromSaved = (
  line: SavedSalesLine,
  pricesIncludeTax: boolean,
  product?: Product & { availableQuantity?: number | null },
): SalesEditorLine => {
  const saved = plainSavedLine(line, pricesIncludeTax);
  if (!product) return saved;
  const full = salesLineFromProduct(product, {
    vatRegistered: line.taxRate > 0,
    pricesIncludeTax,
    // سطر التسليم محجوز لأمره: المتاح لغيره لا يخصه
    available: line.salesOrderLineId
      ? null
      : (product.availableQuantity ?? null),
  });
  return {
    ...saved,
    productPriceIncludesTax: full.productPriceIncludesTax,
    allowDiscount: full.allowDiscount,
    minPrice: full.minPrice,
    available: full.available,
    units: full.units.some((u) => u.id === line.unitId)
      ? full.units
      : [...full.units, ...saved.units],
  };
};

const plainSavedLine = (
  line: SavedSalesLine,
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
  salesOrderLineId: line.salesOrderLineId ?? null,
  tracksSerials: !!line.tracksSerials || !!line.serials?.length,
  serials: line.serials ?? [],
});
