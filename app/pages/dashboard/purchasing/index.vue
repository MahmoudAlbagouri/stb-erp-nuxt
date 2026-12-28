<!-- pages/dashboard/purchasing/index.vue — فواتير الشراء -->
<template>
  <div class="page-container">
    <div class="page-header">
      <div class="page-header__title">
        <h1>فواتير الشراء</h1>
        <p>
          اعتماد الفاتورة يُدخل البضاعة المخزن بتكلفتها ويُسجّل المبلغ للمورد
        </p>
      </div>
      <div class="page-header__actions">
        <NuxtLink v-can="'manage_purchases'" :to="newInvoice" class="btn btn--primary">
          <Plus :size="18" />
          <span>فاتورة شراء</span>
        </NuxtLink>
      </div>
    </div>

    <!-- ══ الأرقام ══ -->
    <div class="doc-stats">
      <button
        class="stat-card"
        :class="{ 'is-active': filters.payment === 'due' }"
        @click="togglePayment('due')"
      >
        <div class="stat-card__icon doc-tone--accent">
          <Banknote :size="22" />
        </div>
        <div class="stat-card__info">
          <div class="stat-card__value">
            {{ formatCurrency(summary.payables) }}
          </div>
          <div class="stat-card__label">مستحق للموردين</div>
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
          <div class="stat-card__label">متأخر السداد</div>
        </div>
      </button>
      <div class="stat-card">
        <div class="stat-card__icon doc-tone--success">
          <ShoppingCart :size="22" />
        </div>
        <div class="stat-card__info">
          <div class="stat-card__value">
            {{ formatCurrency(summary.monthPurchases) }}
          </div>
          <div class="stat-card__label">مشتريات هذا الشهر</div>
        </div>
      </div>
      <button
        class="stat-card"
        :class="{ 'is-active': filters.status === 'draft' }"
        @click="setStatus(filters.status === 'draft' ? '' : 'draft')"
      >
        <div class="stat-card__icon doc-tone--warning">
          <FilePen :size="22" />
        </div>
        <div class="stat-card__info">
          <div class="stat-card__value">
            {{ formatNumber(summary.draftInvoices) }}
          </div>
          <div class="stat-card__label">مسودات لم تُعتمد</div>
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
      </button>
    </div>

    <div class="card doc-filters">
      <div class="search-bar">
        <Search :size="16" class="search-bar__icon" />
        <input
          v-model="filters.search"
          class="form-input"
          placeholder="بحث برقم الفاتورة أو رقم فاتورة المورد أو اسم المورد..."
          @input="onSearchInput"
        />
      </div>
      <select
        v-model="filters.supplierId"
        class="form-select"
        @change="list.load(1)"
      >
        <option value="">كل الموردين</option>
        <option v-for="s in store.supplierOptions" :key="s.id" :value="s.id">
          {{ s.name }}
        </option>
      </select>
      <select
        v-model="filters.payment"
        class="form-select"
        @change="list.load(1)"
      >
        <option value="">كل حالات السداد</option>
        <option value="due">عليها متبقٍ</option>
        <option value="overdue">متأخرة السداد</option>
      </select>
    </div>

    <!-- ══ القائمة ══ -->
    <div v-if="!list.ready.value" class="empty-state">
      <div class="spinner spinner--lg" />
    </div>

    <div v-else-if="!list.rows.value.length" class="card">
      <div class="empty-state">
        <ShoppingCart :size="44" class="empty-state__icon" />
        <div class="empty-state__title">
          {{ hasFilters ? "لا توجد فواتير مطابقة" : "لا توجد فواتير شراء بعد" }}
        </div>
        <div class="empty-state__text">
          {{
            hasFilters
              ? "جرّب تغيير كلمة البحث أو الفلاتر"
              : "سجّل أول فاتورة شراء لتدخل بضاعتها المخزن"
          }}
        </div>
        <NuxtLink
          v-if="!hasFilters"
          v-can="'manage_purchases'"
          :to="newInvoice"
          class="btn btn--primary"
        >
          <Plus :size="16" /> فاتورة شراء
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
                <th>المورد</th>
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
                  <div class="doc-cell">
                    <span
                      ><code v-if="inv.number" class="doc-code">{{
                        inv.number
                      }}</code
                      ><span v-else class="doc-cell__sub">مسودة</span></span
                    >
                    <span v-if="inv.supplierReference" class="doc-cell__sub">
                      فاتورة المورد: {{ inv.supplierReference }}
                    </span>
                  </div>
                </td>
                <td>
                  <div class="doc-cell">
                    <span class="doc-cell__main">{{ inv.supplier?.name }}</span>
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
                        inv.status === 'posted' &&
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
                  <span v-if="inv.status === 'posted'" class="doc-money">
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
                          `doc-status--${PURCHASE_INVOICE_STATUS[inv.status].tone}`,
                        ]"
                      >
                        {{ PURCHASE_INVOICE_STATUS[inv.status].label }}
                      </span>
                    </span>
                    <span v-if="inv.status === 'posted'" class="doc-cell__sub">
                      {{ PAYMENT_STATUS[inv.paymentStatus].label }}
                    </span>
                  </div>
                </td>
                <td>
                  <div class="doc-actions">
                    <AuditButton
                      entity="purchase_invoice"
                      :entity-id="inv.id"
                      :name="inv.number ?? 'مسودة'"
                      icon-only
                    />
                    <template v-if="inv.status === 'draft'">
                      <button
                        v-can="'post_purchases'"
                        class="btn btn--sm btn--primary"
                        @click="askAction('post', inv)"
                      >
                        <CheckCheck :size="14" /> اعتماد
                      </button>
                      <NuxtLink
                        v-can="'manage_purchases'"
                        :to="`/dashboard/purchasing/invoice?id=${inv.id}`"
                        class="btn btn--sm btn--ghost"
                      >
                        <Pencil :size="14" /> تعديل
                      </NuxtLink>
                    </template>
                    <template v-else>
                      <button
                        v-if="inv.status === 'posted' && inv.remaining > 0"
                        v-can="'manage_supplier_payments'"
                        class="btn btn--sm btn--success"
                        @click="openPayment(inv)"
                      >
                        <Wallet :size="14" /> سداد
                      </button>
                      <button
                        class="btn btn--sm btn--ghost btn--icon"
                        title="عرض"
                        @click="openInvoice(inv.id)"
                      >
                        <Eye :size="14" />
                      </button>
                      <PrintMenu
                        kind="purchase-invoice"
                        :doc="() => invoiceDoc(inv)"
                        compact
                      />
                      <button
                        v-if="inv.status === 'posted'"
                        v-can="'manage_purchase_returns'"
                        class="btn btn--sm btn--ghost btn--icon"
                        title="مرتجع شراء"
                        @click="openReturn(inv.id)"
                      >
                        <Undo2 :size="14" />
                      </button>
                    </template>
                    <button
                      v-if="inv.status !== 'cancelled'"
                      v-can="'post_purchases'"
                      class="btn btn--sm btn--danger btn--icon"
                      title="إلغاء الفاتورة"
                      @click="askAction('cancel', inv)"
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
        label="فاتورة"
        @change="list.load"
      />
    </template>

    <!-- ══ عرض فاتورة معتمدة / ملغاة (المسودة في صفحة الإدخال) ══ -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="viewing" class="modal-overlay" @click.self="closeView">
          <div class="modal doc-modal invoice-modal">
            <div class="modal__header">
              <h3>
                <ShoppingCart :size="20" class="doc-modal__icon" />
                فاتورة شراء {{ viewing.number }}
              </h3>
              <button
                class="btn btn--icon btn--ghost"
                aria-label="إغلاق"
                @click="closeView"
              >
                <X :size="20" />
              </button>
            </div>

            <div class="doc-form">
              <div class="doc-info">
                <div class="doc-cell">
                  <span class="doc-cell__sub">المورد</span>
                  <span class="doc-cell__main">{{
                    viewing.supplier?.name
                  }}</span>
                </div>
                <div class="doc-cell">
                  <span class="doc-cell__sub">المخزن</span>
                  <span class="doc-cell__main">{{
                    viewing.warehouse?.name
                  }}</span>
                </div>
                <div class="doc-cell">
                  <span class="doc-cell__sub">تاريخ الفاتورة</span>
                  <span class="doc-num">{{
                    formatDate(viewing.invoiceDate)
                  }}</span>
                </div>
                <div class="doc-cell">
                  <span class="doc-cell__sub">تاريخ الاستحقاق</span>
                  <span class="doc-num">
                    {{ viewing.dueDate ? formatDate(viewing.dueDate) : "—" }}
                  </span>
                </div>
                <div v-if="viewing.orderDate" class="doc-cell">
                  <span class="doc-cell__sub">تاريخ الطلب من المورد</span>
                  <span class="doc-num">{{
                    formatDate(viewing.orderDate)
                  }}</span>
                </div>
                <div class="doc-cell">
                  <span class="doc-cell__sub">رقم فاتورة المورد</span>
                  <span>{{ viewing.supplierReference || "—" }}</span>
                </div>
                <div v-if="viewing.purchaseOrderId" class="doc-cell">
                  <span class="doc-cell__sub">استلام على أمر الشراء</span>
                  <NuxtLink
                    :to="`/dashboard/purchasing/orders?open=${viewing.purchaseOrderId}`"
                  >
                    <code class="doc-code">{{
                      viewing.purchaseOrderNumber || "أمر الشراء"
                    }}</code>
                  </NuxtLink>
                </div>
                <div class="doc-cell">
                  <span class="doc-cell__sub">الحالة</span>
                  <span>
                    <span
                      :class="[
                        'badge',
                        `doc-status--${PURCHASE_INVOICE_STATUS[viewing.status].tone}`,
                      ]"
                    >
                      {{ PURCHASE_INVOICE_STATUS[viewing.status].label }}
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
                    <span class="doc-cell__main">{{ line.product?.name }}</span>
                    <span class="doc-cell__sub">
                      {{ line.product?.sku }}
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
                      <span class="doc-cell__sub">{{ line.unit?.name }}</span>
                    </span>
                  </div>
                  <div>
                    <span class="doc-lines__label">السعر</span>
                    <span class="doc-money">
                      {{ formatCurrency(line.unitPrice) }}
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
                <template v-if="viewing.status === 'posted'">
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
                    <span>المتبقي للمورد</span>
                    <span class="doc-money">
                      {{ formatCurrency(viewing.remaining) }}
                    </span>
                  </div>
                </template>
              </div>

              <div
                v-if="viewing.supplierTotal != null && paperDifference"
                class="doc-note"
              >
                <Info :size="16" />
                <span>
                  إجمالي ورقة المورد {{ formatCurrency(viewing.supplierTotal) }}
                  ويختلف عن الفاتورة بمبلغ
                  {{ formatCurrency(Math.abs(paperDifference)) }}
                </span>
              </div>

              <PriceReviewList
                v-if="showPrices && viewing.status === 'posted'"
                :invoice-id="viewing.id"
              />

              <section class="doc-section">
                <h4 class="doc-section__title">صورة فاتورة المورد</h4>
                <PurchaseAttachments
                  :model-value="viewing.attachments ?? []"
                  :editable="can('manage_purchases')"
                  :saving="savingFiles"
                  @update:model-value="saveAttachments"
                />
              </section>

              <InvoiceSettlements
                v-if="viewing.status === 'posted'"
                :settlements="viewing.settlements"
                :method-labels="PAYMENT_METHOD_LABELS"
                title="سندات السداد"
              />

              <div class="modal__footer">
                <button type="button" class="btn btn--ghost" @click="closeView">
                  إغلاق
                </button>
                <PrintMenu
                  kind="purchase-invoice"
                  :doc="() => purchaseInvoiceDoc(viewing!)"
                />
                <NuxtLink
                  v-can="'manage_purchases'"
                  :to="`/dashboard/purchasing/invoice?copy=${viewing.id}`"
                  class="btn btn--ghost"
                >
                  <Copy :size="16" /> نسخ
                </NuxtLink>
                <template v-if="viewing.status === 'posted'">
                  <button
                    v-if="!showPrices"
                    type="button"
                    class="btn btn--ghost"
                    @click="showPrices = true"
                  >
                    <Tag :size="16" /> أسعار البيع
                  </button>
                  <!-- ملصق لكل قطعة مستلمة، والصنف بلا باركود يأخذ باركوداً داخلياً هناك -->
                  <NuxtLink
                    v-can="'view_products'"
                    :to="`/dashboard/products/labels?invoiceId=${viewing.id}`"
                    class="btn btn--ghost"
                  >
                    <Barcode :size="16" /> ملصقات
                  </NuxtLink>
                  <button
                    v-can="'manage_purchase_returns'"
                    type="button"
                    class="btn btn--secondary"
                    @click="openReturn(viewing.id)"
                  >
                    <Undo2 :size="16" /> مرتجع
                  </button>
                  <button
                    v-if="viewing.remaining > 0"
                    v-can="'manage_supplier_payments'"
                    type="button"
                    class="btn btn--success"
                    @click="openPayment(viewing)"
                  >
                    <Wallet :size="16" /> سداد
                  </button>
                </template>
              </div>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <SupplierPaymentModal
      v-model="showPayment"
      :invoice="paymentInvoice"
      @saved="afterChange"
    />
    <PurchaseReturnModal
      v-model="showReturn"
      :invoice-id="returnInvoiceId"
      @saved="afterChange"
    />

    <ConfirmDialog
      v-model="showConfirm"
      :title="pendingAction === 'post' ? 'اعتماد الفاتورة' : 'إلغاء الفاتورة'"
      :message="confirmMessage"
      :confirm-text="pendingAction === 'post' ? 'اعتماد' : 'إلغاء الفاتورة'"
      :loading="acting"
      @confirm="runAction"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import {
  Ban,
  Barcode,
  Banknote,
  CalendarClock,
  CheckCheck,
  Copy,
  Eye,
  FilePen,
  Info,
  Pencil,
  Plus,
  Search,
  ShoppingCart,
  Tag,
  Undo2,
  Wallet,
  X,
} from "lucide-vue-next";
import { useRouter } from "vue-router";
import PriceReviewList from "@/components/purchasing/PriceReviewList.vue";
import PurchaseAttachments from "@/components/purchasing/PurchaseAttachments.vue";
import { usePurchasingStore } from "@/stores/purchasing";
import { useAccess } from "@/composables/useAccess";
import { usePagedList } from "@/composables/usePagedList";
import { useToast } from "@/composables/useToast";
import type { FileRef } from "@/types";
import type {
  PurchaseInvoice,
  PurchaseInvoiceStatus,
  PurchasingSummary,
} from "@/types/purchasing";

definePageMeta({ middleware: "auth" });

const store = usePurchasingStore();
const router = useRouter();
const { can } = useAccess();
const toast = useToast();

const VIEW_COLS = "2fr 1fr 1fr 0.6fr 1fr";

const STATUS_TABS: { value: PurchaseInvoiceStatus | ""; label: string }[] = [
  { value: "", label: "الكل" },
  { value: "draft", label: "مسودة" },
  { value: "posted", label: "معتمدة" },
  { value: "cancelled", label: "ملغاة" },
];

// ─── الفلاتر والقائمة ─────────────────────────────────────────────────────────
const filters = reactive({
  search: "",
  status: "" as PurchaseInvoiceStatus | "",
  supplierId: "",
  payment: "" as "due" | "overdue" | "",
});

const hasFilters = computed(
  () =>
    !!filters.search ||
    !!filters.status ||
    !!filters.supplierId ||
    !!filters.payment,
);

const list = usePagedList(
  (page) => store.fetchInvoices({ ...filters, page }),
  "تعذر تحميل فواتير الشراء",
);

const summary = ref<PurchasingSummary>({
  payables: 0,
  overdue: 0,
  monthPurchases: 0,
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

const setStatus = (status: PurchaseInvoiceStatus | "") => {
  filters.status = status;
  list.load(1);
};

const togglePayment = (payment: "due" | "overdue") => {
  filters.payment = filters.payment === payment ? "" : payment;
  list.load(1);
};

const isOverdue = (invoice: PurchaseInvoice) =>
  !!invoice.dueDate && invoice.dueDate < companyToday();

// ─── العرض ────────────────────────────────────────────────────────────────────
/** الإدخال في صفحته، بالمورد المختار في الفلتر إن وُجد */
const newInvoice = computed(() => ({
  path: "/dashboard/purchasing/invoice",
  query: filters.supplierId ? { supplierId: filters.supplierId } : {},
}));

/** فاتورة معتمدة/ملغاة معروضة للقراءة فقط */
const viewing = ref<PurchaseInvoice | null>(null);
const showPrices = ref(false);

/** مستند الطباعة: القائمة لا تحمل الأسطر، فتُحمَّل الفاتورة كاملة أولاً */
const invoiceDoc = async (invoice: PurchaseInvoice) =>
  purchaseInvoiceDoc(
    invoice.lines ? invoice : await store.getInvoice(invoice.id),
  );

const paperDifference = computed(() =>
  viewing.value?.supplierTotal == null
    ? 0
    : roundMoney(viewing.value.supplierTotal - viewing.value.total),
);

/** مسودة ← صفحة الإدخال، غيرها ← العرض */
const openInvoice = async (id: string) => {
  try {
    const invoice = await store.getInvoice(id);
    if (invoice.status === "draft") {
      await router.push(`/dashboard/purchasing/invoice?id=${id}`);
      return;
    }
    showPrices.value = false;
    viewing.value = invoice;
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر تحميل الفاتورة"));
  }
};

const closeView = () => {
  viewing.value = null;
};

/** صورة الورقة قد تصل بعد الاعتماد */
const savingFiles = ref(false);
const saveAttachments = async (files: FileRef[]) => {
  if (!viewing.value) return;
  savingFiles.value = true;
  try {
    const saved = await store.setInvoiceAttachments(
      viewing.value.id,
      files.map((file) => file.id),
    );
    viewing.value.attachments = saved.attachments ?? files;
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر حفظ المرفقات"));
  } finally {
    savingFiles.value = false;
  }
};

// ─── السداد والمرتجع ──────────────────────────────────────────────────────────
const showPayment = ref(false);
const paymentInvoice = ref<PurchaseInvoice | null>(null);
const showReturn = ref(false);
const returnInvoiceId = ref<string | null>(null);

const openPayment = (invoice: PurchaseInvoice) => {
  paymentInvoice.value = invoice;
  showPayment.value = true;
};

const openReturn = (invoiceId: string) => {
  returnInvoiceId.value = invoiceId;
  showReturn.value = true;
};

// ─── اعتماد / إلغاء من القائمة ────────────────────────────────────────────────
const showConfirm = ref(false);
const acting = ref(false);
const pendingAction = ref<"post" | "cancel">("post");
const actionTarget = ref<PurchaseInvoice | null>(null);

const confirmMessage = computed(() => {
  const invoice = actionTarget.value;
  if (!invoice) return "";
  if (pendingAction.value === "post") {
    return `اعتماد الفاتورة يُعطيها رقمها ويُدخل بضاعتها "${invoice.warehouse?.name}" ويُسجّل ${formatCurrency(invoice.total)} مستحقة للمورد "${invoice.supplier?.name}".`;
  }
  return invoice.status === "posted"
    ? `إلغاء الفاتورة ${invoice.number} يُخرج بضاعتها من "${invoice.warehouse?.name}" بتكلفة شرائها ويلغي المستحق للمورد.`
    : "هل تريد إلغاء هذه المسودة؟";
});

const askAction = (action: "post" | "cancel", invoice: PurchaseInvoice) => {
  pendingAction.value = action;
  actionTarget.value = invoice;
  showConfirm.value = true;
};

const runAction = async () => {
  if (!actionTarget.value) return;
  acting.value = true;
  try {
    if (pendingAction.value === "post") {
      await store.postInvoice(actionTarget.value.id);
      toast.success("تم اعتماد الفاتورة");
    } else {
      await store.cancelInvoice(actionTarget.value.id);
      toast.success("تم إلغاء الفاتورة");
    }
    showConfirm.value = false;
    await Promise.all([list.load(), loadSummary()]);
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر تنفيذ العملية"));
  } finally {
    acting.value = false;
  }
};

useOpenFromRoute(openInvoice);
onMounted(() => {
  store.fetchSupplierOptions(true).catch(() => {});
  list.load(1);
  loadSummary();
});
</script>

<style lang="scss" scoped>
.modal.invoice-modal {
  max-width: 980px;
}
</style>
