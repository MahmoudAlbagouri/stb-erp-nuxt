// utils/settlements.ts — تسميات تسوية المدفوعات (مرآة common/constants/payment-cancel-reasons في الباك إند)
import type { OpenShiftOption, PaymentCancelReason } from "@/types/settlements";

export const PAYMENT_CANCEL_REASON_LABELS: Record<PaymentCancelReason, string> =
  {
    amount_error: "خطأ في المبلغ",
    wrong_party: "سُجّل على غير صاحبه",
    wrong_method: "خطأ في طريقة الدفع",
    wrong_date: "خطأ في التاريخ",
    duplicate: "مسجّل مرتين",
    bounced_cheque: "شيك مرتد",
    other: "سبب آخر",
  };

/** أسباب التصحيح (السند يُستبدل بغيره): «مسجّل مرتين» و«شيك مرتد» إلغاء فقط */
export const PAYMENT_CORRECT_REASONS: PaymentCancelReason[] = [
  "amount_error",
  "wrong_party",
  "wrong_method",
  "wrong_date",
  "other",
];

/** اسم الوردية في القوائم: الجهاز — الكاشير (الفرع) */
export const shiftLabel = (shift: OpenShiftOption): string => {
  const who = shift.cashierName ? ` — ${shift.cashierName}` : "";
  const where = shift.branchName ? ` (${shift.branchName})` : "";
  return `${shift.deviceName}${who}${where}`;
};
