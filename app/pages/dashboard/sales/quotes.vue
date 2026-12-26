<!-- pages/dashboard/sales/quotes.vue — عروض أسعار العملاء (من المكتب ومن شاشة الكاشير) -->
<template>
  <div class="page-container">
    <div class="page-header">
      <div class="page-header__title">
        <h1>عروض أسعار العملاء</h1>
        <p>
          ليست بيعاً ولا تمس المخزون — تتحول لأمر بيع أو فاتورة حين يقبلها
          العميل
        </p>
      </div>
      <div class="page-header__actions">
        <NuxtLink to="/dashboard/sales/orders" class="btn btn--ghost">
          <ClipboardList :size="16" />
          <span>أوامر البيع</span>
        </NuxtLink>
        <button
          v-can="'manage_sales'"
          class="btn btn--primary"
          @click="openCreate"
        >
          <Plus :size="18" />
          <span>عرض سعر</span>
        </button>
      </div>
    </div>

    <div class="doc-note page-note">
      <Info :size="16" />
      <span>
        عروض المكتب تُنشأ هنا وتتحول لأمر بيع (يحجز البضاعة) أو لفاتورة مباشرة.
        عروض الكاشير تُنشأ من شاشته وتتحول لفاتورة عليها برقمها حين يعود العميل.
      </span>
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
      </button>
    </div>

    <div class="card doc-filters">
      <div class="search-bar">
        <Search :size="16" class="search-bar__icon" />
        <input
          v-model="filters.search"
          class="form-input"
          placeholder="بحث برقم العرض أو اسم العميل أو جواله..."
          @input="onSearchInput"
        />
      </div>
    </div>

    <div v-if="!list.ready.value" class="empty-state">
      <div class="spinner spinner--lg" />
    </div>

    <div v-else-if="!list.rows.value.length" class="card">
      <div class="empty-state">
        <FileText :size="44" class="empty-state__icon" />
        <div class="empty-state__title">لا توجد عروض أسعار</div>
        <div class="empty-state__text">
          أنشئ عرضاً للعميل من هنا، أو تظهر عروض الكاشير بعد رفعها من شاشته
        </div>
        <button
          v-can="'manage_sales'"
          class="btn btn--primary"
          @click="openCreate"
        >
          <Plus :size="16" /> عرض سعر
        </button>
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
                <th>صالح حتى</th>
                <th>القيمة</th>
                <th>الحالة</th>
                <th>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="q in list.rows.value" :key="q.id">
                <td>
                  <div class="doc-cell">
                    <code class="doc-code">{{ q.number }}</code>
                    <span class="doc-cell__sub">{{ sourceLabel(q) }}</span>
                  </div>
                </td>
                <td>
                  <div class="doc-cell">
                    <span class="doc-cell__main">{{
                      q.customerName || "عميل نقدي"
                    }}</span>
                    <span
                      v-if="q.customerPhone"
                      class="doc-cell__sub"
                      dir="ltr"
                    >
                      {{ q.customerPhone }}
                    </span>
                  </div>
                </td>
                <td>
                  <span class="doc-num">{{ formatDate(q.issuedAt) }}</span>
                </td>
                <td>
                  <span class="doc-num">{{ formatDate(q.validUntil) }}</span>
                </td>
                <td>
                  <span class="doc-money doc-money--strong">
                    {{ formatCurrency(q.total) }}
                  </span>
                </td>
                <td>
                  <div class="doc-cell">
                    <span>
                      <span
                        :class="['badge', `doc-status--${statusOf(q).tone}`]"
                      >
                        {{ statusOf(q).label }}
                      </span>
                    </span>
                    <NuxtLink
                      v-if="q.convertedOrderId"
                      :to="`/dashboard/sales/orders?open=${q.convertedOrderId}`"
                      class="doc-cell__sub"
                    >
                      أمر بيع
                    </NuxtLink>
                    <code v-if="q.convertedInvoiceNumber" class="doc-code">
                      {{ q.convertedInvoiceNumber }}
                    </code>
                    <span v-if="q.cancelReason" class="doc-cell__sub">
                      {{ QUOTE_LOST_REASON_LABELS[q.cancelReason] }}
                    </span>
                  </div>
                </td>
                <td>
                  <div class="doc-actions">
                    <AuditButton
                      entity="sales_quote"
                      :entity-id="q.id"
                      :name="q.number"
                      icon-only
                    />
                    <button
                      v-if="canConvert(q)"
                      v-can="'manage_sales'"
                      class="btn btn--sm btn--success"
                      @click="askConvert(q)"
                    >
                      <ArrowLeftRight :size="14" /> تحويل
                    </button>
                    <button
                      class="btn btn--sm btn--ghost btn--icon"
                      title="عرض"
                      @click="details = q"
                    >
                      <Eye :size="14" />
                    </button>
                    <button
                      class="btn btn--sm btn--ghost btn--icon"
                      title="طباعة A4"
                      @click="print(q, 'a4')"
                    >
                      <Printer :size="14" />
                    </button>
                    <button
                      class="btn btn--sm btn--ghost"
                      title="طباعة على الورق الحراري"
                      @click="print(q, 'thermal')"
                    >
                      80مم
                    </button>
                    <button
                      v-if="q.status === 'open'"
                      v-can="'manage_sales'"
                      class="btn btn--sm btn--danger btn--icon"
                      title="إلغاء العرض"
                      @click="askCancel(q)"
                    >
                      <Ban :size="14" />
                    </button>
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
        label="عرض"
        @change="list.load"
      />
    </template>

    <!-- ══ عرض السعر ══ -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="details" class="modal-overlay" @click.self="details = null">
          <div class="modal doc-modal">
            <div class="modal__header">
              <h3>
                <FileText :size="20" class="doc-modal__icon" />
                عرض سعر {{ details.number }}
              </h3>
              <button
                class="btn btn--icon btn--ghost"
                aria-label="إغلاق"
                @click="details = null"
              >
                <X :size="20" />
              </button>
            </div>

            <div class="doc-form">
              <div class="doc-info">
                <div class="doc-cell">
                  <span class="doc-cell__sub">العميل</span>
                  <span class="doc-cell__main">
                    {{ details.customerName || "عميل نقدي" }}
                  </span>
                </div>
                <div class="doc-cell">
                  <span class="doc-cell__sub">
                    {{ details.source === "office" ? "أنشأه" : "الكاشير" }}
                  </span>
                  <span>{{ details.cashierName || "—" }}</span>
                </div>
                <div class="doc-cell">
                  <span class="doc-cell__sub">التاريخ</span>
                  <span class="doc-num">{{
                    formatDateTime(details.issuedAt)
                  }}</span>
                </div>
                <div class="doc-cell">
                  <span class="doc-cell__sub">صالح حتى</span>
                  <span class="doc-num">{{
                    formatDate(details.validUntil)
                  }}</span>
                </div>
                <div class="doc-cell">
                  <span class="doc-cell__sub">الحالة</span>
                  <span>
                    <span
                      :class="[
                        'badge',
                        `doc-status--${statusOf(details).tone}`,
                      ]"
                    >
                      {{ statusOf(details).label }}
                    </span>
                  </span>
                </div>
              </div>
              <p v-if="details.approvedBy" class="doc-hint">
                وافق عليه المشرف: {{ details.approvedBy }}
              </p>
              <p v-if="details.convertedOrderId" class="doc-hint">
                تحوّل إلى
                <NuxtLink
                  :to="`/dashboard/sales/orders?open=${details.convertedOrderId}`"
                  >أمر بيع</NuxtLink
                >
              </p>
              <p v-if="details.note" class="doc-hint">
                ملاحظة: {{ details.note }}
              </p>

              <div class="doc-lines" :style="{ '--doc-cols': COLS }">
                <div class="doc-lines__head">
                  <span>الصنف</span>
                  <span>الكمية</span>
                  <span>السعر</span>
                  <span>الإجمالي</span>
                </div>
                <div
                  v-for="(line, index) in details.lines"
                  :key="index"
                  class="doc-lines__row"
                >
                  <div class="doc-cell">
                    <span class="doc-cell__main">{{ line.productName }}</span>
                    <span v-if="line.discount > 0" class="doc-cell__sub">
                      خصم {{ formatCurrency(line.discount) }}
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
                    <span class="doc-money">{{
                      formatCurrency(line.unitPrice)
                    }}</span>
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
                <div v-if="details.taxTotal > 0">
                  <span>قبل الضريبة</span>
                  <span class="doc-money">{{
                    formatCurrency(details.subtotal)
                  }}</span>
                </div>
                <div v-if="details.taxTotal > 0">
                  <span>الضريبة</span>
                  <span class="doc-money">{{
                    formatCurrency(details.taxTotal)
                  }}</span>
                </div>
                <div class="is-grand">
                  <span>إجمالي العرض</span>
                  <span class="doc-money">{{
                    formatCurrency(details.total)
                  }}</span>
                </div>
              </div>

              <div class="modal__footer">
                <button
                  type="button"
                  class="btn btn--ghost"
                  @click="details = null"
                >
                  إغلاق
                </button>
                <button
                  v-if="canConvert(details)"
                  v-can="'manage_sales'"
                  type="button"
                  class="btn btn--success"
                  @click="askConvert(details)"
                >
                  <ArrowLeftRight :size="16" /> تحويل
                </button>
              </div>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- ══ عرض جديد من المكتب ══ -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showForm" class="modal-overlay" @click.self="closeForm">
          <div class="modal doc-modal quote-modal">
            <div class="modal__header">
              <h3>
                <FileText :size="20" class="doc-modal__icon" />
                عرض سعر جديد
              </h3>
              <button
                class="btn btn--icon btn--ghost"
                aria-label="إغلاق"
                @click="closeForm"
              >
                <X :size="20" />
              </button>
            </div>
            <form class="doc-form" @submit.prevent="submitForm">
              <FormDraftNotice :draft="draft" />
              <div class="doc-grid">
                <div class="form-group">
                  <label>العميل</label>
                  <select
                    v-model="form.customerId"
                    class="form-select"
                    @change="linesEditor?.applyCustomer()"
                  >
                    <option value="">عميل غير مسجّل (اكتب اسمه)</option>
                    <option
                      v-for="c in store.customerOptions"
                      :key="c.id"
                      :value="c.id"
                    >
                      {{ c.name }}
                    </option>
                  </select>
                </div>
                <template v-if="!form.customerId">
                  <div class="form-group">
                    <label>اسم العميل *</label>
                    <input
                      v-model.trim="form.customerName"
                      class="form-input"
                      maxlength="200"
                      required
                    />
                  </div>
                  <div class="form-group">
                    <label>جوال العميل</label>
                    <input
                      v-model.trim="form.customerPhone"
                      class="form-input"
                      dir="ltr"
                      maxlength="30"
                    />
                  </div>
                </template>
                <div class="form-group">
                  <label>الأسعار من مخزن *</label>
                  <select
                    v-model="form.warehouseId"
                    class="form-select"
                    required
                    :disabled="form.lines.length > 0"
                  >
                    <option value="" disabled>اختر المخزن...</option>
                    <option
                      v-for="w in activeWarehouses"
                      :key="w.id"
                      :value="w.id"
                    >
                      {{ w.name }}
                    </option>
                  </select>
                </div>
                <div class="form-group">
                  <label>صالح حتى</label>
                  <StbDateInput
                    v-model="form.validUntil"
                    class="form-input"
                    :min="companyToday()"
                  />
                  <small class="doc-hint"
                    >فارغ = حسب مدة صلاحية العروض في الإعدادات</small
                  >
                </div>
                <div class="form-group">
                  <label>ملاحظة</label>
                  <input
                    v-model.trim="form.note"
                    class="form-input"
                    maxlength="500"
                    placeholder="تُطبع على العرض (اختياري)"
                  />
                </div>
              </div>

              <SalesLinesEditor
                ref="linesEditor"
                v-model:lines="form.lines"
                v-model:prices-include-tax="form.pricesIncludeTax"
                v-model:price-list-id="form.priceListId"
                :customer-id="form.customerId"
                :warehouse-id="form.warehouseId"
                :vat-registered="vatRegistered"
              />

              <div class="modal__footer">
                <button type="button" class="btn btn--ghost" @click="closeForm">
                  إلغاء
                </button>
                <button
                  type="submit"
                  class="btn btn--primary"
                  :class="{ 'btn--loading': submitting }"
                  :disabled="submitting || !form.lines.length"
                >
                  <CheckCheck :size="16" /> إصدار العرض
                </button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- ══ التحويل ══ -->
    <ConfirmDialog
      v-model="showConvert"
      :title="`تحويل العرض ${convertTarget?.number ?? ''}`"
      :message="convertMessage"
      :confirm-text="
        convertForm.target === 'order' ? 'إنشاء أمر البيع' : 'إنشاء الفاتورة'
      "
      :loading="converting"
      @confirm="runConvert"
    >
      <div class="convert-targets">
        <label class="checkbox-label">
          <input v-model="convertForm.target" type="radio" value="order" />
          <span>أمر بيع — يحجز البضاعة ويُسلَّم على دفعات</span>
        </label>
        <label class="checkbox-label">
          <input v-model="convertForm.target" type="radio" value="invoice" />
          <span>فاتورة مباشرة — تسليم كامل الآن</span>
        </label>
      </div>
      <div
        v-if="convertForm.target === 'order' && !convertTarget?.customerId"
        class="form-group"
      >
        <label>العميل المسجّل *</label>
        <select v-model="convertForm.customerId" class="form-select">
          <option value="" disabled>اختر العميل...</option>
          <option v-for="c in store.customerOptions" :key="c.id" :value="c.id">
            {{ c.name }}
          </option>
        </select>
        <small class="doc-hint">أمر البيع يحتاج عميلاً مسجّلاً</small>
      </div>
    </ConfirmDialog>

    <ConfirmDialog
      v-model="showConfirm"
      title="إلغاء عرض السعر"
      :message="`إلغاء العرض ${cancelTarget?.number ?? ''} يمنع تحويله، حتى لو كانت الورقة مع العميل.`"
      confirm-text="إلغاء العرض"
      :loading="cancelling"
      @confirm="runCancel"
    >
      <div class="form-group">
        <label>لماذا خسرنا العرض؟ *</label>
        <select v-model="cancelForm.reason" class="form-select">
          <option value="" disabled>اختر السبب...</option>
          <option
            v-for="r in QUOTE_LOST_REASONS"
            :key="r.value"
            :value="r.value"
          >
            {{ r.label }}
          </option>
        </select>
      </div>
      <div class="form-group">
        <input
          v-model.trim="cancelForm.note"
          class="form-input"
          maxlength="300"
          :placeholder="
            cancelForm.reason === 'other' ? 'اكتب السبب *' : 'ملاحظة (اختياري)'
          "
        />
      </div>
    </ConfirmDialog>

    <SalesInvoicePrint
      ref="printer"
      :invoice="printTarget"
      :settings="store.settings"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref } from "vue";
import {
  ArrowLeftRight,
  Ban,
  CheckCheck,
  ClipboardList,
  Eye,
  FileText,
  Info,
  Plus,
  Printer,
  Search,
  X,
} from "lucide-vue-next";
import { useInventoryStore } from "@/stores/inventory";
import { useSalesStore } from "@/stores/sales";
import { useFormDraft } from "@/composables/useFormDraft";
import { usePagedList } from "@/composables/usePagedList";
import { useToast } from "@/composables/useToast";
import type {
  PrintableInvoice,
  SalesQuote,
  SalesQuoteFilter,
} from "@/types/sales";
import {
  QUOTE_LOST_REASON_LABELS,
  QUOTE_LOST_REASONS,
  type QuoteLostReason,
} from "@/utils/commerce-reasons";
import type { SalesEditorLine } from "@/utils/sales-lines";

definePageMeta({ middleware: "auth" });

const store = useSalesStore();
const inventory = useInventoryStore();
const toast = useToast();
const router = useRouter();

const COLS = "2fr 1fr 1fr 1fr";
const SEARCH_DELAY_MS = 350;

const STATUS_TABS: { value: SalesQuoteFilter | ""; label: string }[] = [
  { value: "", label: "الكل" },
  { value: "open", label: "سارية" },
  { value: "expired", label: "منتهية" },
  { value: "converted", label: "حُوّلت" },
  { value: "cancelled", label: "ملغاة" },
];

const filters = reactive({
  status: "" as SalesQuoteFilter | "",
  search: "",
});

const list = usePagedList(
  (page) => store.fetchQuotes({ ...filters, page }),
  "تعذر تحميل عروض الأسعار",
);

const setStatus = (status: SalesQuoteFilter | "") => {
  filters.status = status;
  list.load(1);
};

let searchTimer: ReturnType<typeof setTimeout> | null = null;
const onSearchInput = () => {
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = setTimeout(() => list.load(1), SEARCH_DELAY_MS);
};

const statusOf = (quote: SalesQuote) =>
  SALES_QUOTE_STATUS[quote.expired ? "expired" : quote.status];

const sourceLabel = (quote: SalesQuote) =>
  quote.source === "office" ? "من المكتب" : "من الكاشير";

/** يتحول: عرض قائم لم تنتهِ صلاحيته (عرض الكاشير يتحول أيضاً على شاشته برقمه) */
const canConvert = (quote: SalesQuote) =>
  quote.status === "open" && !quote.expired;

const details = ref<SalesQuote | null>(null);

const activeWarehouses = computed(() =>
  inventory.warehouses.filter((w) => w.isActive),
);

/** المنشأة مسجّلة في ضريبة القيمة المضافة (قبل تحميل الإعدادات: نعم) */
const vatRegistered = computed(() => store.settings?.vatRegistered !== false);

// ─── عرض جديد ─────────────────────────────────────────────────────────────────
const showForm = ref(false);
const submitting = ref(false);
const form = reactive({
  customerId: "",
  customerName: "",
  customerPhone: "",
  warehouseId: "",
  validUntil: "",
  note: "",
  pricesIncludeTax: true,
  priceListId: "",
  lines: [] as SalesEditorLine[],
});
const linesEditor = ref<{ applyCustomer: () => unknown } | null>(null);

const draft = useFormDraft("sales-quote", {
  open: showForm,
  documentId: () => null,
  snapshot: () => form,
  apply: (data) => {
    Object.assign(form, data);
    form.lines.forEach((line) => (line.key = nextSalesLineKey()));
  },
});

const openCreate = async () => {
  await store.fetchSettings().catch(() => null);
  Object.assign(form, {
    customerId: "",
    customerName: "",
    customerPhone: "",
    warehouseId:
      activeWarehouses.value.find((w) => w.type === "main")?.id ??
      activeWarehouses.value[0]?.id ??
      "",
    validUntil: "",
    note: "",
    pricesIncludeTax: store.settings?.pricesIncludeTax ?? true,
    priceListId: "",
    lines: [],
  });
  showForm.value = true;
  draft.start();
};

const closeForm = () => {
  if (!submitting.value) showForm.value = false;
};

const submitForm = async () => {
  submitting.value = true;
  try {
    const quote = await store.createQuote({
      ...(form.customerId
        ? { customerId: form.customerId }
        : {
            customerName: form.customerName,
            customerPhone: form.customerPhone || undefined,
          }),
      warehouseId: form.warehouseId,
      validUntil: form.validUntil || undefined,
      pricesIncludeTax: form.pricesIncludeTax,
      priceListId: form.priceListId || null,
      note: form.note || undefined,
      lines: form.lines.map(salesLinePayload),
    });
    draft.saved(null);
    showForm.value = false;
    toast.success(`صدر عرض السعر ${quote.number}`);
    await list.load(1);
    details.value = quote;
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر إصدار العرض"));
  } finally {
    submitting.value = false;
  }
};

// ─── التحويل ──────────────────────────────────────────────────────────────────
const showConvert = ref(false);
const converting = ref(false);
const convertTarget = ref<SalesQuote | null>(null);
const convertForm = reactive({
  target: "order" as "order" | "invoice",
  customerId: "",
});

const convertMessage = computed(() =>
  convertForm.target === "order"
    ? "يُنشأ أمر بيع بأصناف العرض وأسعاره كمسودة — أكّده ليحجز البضاعة."
    : "تُنشأ مسودة فاتورة بأصناف العرض وأسعاره — أصدرها لتخرج البضاعة.",
);

const askConvert = (quote: SalesQuote) => {
  convertTarget.value = quote;
  Object.assign(convertForm, {
    target: quote.customerId ? "order" : "invoice",
    customerId: "",
  });
  showConvert.value = true;
};

const runConvert = async () => {
  const quote = convertTarget.value;
  if (!quote) return;
  const needsCustomer = convertForm.target === "order" && !quote.customerId;
  if (needsCustomer && !convertForm.customerId) {
    toast.error("اختر العميل المسجّل لأمر البيع");
    return;
  }
  converting.value = true;
  try {
    const result = await store.convertQuote(quote.id, {
      target: convertForm.target,
      ...(needsCustomer ? { customerId: convertForm.customerId } : {}),
    });
    showConvert.value = false;
    details.value = null;
    if (result.order) {
      toast.success("أُنشئ أمر البيع — راجعه وأكّده");
      await router.push(`/dashboard/sales/orders?open=${result.order.id}`);
    } else if (result.invoice) {
      toast.success("أُنشئت مسودة الفاتورة — راجعها وأصدرها");
      await router.push(`/dashboard/sales?open=${result.invoice.id}`);
    }
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر تحويل العرض"));
  } finally {
    converting.value = false;
  }
};

// ─── الطباعة ──────────────────────────────────────────────────────────────────
const printer = ref<{
  print: (size: "a4" | "thermal") => Promise<void>;
} | null>(null);
const printTarget = ref<PrintableInvoice | null>(null);

const print = async (quote: SalesQuote, size: "a4" | "thermal") => {
  try {
    await store.fetchSettings();
    printTarget.value = quoteToPrintable(quote);
    await nextTick();
    await printer.value?.print(size);
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذرت الطباعة"));
  }
};

// ─── الإلغاء ──────────────────────────────────────────────────────────────────
const showConfirm = ref(false);
const cancelling = ref(false);
const cancelTarget = ref<SalesQuote | null>(null);
const cancelForm = reactive({ reason: "" as QuoteLostReason | "", note: "" });

const askCancel = (quote: SalesQuote) => {
  cancelTarget.value = quote;
  Object.assign(cancelForm, { reason: "", note: "" });
  showConfirm.value = true;
};

const runCancel = async () => {
  if (!cancelTarget.value) return;
  if (!cancelForm.reason) {
    toast.error("اختر سبب خسارة العرض");
    return;
  }
  if (cancelForm.reason === "other" && !cancelForm.note) {
    toast.error("اكتب سبب خسارة العرض");
    return;
  }
  cancelling.value = true;
  try {
    await store.cancelQuote(cancelTarget.value.id, {
      reason: cancelForm.reason,
      note: cancelForm.note || undefined,
    });
    toast.success("أُلغي عرض السعر");
    showConfirm.value = false;
    await list.load();
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر إلغاء العرض"));
  } finally {
    cancelling.value = false;
  }
};

useOpenFromRoute(async (id) => {
  try {
    details.value = await store.getQuote(id);
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر تحميل العرض"));
  }
});
onMounted(() => {
  store.fetchCustomerOptions(true).catch(() => {});
  store.fetchSettings().catch(() => {});
  inventory.fetchWarehouses().catch(() => {});
  list.load(1);
});
</script>

<style lang="scss" scoped>
.page-note {
  margin-bottom: $space-4;
}

.modal.quote-modal {
  max-width: 980px;
}

.convert-targets {
  display: flex;
  flex-direction: column;
  gap: $space-2;
  margin-bottom: $space-3;
}
</style>
