// utils/day-keys.ts — أيام النماذج الافتراضية على نص YYYY-MM-DD
//
// ‎new Date(y, m, 1).toISOString()‎ يرجع يوماً للخلف شرق UTC: «أول الشهر القادم»
// كان يصير آخر الشهر الحالي، فيبدأ الخصم قبل موعده بشهر.
import { addMonthsToDay } from "./contracts";
import { companyToday } from "./timezone";

export const MONTH_NAMES = [
  "يناير",
  "فبراير",
  "مارس",
  "أبريل",
  "مايو",
  "يونيو",
  "يوليو",
  "أغسطس",
  "سبتمبر",
  "أكتوبر",
  "نوفمبر",
  "ديسمبر",
] as const;

/** «يناير 2026» لشهر (1–12) وسنة */
export const monthYearLabel = (month: number, year: number): string =>
  `${MONTH_NAMES[month - 1] ?? month} ${year}`;

/** شهر يوم بعينه: ‎2026-01-15‎ ← «يناير 2026» */
export const monthOfDay = (day?: string | null): string => {
  if (!day) return "";
  const [year = 0, month = 1] = day.split("-").map(Number);
  return monthYearLabel(month, year);
};

/** أول يوم في الشهر القادم: الافتراضي لبداية خصم قرض أو سلفة */
export const nextMonthStart = (day: string = companyToday()): string =>
  addMonthsToDay(`${day.slice(0, 7)}-01`, 1);
