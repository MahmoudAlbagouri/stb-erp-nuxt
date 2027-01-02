// utils/settlement-status.ts — حالة صرف تسوية الإجازة: نفسها للموظف في ملفه
// الشخصي، وللمدير في ملف الموظف وصفحة التسويات
import type { Settlement } from "../types";
import { isPaidOut, paidOutText } from "./requests";
import { formatDate } from "./format";
import { monthYearLabel } from "./day-keys";

export type PendingSettlementStatus =
  | "awaiting_payroll"
  | "payroll_review"
  | "scheduled";
export type SettlementPayoutStatus = "paid" | PendingSettlementStatus;

export const SETTLEMENT_STATUS: Record<
  SettlementPayoutStatus,
  { label: string; badge: string }
> = {
  paid: { label: "مصروفة", badge: "badge--active" },
  awaiting_payroll: {
    label: "معتمدة، بانتظار الصرف",
    badge: "badge--pending",
  },
  payroll_review: { label: "قيد المراجعة مع المسير", badge: "badge--trial" },
  scheduled: { label: "معتمدة، لها موعد صرف", badge: "badge--pending" },
};

/** حالة التسوية؛ سيرفر أقدم لا يرسلها فتُستنتج بلا «قيد المراجعة» */
export const settlementStatusOf = (row: Settlement): SettlementPayoutStatus =>
  row.payoutStatus ??
  (isPaidOut(row)
    ? "paid"
    : row.payoutMethod === "direct"
      ? "scheduled"
      : "awaiting_payroll");

/** متى وكيف صُرفت، أو متى تُصرف */
export const settlementWhen = (row: Settlement): string => {
  const status = settlementStatusOf(row);
  if (status === "paid") return paidOutText(row);
  if (status === "scheduled") {
    return settlementDueText({
      payoutDate: row.payoutDate ?? row.settlementDate,
    });
  }
  return settlementDueText({ payroll: row.duePayroll }) || "مع المسير القادم";
};

/** متى تُصرف: مع مسير شهر، أو في موعدها */
export const settlementDueText = (row: {
  payroll?: { month: number; year: number } | null;
  payoutDate?: string | null;
}): string => {
  if (row.payroll) {
    return `مع مسير ${monthYearLabel(row.payroll.month, row.payroll.year)}`;
  }
  return row.payoutDate ? `تُصرف ${formatDate(row.payoutDate)}` : "";
};
