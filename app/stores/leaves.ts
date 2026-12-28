// stores/leaves.ts
import { defineStore } from "pinia";
import { useApi } from "../composables/useApi";
import type {
  LeaveRequest,
  LeaveBalance,
  CreateLeavePayload,
  SetBalancePayload,
  EmployeeLeaveSummary,
  CompanyLeaveType,
  LeaveTypePayload,
  LeaveTypeTemplateView,
  LeaveTypeBalance,
  LeaveAllowanceHistory,
  LeaveAllowancePayload,
} from "@/types";
import { ref } from "vue";

export const useLeavesStore = defineStore("leaves", () => {
  const api = useApi();
  const requests = ref<LeaveRequest[]>([]);
  const balances = ref<LeaveBalance[]>([]);
  const loading = ref(false);
  /** أنواع إجازات الشركة كلها (الموقوف معها) */
  const types = ref<CompanyLeaveType[]>([]);

  const fetchAll = async () => {
    loading.value = true;
    try {
      const res = await api.get<LeaveRequest[]>("/leaves");
      requests.value = res.data;
    } catch (error) {
      console.error("Failed to fetch leaves:", error);
    } finally {
      loading.value = false;
    }
  };

  const createMyLeave = async (payload: CreateLeavePayload) => {
    const res = await api.post<LeaveRequest>("/leaves/my-leaves", payload);
    await fetchAll();
    return res.data;
  };

  const createAdminLeave = async (
    employeeId: string,
    payload: CreateLeavePayload,
  ) => {
    const res = await api.post<LeaveRequest>(
      `/leaves/admin/${employeeId}`,
      payload,
    );
    await fetchAll();
    return res.data;
  };

  const updateStatus = async (id: string, status: "approved" | "rejected") => {
    const res = await api.patch<LeaveRequest>(`/leaves/${id}/status`, {
      status,
    });
    await fetchAll();
    return res.data;
  };

  // سجل بدل الإجازة: كل عملية تعيد السجل محدّثاً
  const fetchAllowance = async (employeeId: string) =>
    (await api.get<LeaveAllowanceHistory>(`/leaves/allowance/${employeeId}`))
      .data;
  const addAllowance = async (
    employeeId: string,
    payload: LeaveAllowancePayload,
  ) =>
    (
      await api.post<LeaveAllowanceHistory>(
        `/leaves/allowance/${employeeId}`,
        payload,
      )
    ).data;
  const updateAllowance = async (
    changeId: string,
    payload: Partial<LeaveAllowancePayload>,
  ) =>
    (
      await api.patch<LeaveAllowanceHistory>(
        `/leaves/allowance/changes/${changeId}`,
        payload,
      )
    ).data;
  const removeAllowance = async (changeId: string) =>
    (
      await api.del<LeaveAllowanceHistory>(
        `/leaves/allowance/changes/${changeId}`,
      )
    ).data;

  const setBalance = async (payload: SetBalancePayload) => {
    const res = await api.post<LeaveBalance>("/leaves/balance", payload);
    return res.data;
  };

  const getAccrualDetails = async (employeeId: string) => {
    try {
      const res = await api.get(`/leaves/accrual/${employeeId}`);
      return res.data;
    } catch (error) {
      console.error("Failed to fetch accrual details:", error);
      return null;
    }
  };

  // ✅ ملخص إجازات الموظف لصفحة تفاصيل الموظف
  // (الفعلي المستهلك + الرصيد المتبقي + عدد أيام كل طلب)
  const getEmployeeLeaveSummary = async (employeeId: string) => {
    try {
      const res = await api.get<EmployeeLeaveSummary>(
        `/leaves/summary/${employeeId}`,
      );
      return res.data;
    } catch (error) {
      console.error("Failed to fetch employee leave summary:", error);
      return null;
    }
  };

  // ✅ التصدير الجماعي
  const exportData = async (type: "excel" | "pdf") => {
    await api.download(
      `/leaves/export/${type}`,
      `leaves_report_${todayStamp()}.${reportExtension(type)}`,
    );
  };

  // ✅ التصدير الفردي
  const exportSingle = async (id: string, type: "excel" | "pdf") => {
    await api.download(
      `/leaves/${id}/export/${type}`,
      `leave_${id}_${todayStamp()}.${reportExtension(type)}`,
    );
  };

  // ─── أنواع الإجازات ───────────────────────────────────

  /** `self`: ما يطلبه الموظف لنفسه من الفعّال، `active`: الفعّال كله */
  const fetchTypes = async (scope?: "self" | "active") => {
    const res = await api.get<CompanyLeaveType[]>(
      `/leaves/types${scope ? `?scope=${scope}` : ""}`,
    );
    if (!scope) types.value = res.data;
    return res.data;
  };

  const fetchTemplates = async () =>
    (
      await api.get<{ reviewed: boolean; templates: LeaveTypeTemplateView[] }>(
        "/leaves/types/templates",
      )
    ).data;

  const applyTemplates = async (codes: string[]) => {
    await api.post("/leaves/types/templates", { codes });
    await fetchTypes();
  };

  const createType = async (payload: LeaveTypePayload) => {
    const res = await api.post<CompanyLeaveType>("/leaves/types", payload);
    await fetchTypes();
    return res.data;
  };

  const updateType = async (id: string, payload: LeaveTypePayload) => {
    const res = await api.patch<CompanyLeaveType>(
      `/leaves/types/${id}`,
      payload,
    );
    await fetchTypes();
    return res.data;
  };

  const removeType = async (id: string) => {
    await api.del(`/leaves/types/${id}`);
    await fetchTypes();
  };

  /** أرصدتي من كل نوع أطلبه بنفسي */
  const myBalances = async () =>
    (await api.get<LeaveTypeBalance[]>("/leaves/my-balances")).data;

  /** أرصدة موظف من كل أنواع الشركة الفعّالة */
  const employeeBalances = async (employeeId: string) =>
    (await api.get<LeaveTypeBalance[]>(`/leaves/balances/${employeeId}`)).data;

  const reset = () => {
    requests.value = [];
    balances.value = [];
    types.value = [];
    loading.value = false;
  };

  return {
    requests,
    balances,
    loading,
    fetchAll,
    createMyLeave,
    createAdminLeave,
    updateStatus,
    setBalance,
    fetchAllowance,
    addAllowance,
    updateAllowance,
    removeAllowance,
    getAccrualDetails,
    getEmployeeLeaveSummary,
    exportData,
    exportSingle,
    types,
    fetchTypes,
    fetchTemplates,
    applyTemplates,
    createType,
    updateType,
    removeType,
    myBalances,
    employeeBalances,
    reset,
  };
});
