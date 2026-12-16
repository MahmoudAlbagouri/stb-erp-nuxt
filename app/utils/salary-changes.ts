// أسباب تغيير الراتب كما تُعرض، وحالات فترات السجل.
import type { SalaryChange, SalaryChangeReason } from "@/types";

export const SALARY_CHANGE_REASON_LABEL: Record<SalaryChangeReason, string> = {
  opening: "الراتب عند بدء السجل",
  initial: "أول راتب",
  raise: "زيادة",
  promotion: "ترقية",
  renewal: "تجديد العقد",
  allowances: "تغيير البدلات",
  decrease: "تخفيض",
  correction: "تصحيح خطأ",
  other: "أخرى",
};

/** ما يختاره المستخدم (الافتتاحي يسجّله النظام وحده) */
export const SALARY_CHANGE_REASONS = (
  Object.keys(SALARY_CHANGE_REASON_LABEL) as SalaryChangeReason[]
)
  .filter(
    (reason): reason is Exclude<SalaryChangeReason, "opening"> =>
      reason !== "opening",
  )
  .map((value) => ({ value, label: SALARY_CHANGE_REASON_LABEL[value] }));

export const SALARY_CHANGE_STATUS: Record<
  SalaryChange["status"],
  { label: string; badge: string }
> = {
  current: { label: "الحالي", badge: "badge--active" },
  scheduled: { label: "مجدول", badge: "badge--pending" },
  past: { label: "سابق", badge: "badge--inactive" },
};
