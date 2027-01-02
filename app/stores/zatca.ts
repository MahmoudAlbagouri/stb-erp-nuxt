// stores/zatca.ts — الربط مع هيئة الزكاة: الجاهزية والوحدات وحال المستندات
import { defineStore } from "pinia";
import { useApi } from "../composables/useApi";
import type { Paginated } from "@/types/catalog";
import type { ZatcaStatus } from "@/types/sales";
import type {
  ZatcaDocumentRow,
  ZatcaEnvironmentKey,
  ZatcaOverview,
} from "@/types/zatca";

export const useZatcaStore = defineStore("zatca", () => {
  const api = useApi();

  const fetchOverview = async () =>
    (await api.get<ZatcaOverview>("/zatca")).data;

  const connect = async (environment: ZatcaEnvironmentKey, otp: string) =>
    (await api.post<ZatcaOverview>("/zatca/connect", { environment, otp })).data;

  const fetchDocuments = async (filters: {
    status?: ZatcaStatus | "";
    search?: string;
    page?: number;
  }) =>
    (
      await api.get<Paginated<ZatcaDocumentRow>>(
        `/zatca/documents${toQueryString(filters)}`,
      )
    ).data;

  const fetchXml = async (id: string) =>
    (
      await api.get<{ filename: string; xml: string }>(
        `/zatca/documents/${id}/xml`,
      )
    ).data;

  const retry = async (id: string) =>
    (await api.post<ZatcaDocumentRow>(`/zatca/documents/${id}/retry`, {})).data;

  return { fetchOverview, connect, fetchDocuments, fetchXml, retry };
});
