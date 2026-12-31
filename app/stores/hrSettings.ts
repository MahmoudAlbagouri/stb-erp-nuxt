// stores/hrSettings.ts — إعدادات الموارد البشرية (تُقرأ في نماذج الراتب والطلبات)
import { defineStore } from "pinia";
import { ref } from "vue";
import { useApi } from "../composables/useApi";
import type { HrPolicy } from "@/types/hr";

export const useHrSettingsStore = defineStore("hrSettings", () => {
  const api = useApi();
  const policy = ref<HrPolicy | null>(null);

  const fetch = async (force = false) => {
    if (policy.value && !force) return policy.value;
    policy.value = (await api.get<HrPolicy>("/hr-settings")).data;
    return policy.value;
  };

  const update = async (
    payload: Omit<Partial<HrPolicy>, "debtDeductionPercent"> & {
      debtDeductionPercent?: number | null;
    },
  ) => {
    policy.value = (await api.patch<HrPolicy>("/hr-settings", payload)).data;
    return policy.value;
  };

  const reset = () => {
    policy.value = null;
  };

  return { policy, fetch, update, reset };
});
