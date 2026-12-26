// utils/sales-pricing.ts — تطبيق أسعار قائمة الأسعار على أسطر مستند بيع في
// المكتب. السعر المعدَّل باليد (أو المحفوظ) لا يُكتب فوقه.
import type { ResolvedPrices } from "@/types/catalog";
import { toDocumentPrice, type SalesEditorLine } from "./sales-lines";

/** أسطر الطلب بنفس ترتيب الأسطر المرسلة */
export const resolveLinesPayload = (lines: SalesEditorLine[]) =>
  lines.map((line) => ({
    productId: line.productId,
    unitId: line.unitId,
    quantity: Number(line.quantity) || 1,
  }));

export const applyResolvedPrices = (
  lines: SalesEditorLine[],
  resolved: ResolvedPrices,
  pricesIncludeTax: boolean,
): void => {
  resolved.lines.forEach((price, index) => {
    const line = lines[index];
    if (!line || line.priceManual || line.productId !== price.productId) return;
    line.unitPrice = toDocumentPrice(price.price, line, pricesIncludeTax);
    line.priceSource = price.source;
  });
};

/** لماذا لم تُطبَّق القائمة (للتنبيه تحت الاختيار) */
export const priceListSkipMessage = (resolved: ResolvedPrices): string => {
  if (!resolved.priceList || resolved.applied) return "";
  const reason =
    resolved.skipReason === "inactive"
      ? "موقوفة"
      : resolved.skipReason === "not_started"
        ? "لم تبدأ فترة سريانها"
        : "انتهت فترة سريانها";
  return `قائمة «${resolved.priceList.name}» ${reason} — الأسعار سعر الصنف`;
};
