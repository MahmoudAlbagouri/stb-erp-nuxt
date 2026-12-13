// stores/eos.ts
import { defineStore } from "pinia";
import { ref } from "vue";
import { useApi } from "../composables/useApi";
import { useEmployeesStore } from "./employees";

export enum EOSReason {
  RESIGNATION = "استقالة",
  TERMINATION = "فسخ عقد",
  CONTRACT_END = "انتهاء عقد",
  RETIREMENT = "تقاعد",
  OTHER = "أخرى",
}

import type { EndOfService } from "@/types";
import type { EosPreview } from "@/types/labor";

export type { EndOfService };

export const useEOSStore = defineStore("eos", () => {
  const api = useApi();
  const records = ref<EndOfService[]>([]);
  const loading = ref(false);

  /** رد الحفظ بلا بيانات الموظف: تُكمل من القائمة ليظهر اسمه في البطاقة فوراً */
  const withEmployee = (r: EndOfService): EndOfService => ({
    ...r,
    employee:
      r.employee ??
      useEmployeesStore().employees.find((e) => e.id === r.employeeId),
  });

  const fetchAll = async () => {
    loading.value = true;
    try {
      const res = await api.get<EndOfService[]>("/eos");
      records.value = res.data;
    } finally {
      loading.value = false;
    }
  };

  const create = async (data: Partial<EndOfService>) => {
    // ✅ إرسال البيانات كما هي، الباك-إند الآن يقبل القيم العربية مباشرة
    const res = await api.post<EndOfService>("/eos", data);
    records.value.unshift(withEmployee(res.data));
    return res.data;
  };

  const update = async (id: string, data: Partial<EndOfService>) => {
    const res = await api.patch<EndOfService>(`/eos/${id}`, data);
    const index = records.value.findIndex((r) => r.id === id);
    if (index !== -1) records.value[index] = withEmployee(res.data);
    return res.data;
  };

  /** المستحق بقانون الدولة قبل التسجيل، وكيف حُسب */
  const preview = async (payload: {
    employeeId: string;
    terminationDate: string;
    reason: string;
    /** سجل يُعدَّل الآن: لا يُعدّ نهاية خدمة سابقة لنفسه */
    eosId?: string;
  }) => (await api.post<EosPreview>("/eos/preview", payload)).data;

  /** صرف مباشر الآن خارج المسير بقيده */
  const disburse = async (
    id: string,
    paymentMethod?: "cash" | "bank_transfer",
  ) => {
    const res = await api.patch<EndOfService>(`/eos/${id}/disburse`, {
      paymentMethod,
    });
    const record = records.value.find((r) => r.id === id);
    if (record) Object.assign(record, res.data, { employee: record.employee });
  };

  const remove = async (id: string) => {
    await api.del(`/eos/${id}`);
    records.value = records.value.filter((r) => r.id !== id);
  };

  const reset = () => {
    records.value = [];
    loading.value = false;
  };

  return { records,
    preview, loading, fetchAll, create, update, disburse, remove, reset };
});
