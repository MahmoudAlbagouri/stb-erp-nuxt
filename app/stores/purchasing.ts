// stores/purchasing.ts — موديول المشتريات: الموردون + أوامر الشراء + الفواتير +
// المرتجعات + السداد
import { defineStore } from "pinia";
import { computed, ref } from "vue";
import { useApi } from "../composables/useApi";
import type { Paginated } from "@/types/catalog";
import type { ResolvedProducts } from "@/types/inventory";
import type {
  CancelPaymentPayload,
  OpenShiftOption,
} from "@/types/settlements";
import type {
  CorrectSupplierPaymentPayload,
  LandedCost,
  LandedCostFilters,
  LandedCostPayload,
  PriceReviewItem,
  PurchaseInvoice,
  PurchaseInvoiceFilters,
  PurchaseInvoicePayload,
  PurchaseOrder,
  PurchaseOrderFilters,
  PurchaseOrderPayload,
  PurchaseReferenceMatch,
  PurchaseReturn,
  PurchaseReturnPayload,
  PurchaseReturnStatus,
  PurchasingSummary,
  ReceivePurchaseOrderPayload,
  Supplier,
  SupplierFilters,
  SupplierItems,
  SupplierPayload,
  SupplierPayment,
  SupplierPaymentPayload,
  SupplierPaymentStatus,
  SupplierStatement,
} from "@/types/purchasing";

const BASE = "/purchasing";
/** أقصى عدد موردين في قوائم الاختيار (حد الصفحة في الـ API) */
const OPTIONS_LIMIT = 200;

export const usePurchasingStore = defineStore("purchasing", () => {
  const api = useApi();

  // ─── الموردون ───────────────────────────────────────────────────────────────
  const fetchSuppliers = async (filters: SupplierFilters = {}) =>
    (
      await api.get<Paginated<Supplier>>(
        `${BASE}/suppliers${toQueryString(filters)}`,
      )
    ).data;

  /** الموردون الفعّالون لقوائم الاختيار في النماذج */
  const supplierOptions = ref<Supplier[]>([]);
  const optionsLoaded = ref(false);

  /** خارج القائمة المحمّلة (محدودة): نتائج بحث، أو صاحب مستند يُعدَّل */
  const extraSuppliers = ref<Supplier[]>([]);
  /** كل من نعرفه: القائمة وما أُضيف لها */
  const suppliers = computed(() => {
    const known = new Set(supplierOptions.value.map((row) => row.id));
    return [
      ...supplierOptions.value,
      ...extraSuppliers.value.filter((row) => !known.has(row.id)),
    ];
  });
  const rememberSuppliers = (rows: Supplier[]) => {
    const ids = new Set(rows.map((row) => row.id));
    extraSuppliers.value = [
      ...extraSuppliers.value.filter((row) => !ids.has(row.id)),
      ...rows,
    ];
  };

  const fetchSupplierOptions = async (force = false) => {
    if (optionsLoaded.value && !force) return;
    const res = await fetchSuppliers({
      isActive: "true",
      limit: OPTIONS_LIMIT,
    });
    supplierOptions.value = res.data;
    optionsLoaded.value = true;
  };

  const getSupplier = async (id: string) =>
    (await api.get<Supplier>(`${BASE}/suppliers/${id}`)).data;

  const createSupplier = async (payload: SupplierPayload) => {
    const res = await api.post<Supplier>(`${BASE}/suppliers`, payload);
    optionsLoaded.value = false;
    return res.data;
  };

  const updateSupplier = async (
    id: string,
    payload: Partial<SupplierPayload>,
  ) => {
    const res = await api.patch<Supplier>(`${BASE}/suppliers/${id}`, payload);
    optionsLoaded.value = false;
    return res.data;
  };

  const removeSupplier = async (id: string) => {
    await api.del(`${BASE}/suppliers/${id}`);
    optionsLoaded.value = false;
  };

  const getStatement = async (id: string, from?: string, to?: string) =>
    (
      await api.get<SupplierStatement>(
        `${BASE}/suppliers/${id}/statement${toQueryString({ from, to })}`,
      )
    ).data;

  const fetchSummary = async () =>
    (await api.get<PurchasingSummary>(`${BASE}/summary`)).data;

  // ─── فواتير الشراء ──────────────────────────────────────────────────────────
  const fetchInvoices = async (filters: PurchaseInvoiceFilters = {}) =>
    (
      await api.get<Paginated<PurchaseInvoice>>(
        `${BASE}/invoices${toQueryString(filters)}`,
      )
    ).data;

  const getInvoice = async (id: string) =>
    (await api.get<PurchaseInvoice>(`${BASE}/invoices/${id}`)).data;

  /** `preview`: ما يُعرض حتى الرفع إن حُفظت بلا اتصال */
  const createInvoice = async (
    payload: PurchaseInvoicePayload,
    preview?: Partial<PurchaseInvoice>,
  ) =>
    (
      await api.post<PurchaseInvoice>(
        `${BASE}/invoices`,
        payload,
        true,
        undefined,
        preview,
      )
    ).data;

  const updateInvoice = async (
    id: string,
    payload: Partial<PurchaseInvoicePayload>,
    preview?: Partial<PurchaseInvoice>,
  ) =>
    (
      await api.patch<PurchaseInvoice>(
        `${BASE}/invoices/${id}`,
        payload,
        true,
        preview,
      )
    ).data;

  const postInvoice = async (id: string) =>
    (await api.post<PurchaseInvoice>(`${BASE}/invoices/${id}/post`, {})).data;

  const cancelInvoice = async (id: string) =>
    (await api.post<PurchaseInvoice>(`${BASE}/invoices/${id}/cancel`, {})).data;

  /** صور فاتورة المورد، ولو بعد الاعتماد */
  const setInvoiceAttachments = async (id: string, fileIds: string[]) =>
    (
      await api.patch<PurchaseInvoice>(`${BASE}/invoices/${id}/attachments`, {
        attachmentFileIds: fileIds,
      })
    ).data;

  // ─── إدخال الفاتورة: آخر الأسعار، التكرار، الأصناف، ومراجعة أسعار البيع ─────
  const fetchSupplierItems = async (supplierId: string, productId?: string) =>
    (
      await api.get<SupplierItems>(
        `${BASE}/suppliers/${supplierId}/items${toQueryString({ productId })}`,
      )
    ).data;

  const checkSupplierReference = async (
    supplierId: string,
    reference: string,
    excludeId?: string,
  ) =>
    (
      await api.get<{
        reference: string;
        duplicate: PurchaseReferenceMatch | null;
      }>(
        `${BASE}/suppliers/${supplierId}/reference-check${toQueryString({ reference, excludeId })}`,
      )
    ).data;

  const resolveProducts = async (payload: {
    codes?: string[];
    productIds?: string[];
  }) =>
    (await api.post<ResolvedProducts>(`${BASE}/products/resolve`, payload))
      .data;

  const fetchPriceReview = async (id: string) =>
    (await api.get<PriceReviewItem[]>(`${BASE}/invoices/${id}/price-review`))
      .data;

  // ─── التكاليف الإضافية (شحن، جمارك…) ─────────────────────────────────────────
  const fetchLandedCosts = async (filters: LandedCostFilters = {}) =>
    (
      await api.get<Paginated<LandedCost>>(
        `${BASE}/landed-costs${toQueryString(filters)}`,
      )
    ).data;

  const getLandedCost = async (id: string) =>
    (await api.get<LandedCost>(`${BASE}/landed-costs/${id}`)).data;

  const createLandedCost = async (payload: LandedCostPayload) =>
    (await api.post<LandedCost>(`${BASE}/landed-costs`, payload)).data;

  const updateLandedCost = async (
    id: string,
    payload: Partial<LandedCostPayload>,
  ) =>
    (await api.patch<LandedCost>(`${BASE}/landed-costs/${id}`, payload)).data;

  const postLandedCost = async (id: string) =>
    (await api.post<LandedCost>(`${BASE}/landed-costs/${id}/post`, {})).data;

  const cancelLandedCost = async (
    id: string,
    payload: { reason: string; note?: string },
  ) =>
    (await api.post<LandedCost>(`${BASE}/landed-costs/${id}/cancel`, payload))
      .data;

  // ─── أوامر الشراء ───────────────────────────────────────────────────────────
  const fetchOrders = async (filters: PurchaseOrderFilters = {}) =>
    (
      await api.get<Paginated<PurchaseOrder>>(
        `${BASE}/orders${toQueryString(filters)}`,
      )
    ).data;

  const getOrder = async (id: string) =>
    (await api.get<PurchaseOrder>(`${BASE}/orders/${id}`)).data;

  const createOrder = async (payload: PurchaseOrderPayload) =>
    (await api.post<PurchaseOrder>(`${BASE}/orders`, payload)).data;

  const updateOrder = async (id: string, payload: Partial<PurchaseOrderPayload>) =>
    (await api.patch<PurchaseOrder>(`${BASE}/orders/${id}`, payload)).data;

  const approveOrder = async (id: string) =>
    (await api.post<PurchaseOrder>(`${BASE}/orders/${id}/approve`, {})).data;

  /** ينشئ مسودة فاتورة شراء بما وصل (أو كل المتبقي) */
  const receiveOrder = async (id: string, payload: ReceivePurchaseOrderPayload = {}) =>
    (await api.post<PurchaseInvoice>(`${BASE}/orders/${id}/receive`, payload))
      .data;

  const closeOrder = async (id: string, payload: { reason: string; note?: string }) =>
    (await api.post<PurchaseOrder>(`${BASE}/orders/${id}/close`, payload)).data;

  const cancelOrder = async (id: string, payload: { reason: string; note?: string }) =>
    (await api.post<PurchaseOrder>(`${BASE}/orders/${id}/cancel`, payload)).data;

  // ─── المرتجعات ──────────────────────────────────────────────────────────────
  const fetchReturns = async (
    filters: {
      status?: PurchaseReturnStatus | "";
      supplierId?: string;
      page?: number;
    } = {},
  ) =>
    (
      await api.get<Paginated<PurchaseReturn>>(
        `${BASE}/returns${toQueryString(filters)}`,
      )
    ).data;

  const getReturn = async (id: string) =>
    (await api.get<PurchaseReturn>(`${BASE}/returns/${id}`)).data;

  const createReturn = async (
    payload: PurchaseReturnPayload,
    preview?: Partial<PurchaseReturn>,
  ) =>
    (
      await api.post<PurchaseReturn>(
        `${BASE}/returns`,
        payload,
        true,
        undefined,
        preview,
      )
    ).data;

  const postReturn = async (id: string) =>
    (await api.post<PurchaseReturn>(`${BASE}/returns/${id}/post`, {})).data;

  const cancelReturn = async (id: string) =>
    (await api.post<PurchaseReturn>(`${BASE}/returns/${id}/cancel`, {})).data;

  // ─── السداد ─────────────────────────────────────────────────────────────────
  const fetchPayments = async (
    filters: {
      status?: SupplierPaymentStatus | "";
      supplierId?: string;
      shiftId?: string;
      page?: number;
    } = {},
  ) =>
    (
      await api.get<Paginated<SupplierPayment>>(
        `${BASE}/payments${toQueryString(filters)}`,
      )
    ).data;

  const createPayment = async (payload: SupplierPaymentPayload) =>
    (await api.post<SupplierPayment>(`${BASE}/payments`, payload)).data;

  /** الإلغاء بسبب من القائمة الثابتة (يُحفظ مع السند للتحليل) */
  const cancelPayment = async (id: string, payload: CancelPaymentPayload) =>
    (
      await api.post<SupplierPayment>(
        `${BASE}/payments/${id}/cancel`,
        payload,
      )
    ).data;

  /** تصحيح سند: يُلغى القديم ويحل محله سند جديد مربوط به — يعيد الجديد */
  const correctPayment = async (
    id: string,
    payload: CorrectSupplierPaymentPayload,
  ) =>
    (
      await api.post<SupplierPayment>(
        `${BASE}/payments/${id}/correct`,
        payload,
      )
    ).data;

  /** الورديات المفتوحة لاختيار درج يخرج منه السداد */
  const fetchOpenShifts = async () =>
    (await api.get<OpenShiftOption[]>(`${BASE}/payments/open-shifts`)).data;

  const reset = () => {
    supplierOptions.value = [];
    extraSuppliers.value = [];
    optionsLoaded.value = false;
  };

  return {
    supplierOptions,
    suppliers,
    rememberSuppliers,
    fetchSuppliers,
    fetchSupplierOptions,
    getSupplier,
    createSupplier,
    updateSupplier,
    removeSupplier,
    getStatement,
    fetchSummary,
    fetchInvoices,
    getInvoice,
    createInvoice,
    updateInvoice,
    postInvoice,
    cancelInvoice,
    setInvoiceAttachments,
    fetchSupplierItems,
    checkSupplierReference,
    resolveProducts,
    fetchPriceReview,
    fetchLandedCosts,
    getLandedCost,
    createLandedCost,
    updateLandedCost,
    postLandedCost,
    cancelLandedCost,
    fetchOrders,
    getOrder,
    createOrder,
    updateOrder,
    approveOrder,
    receiveOrder,
    closeOrder,
    cancelOrder,
    fetchReturns,
    getReturn,
    createReturn,
    postReturn,
    cancelReturn,
    fetchPayments,
    createPayment,
    cancelPayment,
    correctPayment,
    fetchOpenShifts,
    reset,
  };
});
