// utils/departments.ts
// نصوص حالة رئيس القسم وملخص جاهزية الأقسام للاعتماد: تشترك فيها صفحة الأقسام
// ولوحة «رئيس القسم يعتمد» في إعدادات الموارد البشرية.
import type {
  DepartmentHeadIssue,
  DepartmentOverview,
  DepartmentsOverview,
} from "@/types/hr";

/** لماذا لا يستطيع الرئيس أن يعتمد — كلمة قصيرة للشارة */
export const HEAD_ISSUE_LABEL: Record<DepartmentHeadIssue, string> = {
  no_account: "بلا حساب دخول",
  account_inactive: "حسابه موقوف",
  employee_inactive: "موظف غير نشط",
};

/** ماذا تفعل لكي يستطيع الاعتماد */
export const HEAD_ISSUE_FIX: Record<DepartmentHeadIssue, string> = {
  no_account:
    "لا يستطيع فتح الطلبات ولا اعتمادها: اربطه بحساب مستخدم من تعديل الموظف",
  account_inactive:
    "لا يستطيع الدخول ولا الاعتماد: فعّل حسابه من صفحة المستخدمين",
  employee_inactive: "موقوف أو منتهية خدمته: اختر رئيساً آخر للقسم",
};

export type HeadState = "ready" | "blocked" | "missing";

/** جاهز يعتمد، أو له رئيس لا يستطيع، أو بلا رئيس */
export const headState = (department: DepartmentOverview): HeadState =>
  !department.head ? "missing" : department.head.canDecide ? "ready" : "blocked";

export interface HeadsSummary {
  total: number;
  ready: number;
  blocked: number;
  missing: number;
  /** موظفون بلا مدير مباشر في أقسام بلا رئيس يعتمد */
  unrouted: number;
}

export const headsSummary = (overview: DepartmentsOverview): HeadsSummary => {
  const summary: HeadsSummary = {
    total: overview.departments.length,
    ready: 0,
    blocked: 0,
    missing: 0,
    unrouted: 0,
  };
  for (const department of overview.departments) {
    const state = headState(department);
    summary[state] += 1;
    if (state !== "ready") summary.unrouted += department.withoutManagerCount;
  }
  return summary;
};
