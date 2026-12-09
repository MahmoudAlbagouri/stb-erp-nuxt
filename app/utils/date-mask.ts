// utils/date-mask.ts — قالب كتابة التاريخ والوقت من الكيبورد (StbDateInput).
// المعروض سنة/شهر/يوم بفواصل "/" والساعة بنظام 12 ساعة (AM/PM منفصلة عن
// الأرقام)، والمخزَّن صيغة الحقل الأصلي بـ 24 ساعة
// (2026-12-09 / 2026-12-09T14:30 / 14:30). دوال نقية بلا Vue لتُختبر وحدها.

export type DateMaskType = "date" | "datetime-local" | "time";
export type Meridiem = "AM" | "PM";

export interface DateMask {
  /** أطوال أجزاء الأرقام */
  segments: number[];
  /** الفاصل قبل كل جزء (الأول فارغ) */
  separators: string[];
  placeholder: string;
  /** يظهر في رسالة "اكتب التاريخ كاملاً" */
  hint: string;
  /** موضع أول رقم في الساعة، أو null إن لم يكن فيه وقت */
  hourAt: number | null;
}

export const DATE_MASKS: Record<DateMaskType, DateMask> = {
  date: {
    segments: [4, 2, 2],
    separators: ["", "/", "/"],
    placeholder: "YYYY/MM/DD",
    hint: "سنة/شهر/يوم، مثل 2026/12/09",
    hourAt: null,
  },
  "datetime-local": {
    segments: [4, 2, 2, 2, 2],
    separators: ["", "/", "/", " ", ":"],
    placeholder: "YYYY/MM/DD hh:mm",
    hint: "سنة/شهر/يوم ساعة:دقيقة، مثل 2026/12/09 02:30 PM",
    hourAt: 8,
  },
  time: {
    segments: [2, 2],
    separators: ["", ":"],
    placeholder: "hh:mm",
    hint: "ساعة:دقيقة، مثل 02:30 PM",
    hourAt: 0,
  },
};

export const maskDigitCount = (type: DateMaskType): number =>
  DATE_MASKS[type].segments.reduce((sum, len) => sum + len, 0);

export const hasMeridiem = (type: DateMaskType): boolean =>
  DATE_MASKS[type].hourAt !== null;

/** أرقام عربية (٠–٩) وفارسية (۰–۹) ← لاتينية: لوحات المفاتيح العربية تكتبها هكذا */
export const toLatinDigits = (raw: string): string =>
  raw.replace(/[٠-٩۰-۹]/g, (ch) => String((ch.codePointAt(0) ?? 0) & 0xf));

/** يرتّب الأرقام في القالب: "20261209" → "2026/12/09" (الفاصل يظهر مع أول رقم بعده) */
export const applyDateMask = (type: DateMaskType, digits: string): string => {
  const { segments, separators } = DATE_MASKS[type];
  let out = "";
  let pos = 0;
  segments.forEach((len, i) => {
    if (pos >= digits.length) return;
    out += separators[i] + digits.slice(pos, pos + len);
    pos += len;
  });
  return out;
};

/**
 * يستخرج الأرقام من نص كتبه/لصقه المستخدم مع احترام فواصله: "2026/1/5" →
 * "20260105". الجزء الناقص قبل فاصل يُكمَّل بصفر يسار (عدا السنة).
 */
export const digitsRespectingSeparators = (
  type: DateMaskType,
  raw: string,
): string => {
  const { segments } = DATE_MASKS[type];
  let out = "";
  let seg = 0;
  let inSeg = 0;
  for (const ch of raw) {
    if (seg >= segments.length) break;
    if (/\d/.test(ch)) {
      out += ch;
      inSeg += 1;
      if (inSeg === segments[seg]) {
        seg += 1;
        inSeg = 0;
      }
    } else if (inSeg > 0 && segments[seg] === 2) {
      out = `${out.slice(0, -inSeg)}${out.slice(-inSeg).padStart(2, "0")}`;
      seg += 1;
      inSeg = 0;
    }
  }
  return out;
};

/**
 * يحوّل ساعة كُتبت بنظام 24 إلى 12 أثناء الكتابة: "14" → "02" مع PM،
 * و"00" → "12" مع AM. وأول رقم من 2 إلى 9 لا يكون إلا ساعة من خانة واحدة
 * فيُسبق بصفر ("9" → "09")؛ أما "2" فقد تكون بداية 20–23 فتُترك.
 */
export const normalizeTypedHour = (
  type: DateMaskType,
  digits: string,
): { digits: string; meridiem?: Meridiem } => {
  const at = DATE_MASKS[type].hourAt;
  if (at === null || digits.length <= at) return { digits };

  if (digits.length === at + 1) {
    const first = Number(digits.charAt(at));
    return first >= 3 ? { digits: `${digits.slice(0, at)}0${first}` } : { digits };
  }

  const hour = Number(digits.slice(at, at + 2));
  const replace = (h: string) => `${digits.slice(0, at)}${h}${digits.slice(at + 2)}`;
  if (hour === 0) return { digits: replace("12"), meridiem: "AM" };
  if (hour > 12 && hour <= 23) {
    return { digits: replace(String(hour - 12).padStart(2, "0")), meridiem: "PM" };
  }
  return { digits };
};

/** "HH:MM" بنظام 24 ← { ساعة 12 بخانتين، AM/PM } */
const to12 = (hhmm: string): { text: string; meridiem: Meridiem } => {
  const hour = Number(hhmm.slice(0, 2));
  const hour12 = hour % 12 || 12;
  return {
    text: `${String(hour12).padStart(2, "0")}${hhmm.slice(2)}`,
    meridiem: hour >= 12 ? "PM" : "AM",
  };
};

/** الساعة 24 من ساعة 12 + AM/PM: 12 AM = 00، 12 PM = 12 */
const to24 = (hour12: number, meridiem: Meridiem): string =>
  String((hour12 % 12) + (meridiem === "PM" ? 12 : 0)).padStart(2, "0");

/** وقت القيمة المخزنة "HH:MM" أو "" (التاريخ وحده بلا وقت) */
const timePartOf = (type: DateMaskType, value: string): string => {
  if (type === "time") return value.slice(0, 5);
  if (type === "datetime-local") return value.slice(11, 16);
  return "";
};

/** AM/PM للقيمة المخزنة؛ AM للفارغ */
export const meridiemOf = (
  type: DateMaskType,
  value: string | null | undefined,
): Meridiem => {
  const time = value ? timePartOf(type, value) : "";
  return /^\d{2}:\d{2}$/.test(time) ? to12(time).meridiem : "AM";
};

/**
 * القيمة المخزنة ← نص العرض (بلا AM/PM، فهي خانة منفصلة):
 * "2026-12-09" → "2026/12/09"، "14:30:00" → "02:30"، "2026-12-09T00:15" → "2026/12/09 12:15"
 */
export const dateValueToText = (
  type: DateMaskType,
  value: string | null | undefined,
): string => {
  if (!value) return "";
  if (type === "date") {
    return applyDateMask(type, value.slice(0, 10).replace(/\D/g, ""));
  }
  const time = timePartOf(type, value);
  const timeDigits = /^\d{2}:\d{2}$/.test(time)
    ? to12(time).text.replace(/\D/g, "")
    : time.replace(/\D/g, "");
  const dateDigits = type === "time" ? "" : value.slice(0, 10).replace(/\D/g, "");
  return applyDateMask(type, `${dateDigits}${timeDigits}`.slice(0, maskDigitCount(type)));
};

/** القيمة المخزنة كما تُعرض كاملة في الرسائل: "2026/12/09 02:30 PM" */
export const formatDateValue = (
  type: DateMaskType,
  value: string | null | undefined,
): string => {
  const text = dateValueToText(type, value);
  return text && hasMeridiem(type) ? `${text} ${meridiemOf(type, value)}` : text;
};

const daysInMonth = (year: number, month: number) =>
  new Date(Date.UTC(year, month, 0)).getUTCDate();

/** "0230" + PM → "14:30"؛ null إن كانت الساعة خارج 1–12 أو الدقيقة خارج 0–59 */
const parseTime = (digits: string, meridiem: Meridiem): string | null => {
  const hour = Number(digits.slice(0, 2));
  const minute = digits.slice(2, 4);
  if (hour < 1 || hour > 12 || Number(minute) > 59) return null;
  return `${to24(hour, meridiem)}:${minute}`;
};

/**
 * نص العرض + AM/PM ← القيمة المخزنة. "" للفارغ، و null إن كان ناقصاً أو غير
 * صالح (شهر 13، 31 فبراير، ساعة 13 بعد التحويل…).
 */
export const parseDateText = (
  type: DateMaskType,
  text: string,
  meridiem: Meridiem = "AM",
): string | null => {
  const digits = text.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length !== maskDigitCount(type)) return null;

  if (type === "time") return parseTime(digits, meridiem);

  const [y, mo, d] = [digits.slice(0, 4), digits.slice(4, 6), digits.slice(6, 8)];
  const year = Number(y);
  const month = Number(mo);
  const day = Number(d);
  if (year < 1000 || month < 1 || month > 12 || day < 1) return null;
  if (day > daysInMonth(year, month)) return null;
  const date = `${y}-${mo}-${d}`;
  if (type === "date") return date;

  const time = parseTime(digits.slice(8, 12), meridiem);
  return time === null ? null : `${date}T${time}`;
};
