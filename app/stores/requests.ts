// stores/requests.ts — مركز الطلبات: ما ينتظر قراري، طلباتي، واستعراض أي طلب في
// الدرج المركّب في التخطيط (RequestDrawer) من أي صفحة: requests.open(type, id)
import { defineStore } from "pinia";
import { ref } from "vue";
import { useApi } from "../composables/useApi";
import { toQueryString } from "../utils/query";
import type { Paginated } from "@/types/catalog";
import type {
  Delegation,
  RequestDetail,
  RequestEligibility,
  RequestRow,
  RequestType,
  SubstituteOptions,
  SubstitutePayload,
  RejectReason,
} from "@/types/hr";

export interface RequestFilters {
  page?: number;
  limit?: number;
  type?: string;
  status?: string;
  search?: string;
}

export const useRequestsStore = defineStore("requests", () => {
  const api = useApi();

  /** الطلب المفتوح في الدرج */
  const target = ref<{ type: RequestType; id: string } | null>(null);
  const counts = ref({ inbox: 0, mine: 0 });
  /** يزيد مع كل قرار: القوائم المفتوحة تعيد تحميلها */
  const version = ref(0);

  const open = (type: RequestType, id: string) => {
    target.value = { type, id };
  };
  const close = () => {
    target.value = null;
  };

  const list = async (
    scope: "inbox" | "mine" | "all",
    filters: RequestFilters,
  ): Promise<Paginated<RequestRow>> =>
    (
      await api.get<Paginated<RequestRow>>(
        `/requests${scope === "all" ? "" : `/${scope}`}${toQueryString(filters)}`,
      )
    ).data;

  const detail = async (type: RequestType, id: string) =>
    (await api.get<RequestDetail>(`/requests/${type}/${id}`)).data;

  const decide = async (
    type: RequestType,
    id: string,
    payload: {
      status: "approved" | "rejected";
      notes?: string;
      reasonCode?: RejectReason;
      substitute?: SubstitutePayload | null;
    },
  ) => {
    const res = await api.post<RequestDetail>(
      `/requests/${type}/${id}/decision`,
      payload,
    );
    version.value += 1;
    void fetchCounts();
    return res.data;
  };

  const fetchCounts = async () => {
    try {
      counts.value = (
        await api.get<{ inbox: number; mine: number }>("/requests/counts")
      ).data;
    } catch {
      // العدّاد زينة: تعذّره لا يعطّل شيئاً
    }
  };

  const eligibility = async () =>
    (await api.get<RequestEligibility>("/requests/eligibility")).data;

  // ─── البديل والتفويض ────────────────────────────────
  const substituteOptions = async (
    employeeId: string,
    from: string,
    to: string,
  ) =>
    (
      await api.get<SubstituteOptions>(
        `/delegations/substitutes/${employeeId}${toQueryString({ from, to })}`,
      )
    ).data;

  const myDelegations = async () =>
    (await api.get<Delegation[]>("/delegations/mine")).data;
  const allDelegations = async () =>
    (await api.get<Delegation[]>("/delegations")).data;
  const revokeDelegation = async (id: string) => {
    await api.del(`/delegations/${id}`);
  };

  const reset = () => {
    target.value = null;
    counts.value = { inbox: 0, mine: 0 };
  };

  return {
    target,
    counts,
    version,
    open,
    close,
    list,
    detail,
    decide,
    fetchCounts,
    eligibility,
    substituteOptions,
    myDelegations,
    allDelegations,
    revokeDelegation,
    reset,
  };
});
