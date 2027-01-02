import type {
  InsuranceLine,
  LevyLine,
  TaxCalculation,
  TaxStatement,
} from "@/types/labor";
import { defineStore } from "pinia";
import { ref } from "vue";
import { useApi } from "../composables/useApi";
import type { DisbursedByUser, Employee } from "@/types";

export type { DisbursedByUser };

// ✅ تم تحديث الحقول لتطابق التفصيل الجديد في PayrollItem (الباك إند)
export interface PayrollItem {
  id: string;
  payrollId: string;
  employeeId: string;

  // المستحقات
  basicSalary: string;
  housingAllowance: string;
  transportAllowance: string;
  otherAllowances: string;
  overtimeAmount: string;
  bonusesAmount: string; // إجمالي المكافآت المستحقة (مصروفة سلفاً + غير مصروفة)
  settlementsAmount: string; // إجمالي التسويات/بدل الإجازات المستحقة
  eosAmount: string; // مكافأة نهاية الخدمة المستحقة هذا الشهر

  // المدفوعات المسبقة (تُخصم من الصافي لمنع الازدواجية)
  prepaidBonuses: string;
  prepaidSettlements: string;
  prepaidAllowances: string;
  prepaidEos?: string;

  // التأمينات بقانون دولة الشركة ونسبة شهر المسير
  insuranceBase?: string;
  /** حصة الموظف: تُخصم من صافيه */
  insuranceDeduction?: string;
  /** حصة المنشأة: مصروف عليها */
  insuranceEmployer?: string;
  /** فروعها وقت المسير */
  insuranceLines?: InsuranceLine[] | null;
  /** ضريبة الدخل (سالبة = رد ما زاد خصمه)، وكيف حُسبت */
  incomeTax?: string;
  incomeTaxCalc?: TaxCalculation | null;
  /** استقطاعات قانونية أخرى (صندوق الشهداء) */
  leviesDeduction?: string;
  levyLines?: LevyLine[] | null;
  /** أقساط وسلف رُحّلت لأن الخصم بلغ حده */
  deferredDebt?: string;
  /** ما خُصم من الأقساط فوق الحد الشهري */
  debtOverLimit?: string;

  /** كل مكافأة وبدل إجازة ونهاية خدمة وخصم بعينه (فارغ: مسير أقدم) */
  payLines?:
    | {
        kind: "bonus" | "settlement" | "eos" | "deduction";
        id: string;
        label: string;
        amount: number;
        /** ما لم يتسع له الراتب من الخصم ورُحّل */
        deferred?: number;
        direct?: boolean;
        installment?: number;
        installments?: number;
      }[]
    | null;
  /** ما خُصم من كل قرض وسلفة */
  breakdown?:
    | {
        kind: "loan" | "advance";
        id: string;
        amount: number;
        installment?: number;
        installments?: number;
        remaining?: number;
      }[]
    | null;

  // الخصومات
  loanDeduction: string;
  advanceDeduction: string;
  unpaidLeaveDeduction: string;
  otherDeductions: string;

  // من الحضور (حسب إعدادات الحضور للشركة)
  absenceDays: number;
  absenceDeduction: string;
  /** دقائق التأخير والانصراف المبكر */
  lateMinutes: number;
  lateDeduction: string;
  overtimeMinutes: number;
  /** الإضافي بنوعه كما سُعِّر (يوم عمل، ليل، راحة، عطلة) */
  overtimeLines?: OvertimeLine[] | null;

  /** أول وآخر يوم صُرف عنهما والأيام (التحاق أو إنهاء خدمة خلال الشهر) */
  paidFrom?: string | null;
  paidTo?: string | null;
  paidDays?: number | null;

  netSalary: string;
  notes: string | null;
  /** null لموظف لم يعد له ملف */
  employee: (Employee & { deletedAt?: string | null }) | null;
}

export type OvertimeKind = "normal" | "night" | "rest_day" | "holiday";

export const OVERTIME_KIND_LABELS: Record<OvertimeKind, string> = {
  normal: "إضافي يوم عمل",
  night: "إضافي ليلي",
  rest_day: "عمل في يوم الراحة",
  holiday: "عمل في عطلة رسمية",
};

export interface OvertimeLine {
  kind: OvertimeKind;
  minutes: number;
  percent: number;
  amount: number;
}

/** company = كل الشركة، branch = فرع، final = مسير نهائي لموظفين بأعينهم */
export type PayrollScope = "company" | "branch" | "final";

export const PAYROLL_SCOPE_LABELS: Record<PayrollScope, string> = {
  company: "الشركة",
  branch: "فرع",
  final: "مسير نهائي",
};

export interface GeneratePayrollOptions {
  branchId?: string;
  employeeIds?: string[];
}

export interface PayrollDetail {
  id: string;
  month: number;
  year: number;
  scope?: PayrollScope;
  branchId?: string | null;
  totalNetSalary: string;
  paymentDate: string;
  tenantId: string;
  generatedAt: string;
  isDisbursed: boolean;
  disbursedAt?: string;
  disbursedBy?: DisbursedByUser;
  items: PayrollItem[];
}

/** مراجعة المسير قبل صرفه (GET /payroll/:id/review) */
export interface PayrollChange {
  employeeId: string;
  name: string;
  code: string;
  kind: "up" | "down" | "new" | "left";
  previousNet: number | null;
  net: number | null;
  difference: number;
  reasons: { label: string; amount: number }[];
}

export interface PayrollIssue {
  kind: string;
  severity: "danger" | "warning" | "info";
  employeeId: string;
  name: string;
  code: string;
  detail: string;
}

export interface PayrollReview {
  payrollId: string;
  previous: { month: number; year: number; net: number; count: number } | null;
  net: number;
  count: number;
  unchanged: number;
  changes: PayrollChange[];
  issues: PayrollIssue[];
  outside: { employeeId: string; name: string; code: string }[];
  pending: { leaves: number; bonuses: number; deductions: number };
}

/** صيغة ملف رواتب البنك */
export type BankFileFormat = "uae_sif" | "sa_wps" | "csv";

export const BANK_FILE_FORMAT_LABELS: Record<BankFileFormat, string> = {
  uae_sif: "حماية الأجور — الإمارات (SIF)",
  sa_wps: "حماية الأجور — السعودية (مُدد)",
  csv: "كشف بنكي عام (CSV)",
};

/** فحص ملف البنك قبل إصداره (GET /payroll/:id/bank-file/check) */
export interface BankFileCheck {
  format: BankFileFormat;
  label: string;
  /** لا نقص: يصدر الملف كاملاً */
  ready: boolean;
  count: number;
  total: number;
  /** ما ينقص المنشأة (employeeId = null) أو كل موظف */
  issues: { employeeId: string | null; name: string | null; missing: string[] }[];
  /** يُصرف لهم خارج الملف */
  excluded: { employeeId: string; name: string; reason: string }[];
}

/** ملف بنك صدر لمسير */
export interface BankFileRecord {
  id: string;
  format: BankFileFormat;
  fileName: string;
  employeeCount: number;
  total: number;
  skippedCount: number;
  createdAt: string;
}

export interface PayrollSummary {
  id: string;
  month: number;
  year: number;
  scope?: PayrollScope;
  branchId?: string | null;
  totalNetSalary: string;
  paymentDate: string;
  generatedAt: string;
  isDisbursed: boolean;
  disbursedAt?: string;
  disbursedBy?: DisbursedByUser;
  items?: PayrollItem[];
  /** إجمالي الخصومات (إن أعاده الباك إند) */
  totalDeductions?: number | string;
}

export const usePayrollStore = defineStore("payroll", () => {
  const api = useApi();
  const payrolls = ref<PayrollSummary[]>([]);
  const loading = ref(false);
  const error = ref<string | null>(null);

  const fetchAll = async (year?: number, month?: number) => {
    loading.value = true;
    error.value = null;
    try {
      const res = await api.get<PayrollSummary[]>(
        `/payroll${toQueryString({ year, month: year ? month : undefined })}`,
      );
      payrolls.value = res.data ?? [];
    } catch (e) {
      error.value = getErrorMessage(e);
    } finally {
      loading.value = false;
    }
  };

  /** مسير الشهر للشركة، أو لفرع، أو مسير نهائي لموظفين بأعينهم */
  const generate = async (
    month: number,
    year: number,
    options: GeneratePayrollOptions = {},
  ) => {
    const res = await api.post<PayrollSummary>(
      `/payroll/generate/${month}/${year}`,
      options,
    );
    const newItem = res.data;
    payrolls.value.unshift(newItem);
    return newItem;
  };

  // ✅ دالة جديدة لتأكيد الصرف
  const disburse = async (id: string) => {
    const res = await api.patch<PayrollSummary>(`/payroll/${id}/disburse`);
    const updated = res.data;

    // تحديث السجل في القائمة المحلية
    const idx = payrolls.value.findIndex((p) => p.id === id);
    if (idx !== -1) {
      payrolls.value[idx] = { ...payrolls.value[idx], ...updated };
    }
    return updated;
  };

  /** حذف مسودة لم تُصرف، ليُعاد إعداد شهرها */
  const removeDraft = async (id: string) => {
    await api.del(`/payroll/${id}`);
    payrolls.value = payrolls.value.filter((p) => p.id !== id);
  };

  const exportData = async (
    type: "excel" | "pdf",
    month: number,
    year: number,
  ) => {
    await api.download(
      `/payroll/export/${type}/${month}/${year}`,
      `payroll_${year}_${month}.${reportExtension(type)}`,
    );
  };

  /** تصدير مسير واحد (فرع أو نهائي) لا الشهر كله */
  const exportOne = async (
    id: string,
    type: "excel" | "pdf",
    month: number,
    year: number,
  ) => {
    await api.download(
      `/payroll/${id}/export/${type}`,
      `payroll_${year}_${month}_${id.slice(0, 8)}.${reportExtension(type)}`,
    );
  };

  const fetchById = async (id: string): Promise<PayrollDetail> => {
    loading.value = true;
    try {
      const res = await api.get<PayrollDetail | null>(`/payroll/${id}`);
      if (!res.data) throw new Error("بيانات المسير غير متوفرة");
      return res.data;
    } catch (e) {
      error.value = getErrorMessage(e);
      throw e;
    } finally {
      loading.value = false;
    }
  };

  const review = async (id: string) =>
    (await api.get<PayrollReview>(`/payroll/${id}/review`)).data;

  // ─── ملفات البنوك ───────────────────────────────────

  const checkBankFile = async (id: string, format: BankFileFormat) =>
    (
      await api.get<BankFileCheck>(
        `/payroll/${id}/bank-file/check?format=${format}`,
      )
    ).data;

  /** يصدر الملف باسمه من السيرفر (اسم SIF جزء من الصيغة) */
  const downloadBankFile = async (
    id: string,
    format: BankFileFormat,
    skipInvalid = false,
  ) => {
    await api.download(
      `/payroll/${id}/bank-file?format=${format}${skipInvalid ? "&skipInvalid=true" : ""}`,
      `bank_${format}_${id.slice(0, 8)}.${format === "uae_sif" ? "SIF" : "csv"}`,
      { preferServerName: true },
    );
  };

  const bankFiles = async (id: string) =>
    (await api.get<BankFileRecord[]>(`/payroll/${id}/bank-files`)).data;

  /** كشف ضريبة الرواتب لسنة: ما يُورَّد كل شهر وتسوية كل موظف */
  const taxStatement = async (year: number) =>
    (await api.get<TaxStatement>(`/payroll-tax/${year}`)).data;

  const reset = () => {
    payrolls.value = [];
    loading.value = false;
    error.value = null;
  };

  return {
    payrolls,
    loading,
    error,
    fetchAll,
    generate,
    disburse, // ✅ تصدير الدالة الجديدة
    removeDraft,
    exportData,
    exportOne,
    fetchById,
    review,
    taxStatement,
    checkBankFile,
    downloadBankFile,
    bankFiles,
    reset,
  };
});
