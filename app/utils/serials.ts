// utils/serials.ts — الأرقام التسلسلية (IMEI / سيريال) كما يكتبها المستخدم أو يقرؤها الماسح.
// نفس قاعدة السيرفر (common/utils/serial.util): بلا مسافات أو شرطات، بالحروف
// الكبيرة، والأرقام العربية تُحوَّل لاتينية — فيُقارن الرقم على الشاشة كما يُحفظ.

const ARABIC_DIGITS = /[٠-٩۰-۹]/g;

export const normalizeSerial = (raw: string): string =>
  raw
    .replace(ARABIC_DIGITS, (d) => {
      const code = d.charCodeAt(0);
      return String(code >= 0x06f0 ? code - 0x06f0 : code - 0x0660);
    })
    .replace(/[\s\-_/.]+/g, "")
    .toUpperCase()
    .slice(0, 100);

/** نص فيه رقم في كل سطر (أو مفصول بفواصل) ← قائمة نظيفة بلا تكرار */
export const splitSerials = (text: string): string[] => {
  const seen = new Set<string>();
  for (const part of text.split(/[\n\r,،؛;\t]+/)) {
    const serial = normalizeSerial(part);
    if (serial) seen.add(serial);
  }
  return [...seen];
};
