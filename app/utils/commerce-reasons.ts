// utils/commerce-reasons.ts — أسباب ثابتة للنقص والرفض والإلغاء في التجارة.
//
// مرآة src/common/constants/commerce-reasons.ts في الباك إند (نفس القيم بنفس
// الترتيب). السبب يُحفظ لتحليله لاحقاً (جودة المورد، أسباب المرتجع، فشل
// التوصيل، خسارة العروض) — النص الحر بجانبه للتفاصيل فقط.

export interface ReasonOption<T extends string> {
  value: T;
  label: string;
}

const options = <T extends string>(labels: Record<T, string>) =>
  (Object.keys(labels) as T[]).map((value) => ({
    value,
    label: labels[value],
  })) as ReasonOption<T>[];

/** لماذا أرجع العميل البضاعة (مرتجع بيع) */
export type SalesReturnReason =
  | "defective"
  | "wrong_item"
  | "changed_mind"
  | "damaged_in_delivery"
  | "expired"
  | "price_issue"
  | "delivery_failed"
  | "order_cancelled"
  | "other";
export const SALES_RETURN_REASON_LABELS: Record<SalesReturnReason, string> = {
  defective: "عيب أو عطل",
  wrong_item: "صنف خطأ",
  changed_mind: "غيّر رأيه",
  damaged_in_delivery: "تلف في التوصيل",
  expired: "منتهي الصلاحية",
  price_issue: "خلاف على السعر",
  delivery_failed: "لم يُسلَّم (توصيل)",
  order_cancelled: "أُلغي الطلب",
  other: "سبب آخر",
};
/** ما يختاره المستخدم يدوياً: سببا التوصيل يضعهما النظام وحده */
export const SALES_RETURN_REASONS = options(SALES_RETURN_REASON_LABELS).filter(
  (r) => r.value !== "delivery_failed" && r.value !== "order_cancelled",
);

/** لماذا أرجعنا البضاعة للمورد (مرتجع شراء) */
export type PurchaseReturnReason =
  | "defective"
  | "wrong_item"
  | "expired"
  | "excess_quantity"
  | "price_difference"
  | "late_delivery"
  | "damaged_in_transit"
  | "other";
export const PURCHASE_RETURN_REASON_LABELS: Record<
  PurchaseReturnReason,
  string
> = {
  defective: "عيب أو عطل",
  wrong_item: "صنف غير المطلوب",
  expired: "منتهي أو قريب الانتهاء",
  excess_quantity: "كمية زائدة عن الطلب",
  price_difference: "فرق سعر",
  late_delivery: "تأخر التوريد",
  damaged_in_transit: "تلف في النقل",
  other: "سبب آخر",
};
export const PURCHASE_RETURN_REASONS = options(PURCHASE_RETURN_REASON_LABELS);

/** لماذا لم يُسلَّم أوردر التوصيل */
export type DeliveryFailReason =
  | "customer_refused"
  | "no_answer"
  | "wrong_address"
  | "customer_unavailable"
  | "customer_postponed"
  | "damaged"
  | "payment_issue"
  | "other";
export const DELIVERY_FAIL_REASON_LABELS: Record<DeliveryFailReason, string> = {
  customer_refused: "العميل رفض الاستلام",
  no_answer: "لا يرد",
  wrong_address: "عنوان خطأ",
  customer_unavailable: "العميل غير موجود",
  customer_postponed: "طلب التأجيل",
  damaged: "البضاعة تلفت",
  payment_issue: "مشكلة في الدفع",
  other: "سبب آخر",
};
export const DELIVERY_FAIL_REASONS = options(DELIVERY_FAIL_REASON_LABELS);

/** لماذا أُلغي أوردر التوصيل قبل خروجه */
export type DeliveryCancelReason =
  | "customer_cancelled"
  | "out_of_stock"
  | "out_of_zone"
  | "duplicate"
  | "entry_error"
  | "other";
export const DELIVERY_CANCEL_REASON_LABELS: Record<
  DeliveryCancelReason,
  string
> = {
  customer_cancelled: "العميل ألغى",
  out_of_stock: "الصنف غير متوفر",
  out_of_zone: "خارج نطاق التوصيل",
  duplicate: "مسجّل مرتين",
  entry_error: "خطأ إدخال",
  other: "سبب آخر",
};
export const DELIVERY_CANCEL_REASONS = options(DELIVERY_CANCEL_REASON_LABELS);

/** لماذا خسرنا عرض السعر */
export type QuoteLostReason =
  | "price"
  | "competitor"
  | "no_response"
  | "out_of_stock"
  | "delivery_time"
  | "duplicate"
  | "other";
export const QUOTE_LOST_REASON_LABELS: Record<QuoteLostReason, string> = {
  price: "السعر مرتفع",
  competitor: "اشترى من منافس",
  no_response: "لم يرد العميل",
  out_of_stock: "الصنف غير متوفر",
  delivery_time: "مدة التوريد",
  duplicate: "عرض مكرر",
  other: "سبب آخر",
};
export const QUOTE_LOST_REASONS = options(QUOTE_LOST_REASON_LABELS);

/** لماذا وصل التحويل ناقصاً */
export type TransferShortageReason =
  | "damaged_in_transit"
  | "lost"
  | "sent_short"
  | "theft"
  | "other";
export const TRANSFER_SHORTAGE_REASON_LABELS: Record<
  TransferShortageReason,
  string
> = {
  damaged_in_transit: "تلف في النقل",
  lost: "فُقد في الطريق",
  sent_short: "أُرسل ناقصاً (خطأ عدّ عند المرسِل)",
  theft: "سرقة",
  other: "سبب آخر",
};
export const TRANSFER_SHORTAGE_REASONS = options(
  TRANSFER_SHORTAGE_REASON_LABELS,
);

/** لماذا أُلغيت تسوية جهة التوصيل */
export type SettlementCancelReason =
  | "amount_error"
  | "wrong_orders"
  | "wrong_agent"
  | "duplicate"
  | "other";
export const SETTLEMENT_CANCEL_REASON_LABELS: Record<
  SettlementCancelReason,
  string
> = {
  amount_error: "خطأ في المبلغ",
  wrong_orders: "أوردرات خطأ",
  wrong_agent: "على غير الجهة",
  duplicate: "مسجّلة مرتين",
  other: "سبب آخر",
};
export const SETTLEMENT_CANCEL_REASONS = options(
  SETTLEMENT_CANCEL_REASON_LABELS,
);

/** حالة البضاعة المرتجعة: السليمة تعود للبيع، والتالفة تُشطب */
/** لماذا أُلغي أمر البيع كله قبل أي فاتورة عليه */
export type SalesOrderCancelReason =
  | "customer_cancelled"
  | "out_of_stock"
  | "price"
  | "credit_hold"
  | "delivery_time"
  | "duplicate"
  | "entry_error"
  | "other";
export const SALES_ORDER_CANCEL_REASON_LABELS: Record<
  SalesOrderCancelReason,
  string
> = {
  customer_cancelled: "العميل ألغى",
  out_of_stock: "الصنف غير متوفر",
  price: "خلاف على السعر",
  credit_hold: "تجاوز حد الائتمان",
  delivery_time: "مدة التسليم",
  duplicate: "أمر مكرر",
  entry_error: "خطأ إدخال",
  other: "سبب آخر",
};
export const SALES_ORDER_CANCEL_REASONS = options(
  SALES_ORDER_CANCEL_REASON_LABELS,
);

/** لماذا أُغلق أمر البيع قبل تسليم كل كمياته (الباقي طلب لم يُلبَّ) */
export type SalesOrderCloseReason =
  | "out_of_stock"
  | "customer_declined"
  | "price_changed"
  | "discontinued"
  | "other";
export const SALES_ORDER_CLOSE_REASON_LABELS: Record<
  SalesOrderCloseReason,
  string
> = {
  out_of_stock: "نفد الصنف",
  customer_declined: "العميل اكتفى بما استلم",
  price_changed: "تغيّر السعر",
  discontinued: "الصنف أُوقف",
  other: "سبب آخر",
};
export const SALES_ORDER_CLOSE_REASONS = options(
  SALES_ORDER_CLOSE_REASON_LABELS,
);

/** لماذا أُلغي أمر الشراء قبل أي استلام عليه */
export type PurchaseOrderCancelReason =
  | "supplier_unavailable"
  | "price"
  | "better_offer"
  | "not_needed"
  | "duplicate"
  | "entry_error"
  | "other";
export const PURCHASE_ORDER_CANCEL_REASON_LABELS: Record<
  PurchaseOrderCancelReason,
  string
> = {
  supplier_unavailable: "المورد لا يملك البضاعة",
  price: "السعر",
  better_offer: "عرض أفضل من مورد آخر",
  not_needed: "لم نعد نحتاجه",
  duplicate: "أمر مكرر",
  entry_error: "خطأ إدخال",
  other: "سبب آخر",
};
export const PURCHASE_ORDER_CANCEL_REASONS = options(
  PURCHASE_ORDER_CANCEL_REASON_LABELS,
);

/** لماذا أُغلق أمر الشراء قبل استلام كل كمياته (نسبة تلبية المورد) */
export type PurchaseOrderCloseReason =
  | "supplier_short"
  | "late_delivery"
  | "quality"
  | "not_needed"
  | "other";
export const PURCHASE_ORDER_CLOSE_REASON_LABELS: Record<
  PurchaseOrderCloseReason,
  string
> = {
  supplier_short: "المورد لا يملك الباقي",
  late_delivery: "تأخر المورد",
  quality: "رفضنا الباقي للجودة",
  not_needed: "لم نعد نحتاج الباقي",
  other: "سبب آخر",
};
export const PURCHASE_ORDER_CLOSE_REASONS = options(
  PURCHASE_ORDER_CLOSE_REASON_LABELS,
);

export type ReturnCondition = "sellable" | "damaged";
export const RETURN_CONDITION_LABELS: Record<ReturnCondition, string> = {
  sellable: "سليمة (تعود للرصيد)",
  damaged: "تالفة (تُشطب)",
};
export const RETURN_CONDITIONS = options(RETURN_CONDITION_LABELS);

/** العجز في تسوية جهة التوصيل */
export type ShortageAction = "carry" | "write_off";

// ─── التكاليف الإضافية للمشتريات ──────────────────────────────────────────────

/** نوع التكلفة الإضافية على بضاعة مشتراة (شحن، جمارك…) */
export type LandedChargeType =
  | "freight"
  | "customs"
  | "clearance"
  | "insurance"
  | "port_fees"
  | "inland_transport"
  | "other";
export const LANDED_CHARGE_TYPE_LABELS: Record<LandedChargeType, string> = {
  freight: "شحن دولي",
  customs: "رسوم جمركية",
  clearance: "تخليص جمركي",
  insurance: "تأمين الشحنة",
  port_fees: "رسوم موانئ وأرضيات",
  inland_transport: "نقل داخلي",
  other: "تكلفة أخرى",
};
export const LANDED_CHARGE_TYPES = options(LANDED_CHARGE_TYPE_LABELS);

/** لماذا أُلغيت تكاليف إضافية */
export type LandedCostCancelReason =
  | "amount_error"
  | "wrong_invoices"
  | "charge_refunded"
  | "duplicate"
  | "entry_error"
  | "other";
export const LANDED_COST_CANCEL_REASON_LABELS: Record<
  LandedCostCancelReason,
  string
> = {
  amount_error: "مبلغ خاطئ",
  wrong_invoices: "وُزّعت على فواتير خاطئة",
  charge_refunded: "استُرد المبلغ",
  duplicate: "مسجّلة مرتين",
  entry_error: "خطأ إدخال",
  other: "سبب آخر",
};
export const LANDED_COST_CANCEL_REASONS = options(
  LANDED_COST_CANCEL_REASON_LABELS,
);
