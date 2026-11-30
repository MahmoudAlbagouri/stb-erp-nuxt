// stores/audit.ts — سجل التدقيق: صفحته، وسجل كيان بعينه (مكوّن AuditTrail)
import { defineStore } from "pinia";
import { ref } from "vue";
import { useApi } from "../composables/useApi";
import { toQueryString } from "../utils/query";
import type { Paginated } from "@/types/catalog";
import type { AuditFilters, AuditLog } from "@/types/hr";

export const useAuditStore = defineStore("audit", () => {
  const api = useApi();

  const filterOptions = ref<{
    users: { id: string; name: string }[];
    modules: { key: string; label: string }[];
  } | null>(null);

  const list = async (filters: AuditFilters) =>
    (await api.get<Paginated<AuditLog>>(`/audit${toQueryString(filters)}`))
      .data;

  const ofEntity = async (
    type: string,
    id: string,
    page = 1,
    limit = 20,
  ): Promise<Paginated<AuditLog>> =>
    (
      await api.get<Paginated<AuditLog>>(
        `/audit/entity/${type}/${id}${toQueryString({ page, limit })}`,
      )
    ).data;

  const fetchFilters = async () => {
    filterOptions.value = (
      await api.get<NonNullable<typeof filterOptions.value>>("/audit/filters")
    ).data;
  };

  const reset = () => {
    filterOptions.value = null;
  };

  return { filterOptions, list, ofEntity, fetchFilters, reset };
});
