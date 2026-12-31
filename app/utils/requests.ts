// utils/requests.ts — تسميات الطلبات ومسار اعتمادها، والوصول لطلب من رابط
import type {
  ApprovalCapacity,
  ApprovalStep,
  RejectReason,
  RequestType,
} from "../types/hr";
import { formatCurrency, formatDate, formatDateTime } from "./format";

export const REQUEST_TYPE_LABEL: Record<RequestType, string> = {
  leave: "إجازة",
  advance: "سلفة",
  loan: "قرض",
  resignation: "استقالة",
  attendance: "حضور",
  bonus: "مكافأة",
  deduction: "خصم",
};

export const REQUEST_STATUS: Record<string, { label: string; badge: string }> =
  {
    pending: { label: "بانتظار الاعتماد", badge: "badge--pending" },
    approved: { label: "معتمد", badge: "badge--active" },
    active: { label: "معتمد", badge: "badge--active" },
    rejected: { label: "مرفوض", badge: "badge--terminated" },
    completed: { label: "مكتمل", badge: "badge--system" },
    paid: { label: "مكتمل", badge: "badge--system" },
    cancelled: { label: "مسحوب", badge: "badge--inactive" },
  };

export const requestStatus = (status: string) =>
  REQUEST_STATUS[status] ?? { label: status, badge: "badge--inactive" };

/** بأي صفة قرّر */
export const CAPACITY_LABEL: Record<ApprovalCapacity, string> = {
  manager: "المدير المباشر",
  upper_manager: "مدير أعلى في الهيكل",
  department_head: "مدير القسم",
  substitute: "بديل عن المدير في إجازته",
  permission: "صاحب صلاحية الاعتماد",
  admin: "مدير الشركة",
  self: "صاحب الطلب",
};

export const stepTitle = (step: ApprovalStep): string => {
  if (step.kind === "submitted") return "تقديم الطلب";
  if (step.kind === "final") return "الاعتماد النهائي";
  return step.level && step.level > 1
    ? `مدير المستوى ${step.level}`
    : "المدير المباشر";
};

export const SUBSTITUTE_MODE_LABEL: Record<string, string> = {
  none: "بلا صلاحيات إضافية",
  same: "نفس صلاحيات الغائب",
  custom: "صلاحيات محددة",
};

export const PAYOUT_METHOD_LABEL: Record<string, string> = {
  payroll: "مع مسير الرواتب",
  direct: "مباشرة بتاريخها",
};

/** سداد القروض والسلف */
export const REPAYMENT_METHOD_LABEL: Record<string, string> = {
  payroll: "من المسير",
  direct: "تحصيل مباشر",
};

interface PaidRow {
  isDisbursed?: boolean;
  disbursedAt?: string | null;
  paidPayroll?: { month: number; year: number } | null;
}

/** صُرف: مباشرة، أو مع مسير */
export const isPaidOut = (row: PaidRow): boolean =>
  !!row.isDisbursed || !!row.paidPayroll;

/** كيف صُرف: «مع مسير ديسمبر 2026» أو تاريخ صرفه المباشر */
export const paidOutText = (row: PaidRow): string =>
  row.paidPayroll
    ? `مع مسير ${monthYearLabel(row.paidPayroll.month, row.paidPayroll.year)}`
    : row.disbursedAt
      ? `مباشرة ${formatDate(row.disbursedAt)}`
      : "";

/** قيمة حقل في تفاصيل الطلب بصيغتها */
export const requestFieldValue = (field: {
  value: string | number | null;
  format?: string;
}): string => {
  if (field.value === null || field.value === "") return "—";
  switch (field.format) {
    case "money":
      return formatCurrency(field.value);
    case "date":
      return formatDate(`${String(field.value).slice(0, 10)}T00:00:00`);
    case "datetime":
      return formatDateTime(field.value);
    default:
      return String(field.value);
  }
};

const TYPES = Object.keys(REQUEST_TYPE_LABEL);

/** «leave:uuid» من الرابط (?open=) إلى طلب، أو null */
export const parseRequestRef = (
  value: unknown,
): { type: RequestType; id: string } | null => {
  if (typeof value !== "string") return null;
  const [type, id] = value.split(":");
  return type && id && TYPES.includes(type)
    ? { type: type as RequestType, id }
    : null;
};

/** أسباب الرفض الثابتة (مرآة السيرفر) */
export const REJECT_REASON_LABEL: Record<RejectReason, string> = {
  coverage: "لا بديل يغطي مكانه",
  workload: "ضغط عمل في هذه الفترة",
  balance: "الرصيد أو السقف لا يسمح",
  budget: "لا تتسع له الميزانية",
  policy: "يخالف سياسة الشركة",
  documents: "مستندات ناقصة",
  duplicate: "طلب مكرر",
  mistake: "سُجّل بالخطأ",
  withdrawn: "لم يعد الموظف يحتاجه",
  other: "سبب آخر",
};
