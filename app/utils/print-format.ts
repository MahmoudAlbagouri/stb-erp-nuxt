// utils/print-format.ts — تنسيق قيمة في مستند أو تقرير حسب نوعها: نفس الشكل على
// الشاشة وفي الطباعة والصورة والـ PDF.
import type { PrintValue, PrintValueType } from "@/types/print";

/** القيمة الفارغة تظهر شرطة */
export const isEmptyPrintValue = (value: PrintValue): boolean =>
  value === null || value === undefined || value === "";

/** الأنواع الرقمية: تُحاذى وتُكتب من اليسار */
export const isNumericPrintType = (type?: PrintValueType): boolean =>
  type === "money" || type === "number" || type === "percent";

export const formatPrintValue = (
  value: PrintValue,
  type: PrintValueType = "text",
): string => {
  if (isEmptyPrintValue(value)) return "—";
  switch (type) {
    case "money":
      return formatMoney(value);
    case "number":
      return formatNumber(value);
    case "percent":
      return `${formatNumber(value, 2)}%`;
    case "date":
      return formatDate(value);
    case "datetime":
      return formatDateTime(value);
    default:
      return String(value);
  }
};
