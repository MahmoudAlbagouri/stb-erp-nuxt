// types/purchasing.ts — أنواع موديول المشتريات والموردين (مطابقة لكيانات الباك إند)
import type { Unit } from "./catalog";
import type { LineProduct, Warehouse } from "./inventory";
import type {
  LandedChargeType,
  LandedCostCancelReason,
  PurchaseOrderCancelReason,
  PurchaseOrderCloseReason,
  PurchaseReturnReason,
} from "@/utils/commerce-reasons";
import type {
  InvoiceSettlement,
  PaymentAllocationInput,
  PaymentCancelReason,
  PaymentHistoryFields,
} from "./settlements";

// ─── الموردون ────────────────────────────────────────────────────────────────
export interface Supplier {
  id: string;
  code: string;
  name: string;
  contactPerson?: string | null;
  phone?: string | null;
  email?: string | null;
  taxNumber?: string | null;
  commercialRegister?: string | null;
  address?: string | null;
  paymentTermsDays: number;
  /** مدة التوريد المعتادة بالأيام (null = غير معروفة) */
  leadTimeDays?: number | null;
  openingBalance: number;
  notes?: string | null;
  isActive: boolean;
  /** المستحق للمورد الآن (سالب = المورد مدين لنا) */
  balance?: number;
}

export interface SupplierPayload {
  name: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  taxNumber?: string;
  commercialRegister?: string;
  address?: string;
  paymentTermsDays?: number;
  leadTimeDays?: number | null;
  openingBalance?: number;
  notes?: string;
  isActive?: boolean;
}

export interface SupplierFilters {
  search?: string;
  isActive?: string;
  withBalance?: string;
  page?: number;
  limit?: number;
}

/** landed_cost: تكاليف إضافية على الحساب لمورد الخدمة (شحن، تخليص) */
export type StatementEntryType = "invoice" | "return" | "payment" | "landed_cost";

export interface StatementEntry {
  type: StatementEntryType;
  id: string;
  number: string;
  date: string;
  reference: string | null;
  /** يزيد المستحق للمورد */
  credit: number;
  /** ينقص المستحق للمورد */
  debit: number;
  balance: number;
}

export interface SupplierStatement {
  supplier: Supplier;
  from: string | null;
  to: string | null;
  openingBalance: number;
  entries: StatementEntry[];
  totalCredit: number;
  totalDebit: number;
  closingBalance: number;
}

export interface PurchasingSummary {
  payables: number;
  overdue: number;
  monthPurchases: number;
  draftInvoices: number;
}

// ─── فواتير الشراء ───────────────────────────────────────────────────────────
export type PurchaseInvoiceStatus = "draft" | "posted" | "cancelled";
export type PaymentStatus = "unpaid" | "partial" | "paid";

export interface PurchaseInvoiceLine {
  id: string;
  productId: string;
  product?: LineProduct | null;
  unitId: string;
  unit?: Unit | null;
  factor: number;
  quantity: number;
  unitPrice: number;
  discount: number;
  taxRateId?: string | null;
  taxRate: number;
  subtotal: number;
  taxAmount: number;
  total: number;
  baseQuantity: number;
  unitCost: number;
  returnedQuantity: number;
  /** تكاليف إضافية معتمدة على وحدة الأساس (شحن، جمارك…) */
  landedUnitCost?: number;
  lotNumber?: string | null;
  expiryDate?: string | null;
  /** سطر أمر الشراء الذي يستلمه */
  purchaseOrderLineId?: string | null;
  /** الأرقام التسلسلية للوحدات (لصنف يتتبعها) */
  serials?: string[] | null;
}

export interface PurchaseInvoice {
  id: string;
  /** يُعطى عند الاعتماد: المسودة بلا رقم (null) */
  number: string | null;
  supplierId: string;
  supplier?: Supplier | null;
  warehouseId: string;
  warehouse?: Warehouse | null;
  supplierReference?: string | null;
  invoiceDate: string;
  dueDate?: string | null;
  /** تاريخ طلب البضاعة من المورد (منه تُقاس مدة التوريد الفعلية) */
  orderDate?: string | null;
  /** أمر الشراء المستلَم بهذه الفاتورة، ورقمه (مع الفاتورة الواحدة) */
  purchaseOrderId?: string | null;
  purchaseOrderNumber?: string | null;
  status: PurchaseInvoiceStatus;
  pricesIncludeTax: boolean;
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  total: number;
  paidAmount: number;
  returnedAmount: number;
  remaining: number;
  paymentStatus: PaymentStatus;
  note?: string | null;
  lines?: PurchaseInvoiceLine[];
  linesCount?: number;
  /** آخر تعديل على السيرفر — مسودة النموذج على الجهاز تقارن به */
  updatedAt?: string;
  /** سندات السداد التي غطّت الفاتورة (مع الفاتورة الواحدة فقط) */
  settlements?: InvoiceSettlement[];
}

export interface PurchaseLinePayload {
  productId: string;
  unitId?: string;
  quantity: number;
  unitPrice: number;
  discount?: number;
  /** الدفعة (لصنف يتتبع دفعاته) */
  lotNumber?: string;
  expiryDate?: string;
  /** سطر أمر الشراء الذي يستلمه (يُعاد كما هو عند تعديل مسودة الاستلام) */
  purchaseOrderLineId?: string;
  /** الأرقام التسلسلية (لصنف يتتبعها: عددها = الكمية بوحدة الأساس عند الاعتماد) */
  serials?: string[];
}

export interface PurchaseInvoicePayload {
  supplierId: string;
  warehouseId: string;
  supplierReference?: string;
  invoiceDate: string;
  dueDate?: string;
  orderDate?: string | null;
  pricesIncludeTax?: boolean;
  note?: string;
  lines: PurchaseLinePayload[];
}

export interface PurchaseInvoiceFilters {
  search?: string;
  status?: PurchaseInvoiceStatus | "";
  supplierId?: string;
  payment?: "due" | "overdue" | "";
  page?: number;
  limit?: number;
}

// ─── أوامر الشراء ────────────────────────────────────────────────────────────
export type PurchaseOrderStatus = "draft" | "approved" | "closed" | "cancelled";
export type PurchaseOrderFilter = PurchaseOrderStatus | "overdue";

export interface PurchaseOrderLine {
  id: string;
  productId: string;
  product?: LineProduct | null;
  unitId: string;
  unit?: Unit | null;
  factor: number;
  quantity: number;
  unitPrice: number;
  discount: number;
  taxRateId?: string | null;
  taxRate: number;
  subtotal: number;
  taxAmount: number;
  total: number;
  baseQuantity: number;
  /** ما دخل المخزن بفواتير معتمدة */
  receivedQuantity: number;
  /** في مسودات استلام لم تُعتمد */
  pendingQuantity?: number;
  remainingQuantity?: number;
}

export interface PurchaseOrderInvoiceRef {
  id: string;
  number: string | null;
  status: PurchaseInvoiceStatus;
  invoiceDate: string;
  total: number;
}

export interface PurchaseOrder {
  id: string;
  /** يُعطى عند الاعتماد: المسودة بلا رقم (null) */
  number: string | null;
  status: PurchaseOrderStatus;
  supplierId: string;
  supplier?: Supplier | null;
  warehouseId: string;
  warehouse?: Warehouse | null;
  orderDate: string;
  /** موعد الوصول المتوقع */
  expectedDate?: string | null;
  pricesIncludeTax: boolean;
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  total: number;
  note?: string | null;
  approvedAt?: string | null;
  closedAt?: string | null;
  cancelReason?: PurchaseOrderCancelReason | null;
  cancelNote?: string | null;
  cancelledAt?: string | null;
  closeReason?: PurchaseOrderCloseReason | null;
  closeNote?: string | null;
  /** نسبة ما استُلم (0–100) */
  receivedPercent?: number;
  /** تجاوز موعد وصوله وما زال مفتوحاً */
  overdue?: boolean;
  lines?: PurchaseOrderLine[];
  invoices?: PurchaseOrderInvoiceRef[];
  updatedAt?: string;
}

export interface PurchaseOrderLinePayload {
  productId: string;
  unitId?: string;
  quantity: number;
  unitPrice: number;
  discount?: number;
}

export interface PurchaseOrderPayload {
  supplierId: string;
  warehouseId: string;
  orderDate: string;
  /** فارغ = تاريخ الطلب + مدة توريد المورد */
  expectedDate?: string | null;
  pricesIncludeTax?: boolean;
  note?: string;
  lines: PurchaseOrderLinePayload[];
}

export interface PurchaseOrderFilters {
  search?: string;
  status?: PurchaseOrderFilter | "";
  supplierId?: string;
  page?: number;
  limit?: number;
}

export interface ReceivePurchaseOrderPayload {
  invoiceDate?: string;
  supplierReference?: string;
  /** فارغ = كل المتبقي */
  lines?: { orderLineId: string; quantity: number }[];
}

// ─── المرتجعات ───────────────────────────────────────────────────────────────
export type PurchaseReturnStatus = "draft" | "posted" | "cancelled";

export interface PurchaseReturnLine {
  id: string;
  invoiceLineId: string;
  productId: string;
  product?: LineProduct | null;
  unit?: Unit | null;
  quantity: number;
  baseQuantity: number;
  subtotal: number;
  taxAmount: number;
  total: number;
  serials?: string[] | null;
}

export interface PurchaseReturn {
  id: string;
  /** يُعطى عند الاعتماد: المسودة بلا رقم (null) */
  number: string | null;
  invoiceId: string;
  invoice?: Pick<PurchaseInvoice, "id" | "number"> | null;
  supplierId: string;
  supplier?: Supplier | null;
  warehouse?: Warehouse | null;
  returnDate: string;
  status: PurchaseReturnStatus;
  subtotal: number;
  taxTotal: number;
  total: number;
  reason?: string | null;
  reasonCode?: PurchaseReturnReason | null;
  lines?: PurchaseReturnLine[];
  linesCount?: number;
}

export interface PurchaseReturnPayload {
  invoiceId: string;
  returnDate: string;
  reasonCode?: PurchaseReturnReason;
  reason?: string;
  lines: { invoiceLineId: string; quantity: number; serials?: string[] }[];
}

// ─── السداد ──────────────────────────────────────────────────────────────────
export type PaymentMethod = "cash" | "bank_transfer" | "card" | "cheque";
export type SupplierPaymentStatus = "posted" | "cancelled";

export interface SupplierPayment extends PaymentHistoryFields {
  id: string;
  number: string;
  supplierId: string;
  supplier?: Supplier | null;
  invoiceId?: string | null;
  invoice?: Pick<PurchaseInvoice, "id" | "number"> | null;
  paymentDate: string;
  amount: number;
  method: PaymentMethod;
  reference?: string | null;
  note?: string | null;
  status: SupplierPaymentStatus;
}

export interface SupplierPaymentPayload {
  supplierId: string;
  invoiceId?: string;
  paymentDate: string;
  amount: number;
  method?: PaymentMethod;
  reference?: string;
  note?: string;
  /** توزيع يدوي على فواتير المورد (دفعة على الحساب فقط) — الباقي يوزّعه النظام */
  allocations?: PaymentAllocationInput[];
  /** وردية مفتوحة يخرج المبلغ من درجها (نقدي فقط) */
  shiftId?: string;
}

/** تصحيح سند: يُلغى بالسبب ويحل محله سند جديد بالقيم المعدّلة */
export interface CorrectSupplierPaymentPayload {
  reason: PaymentCancelReason;
  reasonNote?: string;
  /** المبلغ الصحيح (ما قُبض/دُفع فعلاً) */
  amount: number;
  paymentDate?: string;
  method?: PaymentMethod;
  reference?: string;
  note?: string;
  supplierId?: string;
  allocations?: PaymentAllocationInput[];
}

// ─── التكاليف الإضافية للمشتريات ──────────────────────────────────────────────
export type LandedCostStatus = "draft" | "posted" | "cancelled";
/** value بالقيمة، quantity بالكمية، manual يدوي */
export type LandedCostMethod = "value" | "quantity" | "manual";

export interface LandedCostCharge {
  id: string;
  type: LandedChargeType;
  description?: string | null;
  amount: number;
  taxRate: number;
  taxAmount: number;
  /** على الحساب لمورد الخدمة */
  supplierId?: string | null;
  supplier?: Pick<Supplier, "id" | "name"> | null;
  /** مدفوعة فوراً */
  paymentMethod?: PaymentMethod | null;
  reference?: string | null;
}

export interface LandedCostAllocation {
  id: string;
  invoiceId: string;
  invoiceLineId: string;
  productId: string;
  product?: LineProduct | null;
  quantity: number;
  lineValue: number;
  amount: number;
  unitAmount: number;
  capitalized: number;
  expensed: number;
  reversedCapitalized: number;
  reversedExpensed: number;
}

export interface LandedCost {
  id: string;
  number: string | null;
  date: string;
  method: LandedCostMethod;
  status: LandedCostStatus;
  note?: string | null;
  chargesTotal: number;
  taxTotal: number;
  allocatedTotal: number;
  capitalizedTotal: number;
  expensedTotal: number;
  taxRecoverable: boolean;
  postedAt?: string | null;
  cancelReason?: LandedCostCancelReason | null;
  cancelNote?: string | null;
  cancelledAt?: string | null;
  createdAt: string;
  charges?: LandedCostCharge[];
  invoices?: {
    id: string;
    invoiceId: string;
    invoice?: Pick<
      PurchaseInvoice,
      "id" | "number" | "supplierReference" | "warehouseId" | "supplierId"
    > & { supplier?: Pick<Supplier, "id" | "name"> | null } | null;
  }[];
  allocations?: LandedCostAllocation[];
}

export interface LandedChargePayload {
  type: LandedChargeType;
  description?: string;
  amount: number;
  taxRate?: number;
  taxAmount?: number;
  supplierId?: string;
  paymentMethod?: PaymentMethod;
  reference?: string;
}

export interface LandedCostPayload {
  date: string;
  method?: LandedCostMethod;
  invoiceIds: string[];
  charges: LandedChargePayload[];
  allocations?: { invoiceLineId: string; amount: number }[];
  note?: string;
}

export interface LandedCostFilters {
  status?: LandedCostStatus | "";
  invoiceId?: string;
  search?: string;
  page?: number;
  limit?: number;
}
