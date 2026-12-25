// utils/hr-letters.ts — أسماء قوائم الخطابات وتحويل الخطاب لمستند الطباعة
import type { PrintDoc } from "@/types/print";
import type {
  LetterCancelReason,
  LetterContent,
  LetterType,
  WarningLevel,
  WarningReason,
} from "@/types/hr-letters";

export const LETTER_TYPE_LABELS: Record<LetterType, string> = {
  salary_certificate: "تعريف بالراتب",
  employment_certificate: "خطاب تعريف (بلا راتب)",
  experience_certificate: "شهادة خبرة",
  warning: "إنذار",
};

export const WARNING_REASON_LABELS: Record<WarningReason, string> = {
  lateness: "التأخر المتكرر",
  absence: "الغياب دون إذن",
  misconduct: "مخالفة قواعد السلوك",
  performance: "تدني الأداء",
  policy_violation: "مخالفة تعليمات العمل",
  safety: "مخالفة تعليمات السلامة",
  other: "أخرى (تُكتب التفاصيل)",
};

export const WARNING_LEVEL_LABELS: Record<WarningLevel, string> = {
  first: "إنذار أول",
  second: "إنذار ثانٍ",
  final: "إنذار نهائي",
};

export const LETTER_CANCEL_LABELS: Record<LetterCancelReason, string> = {
  wrong_data: "بيانات خاطئة",
  duplicate: "مكرر",
  withdrawn: "سُحب القرار",
  other: "سبب آخر",
};

/** الخطاب (من السيرفر) مستنداً لمحرك الطباعة: A4 */
export const letterDoc = (content: LetterContent): PrintDoc => ({
  kind: "hr-letter",
  title: content.title,
  number: content.number === "—" ? null : content.number,
  stamp: content.stamp,
  meta: content.meta,
  sections: content.sections,
  footer: content.footer,
  filename:
    content.number === "—" ? content.title : `${content.title} ${content.number}`,
});
