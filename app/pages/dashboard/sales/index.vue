<!-- pages/dashboard/sales/index.vue — فواتير البيع -->
<template>
  <div class="page-container">
    <div class="page-header">
      <div class="page-header__title">
        <h1>فواتير البيع</h1>
        <p>
          الإصدار يعطي الفاتورة رقمها التسلسلي ورمز QR ويُخرج بضاعتها من المخزن
        </p>
      </div>
      <div class="page-header__actions">
        <NuxtLink
          v-can="'manage_sales'"
          :to="createLink"
          class="btn btn--primary"
        >
          <Plus :size="18" />
          <span>فاتورة بيع</span>
        </NuxtLink>
      </div>
    </div>

    <!-- ══ الأرقام ══ -->
    <div class="doc-stats">
      <div class="stat-card">
        <div class="stat-card__icon doc-tone--success">
          <Banknote :size="22" />
        </div>
        <div class="stat-card__info">
          <div class="stat-card__value">
            {{ formatCurrency(summary.todaySales) }}
          </div>
          <div class="stat-card__label">مبيعات اليوم</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-card__icon doc-tone--accent">
          <TrendingUp :size="22" />
        </div>
        <div class="stat-card__info">
          <div class="stat-card__value">
            {{ formatCurrency(summary.monthSales) }}
          </div>
          <div class="stat-card__label">
            مبيعات الشهر
            <template v-if="summary.monthProfit !== null">
              · ربح {{ formatCurrency(summary.monthProfit) }}
            </template>
          </div>
        </div>
      </div>
      <button
        class="stat-card"
        :class="{ 'is-active': filters.payment === 'due' }"
        @click="togglePayment('due')"
      >
        <div class="stat-card__icon doc-tone--warning">
          <HandCoins :size="22" />
        </div>
        <div class="stat-card__info">
          <div class="stat-card__value">
            {{ formatCurrency(summary.receivables) }}
          </div>
          <div class="stat-card__label">على العملاء</div>
        </div>
      </button>
      <button
        class="stat-card"
        :class="{ 'is-active': filters.payment === 'overdue' }"
        @click="togglePayment('overdue')"
      >
        <div class="stat-card__icon doc-tone--danger">
          <CalendarClock :size="22" />
        </div>
        <div class="stat-card__info">
          <div class="stat-card__value">
            {{ formatCurrency(summary.overdue) }}
          </div>
          <div class="stat-card__label">متأخر التحصيل</div>
        </div>
      </button>
    </div>

    <div class="doc-tabs">
      <button
        v-for="tab in STATUS_TABS"
        :key="tab.value"
        class="doc-tab"
        :class="{ 'is-active': filters.status === tab.value }"
        @click="setStatus(tab.value)"
      >
        {{ tab.label }}
        <template v-if="tab.value === 'draft' && summary.draftInvoices">
          ({{ formatNumber(summary.draftInvoices) }})
        </template>
      </button>
    </div>

    <div class="card doc-filters">
      <div class="search-bar">
        <Search :size="16" class="search-bar__icon" />
        <input
          v-model="filters.search"
          class="form-input"
          placeholder="بحث برقم الفاتورة أو اسم العميل أو هاتفه..."
          @input="onSearchInput"
        />
      </div>
      <select
        v-model="filters.customerId"
        class="form-select"
        @change="list.load(1)"
      >
        <option value="">كل العملاء</option>
        <option v-for="c in store.customerOptions" :key="c.id" :value="c.id">
          {{ c.name }}
        </option>
      </select>
      <select
        v-model="filters.payment"
        class="form-select"
        @change="list.load(1)"
      >
        <option value="">كل حالات التحصيل</option>
        <option value="due">عليها متبقٍ</option>
        <option value="overdue">متأخرة التحصيل</option>
      </select>
    </div>

    <!-- ══ القائمة ══ -->
    <div v-if="!list.ready.value" class="empty-state">
      <div class="spinner spinner--lg" />
    </div>

    <div v-else-if="!list.rows.value.length" class="card">
      <div class="empty-state">
        <ReceiptText :size="44" class="empty-state__icon" />
        <div class="empty-state__title">
          {{ hasFilters ? "لا توجد فواتير مطابقة" : "لا توجد فواتير بيع بعد" }}
        </div>
        <div class="empty-state__text">
          {{
            hasFilters
              ? "جرّب تغيير كلمة البحث أو الفلاتر"
              : "أصدر أول فاتورة بيع لعملائك"
          }}
        </div>
        <NuxtLink
          v-if="!hasFilters"
          v-can="'manage_sales'"
          :to="createLink"
          class="btn btn--primary"
        >
          <Plus :size="16" /> فاتورة بيع
        </NuxtLink>
      </div>
    </div>

    <template v-else>
      <div class="card doc-table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>الرقم</th>
                <th>العميل</th>
                <th>التاريخ</th>
                <th>الإجمالي</th>
                <th>المتبقي</th>
                <th>الحالة</th>
                <th>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="inv in list.rows.value" :key="inv.id">
                <td>
                  <code v-if="inv.number" class="doc-code">{{
                    inv.number
                  }}</code>
                  <span v-else class="doc-cell__sub">بلا رقم بعد</span>
                </td>
                <td>
                  <div class="doc-cell">
                    <span class="doc-cell__main">
                      {{ customerLabel(inv.customer) }}
                    </span>
                    <span class="doc-cell__sub">{{ inv.warehouse?.name }}</span>
                  </div>
                </td>
                <td>
                  <div class="doc-cell">
                    <span class="doc-num">{{
                      formatDate(inv.invoiceDate)
                    }}</span>
                    <span
                      v-if="
                        inv.dueDate &&
                        inv.status === 'issued' &&
                        inv.remaining > 0
                      "
                      class="doc-cell__sub"
                      :class="{ 'text-danger': isOverdue(inv) }"
                    >
                      يستحق {{ formatDate(inv.dueDate) }}
                    </span>
                  </div>
                </td>
                <td>
                  <span class="doc-money doc-money--strong">
                    {{ formatCurrency(inv.total) }}
                  </span>
                </td>
                <td>
                  <span v-if="inv.status === 'issued'" class="doc-money">
                    {{ formatCurrency(inv.remaining) }}
                  </span>
                  <span v-else>—</span>
                </td>
                <td>
                  <div class="doc-cell">
                    <span>
                      <span
                        :class="[
                          'badge',
                          `doc-status--${SALES_INVOICE_STATUS[inv.status].tone}`,
                        ]"
                      >
                        {{ SALES_INVOICE_STATUS[inv.status].label }}
                      </span>
                    </span>
                    <span v-if="inv.status === 'issued'" class="doc-cell__sub">
                      {{ PAYMENT_STATUS[inv.paymentStatus].label }}
                    </span>
                    <span
                      v-if="inv.zatcaStatus && inv.zatcaStatus !== 'accepted'"
                      class="doc-cell__sub"
                      :class="{
                        'text-danger': ['rejected', 'blocked'].includes(
                          inv.zatcaStatus,
                        ),
                      }"
                    >
                      الهيئة: {{ ZATCA_STATUS[inv.zatcaStatus].label }}
                    </span>
                    <span v-if="inv.isDelivery" class="doc-cell__sub">
                      <Truck :size="12" /> أوردر توصيل
                    </span>
                  </div>
                </td>
                <td>
                  <div class="doc-actions">
                    <AuditButton
                      entity="sales_invoice"
                      :entity-id="inv.id"
                      :name="inv.number"
                      icon-only
                    />
                    <NuxtLink
                      v-if="inv.status === 'draft' && inv.isDelivery"
                      to="/dashboard/delivery"
                      class="btn btn--sm btn--ghost"
                      title="فاتورة أوردر توصيل: تصدر عند خروجه مع الطيار أو شركة الشحن"
                    >
                      <Truck :size="14" /> من التوصيل
                    </NuxtLink>
                    <template v-else-if="inv.status === 'draft'">
                      <button
                        v-can="'issue_sales'"
                        v-quota="'max_invoices'"
                        class="btn btn--sm btn--primary"
                        @click="issuing = inv"
                      >
                        <CheckCheck :size="14" /> إصدار
                      </button>
                      <NuxtLink
                        v-can="'manage_sales'"
                        :to="`${ENTRY_PAGE}?id=${inv.id}`"
                        class="btn btn--sm btn--ghost"
                      >
                        <Pencil :size="14" /> تعديل
                      </NuxtLink>
                      <button
                        v-can="'manage_sales'"
                        class="btn btn--sm btn--danger btn--icon"
                        title="إلغاء المسودة"
                        @click="askCancel(inv)"
                      >
                        <Ban :size="14" />
                      </button>
                    </template>
                    <template v-else>
                      <button
                        v-if="inv.status === 'issued' && inv.remaining > 0"
                        v-can="'manage_customer_payments'"
                        class="btn btn--sm btn--success"
                        @click="openPayment(inv)"
                      >
                        <CircleDollarSign :size="14" /> قبض
                      </button>
                      <button
                        class="btn btn--sm btn--ghost btn--icon"
                        title="عرض"
                        @click="openInvoice(inv.id)"
                      >
                        <Eye :size="14" />
                      </button>
                      <template v-if="inv.status === 'issued'">
                        <PrintMenu
                          kind="sales-invoice"
                          :handler="handlerFor(inv)"
                          :filename="`فاتورة_${inv.number}`"
                          compact
                        />
                        <button
                          v-can="'manage_sales_returns'"
                          class="btn btn--sm btn--ghost btn--icon"
                          title="مرتجع بيع"
                          @click="openReturn(inv.id)"
                        >
                          <RotateCcw :size="14" />
                        </button>
                      </template>
                    </template>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <DocPager
        :total="list.total.value"
        :page="list.page.value"
        :total-pages="list.totalPages.value"
        label="فاتورة"
        @change="list.load"
      />
    </template>

    <!-- ══ عرض الفاتورة ══ -->
    <Teleport to="body">
      <Transition name="fade">
        <div
          v-if="viewing"
          class="modal-overlay"
          @click.self="viewing = null"
        >
          <div class="modal doc-modal invoice-modal">
            <div class="modal__header">
              <h3>
                <ReceiptText :size="20" class="doc-modal__icon" />
                {{ auth.tax.invoiceTitles[viewing.invoiceType] }}
                {{ viewing.number }}
              </h3>
              <button
                class="btn btn--icon btn--ghost"
                aria-label="إغلاق"
                @click="viewing = null"
              >
                <X :size="20" />
              </button>
            </div>

            <div class="doc-form">
              <div class="doc-info">
                <div class="doc-cell">
                  <span class="doc-cell__sub">العميل</span>
                  <span class="doc-cell__main">
                    {{ customerLabel(viewing.customer) }}
                  </span>
                </div>
                <div class="doc-cell">
                  <span class="doc-cell__sub">المخزن</span>
                  <span class="doc-cell__main">{{
                    viewing.warehouse?.name
                  }}</span>
                </div>
                <div class="doc-cell">
                  <span class="doc-cell__sub">
                    {{ viewing.issuedAt ? "وقت الإصدار" : "تاريخ الفاتورة" }}
                  </span>
                  <span class="doc-num">
                    {{
                      viewing.issuedAt
                        ? formatDateTime(viewing.issuedAt)
                        : formatDate(viewing.invoiceDate)
                    }}
                  </span>
                </div>
                <div class="doc-cell">
                  <span class="doc-cell__sub">تاريخ الاستحقاق</span>
                  <span class="doc-num">
                    {{ viewing.dueDate ? formatDate(viewing.dueDate) : "—" }}
                  </span>
                </div>
                <div v-if="viewing.salesOrderId" class="doc-cell">
                  <span class="doc-cell__sub">تسليم على أمر البيع</span>
                  <NuxtLink
                    :to="`/dashboard/sales/orders?open=${viewing.salesOrderId}`"
                  >
                    <code class="doc-code">{{
                      viewing.salesOrderNumber || "أمر البيع"
                    }}</code>
                  </NuxtLink>
                </div>
                <div class="doc-cell">
                  <span class="doc-cell__sub">الحالة</span>
                  <span>
                    <span
                      :class="[
                        'badge',
                        `doc-status--${SALES_INVOICE_STATUS[viewing.status].tone}`,
                      ]"
                    >
                      {{ SALES_INVOICE_STATUS[viewing.status].label }}
                    </span>
                  </span>
                </div>
              </div>
              <p v-if="viewing.note" class="doc-hint">{{ viewing.note }}</p>

              <div class="doc-lines" :style="{ '--doc-cols': VIEW_COLS }">
                <div class="doc-lines__head">
                  <span>الصنف</span>
                  <span>الكمية</span>
                  <span>السعر</span>
                  <span>الضريبة</span>
                  <span>الإجمالي</span>
                </div>
                <div
                  v-for="line in viewing.lines"
                  :key="line.id"
                  class="doc-lines__row"
                >
                  <div class="doc-cell">
                    <span class="doc-cell__main">{{ line.productName }}</span>
                    <span class="doc-cell__sub">
                      {{ line.sku }}
                      <template v-if="line.returnedQuantity > 0">
                        · أُرجع {{ formatNumber(line.returnedQuantity) }}
                      </template>
                    </span>
                    <span v-if="line.serials?.length" class="doc-cell__sub" dir="ltr">
                      {{ line.serials.join(" · ") }}
                    </span>
                  </div>
                  <div>
                    <span class="doc-lines__label">الكمية</span>
                    <span class="doc-qty">
                      <span class="doc-num doc-num--strong">
                        {{ formatNumber(line.quantity) }}
                      </span>
                      <span class="doc-cell__sub">{{ line.unitName }}</span>
                    </span>
                  </div>
                  <div>
                    <span class="doc-lines__label">السعر</span>
                    <span class="doc-money">
                      {{ formatCurrency(line.unitPrice) }}
                    </span>
                    <span
                      v-if="
                        line.listPrice !== null && line.listPrice !== undefined
                      "
                      class="doc-cell__sub"
                      :title="line.priceReason || ''"
                    >
                      سعر معدّل من {{ formatMoney(line.listPrice) }}
                      <template v-if="line.priceReason"
                        >· {{ line.priceReason }}</template
                      >
                    </span>
                    <span v-if="line.discount > 0" class="doc-cell__sub">
                      خصم {{ formatMoney(line.discount) }}
                    </span>
                  </div>
                  <div>
                    <span class="doc-lines__label">الضريبة</span>
                    <span class="doc-num"
                      >{{ formatNumber(line.taxRate) }}%</span
                    >
                  </div>
                  <div>
                    <span class="doc-lines__label">الإجمالي</span>
                    <span class="doc-money doc-money--strong">
                      {{ formatCurrency(line.total) }}
                    </span>
                  </div>
                </div>
              </div>

              <div class="doc-totals doc-totals--box">
                <div>
                  <span>قبل الضريبة</span>
                  <span class="doc-money">{{
                    formatCurrency(viewing.subtotal)
                  }}</span>
                </div>
                <div>
                  <span>الضريبة</span>
                  <span class="doc-money">{{
                    formatCurrency(viewing.taxTotal)
                  }}</span>
                </div>
                <div class="is-grand">
                  <span>الإجمالي</span>
                  <span class="doc-money">{{
                    formatCurrency(viewing.total)
                  }}</span>
                </div>
                <template v-if="viewing.status === 'issued'">
                  <div v-if="viewing.returnedAmount > 0">
                    <span>مرتجع</span>
                    <span class="doc-money">
                      {{ formatCurrency(viewing.returnedAmount) }}
                    </span>
                  </div>
                  <div>
                    <span>مدفوع</span>
                    <span class="doc-money">
                      {{ formatCurrency(viewing.paidAmount) }}
                    </span>
                  </div>
                  <div class="is-grand">
                    <span>المتبقي على العميل</span>
                    <span class="doc-money">
                      {{ formatCurrency(viewing.remaining) }}
                    </span>
                  </div>
                  <div v-if="viewing.overpaid > 0">
                    <span>رصيد للعميل (مدفوع زائد)</span>
                    <span class="doc-money doc-money--in">
                      {{ formatCurrency(viewing.overpaid) }}
                    </span>
                  </div>
                  <!-- التكلفة والربح: السيرفر يرسلهما فقط لمن له الصلاحية -->
                  <div
                    v-if="
                      access.can('view_sales_profit') && viewing.costTotal > 0
                    "
                  >
                    <span>مجمل الربح</span>
                    <span class="doc-money doc-money--in">
                      {{ formatCurrency(viewing.subtotal - viewing.costTotal) }}
                    </span>
                  </div>
                </template>
              </div>

              <InvoiceSettlements
                v-if="viewing.status === 'issued'"
                :settlements="viewing.settlements"
                :method-labels="SALES_PAYMENT_METHOD_LABELS"
                title="سندات القبض"
              />

              <div class="modal__footer">
                <button
                  type="button"
                  class="btn btn--ghost"
                  @click="viewing = null"
                >
                  إغلاق
                </button>
                <NuxtLink
                  v-if="!viewing.isDelivery"
                  v-can="'manage_sales'"
                  :to="`${ENTRY_PAGE}?copy=${viewing.id}`"
                  class="btn btn--ghost"
                >
                  <Copy :size="16" /> فاتورة مثلها
                </NuxtLink>
                <template v-if="viewing.status === 'issued'">
                  <PrintMenu
                    kind="sales-invoice"
                    :handler="handlerFor(viewing)"
                    :filename="`فاتورة_${viewing.number}`"
                  />
                  <button
                    v-can="'manage_sales_returns'"
                    type="button"
                    class="btn btn--secondary"
                    @click="openReturn(viewing.id)"
                  >
                    <RotateCcw :size="16" /> مرتجع
                  </button>
                  <button
                    v-if="viewing.remaining > 0"
                    v-can="'manage_customer_payments'"
                    type="button"
                    class="btn btn--success"
                    @click="openPayment(viewing)"
                  >
                    <CircleDollarSign :size="16" /> قبض
                  </button>
                </template>
              </div>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <IssueInvoiceModal v-model="issuing" @issued="onIssued" />
    <CustomerPaymentModal
      v-model="showPayment"
      :invoice="paymentInvoice"
      @saved="afterChange"
    />
    <SalesReturnModal
      v-model="showReturn"
      :invoice-id="returnInvoiceId"
      @saved="afterChange"
    />
    <SalesInvoicePrint
      ref="printer"
      :invoice="printTarget"
      :settings="store.settings"
    />

    <ConfirmDialog
      v-model="showConfirm"
      title="إلغاء المسودة"
      message="هل تريد إلغاء هذه المسودة؟ لم تصدر بعد فلا أثر لها على المخزون أو العميل."
      confirm-text="إلغاء المسودة"
      :loading="acting"
      @confirm="doCancel"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import {
  Ban,
  Banknote,
  CalendarClock,
  CheckCheck,
  CircleDollarSign,
  Copy,
  Eye,
  HandCoins,
  Pencil,
  Plus,
  ReceiptText,
  RotateCcw,
  Search,
  TrendingUp,
  Truck,
  X,
} from "lucide-vue-next";
import IssueInvoiceModal from "@/components/sales/IssueInvoiceModal.vue";
import { useAccess } from "@/composables/useAccess";
import { useAuthStore } from "@/stores/auth";
import { useSalesStore } from "@/stores/sales";
import { useInvoicePrinter } from "@/composables/useInvoicePrinter";
import { usePagedList } from "@/composables/usePagedList";
import { useToast } from "@/composables/useToast";
import { ZATCA_STATUS } from "@/utils/zatca";
import type {
  SalesInvoice,
  SalesInvoiceStatus,
  SalesSummary,
} from "@/types/sales";

definePageMeta({ middleware: "auth" });

const store = useSalesStore();
const auth = useAuthStore();
const access = useAccess();
const toast = useToast();
const router = useRouter();

const VIEW_COLS = "2fr 1fr 1fr 0.6fr 1fr";

const STATUS_TABS: { value: SalesInvoiceStatus | ""; label: string }[] = [
  { value: "", label: "الكل" },
  { value: "draft", label: "مسودة" },
  { value: "issued", label: "صادرة" },
  { value: "cancelled", label: "ملغاة" },
];

// ─── الفلاتر والقائمة ─────────────────────────────────────────────────────────
const filters = reactive({
  search: "",
  status: "" as SalesInvoiceStatus | "",
  customerId: "",
  payment: "" as "due" | "overdue" | "",
});

const hasFilters = computed(
  () =>
    !!filters.search ||
    !!filters.status ||
    !!filters.customerId ||
    !!filters.payment,
);

const list = usePagedList(
  (page) => store.fetchInvoices({ ...filters, page }),
  "تعذر تحميل فواتير البيع",
);

const summary = ref<SalesSummary>({
  todaySales: 0,
  monthSales: 0,
  monthProfit: null,
  receivables: 0,
  overdue: 0,
  draftInvoices: 0,
});

const loadSummary = async () => {
  try {
    summary.value = await store.fetchSummary();
  } catch {
    // الأرقام العلوية مكمّلة: فشلها لا يمنع عرض القائمة
  }
};

/** بعد أي عملية تغيّر المبالغ: القائمة + الأرقام + الفاتورة المعروضة */
const afterChange = async () => {
  await Promise.all([list.load(), loadSummary()]);
  if (viewing.value) {
    try {
      viewing.value = await store.getInvoice(viewing.value.id);
    } catch {
      viewing.value = null;
    }
  }
};

let searchTimer: ReturnType<typeof setTimeout> | null = null;
const onSearchInput = () => {
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = setTimeout(() => list.load(1), 350);
};

const setStatus = (status: SalesInvoiceStatus | "") => {
  filters.status = status;
  list.load(1);
};

const togglePayment = (payment: "due" | "overdue") => {
  filters.payment = filters.payment === payment ? "" : payment;
  list.load(1);
};

const isOverdue = (invoice: SalesInvoice) =>
  !!invoice.dueDate && invoice.dueDate < companyToday();

// ─── العرض والإصدار (المسودة تُفتح في صفحة الإدخال) ───────────────────────────
const ENTRY_PAGE = "/dashboard/sales/invoice";
const createLink = computed(() =>
  filters.customerId
    ? `${ENTRY_PAGE}?customerId=${filters.customerId}`
    : ENTRY_PAGE,
);

/** فاتورة غير مسودة معروضة للقراءة فقط */
const viewing = ref<SalesInvoice | null>(null);
const issuing = ref<SalesInvoice | null>(null);

const openInvoice = async (id: string) => {
  try {
    const full = await store.getInvoice(id);
    // مسودة أوردر التوصيل تُدار من شاشة التوصيل: هنا للعرض فقط
    if (full.status === "draft" && !full.isDelivery) {
      await router.push(`${ENTRY_PAGE}?id=${id}`);
    } else {
      viewing.value = full;
    }
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر تحميل الفاتورة"));
  }
};

/** تُعرض الفاتورة الصادرة مباشرة لطباعتها */
const onIssued = async (invoice: SalesInvoice) => {
  toast.success(`صدرت الفاتورة ${invoice.number}`);
  viewing.value = invoice;
  await Promise.all([list.load(), loadSummary()]);
};

// ─── القبض والمرتجع والطباعة ──────────────────────────────────────────────────
const showPayment = ref(false);
const paymentInvoice = ref<SalesInvoice | null>(null);
const showReturn = ref(false);
const returnInvoiceId = ref<string | null>(null);

const openPayment = (invoice: SalesInvoice) => {
  paymentInvoice.value = invoice;
  showPayment.value = true;
};

const openReturn = (invoiceId: string) => {
  returnInvoiceId.value = invoiceId;
  showReturn.value = true;
};

const { printer, printTarget, handlerFor } = useInvoicePrinter();

// ─── إلغاء مسودة ──────────────────────────────────────────────────────────────
const showConfirm = ref(false);
const acting = ref(false);
const cancelTarget = ref<SalesInvoice | null>(null);

const askCancel = (invoice: SalesInvoice) => {
  cancelTarget.value = invoice;
  showConfirm.value = true;
};

const doCancel = async () => {
  if (!cancelTarget.value) return;
  acting.value = true;
  try {
    await store.cancelInvoice(cancelTarget.value.id);
    toast.success("تم إلغاء المسودة");
    showConfirm.value = false;
    await Promise.all([list.load(), loadSummary()]);
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر إلغاء المسودة"));
  } finally {
    acting.value = false;
  }
};

useOpenFromRoute(openInvoice);
onMounted(() => {
  store.fetchCustomerOptions(true).catch(() => {});
  store.fetchSettings().catch(() => {});
  list.load(1);
  loadSummary();
});
</script>

<style lang="scss" scoped>
.modal.invoice-modal {
  max-width: 980px;
}
</style>
