// stores/hrLetters.ts — خطابات الموارد البشرية
import { defineStore } from "pinia";
import { ref } from "vue";
import { useApi } from "../composables/useApi";
import type {
  HrLetter,
  HrLetterRow,
  IssueLetterPayload,
  LetterCancelReason,
  LetterContent,
  LetterType,
} from "@/types/hr-letters";

export const useHrLettersStore = defineStore("hrLetters", () => {
  const api = useApi();
  const items = ref<HrLetterRow[]>([]);
  const loading = ref(false);

  const query = (filters: { employeeId?: string; type?: LetterType | "" }) => {
    const params = new URLSearchParams();
    if (filters.employeeId) params.set("employeeId", filters.employeeId);
    if (filters.type) params.set("type", filters.type);
    const text = params.toString();
    return text ? `?${text}` : "";
  };

  const fetchAll = async (filters: { type?: LetterType | "" } = {}) => {
    loading.value = true;
    try {
      items.value = (await api.get<HrLetterRow[]>(`/hr-letters${query(filters)}`)).data;
    } finally {
      loading.value = false;
    }
  };

  const ofEmployee = async (employeeId: string) =>
    (await api.get<HrLetterRow[]>(`/hr-letters${query({ employeeId })}`)).data;

  const get = async (id: string) =>
    (await api.get<HrLetter>(`/hr-letters/${id}`)).data;

  const preview = async (payload: IssueLetterPayload) =>
    (await api.post<LetterContent>("/hr-letters/preview", payload)).data;

  const issue = async (payload: IssueLetterPayload) =>
    (await api.post<HrLetter>("/hr-letters", payload)).data;

  const cancel = async (
    id: string,
    payload: { reason: LetterCancelReason; note?: string | null },
  ) => (await api.post<HrLetter>(`/hr-letters/${id}/cancel`, payload)).data;

  /** خطاباتي (الملف الشخصي) */
  const mine = async () => (await api.get<HrLetterRow[]>("/hr-letters/me")).data;
  const mineOne = async (id: string) =>
    (await api.get<HrLetter>(`/hr-letters/me/${id}`)).data;
  const acknowledge = async (id: string) =>
    (await api.post<HrLetter>(`/hr-letters/me/${id}/acknowledge`, {})).data;

  return {
    items,
    loading,
    fetchAll,
    ofEmployee,
    get,
    preview,
    issue,
    cancel,
    mine,
    mineOne,
    acknowledge,
  };
});
