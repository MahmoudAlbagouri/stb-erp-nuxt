// المدد بالعربي: «سنة و3 أشهر و10 أيام»، و«نصف أجر شهر عن كل سنة».
import { formatNumber } from "./format";

type Forms = readonly [one: string, two: string, few: string, many: string];

const YEARS: Forms = ["سنة", "سنتان", "سنوات", "سنة"];
const MONTHS: Forms = ["شهر", "شهران", "أشهر", "شهراً"];
const DAYS: Forms = ["يوم", "يومان", "أيام", "يوماً"];

/** العدد بمعدوده: 1 ← «شهر»، 2 ← «شهران»، 5 ← «5 أشهر»، 15 ← «15 شهراً» */
const counted = (n: number, [one, two, few, many]: Forms): string => {
  if (n === 1) return one;
  if (n === 2) return two;
  return `${n} ${n >= 3 && n <= 10 ? few : many}`;
};

export interface ServiceSpan {
  years: number;
  months: number;
  days: number;
}

const joined = (parts: (string | false)[]): string =>
  parts.filter(Boolean).join(" و") || "أقل من يوم";

/** «سنة و3 أشهر و10 أيام» */
export const spanText = ({ years, months, days }: ServiceSpan): string =>
  joined([
    years > 0 && counted(years, YEARS),
    months > 0 && counted(months, MONTHS),
    days > 0 && counted(days, DAYS),
  ]);

/** المدة نفسها بالشهور: «15 شهراً و10 أيام» */
export const totalMonthsText = ({ years, months, days }: ServiceSpan): string => {
  const total = years * 12 + months;
  return joined([
    total > 0 && counted(total, MONTHS),
    days > 0 && counted(days, DAYS),
  ]);
};

/** «5 سنوات» أو بكسرها «2.119 سنة» */
export const yearsCountText = (years: number): string =>
  Number.isInteger(years) ? counted(years, YEARS) : `${formatNumber(years)} سنة`;

/** شريحة نهاية الخدمة: «أول 5 سنوات»، «ما بعد 5 سنوات» */
export const tierRangeText = (from: number, to: number | null): string => {
  if (!from) return to === null ? "كل سنوات الخدمة" : `أول ${counted(to, YEARS)}`;
  return to === null
    ? `ما بعد ${counted(from, YEARS)}`
    : `من ${from} إلى ${counted(to, YEARS)}`;
};

/** ما تعطيه الشريحة عن كل سنة: [1, 2] ← «نصف أجر شهر»، [21, 30] ← «أجر 21 يوماً» */
export const perYearText = ([n, d]: readonly [number, number]): string => {
  if (d === 30) return `أجر ${counted(n, DAYS)}`;
  if (d === 191) return `أجر ${n} ساعة`; // ساعات العمل في الشهر
  const known: Record<string, string> = {
    "1/2": "نصف أجر شهر",
    "1/1": "أجر شهر",
    "2/1": "أجر شهرين",
    "3/2": "أجر شهر ونصف",
  };
  return known[`${n}/${d}`] ?? `${formatNumber(n / d)} من أجر الشهر`;
};

/** ما يبقى من المكافأة بالاستقالة: 0.3333 ← «ثلث» */
export const factorText = (factor: number): string => {
  if (Math.abs(factor - 1 / 3) < 0.001) return "ثلث المستحق";
  if (Math.abs(factor - 2 / 3) < 0.001) return "ثلثا المستحق";
  if (factor === 0.5) return "نصف المستحق";
  if (factor === 0) return "لا شيء";
  return `${formatNumber(factor * 100, 1)}% من المستحق`;
};
