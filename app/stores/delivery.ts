// stores/delivery.ts — التوصيل والشحن: الأوردرات، الطيارون وشركات الشحن،
// المناطق، والتسويات.
import { defineStore } from "pinia";
import { ref } from "vue";
import { useApi } from "../composables/useApi";
import type { Paginated } from "@/types/catalog";
import type {
  DeliveryAgent,
  DeliveryAgentPayload,
  DeliveryCancelPayload,
  DeliveryFailPayload,
  DeliveryOrder,
  DeliveryOrderFilters,
  DeliveryOrderPayload,
  DeliveryReturnPayload,
  DeliverySettlement,
  DeliverySettlementCancelPayload,
  DeliverySettlementPayload,
  DeliverySettings,
  DeliverySettingsPayload,
  DeliveryNotification,
  DeliverySummary,
  DeliveryZone,
  DeliveryZonePayload,
  StatementApplyResult,
  StatementImport,
  StatementPreview,
  StatementReconciliation,
  StatementRowInput,
} from "@/types/delivery";

const BASE = "/delivery";

export const useDeliveryStore = defineStore("delivery", () => {
  const api = useApi();

  // ─── الجهات والمناطق: تُحفظ لقوائم الاختيار ───
  const agents = ref<DeliveryAgent[]>([]);
  const zones = ref<DeliveryZone[]>([]);

  const fetchAgents = async () => {
    agents.value = (await api.get<DeliveryAgent[]>(`${BASE}/agents`)).data;
    return agents.value;
  };

  const createAgent = async (payload: DeliveryAgentPayload) =>
    (await api.post<DeliveryAgent>(`${BASE}/agents`, payload)).data;

  const updateAgent = async (
    id: string,
    payload: Partial<DeliveryAgentPayload>,
  ) => (await api.patch<DeliveryAgent>(`${BASE}/agents/${id}`, payload)).data;

  const removeAgent = async (id: string) => {
    await api.del(`${BASE}/agents/${id}`);
  };

  /** رابط شاشة الطيار: المفتاح يعود مرة واحدة، ورابط جديد يُبطل القديم */
  const issueDriverAccess = async (id: string) =>
    (
      await api.post<{ agentId: string; key: string }>(
        `${BASE}/agents/${id}/driver-access`,
        {},
      )
    ).data;

  const revokeDriverAccess = async (id: string) => {
    await api.del(`${BASE}/agents/${id}/driver-access`);
  };

  const fetchZones = async () => {
    zones.value = (await api.get<DeliveryZone[]>(`${BASE}/zones`)).data;
    return zones.value;
  };

  const createZone = async (payload: DeliveryZonePayload) =>
    (await api.post<DeliveryZone>(`${BASE}/zones`, payload)).data;

  const updateZone = async (
    id: string,
    payload: Partial<DeliveryZonePayload>,
  ) => (await api.patch<DeliveryZone>(`${BASE}/zones/${id}`, payload)).data;

  const removeZone = async (id: string) => {
    await api.del(`${BASE}/zones/${id}`);
  };

  // ─── الأوردرات ───
  const fetchSummary = async () =>
    (await api.get<DeliverySummary>(`${BASE}/summary`)).data;

  const fetchOrders = async (filters: DeliveryOrderFilters = {}) =>
    (
      await api.get<Paginated<DeliveryOrder>>(
        `${BASE}/orders${toQueryString(filters)}`,
      )
    ).data;

  const getOrder = async (id: string) =>
    (await api.get<DeliveryOrder>(`${BASE}/orders/${id}`)).data;

  const createOrder = async (payload: DeliveryOrderPayload) =>
    (await api.post<DeliveryOrder>(`${BASE}/orders`, payload)).data;

  const assignOrder = async (
    id: string,
    payload: {
      agentId: string;
      agentFee?: number;
      trackingNumber?: string | null;
    },
  ) =>
    (await api.post<DeliveryOrder>(`${BASE}/orders/${id}/assign`, payload))
      .data;

  /** dispatch | deliver (التسليم بكود العميل اختياري من اللوحة) */
  const moveOrder = async (
    id: string,
    action: "dispatch" | "deliver",
    code?: string,
  ) =>
    (
      await api.post<DeliveryOrder>(
        `${BASE}/orders/${id}/${action}`,
        action === "deliver" && code ? { code } : {},
      )
    ).data;

  /** مفتاح رابط تتبع العميل (يُنشأ لأوردر قديم) */
  const trackingLink = async (id: string) =>
    (
      await api.post<{ token: string }>(
        `${BASE}/orders/${id}/tracking-link`,
        {},
      )
    ).data.token;

  /** رسائل واتساب لعميل الأوردر */
  const orderNotifications = async (id: string) =>
    (
      await api.get<DeliveryNotification[]>(
        `${BASE}/orders/${id}/notifications`,
      )
    ).data;

  // ─── الإعدادات ───
  const fetchSettings = async () =>
    (await api.get<DeliverySettings>(`${BASE}/settings`)).data;

  const updateSettings = async (payload: DeliverySettingsPayload) =>
    (await api.patch<DeliverySettings>(`${BASE}/settings`, payload)).data;

  const testWhatsApp = async (
    phone: string,
    event: "dispatched" | "delivered" | "failed",
  ) =>
    (
      await api.post<DeliveryNotification>(`${BASE}/settings/whatsapp/test`, {
        phone,
        event,
      })
    ).data;

  // ─── كشف شركة الشحن ───
  const parseStatement = async (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return (await api.post<StatementPreview>(`${BASE}/statements/parse`, form))
      .data;
  };

  const reconcileStatement = async (payload: {
    agentId: string;
    fileName?: string;
    rows: StatementRowInput[];
  }) =>
    (
      await api.post<StatementReconciliation>(
        `${BASE}/statements/reconcile`,
        payload,
      )
    ).data;

  const applyStatement = async (payload: {
    agentId: string;
    fileName?: string;
    rows: StatementRowInput[];
    applyStatuses: boolean;
    applyFees: boolean;
  }) =>
    (
      await api.post<StatementApplyResult>(`${BASE}/statements/apply`, payload)
    ).data;

  const fetchStatements = async (
    filters: { agentId?: string; page?: number } = {},
  ) =>
    (
      await api.get<Paginated<StatementImport>>(
        `${BASE}/statements${toQueryString(filters)}`,
      )
    ).data;

  const getStatement = async (id: string) =>
    (await api.get<StatementImport>(`${BASE}/statements/${id}`)).data;

  /** إلغاء قبل الخروج بسببه */
  const cancelOrder = async (id: string, payload: DeliveryCancelPayload = {}) =>
    (await api.post<DeliveryOrder>(`${BASE}/orders/${id}/cancel`, payload))
      .data;

  /** لم يُسلَّم: البضاعة تبقى مع الجهة حتى تُستلم */
  const failOrder = async (id: string, payload: DeliveryFailPayload) =>
    (await api.post<DeliveryOrder>(`${BASE}/orders/${id}/fail`, payload)).data;

  /** استلام بضاعة أوردر لم يُسلَّم في المخزن */
  const receiveReturn = async (
    id: string,
    payload: DeliveryReturnPayload = {},
  ) =>
    (
      await api.post<DeliveryOrder>(
        `${BASE}/orders/${id}/receive-return`,
        payload,
      )
    ).data;

  // ─── التسويات ───
  const fetchSettlements = async (
    filters: { agentId?: string; page?: number } = {},
  ) =>
    (
      await api.get<Paginated<DeliverySettlement>>(
        `${BASE}/settlements${toQueryString(filters)}`,
      )
    ).data;

  const getSettlement = async (id: string) =>
    (await api.get<DeliverySettlement>(`${BASE}/settlements/${id}`)).data;

  const settle = async (payload: DeliverySettlementPayload) =>
    (await api.post<DeliverySettlement>(`${BASE}/settlements`, payload)).data;

  /** إلغاء آخر تسوية للجهة */
  const cancelSettlement = async (
    id: string,
    payload: DeliverySettlementCancelPayload,
  ) =>
    (
      await api.post<DeliverySettlement>(
        `${BASE}/settlements/${id}/cancel`,
        payload,
      )
    ).data;

  return {
    agents,
    zones,
    fetchAgents,
    createAgent,
    updateAgent,
    removeAgent,
    issueDriverAccess,
    revokeDriverAccess,
    fetchZones,
    createZone,
    updateZone,
    removeZone,
    fetchSummary,
    fetchOrders,
    getOrder,
    createOrder,
    assignOrder,
    moveOrder,
    trackingLink,
    orderNotifications,
    fetchSettings,
    updateSettings,
    testWhatsApp,
    parseStatement,
    reconcileStatement,
    applyStatement,
    fetchStatements,
    getStatement,
    cancelOrder,
    failOrder,
    receiveReturn,
    fetchSettlements,
    getSettlement,
    settle,
    cancelSettlement,
  };
});
