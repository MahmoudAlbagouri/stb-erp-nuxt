// utils/hr-money.ts — كلمة واحدة لنفس الحالة في المكافآت والخصومات والسلف
// والقروض، مهما اختلف اسمها في الجدول (مرآة السيرفر:
// src/common/utils/request-state.util.ts)، وأدوات قوائمها المشتركة
import { monthOfDay, monthYearLabel } from "./day-keys";
import { roundMoney } from "./format";

export type RequestState =
  | "pending"
  | "approved"
  | "completed"
  | "rejected"
  | "cancelled";

export const REQUEST_STATE: Record<
  RequestState,
  { label: string; badge: string }
> = {
  pending: { label: "بانتظار الاعتماد", badge: "badge--pending" },
  approved: { label: "معتمد", badge: "badge--active" },
  completed: { label: "مكتمل", badge: "badge--system" },
  rejected: { label: "مرفوض", badge: "badge--terminated" },
  cancelled: { label: "ملغي", badge: "badge--inactive" },
};

export const requestStateOf = (row: {
  status?: string;
  cancelledAt?: string | null;
  /** صُرف المبلغ كله (مكافأة) */
  paid?: boolean;
}): RequestState => {
  switch (row.status) {
    case "approved":
    case "active":
      return row.paid ? "completed" : "approved";
    case "completed":
    case "paid":
      return "completed";
    case "rejected":
    case "cancelled":
      return row.cancelledAt ? "cancelled" : "rejected";
    default:
      return "pending";
  }
};

/** اعتُمد، سواء اكتمل أو ما زال جارياً: هو ما تجمعه إجماليات القوائم */
export const isGranted = (state: RequestState): boolean =>
  state === "approved" || state === "completed";

/** «2026-12» من تاريخ */
export const monthKey = (date?: string | null): string =>
  (date ?? "").slice(0, 7);

/** شهور القائمة للفلتر، الأحدث أولاً */
export const monthOptions = (
  dates: (string | null | undefined)[],
): { value: string; label: string }[] =>
  [...new Set(dates.map(monthKey).filter((key) => key.length === 7))]
    .sort()
    .reverse()
    .map((value) => ({
      value,
      label: monthYearLabel(Number(value.slice(5)), Number(value.slice(0, 4))),
    }));

export const sumMoney = <T>(
  rows: readonly T[],
  amountOf: (row: T) => number | string | null | undefined,
): number =>
  roundMoney(rows.reduce((sum, row) => sum + Number(amountOf(row) ?? 0), 0));

export const shortText = (text?: string | null, limit = 40): string =>
  !text ? "—" : text.length > limit ? `${text.slice(0, limit)}...` : text;

// ─── أنواع المكافآت والخصومات (مرآة السيرفر: common/constants/pay-types.ts) ───
export const BONUS_TYPE_LABEL: Record<string, string> = {
  performance: "أداء",
  sales: "مبيعات",
  holiday: "عيد ومناسبات",
  annual: "سنوية",
  attendance: "انتظام وحضور",
  other: "أخرى",
};
export const DEDUCTION_TYPE_LABEL: Record<string, string> = {
  penalty: "جزاء",
  damage: "تلفيات",
  custody: "عجز عهدة",
  overpayment: "استرداد مبلغ زائد",
  services: "سكن أو خدمات",
  other: "أخرى",
};
/** ما سُجّل قبل الأنواع: مفتاحه في الفلتر */
export const UNCLASSIFIED = "none";
export const typeText = (
  labels: Record<string, string>,
  type?: string | null,
): string => labels[type ?? ""] ?? "غير مصنّف";
/** يدخل في حد الجزاءات: الجزاء، وما لم يُصنَّف */
export const isPenalty = (type?: string | null): boolean =>
  !type || type === "penalty";

export interface TypeTotal {
  key: string;
  label: string;
  amount: number;
  count: number;
}
/** إجمالي كل نوع، الأكبر أولاً */
export const totalsByType = <T extends { type?: string | null }>(
  rows: readonly T[],
  labels: Record<string, string>,
  amountOf: (row: T) => number | string,
): TypeTotal[] => {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const key = row.type || UNCLASSIFIED;
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  return [...groups]
    .map(([key, items]) => ({
      key,
      label: typeText(labels, key),
      amount: sumMoney(items, amountOf),
      count: items.length,
    }))
    .sort((a, b) => b.amount - a.amount);
};

/** تسجيل جماعي فيه أكثر من طلب معلّق */
export interface PendingBatch {
  id: string;
  label: string;
  amount: number;
  count: number;
}
export const pendingBatches = <
  T extends { batchId?: string | null; status?: string },
>(
  rows: readonly T[],
  labelOf: (row: T) => string,
  amountOf: (row: T) => number | string,
): PendingBatch[] => {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    if (!row.batchId || row.status !== "pending") continue;
    groups.set(row.batchId, [...(groups.get(row.batchId) ?? []), row]);
  }
  return [...groups]
    .filter(([, items]) => items.length > 1)
    .map(([id, items]) => ({
      id,
      label: labelOf(items[0]!),
      amount: sumMoney(items, amountOf),
      count: items.length,
    }));
};

// ─── تأجيل الأقساط (مرآة السيرفر: installment-deferral.entity.ts) ───
export const DEFERRAL_REASON_LABEL: Record<string, string> = {
  hardship: "ظرف مالي",
  medical: "ظرف صحي",
  unpaid_leave: "إجازة بلا راتب",
  low_salary: "صافي الشهر منخفض",
  employee_request: "طلب الموظف",
  other: "سبب آخر",
};
/** «قسط يناير 2027 مؤجَّل»: من الشهر الحالي وما بعده */
export const deferralText = (
  row: { deferrals?: { month: string }[] },
  currentMonth: string,
): string => {
  const months = (row.deferrals ?? [])
    .map((d) => d.month)
    .filter((month) => month >= currentMonth)
    .sort();
  if (!months.length) return "";
  return `مؤجَّل قسط ${months.map((m) => monthOfDay(m)).join("، ")}`;
};
