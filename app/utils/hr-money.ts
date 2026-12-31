// utils/hr-money.ts — كلمة واحدة لنفس الحالة في المكافآت والخصومات والسلف
// والقروض، مهما اختلف اسمها في الجدول (مرآة السيرفر:
// src/common/utils/request-state.util.ts)، وأدوات قوائمها المشتركة
import { monthYearLabel } from "./day-keys";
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
