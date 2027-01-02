// stores/countries.ts — الدول وإعداداتها الضريبية (مالك النظام)
import { defineStore } from "pinia";
import { ref } from "vue";
import { useApi } from "../composables/useApi";
import type {
  CountrySettings,
  CountryUpdate,
  StaleVat,
} from "../types/countries";

export const useCountriesStore = defineStore("countries", () => {
  const api = useApi();
  const countries = ref<CountrySettings[]>([]);

  const fetchAll = async () => {
    countries.value = (await api.get<CountrySettings[]>("/countries")).data;
  };

  const update = async (code: string, payload: CountryUpdate) => {
    const { data } = await api.patch<CountrySettings>(
      `/countries/${code}`,
      payload,
    );
    countries.value = countries.value.map((c) => (c.code === code ? data : c));
    return data;
  };

  /** شركات الدولة التي ما زالت على نسبة ضريبة سابقة */
  const fetchStaleVat = async (code: string) =>
    (await api.get<StaleVat[]>(`/countries/${code}/vat-preview`)).data;

  const applyVat = async (code: string, fromRate: number) =>
    (
      await api.post<{ companies: number; toRate: number }>(
        `/countries/${code}/apply-vat`,
        { fromRate },
      )
    ).data;

  const reset = () => {
    countries.value = [];
  };

  return { countries, fetchAll, update, fetchStaleVat, applyVat, reset };
});
