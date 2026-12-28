// pos/cash.ts — مبالغ جاهزة لما يدفعه العميل نقداً
import { roundAmount } from "./calc";

/** فئات النقد (الصغيرة منها لعملات مثل الدينار) */
const NOTES = [0.25, 0.5, 1, 5, 10, 20, 50, 100, 200, 500];
/** فئة أصغر من هذا الجزء من الفاتورة لا يدفع بها أحد (ربع على 40 مثلاً) */
const SMALLEST_SHARE = 0.02;

/**
 * ما يعطيه العميل غالباً لفاتورة بهذا الإجمالي: أقرب مضاعف أعلى لكل فئة
 * (133.50 ← 135، 140، 150، 200). المبلغ نفسه له زره «نقداً بالضبط».
 */
export const cashSuggestions = (total: number, limit = 4): number[] => {
  if (!(total > 0)) return [];
  const amounts = NOTES.filter((note) => note >= total * SMALLEST_SHARE).map(
    (note) => roundAmount(Math.ceil(roundAmount(total) / note - 1e-9) * note),
  );
  return [...new Set(amounts)]
    .filter((amount) => amount > total)
    .sort((a, b) => a - b)
    .slice(0, limit);
};
