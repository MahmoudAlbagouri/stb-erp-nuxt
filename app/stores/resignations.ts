// stores/resignations.ts
import { defineStore } from "pinia";
import { ref } from "vue";
import { useAccess } from "../composables/useAccess";
import { useApi } from "../composables/useApi";
import { useAuthStore } from "./auth";

export enum ResignationStatus {
  PENDING = "pending",
  APPROVED = "approved",
  REJECTED = "rejected",
  CANCELLED = "cancelled",
}

export interface ResignationRequest {
  id: string;
  employeeId: string;
  requestDate: string;
  lastWorkingDay: string;
  reason: string;
  status: ResignationStatus;
  managerNotes?: string;
  decisionDate?: string;
  createdAt: string;
  employee?: {
    id: string;
    fullName: string;
    employeeCode: string;
    deletedAt?: string | null;
  };
}

export const useResignationStore = defineStore("resignations", () => {
  const api = useApi();
  const auth = useAuthStore();
  const { can, P } = useAccess();
  const requests = ref<ResignationRequest[]>([]);
  const loading = ref(false);

  // ✅ جلب جميع الطلبات (للمدراء)
  const fetchAll = async (status?: ResignationStatus) => {
    loading.value = true;
    try {
      const res = await api.get<ResignationRequest[]>(
        `/resignations${status ? `?status=${status}` : ""}`,
      );
      requests.value = res.data;
    } catch (error) {
      console.error("Failed to fetch all resignations:", error);
    } finally {
      loading.value = false;
    }
  };

  // ✅ جلب طلبات الموظف الحالي فقط (المسار الجديد)
  const fetchMyRequests = async () => {
    loading.value = true;
    try {
      const res = await api.get<ResignationRequest[]>(
        "/resignations/my-requests",
      );
      requests.value = res.data;
    } catch (error) {
      console.error("Failed to fetch my requests:", error);
    } finally {
      loading.value = false;
    }
  };

  /** كل الطلبات لمن يراها، وإلا طلباتي (إن كان لي ملف موظف) */
  const refresh = async () => {
    if (can(P.RESIGNATION_VIEW_ALL)) return fetchAll();
    if (auth.employeeId) return fetchMyRequests();
    requests.value = [];
  };

  const exportData = async (type: "excel" | "pdf", status = "") => {
    await api.download(
      `/resignations/export/${type}${toQueryString({ status })}`,
      `resignations_${todayStamp()}.${reportExtension(type)}`,
    );
  };

  const create = async (data: { lastWorkingDay: string; reason: string }) => {
    const res = await api.post<ResignationRequest>(
      "/resignations/my-request",
      data,
    );
    await refresh();
    return res.data;
  };

  const cancelMyRequest = async () => {
    const res = await api.post<ResignationRequest>(
      "/resignations/my-request/cancel",
    );
    await refresh();
    return res.data;
  };

  const makeDecision = async (
    id: string,
    newStatus: ResignationStatus.APPROVED | ResignationStatus.REJECTED,
    managerNotes?: string,
  ) => {
    const res = await api.post<ResignationRequest>(
      `/resignations/${id}/decision`,
      { newStatus, managerNotes },
    );
    await refresh();
    return res.data;
  };

  const reset = () => {
    requests.value = [];
    loading.value = false;
  };

  return {
    requests,
    loading,
    fetchAll,
    refresh,
    exportData,
    create,
    cancelMyRequest,
    makeDecision,
    reset,
  };
});
