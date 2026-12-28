// types/inventory.ts — أنواع موديول المخزون (مطابقة لكيانات الباك إند)
import type { Product } from "./catalog";
import type { TransferShortageReason } from "@/utils/commerce-reasons";

export type WarehouseType = "main" | "branch";

export interface Warehouse {
  id: string;
  name: string;
  code?: string | null;
  type: WarehouseType;
  address?: string | null;
  phone?: string | null;
  /** يُسمح أن ينزل الرصيد تحت الصفر (الفروع: نعم، الرئيسي: لا) */
  allowNegativeStock: boolean;
  isActive: boolean;
  /** الفرع الذي يتبعه المخزن */
  branchId: string;
  branch?: { id: string; name: string } | null;
}

export interface WarehousePayload {
  name: string;
  code?: string;
  address?: string | null;
  phone?: string | null;
  allowNegativeStock?: boolean;
  isActive?: boolean;
  /** يُترك فارغاً للفرع الرئيسي */
  branchId?: string;
}

// ─── الأرصدة ─────────────────────────────────────────────────────────────────
export type StockAlert = "low" | "negative";

export interface StockRow {
  warehouseId: string;
  warehouseName: string;
  productId: string;
  productName: string;
  sku: string;
  unit: string | null;
  quantity: number;
  /** محجوز لأوامر بيع مؤكدة لم تُسلَّم */
  reservedQuantity?: number;
  /** المتاح للبيع = الرصيد − المحجوز */
  availableQuantity?: number;
  minQuantity: number | null;
  avgCost: number;
  value: number;
  status: "ok" | StockAlert;
  /** يتتبع الأرقام التسلسلية (الجرد يعدّ أرقامه) */
  tracksSerials?: boolean;
}

export interface StockSummary {
  items: number;
  value: number;
  low: number;
  negative: number;
  inTransitValue: number;
}

export interface StockFilters {
  warehouseId?: string;
  search?: string;
  alert?: StockAlert | "";
  page?: number;
  limit?: number;
}

/** صنف في قائمة اختيار الأصناف داخل مستند، مع رصيده في المخزن المحدد */
export interface StockLookupRow {
  productId: string;
  name: string;
  sku: string;
  unit: string | null;
  allowsFractions: boolean;
  quantity: number;
  /** محجوز لأوامر بيع مؤكدة */
  reservedQuantity?: number;
  /** المتاح للبيع = الرصيد − المحجوز */
  availableQuantity?: number;
  avgCost: number;
  /** يتتبع دفعاته */
  trackLots?: boolean;
  /** يتتبع الأرقام التسلسلية (IMEI) */
  tracksSerials?: boolean;
  /** نص البحث باركود هذا الصنف: وحدته وكم وحدة أساس فيها. null = بالاسم */
  scanned?: { unitId: string | null; factor: number } | null;
}

/** صنف كامل بوحداته وأسعاره، ومعه تكلفته ورصيده في المخزن المطلوب */
export type ResolvedProduct = Product & {
  avgCost: number;
  /** null = لم يُحدَّد مخزن */
  quantity: number | null;
  availableQuantity: number | null;
};

export interface ResolvedProducts {
  products: ResolvedProduct[];
  matches: {
    code: string;
    productId: string | null;
    /** وحدة الباركود (null = وحدة الأساس) */
    unitId: string | null;
    /** الاسم لأكثر من صنف */
    ambiguous: boolean;
  }[];
}

// ─── الحركات ─────────────────────────────────────────────────────────────────
export type StockMovementType =
  | "opening"
  | "purchase"
  | "purchase_return"
  | "sale"
  | "sale_return"
  | "transfer_out"
  | "transfer_in"
  | "adjustment"
  | "stocktake"
  | "production_issue"
  | "production_return"
  | "production_output"
  | "consumption"
  | "lot_assignment";

/** سبب التسوية اليدوية (مرآة StockAdjustmentReason في الباك إند) */
export type StockAdjustmentReason =
  | "damage"
  | "expiry"
  | "waste"
  | "theft"
  | "internal_use"
  | "sample"
  | "found"
  | "correction"
  | "other";

export interface StockMovement {
  id: string;
  warehouseId: string;
  warehouse?: Pick<Warehouse, "id" | "name"> | null;
  productId: string;
  product?: { id: string; name: string; sku: string } | null;
  type: StockMovementType;
  /** موجبة = دخول، سالبة = خروج */
  quantity: number;
  unitCost: number;
  balanceAfter: number;
  referenceType?: string | null;
  referenceId?: string | null;
  note?: string | null;
  /** سبب التسوية — للتسويات اليدوية فقط */
  reason?: StockAdjustmentReason | null;
  occurredAt: string;
}

export interface MovementFilters {
  warehouseId?: string;
  productId?: string;
  type?: StockMovementType | "";
  reason?: StockAdjustmentReason | "";
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export interface AdjustmentPayload {
  warehouseId: string;
  type: "opening" | "adjustment";
  /** للتسوية فقط */
  reason?: StockAdjustmentReason;
  note?: string;
  lines: {
    productId: string;
    quantity: number;
    unitCost?: number;
    /** دفعة الكمية الداخلة (لصنف يتتبع دفعاته) */
    lotNumber?: string;
    expiryDate?: string;
  }[];
}

// ─── التحويلات ───────────────────────────────────────────────────────────────
export type TransferStatus = "draft" | "in_transit" | "received" | "cancelled";

/** بيانات الصنف كما تأتي مع أسطر المستندات */
export interface LineProduct {
  id: string;
  name: string;
  sku: string;
  trackLots?: boolean;
  /** يتتبع الأرقام التسلسلية (IMEI) — تُكتب عند الشراء وتُختار عند البيع */
  tracksSerials?: boolean;
  baseUnitId?: string;
  baseUnit?: { name: string; allowsFractions: boolean } | null;
}

export interface TransferLine {
  id: string;
  productId: string;
  product?: LineProduct | null;
  quantity: number;
  receivedQuantity?: number | null;
  /** سبب العجز إن استُلم أقل من المرسل */
  shortageReason?: TransferShortageReason | null;
  unitCost: number;
  /** الأرقام التسلسلية المرسلة (لصنف يتتبعها) */
  serials?: string[] | null;
  /** ما استُلم منها فعلاً؛ المرسَل الذي ليس فيها صار مفقوداً. null = لم يُحدَّد */
  receivedSerials?: string[] | null;
}

export interface StockTransfer {
  id: string;
  number: string;
  fromWarehouseId: string;
  fromWarehouse?: Warehouse | null;
  toWarehouseId: string;
  toWarehouse?: Warehouse | null;
  status: TransferStatus;
  note?: string | null;
  createdAt: string;
  sentAt?: string | null;
  receivedAt?: string | null;
  lines?: TransferLine[];
  linesCount?: number;
  /** آخر تعديل على السيرفر — مسودة النموذج على الجهاز تقارن به */
  updatedAt?: string;
}

export interface TransferPayload {
  fromWarehouseId: string;
  toWarehouseId: string;
  note?: string | null;
  lines: { productId: string; quantity: number; serials?: string[] }[];
}

export interface ReceivePayload {
  lines?: {
    productId: string;
    receivedQuantity: number;
    /** سبب العجز (للمستلم أقل من المرسل) */
    shortageReason?: TransferShortageReason;
    /** ما استُلم من الأرقام؛ المرسَل الذي ليس فيها يصير مفقوداً */
    serials?: string[];
  }[];
}

// ─── الجرد ───────────────────────────────────────────────────────────────────
export type StocktakeStatus = "draft" | "posted" | "cancelled";

export interface StocktakeLine {
  id: string;
  productId: string;
  product?: LineProduct | null;
  countedQuantity: number;
  /** رصيد النظام لحظة العدّ (يُحفظ عند الاعتماد) */
  expectedQuantity?: number | null;
  /** للمسودة: رصيد النظام لحظة العدّ (ما تحرك بعدها لا يُحسب فرقاً) */
  currentQuantity?: number;
  /** للمسودة: ما تحرّك من الصنف بعد عدّه (بيع/استلام) — يبقى بعد الاعتماد */
  movedSinceCount?: number;
  /** سبب الفرق (تالف، فاقد، خطأ إدخال...) */
  reason?: StockAdjustmentReason | null;
  unitCost: number;
  /** الأرقام التسلسلية التي عُدّت (لصنف يتتبعها) */
  serials?: string[] | null;
}

export interface Stocktake {
  id: string;
  number: string;
  warehouseId: string;
  warehouse?: Warehouse | null;
  status: StocktakeStatus;
  note?: string | null;
  createdAt: string;
  postedAt?: string | null;
  lines?: StocktakeLine[];
  linesCount?: number;
  /** آخر تعديل: يُرسل مع الحفظ (expectedUpdatedAt) فلا يمسح ما عُدّ بعد الفتح */
  updatedAt?: string;
}

export interface StocktakePayload {
  warehouseId: string;
  note?: string | null;
  lines: {
    productId: string;
    countedQuantity: number;
    /** سبب الفرق: غائب = يبقى كما كان، null = يُمسح */
    reason?: StockAdjustmentReason | null;
    /** الأرقام التي عُدّت: غائبة = تبقى كما كانت */
    serials?: string[];
  }[];
  /** updatedAt كما فُتح الجرد: تغيّر بعدها (عُدّ من شاشة العدّ) ← 409 */
  expectedUpdatedAt?: string;
}

// ─── شاشة العدّ ──────────────────────────────────────────────────────────────
export interface StocktakeCountLine {
  productId: string;
  countedQuantity: number;
  countedAt: string | null;
  serials?: string[] | null;
}

/** ما عُدّ في الجرد على السيرفر الآن */
export interface StocktakeCounts {
  id: string;
  number: string;
  status: StocktakeStatus;
  warehouseId: string;
  warehouseName: string;
  updatedAt: string;
  lines: StocktakeCountLine[];
}

export interface StocktakeCountInput {
  productId: string;
  /** null = أُزيل الصنف من الجرد */
  countedQuantity: number | null;
  /** وقت العدّ على الجهاز: الأحدث يكسب إن عدّ الصنف جهازان */
  countedAt: string;
  /** الأرقام التسلسلية التي عُدّت (غائبة = تبقى كما كانت على السيرفر) */
  serials?: string[];
}

/** ok سُجّل، stale عند السيرفر عدّ أحدث، error رُفض بسببه */
export interface StocktakeCountResult {
  productId: string;
  status: "ok" | "stale" | "error";
  message?: string;
}

/** صنف في نسخة شاشة العدّ للبحث بلا إنترنت */
export interface StocktakeCatalogProduct {
  id: string;
  name: string;
  sku: string;
  unit: string;
  allowsFractions: boolean;
  isActive: boolean;
  /** يتتبع الأرقام التسلسلية: تُعدّ أرقامه (غائب في نسخة قديمة على الجهاز) */
  tracksSerials?: boolean;
  /** factor: كم وحدة أساس يعدّها الباركود (باركود الكرتونة = 24) */
  barcodes: { code: string; factor: number }[];
}

/** رقم تسلسلي يُعرف صنفه بمسحه في شاشة العدّ (ما زال لدينا، لا المبيع) */
export interface StocktakeCatalogSerial {
  serial: string;
  productId: string;
}

export interface DocumentFilters<S extends string> {
  status?: S | "";
  warehouseId?: string;
  page?: number;
  limit?: number;
}

// ─── الأرقام التسلسلية (IMEI / سيريال) والضمان ───────────────────────────────
export type SerialStatus =
  | "in_stock"
  | "sold"
  | "supplier_returned"
  | "in_transit"
  | "missing"
  | "written_off";
export type SerialEventType =
  | "received"
  | "registered"
  | "sold"
  | "customer_returned"
  | "supplier_returned"
  | "purchase_cancelled"
  | "transfer_sent"
  | "transfer_received"
  | "transfer_cancelled"
  | "transfer_missing"
  | "stocktake_found"
  | "stocktake_missing"
  | "written_off";
/** مخالفة سُجّلت ولم تمنع المستند (بيع من الكاشير، تحويل، جرد) */
export type SerialIssue =
  | "not_received"
  | "already_sold"
  | "other_warehouse"
  | "in_transit"
  | "was_missing"
  | "not_sent"
  | "unconfirmed"
  | "not_on_invoice"
  | "written_off";

export interface ProductSerial {
  id: string;
  productId: string;
  product?: LineProduct | null;
  serial: string;
  status: SerialStatus;
  warehouseId?: string | null;
  warehouse?: Pick<Warehouse, "id" | "name"> | null;
  purchaseInvoiceId?: string | null;
  supplierId?: string | null;
  receivedAt?: string | null;
  salesInvoiceId?: string | null;
  customerId?: string | null;
  soldAt?: string | null;
  warrantyMonths?: number | null;
  warrantyEndsAt?: string | null;
  note?: string | null;
  updatedAt?: string;
}

export interface SerialEvent {
  id: string;
  event: SerialEventType;
  referenceType?: string | null;
  referenceId?: string | null;
  referenceNumber?: string | null;
  warehouseId?: string | null;
  issue?: SerialIssue | null;
  note?: string | null;
  occurredAt: string;
}

export interface SerialDetails extends ProductSerial {
  events: SerialEvent[];
  supplierName: string | null;
  customerName: string | null;
  purchaseInvoiceNumber: string | null;
  salesInvoiceNumber: string | null;
  /** الضمان سارٍ اليوم (بتقويم الشركة) */
  warrantyActive: boolean | null;
}

export interface SerialCheck {
  serial: string;
  status: SerialStatus | "unknown";
  warehouseId: string | null;
  /** في المخزن المطلوب */
  available: boolean;
}

export interface SerialFilters {
  search?: string;
  productId?: string;
  warehouseId?: string;
  status?: SerialStatus | "";
  page?: number;
  limit?: number;
}
