// stores/priceLists.ts — قوائم الأسعار (جملة، موزعون) وحساب سعر الأسطر
import { defineStore } from "pinia";
import { ref } from "vue";
import { useApi } from "../composables/useApi";
import type {
  Paginated,
  PriceList,
  PriceListDetail,
  PriceListPayload,
  ResolvedPrices,
  ResolvePriceLine,
} from "@/types/catalog";

const BASE = "/catalog/price-lists";

export const usePriceListsStore = defineStore("priceLists", () => {
  const api = useApi();

  /** القوائم النشطة لقوائم الاختيار (العميل، رأس المستند) */
  const active = ref<PriceList[]>([]);
  const activeLoaded = ref(false);

  const fetchList = async (
    filters: { search?: string; page?: number; limit?: number; activeOnly?: boolean } = {},
  ) =>
    (await api.get<Paginated<PriceList>>(`${BASE}${toQueryString(filters)}`))
      .data;

  const fetchActive = async (force = false) => {
    if (activeLoaded.value && !force) return active.value;
    active.value = (await fetchList({ activeOnly: true, limit: 100 })).data;
    activeLoaded.value = true;
    return active.value;
  };

  const get = async (id: string) =>
    (await api.get<PriceListDetail>(`${BASE}/${id}`)).data;

  const create = async (payload: PriceListPayload) => {
    const res = await api.post<PriceListDetail>(BASE, payload);
    activeLoaded.value = false;
    return res.data;
  };

  const update = async (id: string, payload: PriceListPayload) => {
    const res = await api.patch<PriceListDetail>(`${BASE}/${id}`, payload);
    activeLoaded.value = false;
    return res.data;
  };

  const remove = async (id: string) => {
    await api.del(`${BASE}/${id}`);
    activeLoaded.value = false;
  };

  /** أسعار أصناف بقائمة بعينها (null = سعر الصنف) — للملصقات وأداة المقارنة */
  const resolveWithList = async (
    priceListId: string | null,
    lines: ResolvePriceLine[],
    date?: string,
  ) =>
    (
      await api.post<ResolvedPrices>(`${BASE}/resolve`, {
        priceListId,
        lines,
        ...(date ? { date } : {}),
      })
    ).data;

  /**
   * أسعار أسطر مستند بيع: القائمة المرسلة (null = سعر الصنف)، وإن لم تُرسل
   * (undefined) فقائمة العميل.
   */
  const resolveForSale = async (payload: {
    customerId?: string | null;
    priceListId?: string | null;
    date?: string;
    lines: ResolvePriceLine[];
  }) => {
    const body: Record<string, unknown> = { lines: payload.lines };
    if (payload.customerId) body.customerId = payload.customerId;
    if (payload.priceListId !== undefined) body.priceListId = payload.priceListId;
    if (payload.date) body.date = payload.date;
    return (await api.post<ResolvedPrices>("/sales/prices/resolve", body)).data;
  };

  const reset = () => {
    active.value = [];
    activeLoaded.value = false;
  };

  return {
    active,
    fetchList,
    fetchActive,
    get,
    create,
    update,
    remove,
    resolveWithList,
    resolveForSale,
    reset,
  };
});
