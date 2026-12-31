// stores/advances.ts
import { defineStore } from "pinia";
import { ref } from "vue";
import { useApi } from "../composables/useApi";
import type { DecisionReason, PayoutPaymentMethod } from "@/types/hr";
import type { Advance, AdvanceStatus, CreateAdvancePayload } from "@/types";

export type { CreateAdvancePayload };

export const useAdvancesStore = defineStore("advances", () => {
  const api = useApi();
  const advances = ref<Advance[]>([]);
  const loading = ref(false);

  const fetchAll = async () => {
    loading.value = true;
    try {
      const res = await api.get<Advance[]>("/advances");
      advances.value = res.data;
    } catch (error) {
      console.error("Failed to fetch advances:", error);
    } finally {
      loading.value = false;
    }
  };

  const createMyAdvance = async (payload: CreateAdvancePayload) => {
    const res = await api.post<Advance>("/advances/my-advances", payload);
    await fetchAll();
    return res.data;
  };

  const createForEmployee = async (
    employeeId: string,
    payload: CreateAdvancePayload,
  ) => {
    const res = await api.post<Advance>(
      `/advances/admin/${employeeId}`,
      payload,
    );
    await fetchAll();
    return res.data;
  };

  const updateStatus = async (
    id: string,
    status: AdvanceStatus,
    reason: DecisionReason = {},
  ) => {
    const res = await api.patch<Advance>(`/advances/${id}/status`, {
      status,
      ...reason,
    });
    await fetchAll();
    return res.data;
  };

  /** المبلغ سُلّم للموظف: منه يبدأ خصم السداد */
  const disburse = async (id: string, paymentMethod: PayoutPaymentMethod) => {
    await api.patch(`/advances/${id}/disburse`, { paymentMethod });
    await fetchAll();
  };

  /** إلغاء معتمد لم يُسدَّد منه شيء */
  const cancel = async (
    id: string,
    payload: DecisionReason & { refundMethod?: PayoutPaymentMethod },
  ) => {
    await api.patch(`/advances/${id}/cancel`, payload);
    await fetchAll();
  };

  // ✅ التصدير الجماعي
  const exportData = async (type: "excel" | "pdf") => {
    await api.download(
      `/advances/export/${type}`,
      `advances_report_${todayStamp()}.${reportExtension(type)}`,
    );
  };

  // ✅ التصدير الفردي
  const exportSingle = async (id: string, type: "excel" | "pdf") => {
    await api.download(
      `/advances/${id}/export/${type}`,
      `advance_${id}_${todayStamp()}.${reportExtension(type)}`,
    );
  };

  const reset = () => {
    advances.value = [];
    loading.value = false;
  };

  return {
    advances,
    loading,
    fetchAll,
    createMyAdvance,
    createForEmployee,
    updateStatus,
    disburse,
    cancel,
    exportData,
    exportSingle,
    reset,
  };
});
