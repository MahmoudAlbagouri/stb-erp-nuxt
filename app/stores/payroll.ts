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

  netSalary: string;
  notes: string | null;
  employee: Employee;
}

export interface PayrollDetail {
  id: string;
  month: number;
  year: number;
  totalNetSalary: string;
  paymentDate: string;
  tenantId: string;
  generatedAt: string;
  isDisbursed: boolean;
  disbursedAt?: string;
  disbursedBy?: DisbursedByUser;
  items: PayrollItem[];
}

export interface PayrollSummary {
  id: string;
  month: number;
  year: number;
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

  const generate = async (month: number, year: number) => {
    const res = await api.post<PayrollSummary>(
      `/payroll/generate/${month}/${year}`,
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
    fetchById,
    taxStatement,
    reset,
  };
});
