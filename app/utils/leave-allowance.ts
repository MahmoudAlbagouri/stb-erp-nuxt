// أسباب تغيير بدل الإجازة كما تُعرض (الحالات في SALARY_CHANGE_STATUS: نفس السجل).
import type { LeaveAllowanceReason, LeaveAllowanceUserReason } from "@/types";

export const LEAVE_ALLOWANCE_REASON_LABEL: Record<
  LeaveAllowanceReason,
  string
> = {
  opening: "المتفق عليه في العقد",
  raise: "زيادة",
  law: "زيادة بمدة الخدمة حسب القانون",
  renewal: "تجديد العقد",
  decrease: "تخفيض",
  correction: "تصحيح خطأ",
  other: "أخرى",
};

/** ما يختاره المستخدم (الباقي يسجّله النظام) */
export const LEAVE_ALLOWANCE_REASONS = (
  ["raise", "renewal", "decrease", "correction", "other"] as const
).map((value: LeaveAllowanceUserReason) => ({
  value,
  label: LEAVE_ALLOWANCE_REASON_LABEL[value],
}));
