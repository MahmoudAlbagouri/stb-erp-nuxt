// stores/labor.ts — قانون عمل دولة الشركة: مسميات الجنسية والهوية، التأمينات،
// نهاية الخدمة، والحساب البنكي (المصدر: السيرفر)
import { defineStore } from "pinia";
import { ref } from "vue";
import { useApi } from "../composables/useApi";
import type {
  InsuranceShares,
  LaborLaw,
  PayPreview,
  TaxCategory,
} from "@/types/labor";
import type { NationalityType } from "@/types";

/** راتب لم يُحفظ بعد */
interface DraftPay {
  nationalityType: NationalityType;
  basicSalary: number;
  housingAllowance: number;
  totalSalary: number;
  insuranceCohort: string | null;
  insuranceWage: number | null;
  insuranceEmployeeRate: number | null;
  insuranceEmployerRate: number | null;
}

export const useLaborStore = defineStore("labor", () => {
  const api = useApi();
  const law = ref<LaborLaw | null>(null);
  let pending: Promise<LaborLaw> | null = null;

  /** مرة واحدة للجلسة (شاشات كثيرة تطلبه معاً)، و`force` بعد تغيير الإعدادات */
  const fetch = async (force = false): Promise<LaborLaw> => {
    if (law.value && !force) return law.value;
    pending ??= api
      .get<LaborLaw>("/hr-settings/labor")
      .then((res) => (law.value = res.data))
      .finally(() => (pending = null));
    return pending;
  };

  /** تأمينات راتب قبل حفظه، بنفس حساب المسير */
  const previewInsurance = async (payload: DraftPay) =>
    (
      await api.post<InsuranceShares>(
        "/hr-settings/insurance-preview",
        payload,
      )
    ).data;

  /** تأميناته وضريبته وصافيه لشهر كامل، بنفس حساب المسير */
  const previewPay = async (
    payload: DraftPay & {
      insuranceEnrolled: boolean;
      taxCategory: TaxCategory;
      taxPrivateInsurance: number | null;
    },
  ) =>
    (await api.post<PayPreview>("/hr-settings/pay-preview", payload)).data;

  const reset = () => {
    law.value = null;
  };

  return { law, fetch, previewInsurance, previewPay, reset };
});
