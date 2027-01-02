// types/hr.ts — الهيكل التنظيمي، مركز الطلبات، البديل والتفويض، إعدادات الموارد
// البشرية، وسجل التدقيق (تطابق موديولات الباك إند بأسمائها).
import type { WageBase } from "./labor";
import type { RequestState } from "../utils/hr-money";
import type { AttendanceStatus, FileRef } from "./index";

// ─── الهيكل التنظيمي ─────────────────────────────────

export interface OrgAttendance {
  status: AttendanceStatus;
  checkIn: string | null;
  checkOut: string | null;
  lateMinutes: number;
  leaveReason: string | null;
}

export interface OrgNode {
  id: string;
  fullName: string;
  employeeCode: string;
  jobTitle: string | null;
  status: "active" | "inactive" | "terminated";
  managerId: string | null;
  order: number;
  departmentId: string | null;
  departmentName: string | null;
  branchId: string | null;
  branchName: string | null;
  phone: string | null;
  email: string | null;
  roleName: string | null;
  hasAccount: boolean;
  photo: FileRef | null;
  shiftName: string | null;
  nationalityType: string;
  hireDate: string | null;
  contractType: string | null;
  contractEnd: string | null;
  probationEnd: string | null;
  headOf: string[];
  attendance: OrgAttendance | null;
  leave: {
    startDate: string;
    endDate: string;
    type: string;
    current: boolean;
    substituteId: string | null;
    substituteName: string | null;
  } | null;
}

export interface OrgDepartment {
  id: string;
  name: string;
  color: string | null;
  managerId: string | null;
  employees: number;
}

export interface OrgChart {
  date: string;
  nodes: OrgNode[];
  departments: OrgDepartment[];
  attendance: boolean;
}

// ─── لوحة الأقسام (GET /departments/overview) ────────

/** لماذا لا يستطيع رئيس القسم أن يعتمد */
export type DepartmentHeadIssue =
  | "no_account"
  | "account_inactive"
  | "employee_inactive";

export interface DepartmentHead {
  employeeId: string;
  fullName: string;
  jobTitle: string | null;
  /** موظف نشط بحساب دخول نشط: يستطيع أن يقرر في الطلبات */
  canDecide: boolean;
  issue: DepartmentHeadIssue | null;
}

export interface DepartmentOverview {
  id: string;
  name: string;
  color: string | null;
  employeesCount: number;
  /** من بلا مدير مباشر (عدا الرئيس): طلباتهم لرئيس القسم إن فُعّل الخيار */
  withoutManagerCount: number;
  /** كل المربوطين بأي حالة: القسم لا يُحذف وفيه أحد */
  linkedCount: number;
  head: DepartmentHead | null;
}

export interface DepartmentsOverview {
  /** خيار إعدادات الموارد البشرية: رئيس القسم يعتمد طلبات قسمه */
  departmentHeadApproves: boolean;
  departments: DepartmentOverview[];
}

export interface AutoAssignItem {
  employeeId: string;
  fullName: string;
  managerName: string;
}

// ─── مركز الطلبات ────────────────────────────────────

export type CenterType =
  | "leave"
  | "advance"
  | "loan"
  | "resignation"
  | "attendance";
export type RequestType = CenterType | "bonus" | "deduction";

export interface RequestRow {
  type: CenterType;
  typeLabel: string;
  id: string;
  status: string;
  createdAt: string;
  amount: number | null;
  startDate: string | null;
  endDate: string | null;
  detail: string | null;
  count: number | null;
  employee: {
    id: string;
    fullName: string;
    employeeCode: string;
    jobTitle: string | null;
    departmentName: string | null;
    branchName: string | null;
  };
  /** من عليه القرار الآن */
  awaiting: string | null;
}

export type ApprovalCapacity =
  | "manager"
  | "upper_manager"
  | "department_head"
  | "substitute"
  | "permission"
  | "admin"
  | "self";

export interface ApprovalStep {
  id: string;
  step: number;
  kind: "submitted" | "manager" | "final";
  level: number | null;
  approverName: string | null;
  status: "done" | "pending" | "approved" | "rejected" | "skipped";
  decidedByName: string | null;
  capacity: ApprovalCapacity | null;
  onBehalfOf: string | null;
  decidedAt: string | null;
  notes: string | null;
  /** سبب الرفض من القائمة */
  reasonCode?: RejectReason | null;
}

export interface RequestField {
  label: string;
  value: string | number | null;
  format?: "text" | "date" | "datetime" | "money";
}

export interface RequestDetail {
  type: RequestType;
  typeLabel: string;
  id: string;
  status: string;
  /** حالة السلفة أو القرض أو المكافأة أو الخصم بكلمتها الموحدة */
  state?: RequestState;
  createdAt: string;
  reason: string | null;
  fields: RequestField[];
  employee: {
    id: string;
    fullName: string;
    employeeCode: string;
    jobTitle: string | null;
    departmentName: string | null;
    branchName: string | null;
    phone: string | null;
    photo: FileRef | null;
    managerName: string | null;
  };
  attachments: FileRef[];
  substitute: {
    id: string;
    fullName: string;
    mode: SubstituteMode;
    permissions: { name: string; labelAr: string }[];
  } | null;
  steps: ApprovalStep[];
  approvalMode: "single" | "sequential";
  decision: {
    allowed: boolean;
    capacity: ApprovalCapacity | null;
    onBehalfOf: string | null;
    reopen: boolean;
  };
  period: { from: string; to: string } | null;
}

export interface RequestEligibility {
  eligible: boolean;
  hireDate: string | null;
  days: number;
  availableFrom: string | null;
}

// ─── البديل والتفويض ─────────────────────────────────

export type SubstituteMode = "none" | "same" | "custom";

export interface SubstitutePayload {
  employeeId: string;
  mode: SubstituteMode;
  permissions?: string[];
}

export interface SubstituteCandidate {
  id: string;
  fullName: string;
  employeeCode: string;
  jobTitle: string | null;
  departmentName: string | null;
  hasAccount: boolean;
  isManager: boolean;
  isTeammate: boolean;
  onLeave: boolean;
}

export interface SubstituteOptions {
  employee: {
    id: string;
    fullName: string;
    hasAccount: boolean;
    isSuperAdmin: boolean;
    roleName: string | null;
  };
  candidates: SubstituteCandidate[];
  permissions: { name: string; labelAr: string; held: boolean }[];
}

export interface Delegation {
  id: string;
  fromEmployee?: { id: string; fullName: string; employeeCode: string };
  toEmployee?: { id: string; fullName: string; employeeCode: string };
  mode: "same" | "custom";
  permissions: string[];
  startDate: string;
  endDate: string;
  revokedAt: string | null;
  createdAt: string;
}

// ─── إعدادات الموارد البشرية ─────────────────────────

export interface HrPolicy {
  insuranceEnabled: boolean;
  insuranceAuto: boolean;
  /** دولة الشركة: منها قانون العمل */
  country: string;
  /** law = نسب القانون بتواريخها · custom = نسب الشركة */
  insuranceMode: "law" | "custom";
  insuranceBase: WageBase | null;
  citizenEmployeeRate: number;
  citizenEmployerRate: number;
  expatEmployeeRate: number;
  expatEmployerRate: number;
  insuranceMinBase: number | null;
  insuranceMaxBase: number | null;
  /** خصم ضريبة الدخل في المسير بقانون الدولة */
  incomeTaxEnabled: boolean;
  incomeTaxAuto: boolean;
  /** ما ضبطته الشركة لأقل قرض (null = قاعدة الدولة)، والساري الآن */
  minLoanAmount: number | null;
  minLoan: number;
  /** أجر اليوم (غياب، إجازة بلا راتب، جزء الشهر): من الأساسي أو الإجمالي */
  dayRateWage: "basic" | "total";
  /** يُقسم الشهر على 30 دائماً، أو على أيامه الفعلية */
  dayRateDivisor: "thirty" | "calendar";
  debtDeductionPercent: number;
  /** الشركة لم تحدد نسبتها: المعمول به حد قانون دولتها (إرسال null يعيدها إليه) */
  debtDeductionAuto?: boolean;
  /** ما زاد من الأقساط على الحد: يُرحَّل للشهر التالي، أو يُخصم كاملاً */
  debtExcess: DebtExcess;
  loanEosLimit: boolean;
  requestEligibilityDays: number;
  approvalMode: "single" | "sequential";
  approvalLevels: number;
  /** مدير القسم يعرض طلبات موظفي قسمه ويعتمدها (قسمه فقط) */
  departmentHeadApproves: boolean;
  notifyLate: boolean;
  auditRetentionMonths: number;
  /** رقم المنشأة في وزارة الموارد البشرية (الإمارات): لملف حماية الأجور */
  wpsEmployerId: string | null;
  /** رمز توجيه بنك المنشأة (9 أرقام) */
  wpsRoutingCode: string | null;
  /** مرجع المنشأة في ملف الرواتب (اختياري) */
  wpsReference: string | null;
}

/** سقف قرض موظف: نهاية خدمته وما يتسع له راتبه */
export type DebtExcess = "defer" | "deduct";

export interface LoanLimits {
  eosAccrued: number;
  outstanding: number;
  available: number;
  enforced: boolean;
  /** قانون الدولة يُراكم له مكافأة نهاية خدمة على المنشأة */
  eosApplies: boolean;
  totalSalary: number;
  debtPercent: number;
  monthlyCap: number;
  monthlyRoom: number;
  debtExcess: DebtExcess;
  /** أقل قيمة لقرض وأقل عدد لأقساطه (قاعدة السيرفر) */
  minAmount: number;
  minInstallments: number;
}

// ─── سجل التدقيق ─────────────────────────────────────

export type AuditAction =
  | "create"
  | "update"
  | "delete"
  | "approve"
  | "reject"
  | "export"
  | "login"
  | "other";

export interface AuditChange {
  entity: string;
  entityLabel: string;
  id: string | null;
  name: string | null;
  action: "create" | "update" | "delete";
  fields: {
    field: string;
    label: string;
    from: string | null;
    to: string | null;
  }[];
}

export interface AuditLog {
  id: string;
  createdAt: string;
  actorKind: "user" | "support" | "pos" | "driver" | "system";
  userId: string | null;
  userName: string | null;
  action: AuditAction;
  module: string;
  label: string;
  method: string | null;
  path: string | null;
  entityType: string | null;
  entityId: string | null;
  entityName: string | null;
  changes: AuditChange[];
  ip: string | null;
  userAgent: string | null;
}

export interface AuditFilters {
  page?: number;
  limit?: number;
  userId?: string;
  module?: string;
  action?: AuditAction | "";
  from?: string;
  to?: string;
  search?: string;
}

/** طريقة الصرف: مع المسير، أو مباشرة بتاريخها */
export type PayoutMethod = "payroll" | "direct";
export type PayoutPaymentMethod = "cash" | "bank_transfer";

/** قرض أو سلفة كما تعرضها نافذة السداد */
export interface RepayableDebt {
  kind: "loan" | "advance";
  id: string;
  employee: string;
  status: string;
  total: number;
  paid: number;
  left: number;
  /** المبلغ المقترح تحصيله الآن */
  suggested: number;
  method: PayoutMethod;
  /** استلم الموظف المبلغ (السلفة تُصرف بعد اعتمادها) */
  handedOver: boolean;
}

/** مبلغ دفعه الموظف مباشرة خارج المسير */
export interface DebtPayment {
  id: string;
  amount: number | string;
  paymentMethod: PayoutPaymentMethod;
  paidOn: string;
  note: string | null;
  recordedByName: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
}

/** لماذا رُفض الطلب (قائمة السيرفر: approvals/reject-reasons.ts) */
export type RejectReason =
  | "coverage"
  | "workload"
  | "balance"
  | "budget"
  | "policy"
  | "documents"
  | "duplicate"
  | "mistake"
  | "withdrawn"
  | "other";

/** سبب الرفض أو الإلغاء وملاحظته */
export interface DecisionReason {
  reasonCode?: RejectReason;
  notes?: string;
}

/** قسط شهر أُجّل من قرض أو سلفة أو خصم */
export interface InstallmentDeferral {
  id: string;
  /** YYYY-MM */
  month: string;
  amount: number | string;
  reason: string;
  note: string | null;
  recordedByName: string | null;
  cancelledAt: string | null;
  createdAt: string;
}
/** ما يلزم نافذة التأجيل */
export interface DeferrableSource {
  kind: "loan" | "advance" | "deduction";
  id: string;
  employee: string;
  installment: number;
  /** أول شهر يُخصم فيه */
  firstMonth: string;
}

/** معاينة تسجيل جماعي قبل حفظه */
export interface BulkPreview {
  rows: {
    employeeId: string;
    name: string;
    code: string;
    department: string | null;
    branch: string | null;
    /** null = لا راتب مسجل له فلا تُحسب نسبته */
    amount: number | null;
  }[];
  total: number;
  withoutSalary: number;
}
export interface BulkResult {
  batchId: string;
  created: number;
  existing: number;
  total: number;
}

/** حركة في كشف حساب موظف */
export interface StatementMovement {
  date: string;
  kind: string;
  sourceId: string;
  type: "charge" | "repay" | "paid" | "deferred";
  label: string;
  detail: string | null;
  amount: number;
  balance: number;
}
export interface EmployeeStatement {
  employee: { id: string; fullName: string; employeeCode: string };
  from: string | null;
  to: string;
  opening: number;
  closing: number;
  totals: { charged: number; repaid: number; paid: number };
  open: {
    kind: string;
    id: string;
    label: string;
    total: number;
    paid: number;
    remaining: number;
  }[];
  movements: StatementMovement[];
}
