// ─── تسوية المدفوعات (مشترك بين المبيعات والمشتريات) ───────────────────────

/** سبب إلغاء/تصحيح سند قبض أو سداد — قائمة ثابتة يحفظها السيرفر للتحليل */
export type PaymentCancelReason =
  | "amount_error"
  | "wrong_party"
  | "wrong_method"
  | "wrong_date"
  | "duplicate"
  | "bounced_cheque"
  | "other";

/** جزء من دفعة على الحساب وُزّع على فاتورة (أو على الرصيد الافتتاحي) */
export interface PaymentAllocationView {
  /** null = غطّى الرصيد الافتتاحي */
  invoiceId: string | null;
  invoice?: { id: string; number: string | null } | null;
  amount: number;
  /** اختاره المستخدم بنفسه؛ وإلا وزّعه النظام على الأقدم استحقاقاً */
  manual: boolean;
}

/** توزيع يدوي يرسله المستخدم مع الدفعة */
export interface PaymentAllocationInput {
  invoiceId: string;
  amount: number;
}

/** فاتورة مفتوحة يمكن توزيع جزء من الدفعة عليها (في نافذة القبض/السداد) */
export interface OpenInvoiceOption {
  id: string;
  number: string | null;
  invoiceDate: string;
  dueDate?: string | null;
  remaining: number;
}

/** سند دفع غطّى (كله أو جزءاً منه) فاتورة */
export interface InvoiceSettlement {
  paymentId: string;
  number: string;
  paymentDate: string;
  method: string;
  amount: number;
  /** direct = سند على الفاتورة نفسها، allocated = من دفعة على الحساب */
  kind: "direct" | "allocated";
}

/** وردية مفتوحة يمكن تسجيل القبض/السداد على درجها */
export interface OpenShiftOption {
  id: string;
  deviceName: string;
  deviceCode: string;
  cashierName: string | null;
  openedAt: string;
  branchId: string;
  branchName: string | null;
}

/** حقول الإلغاء والتصحيح المشتركة بين سند القبض وسند السداد */
export interface PaymentHistoryFields {
  branchId?: string | null;
  /** الوردية التي دخل/خرج المبلغ من درجها */
  shiftId?: string | null;
  cancelReason?: PaymentCancelReason | null;
  cancelNote?: string | null;
  cancelledAt?: string | null;
  /** هذا السند صُحّح به سند سابق */
  replacesPayment?: { id: string; number: string } | null;
  /** هذا السند أُلغي وحلّ محله سند آخر */
  replacedBy?: { id: string; number: string } | null;
  allocations?: PaymentAllocationView[];
  /** ما بقي من دفعة على الحساب بلا فاتورة يغطيها (رصيد للطرف) */
  unallocated?: number;
}

export interface CancelPaymentPayload {
  reason: PaymentCancelReason;
  note?: string;
}

/** السند كما تعرضه نافذة التصحيح (من سند قبض أو سند سداد) */
export interface CorrectablePayment {
  number: string;
  amount: number;
  paymentDate: string;
  method: string;
  reference?: string | null;
  note?: string | null;
  partyId?: string | null;
  partyName: string;
  invoiceNumber?: string | null;
  shiftId?: string | null;
}

/** ما ترسله نافذة التصحيح للصفحة (partyId يصبح customerId أو supplierId) */
export interface CorrectionInput {
  reason: PaymentCancelReason;
  reasonNote?: string;
  amount: number;
  paymentDate?: string;
  method?: string;
  reference?: string;
  note?: string;
  partyId?: string;
}
