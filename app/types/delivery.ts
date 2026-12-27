// types/delivery.ts — التوصيل والشحن (طيارين وشركات شحن)
import type { PublicSalesPaymentMethod, SalesInvoiceStatus } from "./sales";
import type {
  DeliveryCancelReason,
  DeliveryFailReason,
  ReturnCondition,
  SettlementCancelReason,
  ShortageAction,
} from "@/utils/commerce-reasons";

export type DeliveryAgentType = "driver" | "carrier";

export interface DeliveryAgent {
  id: string;
  type: DeliveryAgentType;
  name: string;
  phone: string | null;
  /** أجرة الطيار / رسوم الشركة لكل أوردر */
  defaultFee: number;
  /** رسوم التحصيل % من المبلغ المحصّل */
  codFeePercent: number;
  isActive: boolean;
  note: string | null;
  /** متى صدر رابط شاشة الطيار (null = لا رابط) */
  accessIssuedAt: string | null;
  /** آخر مرة فتح الطيار شاشته */
  lastSeenAt: string | null;
  /** مال المحل معها الآن (مسلَّم بالتحصيل ولم يُسوَّ) */
  heldAmount: number;
  /** أوردرات معها في الطريق */
  outCount: number;
  /** أوردرات انتهت ولم تُسوَّ */
  unsettledCount: number;
  /** أوردرات لم تُسلَّم وبضاعتها ما زالت معها */
  pendingReturnCount?: number;
  /** قيمة تلك البضاعة */
  pendingReturnValue?: number;
  /** عجز مرحّل عليها من آخر تسوية (يُضاف لمتوقع التسوية القادمة) */
  carriedDue?: number;
  createdAt: string;
}

export interface DeliveryAgentPayload {
  type: DeliveryAgentType;
  name: string;
  phone?: string | null;
  defaultFee?: number;
  codFeePercent?: number;
  isActive?: boolean;
  note?: string | null;
}

export interface DeliveryZone {
  id: string;
  name: string;
  /** رسوم التوصيل على العميل */
  fee: number;
  estimatedMinutes: number | null;
  isActive: boolean;
}

export interface DeliveryZonePayload {
  name: string;
  fee: number;
  estimatedMinutes?: number | null;
  isActive?: boolean;
}

export type DeliveryOrderStatus =
  | "new"
  | "assigned"
  | "out_for_delivery"
  | "delivered"
  | "failed"
  | "cancelled";

export type DeliveryPaymentMode = "cod" | "prepaid";

/** كيف ثبت التسليم */
export type DeliveryProof =
  | "code"
  | "code_mismatch"
  | "no_code"
  | "office"
  | "statement";

export interface DeliveryOrder {
  id: string;
  number: string;
  invoiceId: string;
  warehouseId: string;
  customerId: string | null;
  recipientName: string;
  phone: string;
  address: string;
  /** موقع المستلم على الخريطة (اختياري) */
  latitude?: number | null;
  longitude?: number | null;
  zoneId: string | null;
  zone: DeliveryZone | null;
  agentId: string | null;
  agent: DeliveryAgent | null;
  status: DeliveryOrderStatus;
  paymentMode: DeliveryPaymentMode;
  prepaidMethod: PublicSalesPaymentMethod | null;
  /** ما تحصّله الجهة من العميل عند التسليم */
  codAmount: number;
  deliveryFee: number;
  /** تكلفة التوصيل علينا */
  agentFee: number;
  trackingNumber: string | null;
  /** مفتاح رابط تتبع العميل (للوحة فقط؛ null لأوردر قديم حتى يُطلب) */
  trackingToken?: string | null;
  /** كود التسليم (4 أرقام) يعطيه العميل للطيار — للوحة فقط */
  deliveryCode?: string | null;
  /** كيف ثبت التسليم */
  proof?: DeliveryProof | null;
  /** الموعد المتفق عليه مع العميل */
  promisedAt?: string | null;
  /** وقت المنطقة منسوخاً عند الإنشاء (دقائق) */
  expectedMinutes?: number | null;
  note: string | null;
  failReason: string | null;
  failReasonCode?: DeliveryFailReason | null;
  /** مرتجع البيع: لأوردر لم يُسلَّم يُنشأ عند استلام بضاعته في المخزن */
  returnId: string | null;
  returnReceivedAt?: string | null;
  cancelReason?: DeliveryCancelReason | null;
  cancelNote?: string | null;
  assignedAt: string | null;
  dispatchedAt: string | null;
  deliveredAt: string | null;
  failedAt: string | null;
  cancelledAt: string | null;
  settlementId: string | null;
  /** من لوحة التوصيل، أو من الكاشير (فاتورته صدرت عند البيع) */
  source: "dashboard" | "pos";
  createdAt: string;
  invoice: {
    id: string;
    number: string | null;
    status: SalesInvoiceStatus;
    total: number;
    paidAmount: number;
    returnedAmount: number;
    lines?: {
      id: string;
      productName: string;
      unitName: string;
      quantity: number;
      total: number;
      isStocked: boolean;
    }[];
  };
}

export interface DeliveryOrderPayload {
  warehouseId: string;
  customerId?: string | null;
  recipientName: string;
  phone: string;
  address: string;
  latitude?: number | null;
  longitude?: number | null;
  zoneId?: string | null;
  deliveryFee?: number;
  paymentMode: DeliveryPaymentMode;
  prepaidMethod?: PublicSalesPaymentMethod;
  agentId?: string | null;
  agentFee?: number;
  trackingNumber?: string | null;
  /** موعد التسليم المتفق عليه (ISO) */
  promisedAt?: string | null;
  note?: string | null;
  lines: {
    productId: string;
    unitId?: string;
    quantity: number;
    unitPrice: number;
    discount?: number;
  }[];
}

export interface DeliveryOrderFilters {
  status?: string;
  agentId?: string;
  unsettled?: "true" | "false";
  /** الراجعة التي لم تُستلم بضاعتها بعد */
  pendingReturn?: "true" | "false";
  search?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export interface DeliverySummary {
  counts: Record<DeliveryOrderStatus, number>;
  lateCount: number;
  heldTotal: number;
  outCodTotal: number;
  /** أوردرات لم تُسلَّم وبضاعتها ما زالت مع الجهات */
  pendingReturnCount?: number;
  pendingReturnValue?: number;
}

export interface DeliverySettlement {
  id: string;
  number: string;
  agentId: string;
  agent?: DeliveryAgent;
  settledAt: string;
  ordersCount: number;
  collectedTotal: number;
  feesTotal: number;
  /** عجز مرحّل من التسوية السابقة */
  previousDue?: number;
  expectedAmount: number;
  receivedAmount: number;
  difference: number;
  /** عجز رُحّل منها للتسوية القادمة */
  carriedDue?: number;
  status?: "posted" | "cancelled";
  cancelledAt?: string | null;
  cancelReason?: SettlementCancelReason | null;
  cancelNote?: string | null;
  method: PublicSalesPaymentMethod;
  note: string | null;
  orders?: DeliveryOrder[];
}

export interface DeliverySettlementPayload {
  agentId: string;
  orderIds: string[];
  feesTotal?: number;
  receivedAmount: number;
  method: PublicSalesPaymentMethod;
  /** العجز: يُرحَّل على الجهة أو يُشطب */
  shortageAction?: ShortageAction;
  note?: string | null;
}

export interface DeliveryFailPayload {
  reasonCode?: DeliveryFailReason;
  reason?: string;
}

export interface DeliveryCancelPayload {
  reason?: DeliveryCancelReason;
  note?: string;
}

export interface DeliveryReturnPayload {
  condition?: ReturnCondition;
}

export interface DeliverySettlementCancelPayload {
  reason: SettlementCancelReason;
  note?: string;
}

// ─── رسائل العميل والإعدادات ───
export interface DeliveryNotification {
  id: string;
  orderId: string | null;
  event: "dispatched" | "delivered" | "failed" | "test";
  phone: string;
  status: "sent" | "failed";
  error: string | null;
  createdAt: string;
}

export interface WhatsAppTemplates {
  dispatched?: string | null;
  delivered?: string | null;
  failed?: string | null;
}

export interface DeliverySettings {
  requireDeliveryCode: boolean;
  whatsappEnabled: boolean;
  whatsappPhoneNumberId: string | null;
  /** مفتاح الوصول محفوظ (لا يعود نفسه أبداً) */
  whatsappTokenSet: boolean;
  whatsappLanguage: string;
  whatsappTemplates: WhatsAppTemplates;
  /** الربط جاهز للإرسال */
  whatsappReady: boolean;
}

export interface DeliverySettingsPayload {
  requireDeliveryCode?: boolean;
  whatsappEnabled?: boolean;
  whatsappPhoneNumberId?: string | null;
  /** يُرسل فقط عند تغييره؛ null يمسحه */
  whatsappToken?: string | null;
  whatsappLanguage?: string;
  whatsappTemplates?: WhatsAppTemplates;
}

// ─── تتبع العميل (صفحة عامة) ───
export interface PublicTracking {
  company: { name: string; phone: string | null; logoUrl: string | null };
  country: string;
  currency: string;
  timezone: string;
  number: string;
  status: DeliveryOrderStatus;
  recipientName: string;
  zone: string | null;
  agent: { type: DeliveryAgentType; name: string } | null;
  trackingNumber: string | null;
  createdAt: string;
  assignedAt: string | null;
  dispatchedAt: string | null;
  deliveredAt: string | null;
  failedAt: string | null;
  cancelledAt: string | null;
  promisedAt: string | null;
  expectedBy: string | null;
  amountDue: number;
  deliveryCode: string | null;
  failReason: string | null;
}

// ─── كشف شركة الشحن ───
export interface StatementColumns {
  reference: number | null;
  status: number | null;
  collected: number | null;
  fee: number | null;
}

export interface StatementPreview {
  headers: string[];
  rows: (string | number | null)[][];
  suggested: StatementColumns;
}

export interface StatementRowInput {
  reference: string;
  status?: string;
  collected?: number | null;
  fee?: number | null;
}

export interface StatementRowResult {
  row: number;
  reference: string;
  orderId: string | null;
  orderNumber: string | null;
  statementStatus: "delivered" | "returned" | null;
  collected: number | null;
  fee: number | null;
  /** deliver / fail / fee */
  actions: string[];
  issue: string | null;
  orderStatus?: DeliveryOrderStatus | null;
  codAmount?: number | null;
  agentFee?: number | null;
  settled?: boolean;
}

export interface StatementSummary {
  rows: number;
  matched: number;
  unmatched: number;
  collectedTotal: number;
  expectedCollected: number;
  feesTotal: number;
  toDeliver: number;
  toFail: number;
  feeChanges: number;
  issues: number;
}

export interface StatementReconciliation {
  agent: { id: string; name: string; type: DeliveryAgentType };
  rows: StatementRowResult[];
  summary: StatementSummary;
}

export interface StatementImport {
  id: string;
  agentId: string;
  agent?: Pick<DeliveryAgent, "id" | "name" | "type">;
  fileName: string | null;
  rowsCount: number;
  matchedCount: number;
  unmatchedCount: number;
  appliedCount: number;
  collectedTotal: number;
  expectedCollected: number;
  feesTotal: number;
  rows?: StatementRowResult[];
  createdAt: string;
}

export interface StatementApplyResult extends StatementReconciliation {
  import: StatementImport;
  settleableOrderIds: string[];
  pendingReturnOrderIds: string[];
}
