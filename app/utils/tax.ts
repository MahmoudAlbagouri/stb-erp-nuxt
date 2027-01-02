// utils/tax.ts — ملف الدولة الضريبي كما يرسله السيرفر (GET /auth/me وسحب
// الكاشير): شكل الرقم الضريبي، مسميات الفاتورة، والربط الحكومي.
//
// المصدر السيرفر (src/common/constants/tax + إعدادات مالك النظام). الاحتياطي هنا
// لجهاز لم يتصل بعد التحديث: السعودية كما كانت، وغيرها بلا رمز ولا قيد صارم.

export interface TaxNumberRule {
  /** اسم الرقم في النماذج */
  label: string;
  minLength: number;
  maxLength: number;
  /** أرقام فقط؛ false = حروف لاتينية وأرقام و - / */
  digitsOnly: boolean;
  /** شرح قصير داخل الحقل */
  hint: string;
}

export interface TaxView {
  taxNumber: TaxNumberRule;
  invoiceTitles: { standard: string; simplified: string };
  /** الربط الحكومي الذي يدعمه النظام (null = لا رمز QR ولا صفحة ربط) */
  eInvoicing: "zatca" | null;
  eInvoicingOpen?: boolean;
}

const TITLES = {
  standard: "فاتورة ضريبية",
  simplified: "فاتورة ضريبية مبسطة",
};

export const fallbackTax = (country: string): TaxView =>
  country === "SA"
    ? {
        taxNumber: {
          label: "الرقم الضريبي",
          minLength: 15,
          maxLength: 15,
          digitsOnly: true,
          hint: "15 رقماً",
        },
        invoiceTitles: TITLES,
        eInvoicing: "zatca",
      }
    : {
        taxNumber: {
          label: "الرقم الضريبي",
          minLength: 4,
          maxLength: 20,
          digitsOnly: false,
          hint: "",
        },
        invoiceTitles: TITLES,
        eInvoicing: null,
      };

const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

/** كما يحفظه السيرفر: أرقام لاتينية بلا مسافات، وبلا فواصل إن كان أرقاماً فقط */
export const normalizeTaxNumber = (
  value: string,
  rule: TaxNumberRule,
): string => {
  const text = value
    .replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d)))
    .replace(/\s/g, "")
    .toUpperCase();
  return rule.digitsOnly ? text.replace(/[-/.]/g, "") : text;
};

export const isValidTaxNumber = (
  value: string,
  rule: TaxNumberRule,
): boolean => {
  const text = normalizeTaxNumber(value, rule);
  return (
    text.length >= rule.minLength &&
    text.length <= rule.maxLength &&
    (rule.digitsOnly ? /^\d+$/ : /^[A-Z0-9][A-Z0-9\-/.]*$/).test(text)
  );
};

/** رسالة الرقم المرفوض، بنفس شكل الدولة */
export const taxNumberError = (rule: TaxNumberRule): string =>
  `${rule.label} غير صحيح${rule.hint ? ` — ${rule.hint}` : ""}`;
