// utils/contracts.ts — حالة العقد ونافذة تجديده (مرآة لقواعد الباك إند)
import { companyToday } from "./timezone";

/**
 * يظهر زر التجديد قبل الانتهاء بهذه المدة — نفس أول تنبيه انتهاء يرسله السيرفر
 * (CONTRACT_STAGES في notifications/scanners/hr-expiry.scanner.ts).
 */
export const CONTRACT_RENEWAL_WINDOW_DAYS = 30;

/** مدد التجديد المقترحة بالشهور (وتبقى "مدة أخرى" من 1 إلى 120) */
export const RENEWAL_DURATIONS = [6, 12, 24] as const;
export const MAX_RENEWAL_MONTHS = 120;

const DAY_MS = 24 * 60 * 60 * 1000;

/** YYYY-MM-DD من قيمة عمود date */
export const dayOf = (value?: string | null): string | null =>
  value ? value.slice(0, 10) : null;

/**
 * يوم + شهور بنفس قاعدة السيرفر (date-fns addMonths): 31 يناير + شهر = آخر
 * فبراير. بلا منطقة زمنية.
 */
export const addMonthsToDay = (day: string, months: number): string => {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  target.setUTCDate(Math.min(d, lastDay));
  return target.toISOString().slice(0, 10);
};

/** اليوم التالي (YYYY-MM-DD) */
export const nextDay = (day: string): string =>
  new Date(Date.parse(`${day}T00:00:00Z`) + DAY_MS).toISOString().slice(0, 10);

/** الفرق بالأيام بين يومين (b - a) */
export const daysBetween = (a: string, b: string): number =>
  Math.round(
    (Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY_MS,
  );

export type ContractState = "open" | "active" | "due" | "expired";

export interface ContractStatus {
  state: ContractState;
  /** موجبة: باقٍ على الانتهاء · سالبة: منذ انتهائه · null: مفتوح */
  daysLeft: number | null;
  /** يظهر زر التجديد (قارب الانتهاء أو انتهى) */
  renewable: boolean;
  label: string;
  badge: string;
}

/** حالة العقد اليوم بتقويم الشركة */
export const contractStatus = (
  endDate?: string | null,
  today: string = companyToday(),
): ContractStatus => {
  const end = dayOf(endDate);
  if (!end) {
    return {
      state: "open",
      daysLeft: null,
      renewable: false,
      label: "مفتوح",
      badge: "badge--inactive",
    };
  }
  const daysLeft = daysBetween(today, end);
  if (daysLeft < 0) {
    return {
      state: "expired",
      daysLeft,
      renewable: true,
      label: `منتهٍ منذ ${-daysLeft} يوم`,
      badge: "badge--terminated",
    };
  }
  if (daysLeft <= CONTRACT_RENEWAL_WINDOW_DAYS) {
    return {
      state: "due",
      daysLeft,
      renewable: true,
      label: daysLeft === 0 ? "ينتهي اليوم" : `ينتهي خلال ${daysLeft} يوم`,
      badge: "badge--pending",
    };
  }
  return {
    state: "active",
    daysLeft,
    renewable: false,
    label: "ساري",
    badge: "badge--active",
  };
};

/** المدة المقترحة للتجديد: مدة العقد كما أُدخلت، وإلا سنة */
export const suggestedRenewalMonths = (contract: {
  contractDurationMonths?: number | null;
  contractDurationYears?: number | null;
}): number => {
  const months =
    contract.contractDurationMonths ??
    (contract.contractDurationYears ? contract.contractDurationYears * 12 : null);
  return months && months >= 1 && months <= MAX_RENEWAL_MONTHS ? months : 12;
};

/** "12 شهر" ← "سنة" — المدد الشائعة بأسمائها، والباقي بجمعه العربي */
export const durationLabel = (months: number): string => {
  if (months === 6) return "نصف سنة";
  if (months === 12) return "سنة";
  if (months === 24) return "سنتان";
  if (months % 12 === 0) {
    const years = months / 12;
    return years <= 10 ? `${years} سنوات` : `${years} سنة`;
  }
  if (months === 1) return "شهر";
  if (months === 2) return "شهران";
  return months <= 10 ? `${months} أشهر` : `${months} شهراً`;
};
