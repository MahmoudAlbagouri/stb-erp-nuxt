// utils/purchase-entry.ts — منطق إدخال أسطر الشراء: فاتورة أو أمر (دوال نقية)
//
// الأسعار المقترحة، تحويل السعر بين الوحدات، مشاكل السطر قبل الاعتماد، وقراءة
// ما يُلصق من Excel. المبالغ المحفوظة يحسبها السيرفر دائماً.
import type { Product, TaxRate } from "@/types/catalog";
import type {
  PurchaseInvoiceLine,
  PurchaseLinePayload,
  PurchaseOrderLine,
  PurchaseOrderLinePayload,
  SupplierItem,
} from "@/types/purchasing";
import { previewPurchaseLine } from "./purchasing";
import { toLatinDigits } from "./date-mask";

export interface PurchaseUnitOption {
  id: string;
  name: string;
  /** كم وحدة أساس فيها */
  factor: number;
}

export interface PurchaseFormLine {
  key: number;
  productId: string;
  name: string;
  sku: string;
  /** نسبة ضريبة الصنف نفسه */
  productTaxRate: number;
  /** ضريبة اختيرت للسطر ("" = ضريبة الصنف) */
  taxRateId: string;
  /** النسبة المطبَّقة على السطر */
  taxRate: number;
  units: PurchaseUnitOption[];
  unitId: string;
  /** متوسط تكلفة وحدة الأساس — 0 إن لم يُشترَ من قبل */
  avgCost: number;
  quantity: number | "";
  unitPrice: number | "";
  /**
   * السعر الذي كتبه المستخدم ووحدته: منه يُحسب السعر عند تغيير الوحدة.
   * null = السعر الحالي اقتراح لم يلمسه
   */
  typedPrice: { price: number; factor: number } | null;
  discount: number | "";
  trackLots: boolean;
  /** له مدة صلاحية: السيرفر يحسب الانتهاء إن تُرك فارغاً */
  autoExpiry: boolean;
  lotNumber: string;
  expiryDate: string;
  /** لا خانة له في الشاشة: يُعاد كما هو فلا يضيع عند تعديل المسودة */
  manufactureDate: string;
  tracksSerials: boolean;
  serials: string[];
  /** سطر أمر الشراء الذي يستلمه: وحدته ثابتة */
  purchaseOrderLineId: string | null;
}

/** ما يحدد معنى السعر المكتوب */
export interface PriceContext {
  pricesIncludeTax: boolean;
  /** غير المسجّلة: متوسط التكلفة عندها شامل الضريبة */
  vatRegistered: boolean;
}

/** فرق سعر يستحق التنبيه قبل الاعتماد */
export const PRICE_JUMP_PERCENT = 10;
/** أقل فرق يُعرض (ما دونه تقريب) */
const PRICE_NOISE_PERCENT = 0.5;

export const round4 = (value: number) => Math.round(value * 10000) / 10000;

export const unitOf = (
  line: PurchaseFormLine,
): PurchaseUnitOption | undefined =>
  line.units.find((unit) => unit.id === line.unitId);

export const factorOf = (line: PurchaseFormLine): number =>
  unitOf(line)?.factor ?? 1;

/** الكمية بوحدة الأساس — عدد الأرقام التسلسلية المطلوب */
export const baseQuantityOf = (line: PurchaseFormLine): number =>
  round4(Number(line.quantity || 0) * factorOf(line));

const convertTax = (
  price: number,
  rate: number,
  from: boolean,
  to: boolean,
): number => {
  if (from === to) return price;
  return to ? price * (1 + rate / 100) : price / (1 + rate / 100);
};

/** آخر سعر من المورد بوحدة السطر الحالية وبنفس معنى أسعار الفاتورة */
export const lastPriceFor = (
  line: PurchaseFormLine,
  last: SupplierItem,
  context: PriceContext,
): number =>
  round4(
    convertTax(
      last.unitPrice / last.factor,
      last.pricesIncludeTax ? last.taxRate : line.taxRate,
      last.pricesIncludeTax,
      context.pricesIncludeTax,
    ) * factorOf(line),
  );

/** السعر المقترح: آخر سعر من نفس المورد، وإلا متوسط التكلفة، وإلا فارغ */
export const suggestPrice = (
  line: PurchaseFormLine,
  last: SupplierItem | undefined,
  context: PriceContext,
): number | "" => {
  if (last) return lastPriceFor(line, last, context);
  if (line.avgCost <= 0) return "";
  return round4(
    convertTax(
      line.avgCost,
      line.taxRate,
      !context.vatRegistered,
      context.pricesIncludeTax,
    ) * factorOf(line),
  );
};

/**
 * السعر بعد تغيير الوحدة أو المورد أو معنى الأسعار: ما كتبه المستخدم يبقى سعره
 * (محوَّلاً لوحدته الجديدة)، والاقتراح يُعاد حسابه.
 */
export const repriceLine = (
  line: PurchaseFormLine,
  last: SupplierItem | undefined,
  context: PriceContext,
): void => {
  line.unitPrice = line.typedPrice
    ? round4(
        (line.typedPrice.price / line.typedPrice.factor) * factorOf(line),
      )
    : suggestPrice(line, last, context);
};

/** المستخدم كتب السعر بنفسه */
export const markPriceTyped = (line: PurchaseFormLine): void => {
  line.typedPrice =
    line.unitPrice === ""
      ? null
      : { price: Number(line.unitPrice), factor: factorOf(line) };
};

export const lineAmounts = (line: PurchaseFormLine, includesTax: boolean) =>
  previewPurchaseLine({
    quantity: Number(line.quantity) || 0,
    unitPrice: Number(line.unitPrice) || 0,
    discount: Number(line.discount) || 0,
    taxRate: line.taxRate,
    pricesIncludeTax: includesTax,
  });

/**
 * تغيّر السعر عن آخر مرة % (بعد الخصم وقبل الضريبة، بوحدة الأساس).
 * null = لا سعر سابق أو لا فرق يُذكر
 */
export const priceChangeOf = (
  line: PurchaseFormLine,
  last: SupplierItem | undefined,
  includesTax: boolean,
): number | null => {
  const quantity = Number(line.quantity) || 1;
  if (!last?.netBasePrice || line.unitPrice === "") return null;
  const entered =
    Number(line.unitPrice) -
    (line.quantity ? Number(line.discount || 0) / quantity : 0);
  const net = convertTax(entered, line.taxRate, includesTax, false);
  const percent = (net / factorOf(line) / last.netBasePrice - 1) * 100;
  return Math.abs(percent) < PRICE_NOISE_PERCENT
    ? null
    : Math.round(percent * 10) / 10;
};

export interface LineIssue {
  /** save = تمنع الحفظ، post = تمنع الاعتماد، warn = للمراجعة فقط */
  level: "save" | "post" | "warn";
  text: string;
  /** يظهر تحت السعر نفسه، لا مع نواقص السطر */
  onPrice?: boolean;
}

export const lineIssues = (
  line: PurchaseFormLine,
  last: SupplierItem | undefined,
  includesTax: boolean,
): LineIssue[] => {
  const issues: LineIssue[] = [];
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
  }
  if (line.tracksSerials && line.serials.length !== baseQuantityOf(line)) {
    issues.push({
      // أكثر من الكمية يرفضه السيرفر حتى في المسودة
      level: line.serials.length > baseQuantityOf(line) ? "save" : "post",
      text: "عدد الأرقام التسلسلية لا يطابق الكمية",
    });
  }
  if (line.trackLots && !line.expiryDate && !line.autoExpiry) {
    issues.push({ level: "warn", text: "بلا تاريخ انتهاء" });
  }
  const change = priceChangeOf(line, last, includesTax);
  if (change !== null && Math.abs(change) >= PRICE_JUMP_PERCENT) {
    issues.push({
      level: "warn",
      onPrice: true,
      text: `السعر ${change > 0 ? "أعلى" : "أقل"} من آخر مرة ${formatNumber(Math.abs(change), 1)}%`,
    });
  }
  return issues;
};

/** سطر محفوظ من فاتورة أو أمر شراء (الأمر بلا دفعات ولا أرقام) */
export type SavedPurchaseLine = Omit<
  PurchaseOrderLine,
  "receivedQuantity" | "pendingQuantity" | "remainingQuantity"
> &
  Partial<
    Pick<
      PurchaseInvoiceLine,
      | "lotNumber"
      | "expiryDate"
      | "manufactureDate"
      | "serials"
      | "purchaseOrderLineId"
    >
  >;

// ─── بناء السطر ──────────────────────────────────────────────────────────────

/** المعفى أولاً، ثم أي نسبة صفرية */
export const zeroTaxRate = (rates: TaxRate[]): TaxRate | undefined => {
  const zero = rates.filter((rate) => rate.isActive && rate.rate === 0);
  return zero.find((rate) => rate.category === "E") ?? zero[0];
};

/** `taxRateId` "" = ضريبة الصنف */
export const applyTaxRate = (
  line: PurchaseFormLine,
  taxRateId: string,
  rates: TaxRate[],
): void => {
  const rate = taxRateId
    ? rates.find((item) => item.id === taxRateId)
    : undefined;
  line.taxRateId = rate?.id ?? "";
  line.taxRate = rate?.rate ?? line.productTaxRate;
};

export const lineFromProduct = (
  product: Product,
  key: number,
  avgCost = 0,
): PurchaseFormLine => {
  const rate = product.taxRate?.rate ?? 0;
  return {
    key,
    productId: product.id,
    name: product.name,
    sku: product.sku,
    productTaxRate: rate,
    taxRateId: "",
    taxRate: rate,
    units: [
      {
        id: product.baseUnitId,
        name: product.baseUnit?.name ?? "وحدة الأساس",
        factor: 1,
      },
      ...(product.units ?? []).map((unit) => ({
        id: unit.unitId,
        name: unit.unit?.name ?? "",
        factor: unit.factor,
      })),
    ],
    unitId: product.baseUnitId,
    avgCost,
    quantity: "",
    unitPrice: "",
    typedPrice: null,
    discount: "",
    trackLots: !!product.trackLots,
    autoExpiry: !!product.shelfLifeDays,
    lotNumber: "",
    expiryDate: "",
    manufactureDate: "",
    tracksSerials: !!product.tracksSerials,
    serials: [],
    purchaseOrderLineId: null,
  };
};

/**
 * سطر من مستند محفوظ. `product` بوحداته الكاملة إن أمكن تحميله؛ بدونه (بلا
 * اتصال، أو صنف حُذف) يبقى السطر بوحدة الأساس ووحدته.
 * `copy`: نسخ لمستند جديد — بلا دفعة ولا أرقام ولا ربط بأمر الشراء.
 */
export const lineFromSaved = (
  saved: SavedPurchaseLine,
  product: Product | undefined,
  key: number,
  copy = false,
): PurchaseFormLine => {
  const baseUnitId = saved.product?.baseUnitId ?? saved.unitId;
  const line = lineFromProduct(
    product ??
      ({
        id: saved.productId,
        name: saved.product?.name ?? "",
        sku: saved.product?.sku ?? "",
        baseUnitId,
        baseUnit: {
          name: saved.product?.baseUnit?.name ?? saved.unit?.name ?? "",
        },
        taxRate: { rate: saved.taxRate },
        trackLots: saved.product?.trackLots,
        tracksSerials: saved.product?.tracksSerials,
      } as Product),
    key,
  );
  const factor = saved.factor || 1;
  if (!line.units.some((unit) => unit.id === saved.unitId)) {
    line.units.push({
      id: saved.unitId,
      name: saved.unit?.name ?? "",
      factor,
    });
  }
  line.unitId = saved.unitId;
  line.quantity = saved.quantity;
  line.unitPrice = saved.unitPrice;
  line.typedPrice = { price: saved.unitPrice, factor: factorOf(line) };
  line.discount = saved.discount || "";
  if (saved.taxRateId) {
    line.taxRateId = saved.taxRateId;
    line.taxRate = saved.taxRate;
  }
  if (!copy) {
    line.lotNumber = saved.lotNumber ?? "";
    line.expiryDate = saved.expiryDate ?? "";
    line.manufactureDate = saved.manufactureDate ?? "";
    line.serials = saved.serials ?? [];
    line.purchaseOrderLineId = saved.purchaseOrderLineId ?? null;
  }
  return line;
};

/** سطر من نسخة على الجهاز، ولو حُفظت قبل إضافة حقول جديدة */
export const lineFromDraft = (
  raw: Partial<PurchaseFormLine>,
  key: number,
): PurchaseFormLine => {
  const line: PurchaseFormLine = {
    productId: "",
    name: "",
    sku: "",
    productTaxRate: raw.taxRate ?? 0,
    taxRateId: "",
    taxRate: 0,
    units: [],
    unitId: "",
    avgCost: 0,
    quantity: "",
    unitPrice: "",
    typedPrice: null,
    discount: "",
    trackLots: false,
    autoExpiry: false,
    lotNumber: "",
    expiryDate: "",
    manufactureDate: "",
    tracksSerials: false,
    serials: [],
    purchaseOrderLineId: null,
    ...raw,
    key,
  };
  if (raw.typedPrice === undefined) markPriceTyped(line);
  return line;
};

export const orderLinePayload = (
  line: PurchaseFormLine,
): PurchaseOrderLinePayload => ({
  productId: line.productId,
  unitId: line.unitId,
  quantity: Number(line.quantity),
  unitPrice: Number(line.unitPrice),
  discount: Number(line.discount) || 0,
  ...(line.taxRateId ? { taxRateId: line.taxRateId } : {}),
});

export const linePayload = (line: PurchaseFormLine): PurchaseLinePayload => ({
  ...orderLinePayload(line),
  ...(line.trackLots && line.lotNumber ? { lotNumber: line.lotNumber } : {}),
  ...(line.trackLots && line.expiryDate
    ? { expiryDate: line.expiryDate }
    : {}),
  ...(line.trackLots && line.manufactureDate
    ? { manufactureDate: line.manufactureDate }
    : {}),
  ...(line.tracksSerials && line.serials.length
    ? { serials: line.serials }
    : {}),
  ...(line.purchaseOrderLineId
    ? { purchaseOrderLineId: line.purchaseOrderLineId }
    : {}),
});

/**
 * السطر الذي تُضاف إليه الكمية بدل سطر مكرر: نفس الصنف والوحدة، ولم تُكتب له
 * دفعة (دفعة أخرى = سطر آخر).
 */
export const findMergeable = (
  lines: PurchaseFormLine[],
  productId: string,
  unitId?: string | null,
): PurchaseFormLine | undefined =>
  lines.find(
    (line) =>
      line.productId === productId &&
      (!unitId || line.unitId === unitId) &&
      !line.lotNumber &&
      !line.expiryDate,
  );

// ─── اللصق من Excel ──────────────────────────────────────────────────────────

export type PasteColumn =
  | "code"
  | "name"
  | "quantity"
  | "price"
  | "discount"
  | "skip";

export const PASTE_COLUMN_LABELS: Record<PasteColumn, string> = {
  code: "الباركود أو الكود",
  name: "اسم الصنف",
  quantity: "الكمية",
  price: "السعر",
  discount: "الخصم",
  skip: "تجاهل",
};

const HEADERS: [PasteColumn, RegExp][] = [
  ["code", /باركود|كود|رمز|barcode|sku|code/i],
  ["quantity", /كمي|عدد|qty|quantity/i],
  ["discount", /خصم|discount/i],
  ["price", /سعر|تكلفة|price|cost/i],
  ["name", /صنف|اسم|منتج|بيان|وصف|item|name|product|description/i],
];

/** العملة وحدها تُقبل بجوار الرقم: «شاي 5» اسم صنف لا رقم */
const CURRENCY =
  "(?:[$€£]|[A-Za-z]{3}|[رجد]\\.?\\s?[سمقعإكبت]\\.?|ريال|جنيه|درهم|دينار)?";
const NUMBER_CELL = new RegExp(
  `^${CURRENCY}\\s*(-?\\d+(?:\\.\\d+)?)\\s*${CURRENCY}$`,
);

/** رقم من خلية: أرقام عربية، وفواصل آلاف، ورمز عملة. null = ليس رقماً */
export const parseCellNumber = (cell: string): number | null => {
  const text = toLatinDigits(cell)
    .replace(/٬/g, "")
    .replace(/٫/g, ".")
    .replace(/,(?=\d{3}(\D|$))/g, "")
    .replace(/,/g, ".")
    .trim();
  const match = NUMBER_CELL.exec(text);
  return match ? Number(match[1]) : null;
};

/** صفوف ما لُصق (خلايا Excel تفصلها Tab، وملف CSV فاصلة منقوطة أو فاصلة) */
export const parsePastedTable = (text: string): string[][] => {
  const rows = text.split(/\r?\n/).filter((row) => row.trim());
  const separator = rows.some((row) => row.includes("\t"))
    ? "\t"
    : rows.some((row) => row.includes(";"))
      ? ";"
      : ",";
  const cells = rows.map((row) =>
    row
      .split(separator)
      .map((cell) => cell.trim().replace(/^"(.*)"$/, "$1").trim()),
  );
  const width = Math.max(0, ...cells.map((row) => row.length));
  return cells.map((row) => [
    ...row,
    ...Array<string>(width - row.length).fill(""),
  ]);
};

/** تخمين معنى الأعمدة: من العناوين إن وُجدت، وإلا من الترتيب المعتاد */
export const guessColumns = (
  rows: string[][],
): { columns: PasteColumn[]; hasHeader: boolean } => {
  const first = rows[0] ?? [];
  const named = first.map(
    (cell) => HEADERS.find(([, rule]) => rule.test(cell))?.[0] ?? "skip",
  );
  const hasHeader =
    named.filter((column) => column !== "skip").length >= 2 &&
    first.every((cell) => parseCellNumber(cell) === null);
  const used = new Set<PasteColumn>();
  if (hasHeader) {
    return {
      hasHeader,
      columns: named.map((column) => {
        if (column === "skip" || used.has(column)) return "skip";
        used.add(column);
        return column;
      }),
    };
  }
  const isNumeric = (index: number) =>
    rows.every((row) => !row[index] || parseCellNumber(row[index]) !== null);
  const numbers: PasteColumn[] = ["quantity", "price", "discount"];
  return {
    hasHeader,
    columns: first.map((_, index) => {
      if (index === 0) return "code";
      if (!isNumeric(index)) {
        if (used.has("name")) return "skip";
        used.add("name");
        return "name";
      }
      return numbers.shift() ?? "skip";
    }),
  };
};
