// stores/salaries.ts
import { defineStore } from "pinia";
import { ref } from "vue";
import { useApi } from "../composables/useApi";
import type {
  Salary,
  CreateSalaryPayload,
  UpdateSalaryPayload,
  SalaryHistory,
  SalaryChangePayload,
} from "@/types";

export const useSalariesStore = defineStore("salaries", () => {
  const api = useApi();
  const salaries = ref<Salary[]>([]);
  const loading = ref(false);

  const fetchAll = async () => {
    loading.value = true;
    try {
      const res = await api.get<Salary[]>("/salaries");
      salaries.value = res.data;
    } catch (error) {
      console.error("Failed to fetch salaries:", error);
    } finally {
      loading.value = false;
    }
  };

  const create = async (payload: CreateSalaryPayload) => {
    const res = await api.post<Salary>("/salaries", payload);
    await fetchAll();
    return res.data;
  };

  const update = async (id: string, payload: UpdateSalaryPayload) => {
    const res = await api.patch<Salary>(`/salaries/${id}`, payload);
    await fetchAll();
    return res.data;
  };

  // سجل الراتب: كل عملية تعيد السجل محدّثاً (والراتب الحالي قد يتغيّر معه)
  const fetchHistory = async (salaryId: string) =>
    (await api.get<SalaryHistory>(`/salaries/${salaryId}/changes`)).data;

  const addChange = async (salaryId: string, payload: SalaryChangePayload) => {
    const res = await api.post<SalaryHistory>(
      `/salaries/${salaryId}/changes`,
      payload,
    );
    await fetchAll();
    return res.data;
  };

  const updateChange = async (
    changeId: string,
    payload: Partial<SalaryChangePayload>,
  ) => {
    const res = await api.patch<SalaryHistory>(
      `/salaries/changes/${changeId}`,
      payload,
    );
    await fetchAll();
    return res.data;
  };

  const removeChange = async (changeId: string) => {
    const res = await api.del<SalaryHistory>(`/salaries/changes/${changeId}`);
    await fetchAll();
    return res.data;
  };

  // ✅ التصدير الجماعي
  const exportData = async (type: "excel" | "pdf") => {
    await api.download(
      `/salaries/export/${type}`,
      `salaries_report_${todayStamp()}.${reportExtension(type)}`,
    );
  };

  // ✅ التصدير الفردي
  const exportSingle = async (id: string, type: "excel" | "pdf") => {
    await api.download(
      `/salaries/${id}/export/${type}`,
      `salary_${id}_${todayStamp()}.${reportExtension(type)}`,
    );
  };

  const reset = () => {
    salaries.value = [];
    loading.value = false;
  };

  return {
    salaries,
    loading,
    fetchAll,
    create,
    update,
    fetchHistory,
    addChange,
    updateChange,
    removeChange,
    exportData,
    exportSingle,
    reset,
  };
});
