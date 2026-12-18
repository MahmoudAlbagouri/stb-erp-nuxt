// utils/search.ts — بحث يتسامح مع اختلاف الكتابة العربية (بلا إنترنت)
//
// مرآة src/common/utils/arabic-search.util.ts في الباك إند و arabic_search.dart
// في تطبيق الكاشير: «احمد» تجد «أحمد»، «عطاره» تجد «عطارة»، والتشكيل
// والتطويل لا يمنعان التطابق، والهاتف بأي صيغة («01148438946» تجد
// «+201148438946»، و«٠١١٤٨» بأرقام عربية).
import { toLatinDigits } from "./date-mask";

/** الهمزات على الألف ← ا، ى ← ي، ة ← ه */
const MAP_FROM = "أإآٱىة";
const MAP_TO = "اااايه";
/** تُحذف: التطويل والتشكيل والألف الخنجرية */
const DROP = "ـًٌٍَُِّْٰ";

/** النص بعد التوحيد (للمقارنة فقط، لا للعرض) */
export const normalizeArabic = (text: string): string => {
  let out = "";
  for (const char of toLatinDigits(text).toLowerCase()) {
    if (DROP.includes(char)) continue;
    const index = MAP_FROM.indexOf(char);
    out += index >= 0 ? MAP_TO[index] : char;
  }
  return out.replace(/\s+/g, " ").trim();
};

/** أرقام الهاتف من نص البحث بلا أصفار البداية — null إن لم يكن رقماً كافياً */
export const phoneDigits = (search: string): string | null => {
  const latin = toLatinDigits(search);
  const digits = latin.replace(/\D/g, "").replace(/^0+/, "");
  return /^[\d\s+()-]+$/.test(latin.trim()) && digits.length >= 3
    ? digits
    : null;
};

/**
 * يطابق البحث سجلاً: النصوص بالتوحيد، والهواتف بالأرقام وحدها، والحرفية
 * (كود، رقم ضريبي) كما هي. بحث فارغ يطابق كل شيء.
 */
export const matchesSearch = (
  search: string,
  fields: {
    text?: (string | null | undefined)[];
    phone?: (string | null | undefined)[];
    exact?: (string | null | undefined)[];
  },
): boolean => {
  const query = search.trim();
  if (!query) return true;
  const norm = normalizeArabic(query);
  if (fields.text?.some((v) => !!v && normalizeArabic(v).includes(norm))) {
    return true;
  }
  const lower = query.toLowerCase();
  if (fields.exact?.some((v) => !!v && v.toLowerCase().includes(lower))) {
    return true;
  }
  const digits = phoneDigits(query);
  return (
    !!digits &&
    !!fields.phone?.some(
      (v) => !!v && toLatinDigits(v).replace(/\D/g, "").includes(digits),
    )
  );
};
