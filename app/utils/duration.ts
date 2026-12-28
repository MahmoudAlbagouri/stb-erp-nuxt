// المدد بالعربي: «سنة و3 أشهر و10 أيام»، و«15 شهراً و10 أيام».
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

/** عنوان مبلغ شريحة نهاية الخدمة: «عن أول 5 سنوات»، «عمّا بعد 5 سنوات» */
export const tierRangeText = (from: number, to: number | null): string => {
  if (!from)
    return to === null ? "عن كل سنوات الخدمة" : `عن أول ${counted(to, YEARS)}`;
  return to === null
    ? `عمّا بعد ${counted(from, YEARS)}`
    : `عن السنوات من ${from} إلى ${to}`;
};

/** عدد أيام بعد «منذ» و«خلال» و«باقي»: «يومين»، «5 أيام»، «12 يوماً» */
export const daysAfterText = (days: number): string =>
  days === 2 ? "يومين" : counted(days, DAYS);
