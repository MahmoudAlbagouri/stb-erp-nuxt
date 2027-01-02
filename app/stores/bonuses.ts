// stores/bonuses.ts
import { defineStore } from "pinia";
import { ref } from "vue";
import { useApi } from "../composables/useApi";
import type { DecisionReason, PayoutPaymentMethod } from "@/types/hr";

import { BonusStatus, type Bonus, type DisbursedByUser } from "@/types";

export { BonusStatus };
export type { Bonus, DisbursedByUser };

export const useBonusStore = defineStore("bonuses", () => {
  const api = useApi();
  const bonuses = ref<Bonus[]>([]);
  const loading = ref(false);

  const fetchAll = async () => {
    loading.value = true;
    try {
      const res = await api.get<Bonus[]>("/bonuses");
      bonuses.value = res.data;
    } finally {
      loading.value = false;
    }
  };

  const create = async (data: Partial<Bonus>) => {
    const res = await api.post<Bonus>("/bonuses", data);
    // إعادة التحميل تأتي ببيانات الموظف؛ رد الحفظ لا يحملها
    await fetchAll();
    return res.data;
  };

  const update = async (id: string, data: Partial<Bonus>) => {
    const res = await api.patch<Bonus>(`/bonuses/${id}`, data);
    const index = bonuses.value.findIndex((b) => b.id === id);
    if (index !== -1) bonuses.value[index] = res.data;
    return res.data;
  };

  // ✅ دالة جديدة لتحديث الحالة
  const updateStatus = async (
    id: string,
    status: BonusStatus,
    reason: DecisionReason = {},
  ) => {
    const res = await api.patch<Bonus>(`/bonuses/${id}/status`, {
      status,
      ...reason,
    });
    const index = bonuses.value.findIndex((b) => b.id === id);
    if (index !== -1) bonuses.value[index] = res.data;
    return res.data;
  };

  /** صرف الآن خارج المسير */
  const disburse = async (id: string, paymentMethod: PayoutPaymentMethod) => {
    const res = await api.patch<Bonus>(`/bonuses/${id}/disburse`, {
      paymentMethod,
    });
    const index = bonuses.value.findIndex((b) => b.id === id);
    if (index !== -1)
      bonuses.value[index] = { ...bonuses.value[index], ...res.data };
    return res.data;
  };

  /** قرار واحد لكل المعلّق من تسجيل جماعي */
  const decideBatch = async (
    batchId: string,
    status: BonusStatus,
    reason: DecisionReason = {},
  ) => {
    await api.patch(`/bonuses/bulk/${batchId}/status`, { status, ...reason });
    await fetchAll();
  };

  const remove = async (id: string) => {
    await api.del(`/bonuses/${id}`);
    bonuses.value = bonuses.value.filter((b) => b.id !== id);
  };

  // ✅ التصدير الجماعي
  const exportData = async (type: "excel" | "pdf") => {
    await api.download(
      `/bonuses/export/${type}`,
      `bonuses_report_${todayStamp()}.${reportExtension(type)}`,
    );
  };

  // ✅ التصدير الفردي
  const exportSingle = async (id: string, type: "excel" | "pdf") => {
    await api.download(
      `/bonuses/${id}/export/${type}`,
      `bonus_${id}_${todayStamp()}.${reportExtension(type)}`,
    );
  };

  const reset = () => {
    bonuses.value = [];
    loading.value = false;
  };

  return {
    reset,
    bonuses,
    loading,
    fetchAll,
    create,
    update,
    updateStatus,
    disburse,
    decideBatch,
    remove,
    exportData,
    exportSingle,
  };
});
