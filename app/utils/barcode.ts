// utils/barcode.ts — رسم الباركود SVG بلا مكتبة: EAN-13 (باركود المصنع
// والباركود الداخلي 040…) وCode 128 لأي نص ASCII آخر (كود الصنف مثلاً).
// الناتج خطوط فقط تملأ صندوقها (المقاس بالملّي من CSS)، والنص المقروء تحتها
// يُكتب HTML عادياً حتى لا يتمدد مع الخطوط.

const EAN_L = [
  "0001101",
  "0011001",
  "0010011",
  "0111101",
  "0100011",
  "0110001",
  "0101111",
  "0111011",
  "0110111",
  "0001011",
];
/** R = عكس بتات L، وG = R مقلوبة الترتيب (مواصفة EAN) */
const EAN_R = EAN_L.map((code) =>
  [...code].map((bit) => (bit === "0" ? "1" : "0")).join(""),
);
const EAN_G = EAN_R.map((code) => [...code].reverse().join(""));
/** نمط L/G للنصف الأيسر حسب الخانة الأولى */
const EAN_PARITY = [
  "LLLLLL",
  "LLGLGG",
  "LLGGLG",
  "LLGGGL",
  "LGLLGG",
  "LGGLLG",
  "LGGGLL",
  "LGLGLG",
  "LGLGGL",
  "LGGLGL",
];

/** عروض خطوط/فراغات كل رمز Code 128 (0–105)، ثم رمز التوقف (106) */
const CODE128 = (
  "212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 " +
  "221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 " +
  "221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 " +
  "212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 " +
  "231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 " +
  "231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 " +
  "314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 " +
  "112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 " +
  "111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 " +
  "214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 " +
  "114131 311141 411131 211412 211214 211232 2331112"
).split(" ");
const START_B = 104;
const START_C = 105;
const STOP = 106;

export type BarcodeFormat = "ean13" | "code128";

export interface EncodedBarcode {
  format: BarcodeFormat;
  /** 1 = خط، 0 = فراغ (بلا المنطقة الهادئة) */
  modules: string;
  /** النص المقروء تحت الخطوط */
  text: string;
}

export const ean13CheckDigit = (digits12: string): number => {
  const sum = [...digits12].reduce(
    (total, digit, index) => total + Number(digit) * (index % 2 === 0 ? 1 : 3),
    0,
  );
  return (10 - (sum % 10)) % 10;
};

export const isValidEan13 = (code: string): boolean =>
  /^\d{13}$/.test(code) &&
  ean13CheckDigit(code.slice(0, 12)) === Number(code[12]);

/** 95 وحدة: حارس، 6 خانات يسار (L/G)، حارس الوسط، 6 يمين (R)، حارس */
export const ean13Modules = (code: string): string => {
  const parity = EAN_PARITY[Number(code[0])]!;
  let modules = "101";
  for (let i = 1; i <= 6; i++) {
    const digit = Number(code[i]);
    modules += parity[i - 1] === "L" ? EAN_L[digit] : EAN_G[digit];
  }
  modules += "01010";
  for (let i = 7; i <= 12; i++) modules += EAN_R[Number(code[i])];
  return `${modules}101`;
};

/**
 * قيم رموز Code 128 مع البداية والتحقق والتوقف. أرقام زوجية العدد (4+) بالطقم
 * C (خانتان في الرمز — أقصر)، وغيرها بالطقم B. null = حرف خارج ASCII.
 */
export const code128Values = (text: string): number[] | null => {
  if (!text) return null;
  let values: number[];
  if (/^\d+$/.test(text) && text.length >= 4 && text.length % 2 === 0) {
    values = [START_C];
    for (let i = 0; i < text.length; i += 2) {
      values.push(Number(text.slice(i, i + 2)));
    }
  } else {
    values = [START_B];
    for (const char of text) {
      const code = char.charCodeAt(0);
      if (code < 32 || code > 126) return null;
      values.push(code - 32);
    }
  }
  const checksum =
    values.reduce((sum, value, index) => sum + value * (index || 1), 0) % 103;
  return [...values, checksum, STOP];
};

const widthsToModules = (widths: string): string =>
  [...widths]
    .map((width, index) => (index % 2 === 0 ? "1" : "0").repeat(Number(width)))
    .join("");

export const code128Modules = (text: string): string | null => {
  const values = code128Values(text);
  return values ? values.map((v) => widthsToModules(CODE128[v]!)).join("") : null;
};

/**
 * يرمّز قيمة: 13 خانة بتحقق صحيح ← EAN-13، و12 خانة (UPC-A) ← EAN-13 بصفر
 * في أولها، وغير ذلك Code 128. null = لا يُرسم (حرف عربي مثلاً).
 */
export const encodeBarcode = (value: string): EncodedBarcode | null => {
  const text = value.trim();
  const ean = /^\d{12}$/.test(text) ? `0${text}` : text;
  if (isValidEan13(ean)) {
    return { format: "ean13", modules: ean13Modules(ean), text };
  }
  const modules = code128Modules(text);
  return modules ? { format: "code128", modules, text } : null;
};

/** المنطقة الهادئة بالوحدات على كل جانب (القارئ يحتاجها ليجد البداية) */
const QUIET_ZONE: Record<BarcodeFormat, number> = { ean13: 9, code128: 10 };

/**
 * SVG الخطوط وحدها، يتمدد ليملأ صندوقه (preserveAspectRatio=none): العرض
 * والارتفاع يحددهما CSS الملصق. كل خط مستطيل بحواف حادة للطابعة الحرارية.
 */
export const barcodeSvg = (encoded: EncodedBarcode): string => {
  const quiet = QUIET_ZONE[encoded.format];
  const width = encoded.modules.length + quiet * 2;
  const height = 40;
  let path = "";
  let x = 0;
  while (x < encoded.modules.length) {
    if (encoded.modules[x] === "1") {
      let run = 1;
      while (encoded.modules[x + run] === "1") run++;
      path += `M${x + quiet} 0h${run}v${height}h-${run}z`;
      x += run;
    } else {
      x++;
    }
  }
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" ` +
    `preserveAspectRatio="none" shape-rendering="crispEdges" width="100%" height="100%">` +
    `<path d="${path}" fill="#000"/></svg>`
  );
};
