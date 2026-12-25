// utils/leaves.ts — أسماء أصناف الإجازة، ونص مدة الطلب وشرائح أجر النوع
import type { LeaveHalf, LeaveKind, LeavePayTier, LeaveType } from "@/types";
import { minutesText } from "./attendance";

export const LEAVE_KIND_LABELS: Record<LeaveKind, string> = {
  annual: "سنوية",
  casual: "عارضة",
  unpaid: "بدون راتب",
  sick: "مرضية",
  maternity: "وضع",
  paternity: "مولود",
  marriage: "زواج",
  bereavement: "وفاة",
  hajj: "حج",
  study: "دراسية",
  other: "أخرى",
};

/** الأصناف التي تُخصم من رصيد السنوية */
export const ANNUAL_BALANCE_KINDS: readonly LeaveKind[] = ["annual", "casual"];

/** اسم نوع الطلب: اسم نوع الشركة، وإلا اسم صنفه (الطلبات القديمة) */
export const leaveTypeLabel = (req: {
  type?: LeaveType | string | null;
  typeName?: string | null;
  leaveType?: { name: string } | null;
}): string =>
  req.leaveType?.name ??
  req.typeName ??
  LEAVE_KIND_LABELS[req.type as LeaveKind] ??
  req.type ??
  "—";

/** 1 ← «يوم واحد»، 2 ← «يومان»، 5 ← «5 أيام»، 12 ← «12 يوماً»، 2.5 ← «2.5 يوم» */
export const daysText = (value: number | string | null | undefined): string => {
  const days = Number(Number(value ?? 0).toFixed(2));
  if (!Number.isInteger(days)) return `${days} يوم`;
  if (days === 1) return "يوم واحد";
  if (days === 2) return "يومان";
  if (days >= 3 && days <= 10) return `${days} أيام`;
  return `${days} يوماً`;
};

const calendarDays = (start: string, end: string) =>
  start && end
    ? Math.round(
        (Date.parse(end.slice(0, 10)) - Date.parse(start.slice(0, 10))) /
          86_400_000,
      ) + 1
    : 0;

/** مدة الطلب كما تُعرض: الساعات، أو نصف اليوم، أو أيامه المعدودة */
export const leaveDurationText = (req: {
  days?: number | string | null;
  halfDay?: LeaveHalf | null;
  minutes?: number | null;
  startDate: string;
  endDate: string;
}): string => {
  if (req.minutes) return minutesText(req.minutes);
  if (req.halfDay) {
    return req.halfDay === "first" ? "نصف يوم (الأول)" : "نصف يوم (الثاني)";
  }
  return daysText(Number(req.days) || calendarDays(req.startDate, req.endDate));
};

const tierPay = (percent: number) =>
  percent >= 100 ? "بأجر كامل" : percent <= 0 ? "بلا أجر" : `بـ${percent}% من الأجر`;

/** «30 يوماً بأجر كامل، ثم 60 يوماً بـ75% من الأجر، ثم الباقي بلا أجر» */
export const payTiersText = (tiers: readonly LeavePayTier[]): string => {
  if (!tiers.length) return "بأجر كامل";
  return tiers
    .map((tier) =>
      tier.days === null
        ? `${tiers.length > 1 ? "الباقي " : ""}${tierPay(tier.percent)}`
        : `${daysText(tier.days)} ${tierPay(tier.percent)}`,
    )
    .join("، ثم ");
};
