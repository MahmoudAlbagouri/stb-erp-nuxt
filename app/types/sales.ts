// types/sales.ts — أنواع موديول المبيعات والعملاء (مطابقة لكيانات الباك إند)
import type { Warehouse } from "./inventory";
import type { PosOptions } from "@/pos/types";
import type {
  QuoteLostReason,
  ReturnCondition,
  SalesOrderCancelReason,
  SalesOrderCloseReason,
  SalesReturnReason,
} from "@/utils/commerce-reasons";
import type {
  InvoiceSettlement,
  PaymentAllocationInput,
  PaymentCancelReason,
  PaymentHistoryFields,
} from "./settlements";

// ─── إعدادات الفوترة ─────────────────────────────────────────────────────────
/** العنوان الوطني مفصّلاً (المنشأة، الفرع، العميل) */
export interface NationalAddress {
  street?: string | null;
  buildingNumber?: string | null;
  district?: string | null;
  city?: string | null;
  postalCode?: string | null;
}

/** حال المستند لدى هيئة الزكاة (null = شركة غير مربوطة وقت إصداره) */
export type ZatcaStatus =
  "pending" | "blocked" | "accepted" | "warning" | "rejected";

export interface SalesSettings {
  sellerName?: string | null;
  taxNumber?: string | null;
  commercialRegister?: string | null;
  address?: string | null;
  phone?: string | null;
  invoiceFooter?: string | null;
  /**
   * مسجّلة في ضريبة القيمة المضافة. false = بلا ضريبة على أي صنف، والفاتورة
   * "فاتورة مبيعات" بلا رقم ضريبي ولا QR (غائب في بيانات قديمة = مسجّلة)
   */
  vatRegistered?: boolean;
  /** أسعار البيع شاملة الضريبة (false = تُضاف فوق السعر). غائب = شاملة */
  pricesIncludeTax?: boolean;
  /** العنوان الوطني والنشاط — للربط مع هيئة الزكاة */
  nationalAddress?: NationalAddress | null;
  industry?: string | null;
  /** إعدادات شاشة الكاشير: باركود الميزان وما يحتاج موافقة مشرف */
  posOptions?: Partial<PosOptions>;
}

// ─── العملاء ─────────────────────────────────────────────────────────────────
export interface Customer {
  id: string;
  code: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  taxNumber?: string | null;
  commercialRegister?: string | null;
  address?: string | null;
  nationalAddress?: NationalAddress | null;
  /** هوية المنشأة حين لا رقم ضريبياً لها (CRN سجل تجاري، 700...) */
  idScheme?: string | null;
  idNumber?: string | null;
  paymentTermsDays: number;
  /** null = بلا حد ائتماني */
  creditLimit?: number | null;
  openingBalance: number;
  notes?: string | null;
  isActive: boolean;
  /** قائمة أسعاره (جملة، موزع) — تملأ أسعار مستندات المكتب. null = سعر الصنف */
  priceListId?: string | null;
  priceList?: { id: string; name: string } | null;
  /** ما على العميل الآن (سالب = له رصيد عندنا) */
  balance?: number;
}

/** آخر بيع لصنف إلى عميل */
export interface CustomerItem {
  productId: string;
  name: string;
  sku: string;
  unitId: string;
  unitName: string;
  factor: number;
  unitPrice: number;
  pricesIncludeTax: boolean;
  taxRate: number;
  /** وحدة الأساس قبل الضريبة وبعد الخصم */
  netBasePrice: number;
  quantity: number;
  invoiceDate: string;
  invoiceNumber: string | null;
  timesSold: number;
}

export interface CustomerPayload {
  name: string;
  nationalAddress?: NationalAddress | null;
  idScheme?: string | null;
  idNumber?: string | null;
  phone?: string | null;
  email?: string | null;
  taxNumber?: string | null;
  commercialRegister?: string | null;
  address?: string | null;
  paymentTermsDays?: number;
  creditLimit?: number | null;
  openingBalance?: number;
  notes?: string | null;
  isActive?: boolean;
  priceListId?: string | null;
}

export interface CustomerFilters {
  search?: string;
  isActive?: string;
  withBalance?: string;
  page?: number;
  limit?: number;
}

export type CustomerStatementEntryType =
  | "invoice"
  | "return"
  | "payment"
  | "refund";

export interface CustomerStatementEntry {
  type: CustomerStatementEntryType;
  id: string;
  number: string;
  date: string;
  reference: string | null;
  /** يزيد ما على العميل */
  debit: number;
  /** ينقص ما على العميل */
  credit: number;
  balance: number;
}

export interface CustomerStatement {
  customer: Customer;
  from: string | null;
  to: string | null;
  openingBalance: number;
  entries: CustomerStatementEntry[];
  totalDebit: number;
  totalCredit: number;
  closingBalance: number;
}

export interface SalesSummary {
  todaySales: number;
  monthSales: number;
  /** null لمن لا يملك صلاحية عرض الأرباح */
  monthProfit: number | null;
  receivables: number;
  overdue: number;
  draftInvoices: number;
}

// ─── فواتير البيع ────────────────────────────────────────────────────────────
export type SalesInvoiceStatus = "draft" | "issued" | "cancelled";
export type SalesInvoiceType = "simplified" | "standard";
export type SalesPaymentStatus = "unpaid" | "partial" | "paid";
/** courier = تحصيل عند التسليم عبر طيار أو شركة شحن (يسجّله موديول التوصيل وحده) */
export type SalesPaymentMethod =
  | "cash"
  | "card"
  | "bank_transfer"
  | "cheque"
  | "courier";

/** طرق الدفع التي يختارها المستخدم يدوياً */
export type PublicSalesPaymentMethod = Exclude<SalesPaymentMethod, "courier">;

export interface SalesInvoiceLine {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  isStocked: boolean;
  /** الإضافات المختارة (المطاعم) */
  modifiers?:
    | {
        optionId: string | null;
        name: string;
        priceDelta: number;
        quantity: number;
      }[]
    | null;
  unitId: string;
  unitName: string;
  factor: number;
  quantity: number;
  unitPrice: number;
  /** السعر الأصلي حين غيّر الكاشير سعر الصنف في هذه الفاتورة وحدها */
  listPrice?: number | null;
  priceReason?: string | null;
  discount: number;
  taxRate: number;
  subtotal: number;
  taxAmount: number;
  total: number;
  baseQuantity: number;
  /** 0 لمن لا يملك صلاحية عرض الأرباح */
  unitCost: number;
  returnedQuantity: number;
  /** سطر أمر البيع الذي يسلّمه (يُعاد كما هو عند تعديل المسودة) */
  salesOrderLineId?: string | null;
  /** الأرقام التسلسلية المبيعة (لصنف يتتبعها) */
  serials?: string[] | null;
  /** الصنف يتتبع أرقامه (مع الفاتورة الواحدة فقط) */
  tracksSerials?: boolean;
  /** ما زال عند العميل من أرقام السطر — يُختار منه في المرتجع (مع الفاتورة الواحدة) */
  returnableSerials?: string[];
}

export interface SalesInvoice {
  id: string;
  uuid: string;
  /** null للمسودة — الرقم يُعطى عند الإصدار */
  number: string | null;
  /** فاتورة أوردر توصيل: تُدار (تصدر/تُلغى) من شاشة التوصيل وحدها */
  isDelivery?: boolean;
  invoiceType: SalesInvoiceType;
  customerId?: string | null;
  customer?: Customer | null;
  warehouseId: string;
  warehouse?: Warehouse | null;
  invoiceDate: string;
  dueDate?: string | null;
  status: SalesInvoiceStatus;
  pricesIncludeTax: boolean;
  /** قائمة الأسعار التي مُلئت منها الأسعار (null = سعر الصنف) */
  priceListId?: string | null;
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  total: number;
  paidAmount: number;
  returnedAmount: number;
  costTotal: number;
  remaining: number;
  overpaid: number;
  paymentStatus: SalesPaymentStatus;
  note?: string | null;
  issuedAt?: string | null;
  /** رمز QR لهيئة الزكاة والضريبة (Base64 TLV) */
  qrCode?: string | null;
  zatcaStatus?: ZatcaStatus | null;
  lines?: SalesInvoiceLine[];
  linesCount?: number;
  /** آخر تعديل على السيرفر — مسودة النموذج على الجهاز تقارن به */
  updatedAt?: string;
  /** سندات القبض التي غطّت الفاتورة (مع الفاتورة الواحدة فقط) */
  settlements?: InvoiceSettlement[];
  /** تسليم على أمر بيع: العميل والمخزن ثابتان */
  salesOrderId?: string | null;
  salesOrderNumber?: string | null;
  /** حُفظت بلا اتصال وتنتظر الرفع */
  pendingSync?: boolean;
}

/**
 * ما تحتاجه نسخة الطباعة من الفاتورة — تحققه فاتورة السيرفر (SalesInvoice)
 * وفاتورة الكاشير المحلية قبل رفعها.
 */
/** الفرع كما يُطبع على الفاتورة والإيصال */
export interface PrintBranch {
  name: string;
  address?: string | null;
  phone?: string | null;
  isMain?: boolean;
}

/** بيانات التوصيل على الفاتورة المطبوعة (للطيار وللعميل) */
export interface PrintableDelivery {
  /** رقم أوردر التوصيل (غائب في إيصال الكاشير قبل رفعه) */
  orderNumber?: string | null;
  recipientName: string;
  phone: string;
  address: string;
  zoneName?: string | null;
  agentName?: string | null;
  /** ما يحصّله الطيار من العميل (0 = مدفوع مقدماً) */
  collect: number;
  note?: string | null;
}

export type SalesQuoteStatus = "open" | "converted" | "cancelled";
/** ما تُفلتر به القوائم: الحالات + "منتهي" (قائم تجاوز صلاحيته) */
export type SalesQuoteFilter = SalesQuoteStatus | "expired";

/** ما يُطبع من عرض السعر (على شاشة الكاشير وفي لوحة التحكم) */
export interface QuoteDocument {
  number: string;
  status: SalesQuoteStatus;
  issuedAt: string;
  /** آخر يوم صلاحية بتوقيت الشركة */
  validUntil: string;
  customerName?: string | null;
  customerPhone?: string | null;
  customerTaxNumber?: string | null;
  subtotal: number;
  taxTotal: number;
  total: number;
  note?: string | null;
  warehouse?: { branch?: PrintBranch | null } | null;
  lines: {
    productName: string;
    unitName: string;
    quantity: number;
    unitPrice: number;
    discount: number;
    total: number;
  }[];
}

/** عرض سعر كما تعرضه لوحة التحكم */
export interface SalesQuote extends QuoteDocument {
  id: string;
  /** pos = من شاشة الكاشير، office = من لوحة التحكم */
  source?: "pos" | "office";
  customerId?: string | null;
  /** أمر البيع الذي تحوّل إليه العرض */
  convertedOrderId?: string | null;
  /** قائمة الأسعار التي مُلئت منها الأسعار (null = سعر الصنف) */
  priceListId?: string | null;
  cashierName?: string | null;
  approvedBy?: string | null;
  discountTotal: number;
  convertedInvoiceNumber?: string | null;
  convertedAt?: string | null;
  /** قائم تجاوز صلاحيته */
  expired?: boolean;
  warehouse?: { name: string; branch?: PrintBranch | null } | null;
  /** سبب خسارة العرض (عند إلغائه) */
  cancelReason?: QuoteLostReason | null;
  cancelNote?: string | null;
  cancelledAt?: string | null;
}

export interface PrintableInvoice {
  /** إيصال تجريبي لاختبار الطابعة (لا فاتورة حقيقية): يُطبع عليه ذلك صراحة */
  test?: boolean;
  /** فاتورة منشأة لم تعتمدها هيئة الزكاة بعد: تُطبع إيصالاً مؤقتاً */
  provisional?: boolean;
  /** إشعار دائن على فاتورة سابقة */
  credit?: { reference: string } | null;
  /** عرض سعر: ليس فاتورة — بلا QR ولا مدفوع ولا رصيد عميل */
  quote?: { validUntil: string; note?: string | null } | null;
  /** مخزن الفاتورة وفرعه (فاتورة لوحة التحكم)؛ الكاشير يمرّر فرعه مباشرة */
  warehouse?: { branch?: PrintBranch | null } | null;
  number: string | null;
  invoiceType: SalesInvoiceType;
  customer?: {
    name: string;
    taxNumber?: string | null;
    nationalAddress?: NationalAddress | null;
    phone?: string | null;
    /** ما على العميل (إجمالي الآجل) — يُطبع إن كان موجباً */
    balance?: number | null;
    /**
     * ما كان عليه قبل هذه الفاتورة (سالب = له رصيد عندنا). إيصال الكاشير يعرفه
     * لحظة البيع، فيُطبع حساب العميل مفصّلاً: الفاتورة + السابق − التنزيل = المستحق
     */
    previousBalance?: number | null;
  } | null;
  invoiceDate: string;
  issuedAt?: string | null;
  subtotal: number;
  taxTotal: number;
  total: number;
  paidAmount: number;
  remaining: number;
  qrCode?: string | null;
  zatcaStatus?: ZatcaStatus | null;
  /** فاتورة أوردر توصيل: بيانات المستلم وما يُحصَّل */
  delivery?: PrintableDelivery | null;
  /** طاولة الطلب (مطعم) */
  tableName?: string | null;
  lines?: {
    id: string;
    productName: string;
    unitName: string;
    quantity: number;
    unitPrice: number;
    discount: number;
    total: number;
    /** الإضافات المختارة (المطاعم) */
    modifiers?: { name: string }[] | null;
    /** الأرقام التسلسلية المبيعة (مرجع الضمان على الإيصال) */
    serials?: string[] | null;
  }[];
}

export interface SalesLinePayload {
  productId: string;
  unitId?: string;
  quantity: number;
  unitPrice: number;
  discount?: number;
  salesOrderLineId?: string;
  /** الأرقام التسلسلية (اختيارية — لا يُرفض بها البيع) */
  serials?: string[];
}

// ─── عروض الأسعار من المكتب ─────────────────────────────────────────────────
export interface SalesQuotePayload {
  /** عميل مسجّل — أو اسم وجوال لعميل غير مسجّل */
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  customerTaxNumber?: string;
  warehouseId: string;
  /** فارغ = اليوم + مدة صلاحية العروض من إعدادات الكاشير */
  validUntil?: string;
  pricesIncludeTax?: boolean;
  /** قائمة الأسعار التي مُلئت منها الأسعار (null = سعر الصنف) */
  priceListId?: string | null;
  note?: string;
  lines: SalesLinePayload[];
}

export interface ConvertSalesQuotePayload {
  target: "invoice" | "order";
  date?: string;
  /** لعرض عميل غير مسجّل يتحول لأمر بيع */
  customerId?: string;
}

// ─── أوامر البيع ─────────────────────────────────────────────────────────────
export type SalesOrderStatus = "draft" | "confirmed" | "completed" | "cancelled";
export type SalesOrderFilter = SalesOrderStatus | "overdue";

export interface SalesOrderLine {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  isStocked: boolean;
  unitId: string;
  unitName: string;
  factor: number;
  quantity: number;
  unitPrice: number;
  discount: number;
  taxRate: number;
  subtotal: number;
  taxAmount: number;
  total: number;
  baseQuantity: number;
  /** ما سُلّم بفواتير صادرة */
  invoicedQuantity: number;
  /** في مسودات تسليم لم تصدر */
  pendingQuantity?: number;
  remainingQuantity?: number;
}

export interface SalesOrderInvoiceRef {
  id: string;
  number: string | null;
  status: SalesInvoiceStatus;
  invoiceDate: string;
  total: number;
}

export interface SalesOrder {
  id: string;
  /** يُعطى عند التأكيد: المسودة بلا رقم (null) */
  number: string | null;
  status: SalesOrderStatus;
  customerId: string;
  customer?: Customer | null;
  warehouseId: string;
  warehouse?: Warehouse | null;
  orderDate: string;
  /** موعد التسليم الموعود */
  expectedDate?: string | null;
  /** رقم طلب العميل (PO العميل) */
  customerReference?: string | null;
  pricesIncludeTax: boolean;
  /** قائمة الأسعار التي مُلئت منها الأسعار (null = سعر الصنف) */
  priceListId?: string | null;
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  total: number;
  note?: string | null;
  quoteId?: string | null;
  confirmedAt?: string | null;
  completedAt?: string | null;
  cancelReason?: SalesOrderCancelReason | null;
  cancelNote?: string | null;
  cancelledAt?: string | null;
  closeReason?: SalesOrderCloseReason | null;
  closeNote?: string | null;
  /** نسبة ما سُلّم (0–100) */
  fulfilledPercent?: number;
  /** تجاوز موعد التسليم وما زال مفتوحاً */
  overdue?: boolean;
  lines?: SalesOrderLine[];
  invoices?: SalesOrderInvoiceRef[];
  updatedAt?: string;
}

export interface SalesOrderPayload {
  customerId: string;
  warehouseId: string;
  orderDate: string;
  expectedDate?: string | null;
  customerReference?: string | null;
  pricesIncludeTax?: boolean;
  /** قائمة الأسعار التي مُلئت منها الأسعار (null = سعر الصنف) */
  priceListId?: string | null;
  note?: string | null;
  lines: SalesLinePayload[];
}

export interface SalesOrderFilters {
  search?: string;
  status?: SalesOrderFilter | "";
  customerId?: string;
  page?: number;
  limit?: number;
}

export interface InvoiceSalesOrderPayload {
  invoiceDate?: string;
  /** فارغ = كل المتبقي */
  lines?: { orderLineId: string; quantity: number }[];
}

export interface SalesInvoicePayload {
  uuid?: string;
  customerId?: string | null;
  warehouseId: string;
  invoiceDate: string;
  dueDate?: string | null;
  pricesIncludeTax?: boolean;
  /** قائمة الأسعار التي مُلئت منها الأسعار (null = سعر الصنف) */
  priceListId?: string | null;
  note?: string | null;
  lines: SalesLinePayload[];
}

export interface Tender {
  method: SalesPaymentMethod;
  amount: number;
  reference?: string;
}

export interface SalesInvoiceFilters {
  search?: string;
  status?: SalesInvoiceStatus | "";
  customerId?: string;
  payment?: "due" | "overdue" | "";
  page?: number;
  limit?: number;
}

// ─── المرتجعات ───────────────────────────────────────────────────────────────
export type SalesReturnStatus = "draft" | "issued" | "cancelled";

export interface SalesReturnLine {
  id: string;
  invoiceLineId: string;
  productId: string;
  productName: string;
  unitName: string;
  quantity: number;
  baseQuantity: number;
  /** سليمة عادت للرصيد، أو تالفة شُطبت */
  condition?: ReturnCondition;
  subtotal: number;
  taxAmount: number;
  total: number;
  serials?: string[] | null;
}

export interface SalesReturn {
  id: string;
  number: string | null;
  invoiceId: string;
  invoice?: Pick<SalesInvoice, "id" | "number"> | null;
  customerId?: string | null;
  customer?: Customer | null;
  warehouse?: Warehouse | null;
  returnDate: string;
  status: SalesReturnStatus;
  subtotal: number;
  taxTotal: number;
  total: number;
  refundedAmount: number;
  reason?: string | null;
  reasonCode?: SalesReturnReason | null;
  qrCode?: string | null;
  zatcaStatus?: ZatcaStatus | null;
  lines?: SalesReturnLine[];
  linesCount?: number;
}

export interface SalesReturnPayload {
  invoiceId: string;
  returnDate: string;
  reasonCode?: SalesReturnReason;
  reason?: string;
  lines: {
    invoiceLineId: string;
    quantity: number;
    condition?: ReturnCondition;
    /** الأرقام التسلسلية العائدة (اختيارية) */
    serials?: string[];
  }[];
}

// ─── المقبوضات ───────────────────────────────────────────────────────────────
export type PaymentDirection = "in" | "out";
export type CustomerPaymentStatus = "posted" | "cancelled";

export interface CustomerPayment extends PaymentHistoryFields {
  id: string;
  number: string;
  customerId?: string | null;
  customer?: Customer | null;
  invoiceId?: string | null;
  invoice?: Pick<SalesInvoice, "id" | "number"> | null;
  direction: PaymentDirection;
  paymentDate: string;
  amount: number;
  method: SalesPaymentMethod;
  reference?: string | null;
  note?: string | null;
  status: CustomerPaymentStatus;
}

export interface CustomerPaymentPayload {
  customerId?: string;
  invoiceId?: string;
  paymentDate: string;
  amount: number;
  method?: SalesPaymentMethod;
  reference?: string;
  note?: string;
  /** توزيع يدوي على فواتير العميل (دفعة على الحساب فقط) — الباقي يوزّعه النظام */
  allocations?: PaymentAllocationInput[];
  /** وردية مفتوحة يدخل المبلغ درجها (نقدي/شبكة فقط) */
  shiftId?: string;
}

/** تصحيح سند: يُلغى بالسبب ويحل محله سند جديد بالقيم المعدّلة */
export interface CorrectCustomerPaymentPayload {
  reason: PaymentCancelReason;
  reasonNote?: string;
  /** المبلغ الصحيح (ما قُبض/دُفع فعلاً) */
  amount: number;
  paymentDate?: string;
  method?: SalesPaymentMethod;
  reference?: string;
  note?: string;
  /** عميل آخر (السند سُجّل على غير صاحبه) */
  customerId?: string;
  allocations?: PaymentAllocationInput[];
}
