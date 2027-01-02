// stores/sales.ts — موديول المبيعات: العملاء + الفواتير + المرتجعات + المقبوضات
import { defineStore } from "pinia";
import { computed, ref } from "vue";
import { useApi } from "../composables/useApi";
import type { Paginated } from "@/types/catalog";
import type {
  QuoteLostReason,
  SalesOrderCancelReason,
  SalesOrderCloseReason,
} from "@/utils/commerce-reasons";
import type {
  CancelPaymentPayload,
  OpenShiftOption,
} from "@/types/settlements";
import type {
  CorrectCustomerPaymentPayload,
  Customer,
  CustomerFilters,
  CustomerItem,
  CustomerPayload,
  CustomerPayment,
  CustomerPaymentPayload,
  CustomerPaymentStatus,
  CustomerStatement,
  PaymentDirection,
  SalesInvoice,
  SalesInvoiceFilters,
  SalesInvoicePayload,
  ConvertSalesQuotePayload,
  InvoiceSalesOrderPayload,
  SalesOrder,
  SalesOrderFilters,
  SalesOrderPayload,
  SalesQuote,
  SalesQuoteFilter,
  SalesQuotePayload,
  SalesReturn,
  SalesReturnPayload,
  SalesReturnStatus,
  SalesSettings,
  SalesSummary,
  Tender,
} from "@/types/sales";

const BASE = "/sales";
/** أقصى عدد عملاء في قوائم الاختيار (حد الصفحة في الـ API) */
const OPTIONS_LIMIT = 200;

export const useSalesStore = defineStore("sales", () => {
  const api = useApi();

  // ─── إعدادات الفوترة (بيانات البائع المطبوعة على الفاتورة) ──────────────────
  const settings = ref<SalesSettings | null>(null);

  const fetchSettings = async (force = false) => {
    if (settings.value && !force) return settings.value;
    settings.value = (await api.get<SalesSettings>(`${BASE}/settings`)).data;
    return settings.value;
  };

  const updateSettings = async (payload: SalesSettings) => {
    settings.value = (
      await api.patch<SalesSettings>(`${BASE}/settings`, payload)
    ).data;
    return settings.value;
  };

  // ─── العملاء ────────────────────────────────────────────────────────────────
  const fetchCustomers = async (filters: CustomerFilters = {}) =>
    (
      await api.get<Paginated<Customer>>(
        `${BASE}/customers${toQueryString(filters)}`,
      )
    ).data;

  /** العملاء الفعّالون لقوائم الاختيار في النماذج */
  const customerOptions = ref<Customer[]>([]);
  const optionsLoaded = ref(false);

  /** خارج القائمة المحمّلة (محدودة): نتائج بحث، أو صاحب مستند يُعدَّل */
  const extraCustomers = ref<Customer[]>([]);
  /** كل من نعرفه: القائمة وما أُضيف لها */
  const customers = computed(() => {
    const known = new Set(customerOptions.value.map((row) => row.id));
    return [
      ...customerOptions.value,
      ...extraCustomers.value.filter((row) => !known.has(row.id)),
    ];
  });
  const rememberCustomers = (rows: Customer[]) => {
    const ids = new Set(rows.map((row) => row.id));
    extraCustomers.value = [
      ...extraCustomers.value.filter((row) => !ids.has(row.id)),
      ...rows,
    ];
  };

  const fetchCustomerOptions = async (force = false) => {
    if (optionsLoaded.value && !force) return;
    const res = await fetchCustomers({
      isActive: "true",
      limit: OPTIONS_LIMIT,
    });
    customerOptions.value = res.data;
    optionsLoaded.value = true;
  };

  const getCustomer = async (id: string) =>
    (await api.get<Customer>(`${BASE}/customers/${id}`)).data;

  const createCustomer = async (payload: CustomerPayload) => {
    const res = await api.post<Customer>(`${BASE}/customers`, payload);
    optionsLoaded.value = false;
    return res.data;
  };

  const updateCustomer = async (
    id: string,
    payload: Partial<CustomerPayload>,
  ) => {
    const res = await api.patch<Customer>(`${BASE}/customers/${id}`, payload);
    optionsLoaded.value = false;
    return res.data;
  };

  const removeCustomer = async (id: string) => {
    await api.del(`${BASE}/customers/${id}`);
    optionsLoaded.value = false;
  };

  /** ما بيع للعميل من قبل: آخر سعر ووحدة لكل صنف */
  const fetchCustomerItems = async (id: string) =>
    (await api.get<CustomerItem[]>(`${BASE}/customers/${id}/items`)).data;

  const getStatement = async (id: string, from?: string, to?: string) =>
    (
      await api.get<CustomerStatement>(
        `${BASE}/customers/${id}/statement${toQueryString({ from, to })}`,
      )
    ).data;

  const fetchSummary = async () =>
    (await api.get<SalesSummary>(`${BASE}/summary`)).data;

  // ─── فواتير البيع ───────────────────────────────────────────────────────────
  const fetchInvoices = async (filters: SalesInvoiceFilters = {}) =>
    (
      await api.get<Paginated<SalesInvoice>>(
        `${BASE}/invoices${toQueryString(filters)}`,
      )
    ).data;

  const getInvoice = async (id: string) =>
    (await api.get<SalesInvoice>(`${BASE}/invoices/${id}`)).data;

  /** `preview`: ما يُعرض حتى الرفع إن حُفظت بلا اتصال (salesInvoicePreview) */
  const createInvoice = async (
    payload: SalesInvoicePayload,
    preview?: Partial<SalesInvoice>,
  ) =>
    (
      await api.post<SalesInvoice>(
        `${BASE}/invoices`,
        payload,
        true,
        undefined,
        preview,
      )
    ).data;

  const updateInvoice = async (
    id: string,
    payload: Partial<SalesInvoicePayload>,
    preview?: Partial<SalesInvoice>,
  ) =>
    (
      await api.patch<SalesInvoice>(
        `${BASE}/invoices/${id}`,
        payload,
        true,
        preview,
      )
    ).data;

  const issueInvoice = async (
    id: string,
    payments: Tender[] = [],
    preview?: Partial<SalesInvoice>,
  ) =>
    (
      await api.post<SalesInvoice>(
        `${BASE}/invoices/${id}/issue`,
        { payments },
        true,
        undefined,
        preview,
      )
    ).data;

  const cancelInvoice = async (id: string) =>
    (await api.post<SalesInvoice>(`${BASE}/invoices/${id}/cancel`, {})).data;

  // ─── عروض الأسعار ───────────────────────────────────────────────────────────
  const fetchQuotes = async (
    filters: {
      status?: SalesQuoteFilter | "";
      search?: string;
      page?: number;
    } = {},
  ) =>
    (
      await api.get<Paginated<SalesQuote>>(
        `${BASE}/quotes${toQueryString(filters)}`,
      )
    ).data;

  const getQuote = async (id: string) =>
    (await api.get<SalesQuote>(`${BASE}/quotes/${id}`)).data;

  /** إلغاء عرض قائم بسبب خسارته (السبب من القائمة الثابتة) */
  const cancelQuote = async (
    id: string,
    payload: { reason?: QuoteLostReason; note?: string } = {},
  ) =>
    (await api.post<SalesQuote>(`${BASE}/quotes/${id}/cancel`, payload)).data;

  /** عرض سعر من المكتب (يأخذ رقمه QT- فوراً) */
  const createQuote = async (payload: SalesQuotePayload) =>
    (await api.post<SalesQuote>(`${BASE}/quotes`, payload)).data;

  /** تحويل عرض قائم إلى مسودة فاتورة أو أمر بيع */
  const convertQuote = async (id: string, payload: ConvertSalesQuotePayload) =>
    (
      await api.post<{
        quote: SalesQuote;
        invoice?: SalesInvoice;
        order?: SalesOrder;
      }>(`${BASE}/quotes/${id}/convert`, payload)
    ).data;

  // ─── أوامر البيع ────────────────────────────────────────────────────────────
  const fetchOrders = async (filters: SalesOrderFilters = {}) =>
    (
      await api.get<Paginated<SalesOrder>>(
        `${BASE}/orders${toQueryString(filters)}`,
      )
    ).data;

  const getOrder = async (id: string) =>
    (await api.get<SalesOrder>(`${BASE}/orders/${id}`)).data;

  const createOrder = async (payload: SalesOrderPayload) =>
    (await api.post<SalesOrder>(`${BASE}/orders`, payload)).data;

  const updateOrder = async (id: string, payload: Partial<SalesOrderPayload>) =>
    (await api.patch<SalesOrder>(`${BASE}/orders/${id}`, payload)).data;

  /** تأكيد: يحجز البضاعة. allowShortage = تأكيد رغم نقص الرصيد (يُسلَّم لاحقاً) */
  const confirmOrder = async (id: string, allowShortage = false) =>
    (
      await api.post<SalesOrder>(`${BASE}/orders/${id}/confirm`, {
        ...(allowShortage ? { allowShortage } : {}),
      })
    ).data;

  /** مسودة فاتورة تسليم على الأمر (كل المتبقي أو كميات محددة) */
  const invoiceOrder = async (
    id: string,
    payload: InvoiceSalesOrderPayload = {},
  ) =>
    (await api.post<SalesInvoice>(`${BASE}/orders/${id}/invoice`, payload))
      .data;

  const closeOrder = async (
    id: string,
    payload: { reason: SalesOrderCloseReason; note?: string },
  ) =>
    (await api.post<SalesOrder>(`${BASE}/orders/${id}/close`, payload)).data;

  const cancelOrder = async (
    id: string,
    payload: { reason: SalesOrderCancelReason; note?: string },
  ) =>
    (await api.post<SalesOrder>(`${BASE}/orders/${id}/cancel`, payload)).data;

  // ─── المرتجعات ──────────────────────────────────────────────────────────────
  const fetchReturns = async (
    filters: {
      status?: SalesReturnStatus | "";
      customerId?: string;
      page?: number;
    } = {},
  ) =>
    (
      await api.get<Paginated<SalesReturn>>(
        `${BASE}/returns${toQueryString(filters)}`,
      )
    ).data;

  const getReturn = async (id: string) =>
    (await api.get<SalesReturn>(`${BASE}/returns/${id}`)).data;

  const createReturn = async (
    payload: SalesReturnPayload,
    preview?: Partial<SalesReturn>,
  ) =>
    (
      await api.post<SalesReturn>(
        `${BASE}/returns`,
        payload,
        true,
        undefined,
        preview,
      )
    ).data;

  const issueReturn = async (id: string, refund?: Tender) =>
    (
      await api.post<SalesReturn>(
        `${BASE}/returns/${id}/issue`,
        refund ? { refund } : {},
      )
    ).data;

  const cancelReturn = async (id: string) =>
    (await api.post<SalesReturn>(`${BASE}/returns/${id}/cancel`, {})).data;

  // ─── المقبوضات ──────────────────────────────────────────────────────────────
  const fetchPayments = async (
    filters: {
      status?: CustomerPaymentStatus | "";
      direction?: PaymentDirection | "";
      customerId?: string;
      shiftId?: string;
      page?: number;
    } = {},
  ) =>
    (
      await api.get<Paginated<CustomerPayment>>(
        `${BASE}/payments${toQueryString(filters)}`,
      )
    ).data;

  const createPayment = async (payload: CustomerPaymentPayload) =>
    (await api.post<CustomerPayment>(`${BASE}/payments`, payload)).data;

  /** الإلغاء بسبب من القائمة الثابتة (يُحفظ مع السند للتحليل) */
  const cancelPayment = async (id: string, payload: CancelPaymentPayload) =>
    (
      await api.post<CustomerPayment>(
        `${BASE}/payments/${id}/cancel`,
        payload,
      )
    ).data;

  /** تصحيح سند: يُلغى القديم ويحل محله سند جديد مربوط به — يعيد الجديد */
  const correctPayment = async (
    id: string,
    payload: CorrectCustomerPaymentPayload,
  ) =>
    (
      await api.post<CustomerPayment>(
        `${BASE}/payments/${id}/correct`,
        payload,
      )
    ).data;

  /** الورديات المفتوحة لاختيار درج يدخله القبض */
  const fetchOpenShifts = async () =>
    (await api.get<OpenShiftOption[]>(`${BASE}/payments/open-shifts`)).data;

  const reset = () => {
    settings.value = null;
    customerOptions.value = [];
    extraCustomers.value = [];
    optionsLoaded.value = false;
  };

  return {
    settings,
    fetchSettings,
    updateSettings,
    customerOptions,
    customers,
    rememberCustomers,
    fetchCustomers,
    fetchCustomerOptions,
    getCustomer,
    createCustomer,
    updateCustomer,
    removeCustomer,
    fetchCustomerItems,
    getStatement,
    fetchSummary,
    fetchInvoices,
    getInvoice,
    createInvoice,
    updateInvoice,
    issueInvoice,
    cancelInvoice,
    fetchQuotes,
    getQuote,
    cancelQuote,
    createQuote,
    convertQuote,
    fetchOrders,
    getOrder,
    createOrder,
    updateOrder,
    confirmOrder,
    invoiceOrder,
    closeOrder,
    cancelOrder,
    fetchReturns,
    getReturn,
    createReturn,
    issueReturn,
    cancelReturn,
    fetchPayments,
    createPayment,
    cancelPayment,
    correctPayment,
    fetchOpenShifts,
    reset,
  };
});
