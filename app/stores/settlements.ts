import { defineStore } from "pinia";
import { ref } from "vue";
import { useApi } from "../composables/useApi";
import { useEmployeesStore } from "./employees";
import type {
  Settlement,
  SettlementPreview,
  SettlementStatement,
  ConfirmSettlementPayload,
} from "@/types";

export type { DisbursedByUser } from "@/types";

/** حقول الصرف أصبحت جزءاً من Settlement نفسه — الاسم باقٍ للتوافق */
export type SettlementWithDisbursement = Settlement;

export const useSettlementsStore = defineStore("settlements", () => {
  const api = useApi();

  // ✅ استخدام النوع المحدث
  const settlements = ref<SettlementWithDisbursement[]>([]);
  const loading = ref(false);
  const calculating = ref(false);

  /** رد الحفظ بلا بيانات الموظف: تُكمل من القائمة ليظهر اسمه في الصف فوراً */
  const withEmployee = (s: SettlementWithDisbursement) => ({
    ...s,
    employee:
      s.employee ??
      useEmployeesStore().employees.find((e) => e.id === s.employeeId),
  });

  const fetchAll = async () => {
    loading.value = true;
    try {
      const res = await api.get<SettlementWithDisbursement[]>("/settlements");
      settlements.value = res.data;
    } catch (e) {
      console.error("Failed to fetch settlements:", e);
      throw e;
    } finally {
      loading.value = false;
    }
  };

  /** الرصيد حتى `settlementDate` (غيابه = اليوم بتقويم الشركة؛ لا المستقبل) */
  const calculate = async (
    employeeId: string,
    settlementDate?: string,
  ): Promise<SettlementPreview> => {
    calculating.value = true;
    try {
      const res = await api.post<SettlementPreview>(
        `/settlements/calculate/${employeeId}`,
        settlementDate ? { settlementDate } : {},
      );
      return res.data;
    } finally {
      calculating.value = false;
    }
  };

  const confirm = async (
    payload: ConfirmSettlementPayload,
  ): Promise<SettlementWithDisbursement> => {
    const res = await api.post<SettlementWithDisbursement>(
      "/settlements/confirm",
      payload,
    );
    settlements.value.unshift(withEmployee(res.data));
    return res.data;
  };

  // ✅ دالة جديدة لتأكيد الصرف
  const disburse = async (id: string): Promise<SettlementWithDisbursement> => {
    const res = await api.patch<SettlementWithDisbursement>(
      `/settlements/${id}/disburse`,
    );
    const updated = res.data;

    // تحديث السجل في القائمة المحلية
    const idx = settlements.value.findIndex((s) => s.id === id);
    if (idx !== -1) {
      settlements.value[idx] = withEmployee(updated);
    }
    return updated;
  };

  const getByEmployee = async (
    employeeId: string,
  ): Promise<SettlementWithDisbursement | null> => {
    try {
      const res = await api.get<SettlementWithDisbursement>(
        `/settlements/employee/${employeeId}`,
      );
      return res.data;
    } catch {
      return null;
    }
  };

  /** كشف ما يستحقه الموظف لو سُوّي رصيده كاملاً في يوم (بلا حفظ) */
  const previewStatement = async (employeeId: string, date?: string) =>
    (
      await api.get<SettlementStatement>(
        `/settlements/statement/${employeeId}${date ? `?settlementDate=${date}` : ""}`,
      )
    ).data;

  /** كشف تسوية مؤكدة كما حُفظ يومها */
  const fetchStatement = async (id: string) =>
    (await api.get<SettlementStatement>(`/settlements/${id}/statement`)).data;

  const exportData = async (type: "excel" | "pdf") => {
    await api.download(
      `/settlements/export/${type}`,
      `settlements_report_${todayStamp()}.${reportExtension(type)}`,
    );
  };

  const reset = () => {
    settlements.value = [];
    loading.value = false;
    calculating.value = false;
  };

  return {
    settlements,
    loading,
    calculating,
    fetchAll,
    calculate,
    confirm,
    disburse, // ✅ تصدير الدالة الجديدة
    getByEmployee,
    previewStatement,
    fetchStatement,
    exportData,
    reset,
  };
});
