// stores/custody.ts — عهد الموظفين
import { defineStore } from "pinia";
import { ref } from "vue";
import { useApi } from "../composables/useApi";
import type {
  Custody,
  CustodyQuery,
  IssueCustodyPayload,
  LoseCustodyPayload,
  ReturnCustodyPayload,
  UpdateCustodyPayload,
} from "@/types/custody";

const queryString = (query: CustodyQuery): string => {
  const params = new URLSearchParams();
  if (query.employeeId) params.set("employeeId", query.employeeId);
  if (query.status) params.set("status", query.status);
  if (query.category) params.set("category", query.category);
  if (query.search?.trim()) params.set("search", query.search.trim());
  if (query.overdue) params.set("overdue", "true");
  const text = params.toString();
  return text ? `?${text}` : "";
};

export const useCustodyStore = defineStore("custody", () => {
  const api = useApi();
  const items = ref<Custody[]>([]);
  const loading = ref(false);

  /** قائمة الصفحة (تُحفظ في الـ store) */
  const fetchAll = async (query: CustodyQuery = {}) => {
    loading.value = true;
    try {
      items.value = (await api.get<Custody[]>(`/custody${queryString(query)}`)).data;
    } finally {
      loading.value = false;
    }
  };

  /** عهد موظف واحد (بطاقة ملفه) بلا لمس قائمة الصفحة */
  const ofEmployee = async (employeeId: string) =>
    (await api.get<Custody[]>(`/custody${queryString({ employeeId })}`)).data;

  const issue = async (payload: IssueCustodyPayload) =>
    (await api.post<Custody>("/custody", payload)).data;

  const update = async (id: string, payload: UpdateCustodyPayload) =>
    (await api.patch<Custody>(`/custody/${id}`, payload)).data;

  const remove = async (id: string) => {
    await api.del(`/custody/${id}`);
  };

  const returnBack = async (id: string, payload: ReturnCustodyPayload) =>
    (await api.post<Custody>(`/custody/${id}/return`, payload)).data;

  const markLost = async (id: string, payload: LoseCustodyPayload) =>
    (await api.post<Custody>(`/custody/${id}/lost`, payload)).data;

  /** عهدي (الملف الشخصي) */
  const mine = async () => (await api.get<Custody[]>("/custody/me")).data;

  const acknowledge = async (id: string) =>
    (await api.post<Custody>(`/custody/me/${id}/acknowledge`, {})).data;

  return {
    items,
    loading,
    fetchAll,
    ofEmployee,
    issue,
    update,
    remove,
    returnBack,
    markLost,
    mine,
    acknowledge,
  };
});
