<!-- pages/dashboard/sales/orders.vue — أوامر البيع: طلب العميل يُحجز ثم يُسلَّم بفواتير على دفعات -->
<template>
  <div class="page-container">
    <div class="page-header">
      <div class="page-header__title">
        <h1>أوامر البيع</h1>
        <p>
          تأكيد الأمر يحجز بضاعته للعميل، ثم تُسلَّم على دفعات — كل تسليم فاتورة
          بيع
        </p>
      </div>
      <div class="page-header__actions">
        <NuxtLink to="/dashboard/sales/quotes" class="btn btn--ghost">
          <FileText :size="16" />
          <span>عروض الأسعار</span>
        </NuxtLink>
        <NuxtLink
          v-can="'manage_sales'"
          :to="createLink"
          class="btn btn--primary"
        >
          <Plus :size="18" />
          <span>أمر بيع</span>
        </NuxtLink>
      </div>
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
          placeholder="بحث برقم الأمر أو رقم طلب العميل أو اسم العميل..."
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
    </div>

    <!-- ══ القائمة ══ -->
    <div v-if="!list.ready.value" class="empty-state">
      <div class="spinner spinner--lg" />
    </div>

    <div v-else-if="!list.rows.value.length" class="card">
      <div class="empty-state">
        <ClipboardList :size="44" class="empty-state__icon" />
        <div class="empty-state__title">
          {{ hasFilters ? "لا توجد أوامر مطابقة" : "لا توجد أوامر بيع بعد" }}
        </div>
        <div class="empty-state__text">
          {{
            hasFilters
              ? "جرّب تغيير كلمة البحث أو الفلاتر"
              : "سجّل طلب العميل أمرَ بيع ليُحجز له، أو حوّل عرض سعر قَبِله"
          }}
        </div>
        <NuxtLink
          v-if="!hasFilters"
          v-can="'manage_sales'"
          :to="createLink"
          class="btn btn--primary"
        >
          <Plus :size="16" /> أمر بيع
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
                <th>التسليم</th>
                <th>الحالة</th>
                <th>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="so in list.rows.value" :key="so.id">
                <td>
                  <div class="doc-cell">
                    <span
                      ><code v-if="so.number" class="doc-code">{{
                        so.number
                      }}</code
                      ><span v-else class="doc-cell__sub">مسودة</span></span
                    >
                    <span v-if="so.customerReference" class="doc-cell__sub">
                      طلب العميل: {{ so.customerReference }}
                    </span>
                  </div>
                </td>
                <td>
                  <div class="doc-cell">
                    <span class="doc-cell__main">{{ so.customer?.name }}</span>
                    <span class="doc-cell__sub">{{ so.warehouse?.name }}</span>
                  </div>
                </td>
                <td>
                  <div class="doc-cell">
                    <span class="doc-num">{{ formatDate(so.orderDate) }}</span>
                    <span
                      v-if="so.expectedDate"
                      class="doc-cell__sub"
                      :class="{ 'text-danger': so.overdue }"
                    >
                      يُسلَّم {{ formatDate(so.expectedDate) }}
                      <template v-if="so.overdue"> · متأخر</template>
                    </span>
                  </div>
                </td>
                <td>
                  <span class="doc-money doc-money--strong">
                    {{ formatCurrency(so.total) }}
                  </span>
                </td>
                <td>
                  <div
                    v-if="so.status !== 'draft' && so.status !== 'cancelled'"
                    class="progress-mini"
                  >
                    <span class="progress-mini__track">
                      <span
                        class="progress-mini__bar"
                        :style="{ width: `${so.fulfilledPercent ?? 0}%` }"
                      />
                    </span>
                    <span class="doc-num">{{ so.fulfilledPercent ?? 0 }}%</span>
                  </div>
                  <span v-else>—</span>
                </td>
                <td>
                  <div class="doc-cell">
                    <span>
                      <span
                        :class="[
                          'badge',
                          `doc-status--${SALES_ORDER_STATUS[so.status].tone}`,
                        ]"
                      >
                        {{ SALES_ORDER_STATUS[so.status].label }}
                      </span>
                    </span>
                    <span v-if="so.cancelReason" class="doc-cell__sub">
                      {{ SALES_ORDER_CANCEL_REASON_LABELS[so.cancelReason] }}
                    </span>
                    <span v-if="so.closeReason" class="doc-cell__sub">
                      أُغلق ناقصاً:
                      {{ SALES_ORDER_CLOSE_REASON_LABELS[so.closeReason] }}
                    </span>
                  </div>
                </td>
                <td>
                  <div class="doc-actions">
                    <AuditButton
                      entity="sales_order"
                      :entity-id="so.id"
                      :name="so.number ?? 'مسودة'"
                      icon-only
                    />
                    <template v-if="so.status === 'draft'">
                      <button
                        v-can="'manage_sales'"
                        class="btn btn--sm btn--primary"
                        @click="confirmer?.confirm(so.id)"
                      >
                        <CheckCheck :size="14" /> تأكيد
                      </button>
                      <NuxtLink
                        v-can="'manage_sales'"
                        :to="`${ENTRY_PAGE}?id=${so.id}`"
                        class="btn btn--sm btn--ghost"
                      >
                        <Pencil :size="14" /> تعديل
                      </NuxtLink>
                      <button
                        v-can="'manage_sales'"
                        class="btn btn--sm btn--ghost btn--icon text-danger"
                        title="إلغاء المسودة"
                        @click="askReason('cancel', so)"
                      >
                        <Ban :size="14" />
                      </button>
                    </template>
                    <template v-else>
                      <button
                        v-if="so.status === 'confirmed'"
                        v-can="'manage_sales'"
                        class="btn btn--sm btn--success"
                        @click="openDeliver(so.id)"
                      >
                        <Truck :size="14" /> تسليم
                      </button>
                      <button
                        class="btn btn--sm btn--ghost btn--icon"
                        title="عرض"
                        @click="openOrder(so.id)"
                      >
                        <Eye :size="14" />
                      </button>
                    </template>
                    <PrintMenu
                      kind="sales-order"
                      :doc="() => orderDoc(so)"
                      compact
                    />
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
        label="أمر"
        @change="list.load"
      />
    </template>

    <!-- ══ عرض الأمر ══ -->
    <Teleport to="body">
      <Transition name="fade">
        <div
          v-if="viewing"
          class="modal-overlay"
          @click.self="viewing = null"
        >
          <div class="modal doc-modal order-modal">
            <div class="modal__header">
              <h3>
                <ClipboardList :size="20" class="doc-modal__icon" />
                أمر بيع {{ viewing.number }}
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
                  <span class="doc-cell__main">{{
                    viewing.customer?.name
                  }}</span>
                </div>
                <div class="doc-cell">
                  <span class="doc-cell__sub">من مخزن</span>
                  <span class="doc-cell__main">{{
                    viewing.warehouse?.name
                  }}</span>
                </div>
                <div class="doc-cell">
                  <span class="doc-cell__sub">تاريخ الأمر</span>
                  <span class="doc-num">{{
                    formatDate(viewing.orderDate)
                  }}</span>
                </div>
                <div class="doc-cell">
                  <span class="doc-cell__sub">موعد التسليم</span>
                  <span
                    class="doc-num"
                    :class="{ 'text-danger': viewing.overdue }"
                  >
                    {{
                      viewing.expectedDate
                        ? formatDate(viewing.expectedDate)
                        : "—"
                    }}
                    <template v-if="viewing.overdue"> · متأخر</template>
                  </span>
                </div>
                <div v-if="viewing.customerReference" class="doc-cell">
                  <span class="doc-cell__sub">رقم طلب العميل</span>
                  <span>{{ viewing.customerReference }}</span>
                </div>
                <div class="doc-cell">
                  <span class="doc-cell__sub">الحالة</span>
                  <span>
                    <span
                      :class="[
                        'badge',
                        `doc-status--${SALES_ORDER_STATUS[viewing.status].tone}`,
                      ]"
                    >
                      {{ SALES_ORDER_STATUS[viewing.status].label }}
                    </span>
                  </span>
                </div>
                <div class="doc-cell">
                  <span class="doc-cell__sub">سُلّم</span>
                  <span class="doc-num doc-num--strong"
                    >{{ viewing.fulfilledPercent ?? 0 }}%</span
                  >
                </div>
              </div>
              <p v-if="viewing.quoteId" class="doc-hint">
                تحوّل من
                <NuxtLink
                  :to="`/dashboard/sales/quotes?open=${viewing.quoteId}`"
                  >عرض سعر</NuxtLink
                >
              </p>
              <p v-if="viewing.cancelReason" class="doc-hint text-danger">
                أُلغي:
                {{ SALES_ORDER_CANCEL_REASON_LABELS[viewing.cancelReason] }}
                <template v-if="viewing.cancelNote">
                  — {{ viewing.cancelNote }}</template
                >
              </p>
              <p v-if="viewing.closeReason" class="doc-hint">
                أُغلق قبل اكتمال التسليم:
                {{ SALES_ORDER_CLOSE_REASON_LABELS[viewing.closeReason] }}
                <template v-if="viewing.closeNote">
                  — {{ viewing.closeNote }}</template
                >
              </p>
              <p v-if="viewing.note" class="doc-hint">{{ viewing.note }}</p>

              <div class="doc-lines" :style="{ '--doc-cols': VIEW_COLS }">
                <div class="doc-lines__head">
                  <span>الصنف</span>
                  <span>المطلوب</span>
                  <span>المسلَّم</span>
                  <span>المتبقي</span>
                  <span>السعر</span>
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
                      <template v-if="(line.pendingQuantity ?? 0) > 0">
                        · في مسودة فاتورة
                        {{ formatNumber(line.pendingQuantity ?? 0) }}
                      </template>
                    </span>
                  </div>
                  <div>
                    <span class="doc-lines__label">المطلوب</span>
                    <span class="doc-qty">
                      <span class="doc-num doc-num--strong">
                        {{ formatNumber(line.quantity) }}
                      </span>
                      <span class="doc-cell__sub">{{ line.unitName }}</span>
                    </span>
                  </div>
                  <div>
                    <span class="doc-lines__label">المسلَّم</span>
                    <span class="doc-num">{{
                      formatNumber(line.invoicedQuantity)
                    }}</span>
                  </div>
                  <div>
                    <span class="doc-lines__label">المتبقي</span>
                    <span
                      class="doc-num"
                      :class="{
                        'text-danger':
                          viewing.status === 'completed' &&
                          (line.remainingQuantity ?? 0) > 0,
                      }"
                      >{{ formatNumber(line.remainingQuantity ?? 0) }}</span
                    >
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
                    <span class="doc-lines__label">الإجمالي</span>
                    <span class="doc-money doc-money--strong">
                      {{ formatCurrency(line.total) }}
                    </span>
                  </div>
                </div>
              </div>

              <div class="doc-totals doc-totals--box">
                <div v-if="viewing.taxTotal > 0">
                  <span>قبل الضريبة</span>
                  <span class="doc-money">{{
                    formatCurrency(viewing.subtotal)
                  }}</span>
                </div>
                <div v-if="viewing.taxTotal > 0">
                  <span>الضريبة</span>
                  <span class="doc-money">{{
                    formatCurrency(viewing.taxTotal)
                  }}</span>
                </div>
                <div class="is-grand">
                  <span>إجمالي الأمر</span>
                  <span class="doc-money">{{
                    formatCurrency(viewing.total)
                  }}</span>
                </div>
              </div>

              <section v-if="viewing.invoices?.length" class="doc-section">
                <h4 class="doc-section__title">فواتير التسليم</h4>
                <div class="receipts">
                  <NuxtLink
                    v-for="inv in viewing.invoices"
                    :key="inv.id"
                    :to="`/dashboard/sales?open=${inv.id}`"
                    class="receipts__row"
                  >
                    <code v-if="inv.number" class="doc-code">{{
                      inv.number
                    }}</code>
                    <span v-else class="doc-cell__sub">مسودة</span>
                    <span class="doc-num">{{
                      formatDate(inv.invoiceDate)
                    }}</span>
                    <span
                      :class="[
                        'badge',
                        `doc-status--${SALES_INVOICE_STATUS[inv.status].tone}`,
                      ]"
                    >
                      {{ SALES_INVOICE_STATUS[inv.status].label }}
                    </span>
                    <span class="doc-money">{{
                      formatCurrency(inv.total)
                    }}</span>
                  </NuxtLink>
                </div>
              </section>

              <div class="modal__footer">
                <button
                  type="button"
                  class="btn btn--ghost"
                  @click="viewing = null"
                >
                  إغلاق
                </button>
                <NuxtLink
                  v-can="'manage_sales'"
                  :to="`${ENTRY_PAGE}?copy=${viewing.id}`"
                  class="btn btn--ghost"
                >
                  <Copy :size="16" /> أمر مثله
                </NuxtLink>
                <PrintMenu
                  kind="sales-order"
                  :doc="() => salesOrderDoc(viewing!)"
                />
                <template v-if="viewing.status === 'confirmed'">
                  <button
                    v-if="canClose(viewing)"
                    v-can="'manage_sales'"
                    type="button"
                    class="btn btn--secondary"
                    @click="askReason('close', viewing)"
                  >
                    <Lock :size="16" /> إغلاق ناقصاً
                  </button>
                  <button
                    v-if="!hasInvoiced(viewing)"
                    v-can="'manage_sales'"
                    type="button"
                    class="btn btn--danger"
                    @click="askReason('cancel', viewing)"
                  >
                    <Ban :size="16" /> إلغاء الأمر
                  </button>
                  <button
                    v-can="'manage_sales'"
                    type="button"
                    class="btn btn--success"
                    @click="openDeliver(viewing.id)"
                  >
                    <Truck :size="16" /> تسليم
                  </button>
                </template>
              </div>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- ══ التسليم: ما يخرج الآن ← مسودة فاتورة بيع ══ -->
    <Teleport to="body">
      <Transition name="fade">
        <div
          v-if="delivering"
          class="modal-overlay"
          @click.self="delivering = null"
        >
          <div class="modal doc-modal deliver-modal">
            <div class="modal__header">
              <h3>
                <Truck :size="20" class="doc-modal__icon" />
                تسليم على {{ delivering.number }}
              </h3>
              <button
                class="btn btn--icon btn--ghost"
                aria-label="إغلاق"
                @click="delivering = null"
              >
                <X :size="20" />
              </button>
            </div>
            <form class="doc-form" @submit.prevent="runDeliver">
              <div class="doc-note">
                <Info :size="16" />
                <span>
                  اكتب ما يخرج للعميل الآن. تُنشأ مسودة فاتورة بيع بأسعار الأمر —
                  أصدرها لتخرج البضاعة ويُفك حجزها.
                </span>
              </div>
              <div class="doc-grid">
                <div class="form-group">
                  <label>تاريخ الفاتورة</label>
                  <StbDateInput
                    v-model="deliverForm.invoiceDate"
                    class="form-input"
                    :min="delivering.orderDate"
                  />
                </div>
              </div>

              <div
                class="doc-lines"
                :style="{ '--doc-cols': DELIVER_COLS }"
                @focusin="selectCell"
                @keydown="onLineKey"
              >
                <div class="doc-lines__head">
                  <span>الصنف</span>
                  <span>المتبقي</span>
                  <span>يُسلَّم الآن</span>
                </div>
                <div
                  v-for="line in deliverForm.lines"
                  :key="line.orderLineId"
                  class="doc-lines__row"
                >
                  <div class="doc-cell">
                    <span class="doc-cell__main">{{ line.name }}</span>
                    <span class="doc-cell__sub">{{ line.unitName }}</span>
                  </div>
                  <div>
                    <span class="doc-lines__label">المتبقي</span>
                    <span class="doc-num">{{ formatNumber(line.open) }}</span>
                  </div>
                  <div>
                    <span class="doc-lines__label">يُسلَّم الآن</span>
                    <StbNumberInput
                      v-model.number="line.quantity"
                      class="form-input"
                      data-column="quantity"
                      min="0"
                      :max="line.open"
                      step="any"
                      :disabled="line.open <= 0"
                    />
                  </div>
                </div>
              </div>

              <div class="modal__footer">
                <button
                  type="button"
                  class="btn btn--ghost"
                  @click="delivering = null"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  class="btn btn--primary"
                  :class="{ 'btn--loading': acting }"
                  :disabled="acting || !deliverTotal"
                >
                  <Truck :size="16" /> إنشاء فاتورة التسليم
                </button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <SalesOrderConfirm ref="confirmer" @confirmed="list.load()" />

    <ConfirmDialog
      v-model="showReason"
      :title="reasonAction === 'close' ? 'إغلاق الأمر ناقصاً' : 'إلغاء الأمر'"
      :message="reasonMessage"
      :confirm-text="reasonAction === 'close' ? 'إغلاق الأمر' : 'إلغاء الأمر'"
      :loading="acting"
      @confirm="runReason"
    >
      <div class="form-group">
        <label>السبب *</label>
        <select v-model="reasonForm.reason" class="form-select">
          <option value="" disabled>اختر السبب...</option>
          <option v-for="r in reasonOptions" :key="r.value" :value="r.value">
            {{ r.label }}
          </option>
        </select>
      </div>
      <div class="form-group">
        <input
          v-model.trim="reasonForm.note"
          class="form-input"
          maxlength="300"
          :placeholder="
            reasonForm.reason === 'other' ? 'اكتب السبب *' : 'ملاحظة (اختياري)'
          "
        />
      </div>
    </ConfirmDialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import {
  Ban,
  CheckCheck,
  ClipboardList,
  Copy,
  Eye,
  FileText,
  Info,
  Lock,
  Pencil,
  Plus,
  Search,
  Truck,
  X,
} from "lucide-vue-next";
import SalesOrderConfirm from "@/components/sales/SalesOrderConfirm.vue";
import { useSalesStore } from "@/stores/sales";
import { usePagedList } from "@/composables/usePagedList";
import { useToast } from "@/composables/useToast";
import type { SalesOrder, SalesOrderFilter } from "@/types/sales";
import {
  SALES_ORDER_CANCEL_REASON_LABELS,
  SALES_ORDER_CANCEL_REASONS,
  SALES_ORDER_CLOSE_REASON_LABELS,
  SALES_ORDER_CLOSE_REASONS,
  type SalesOrderCancelReason,
  type SalesOrderCloseReason,
} from "@/utils/commerce-reasons";

definePageMeta({ middleware: "auth" });

const store = useSalesStore();
const toast = useToast();
const router = useRouter();

const VIEW_COLS = "2fr 0.9fr 0.8fr 0.8fr 1fr 1fr";
const DELIVER_COLS = "2fr 1fr 1fr";
const SEARCH_DELAY_MS = 350;

const STATUS_TABS: { value: SalesOrderFilter | ""; label: string }[] = [
  { value: "", label: "الكل" },
  { value: "draft", label: "مسودة" },
  { value: "confirmed", label: "مؤكدة" },
  { value: "overdue", label: "متأخرة" },
  { value: "completed", label: "مكتملة" },
  { value: "cancelled", label: "ملغاة" },
];

// ─── الفلاتر والقائمة ─────────────────────────────────────────────────────────
const filters = reactive({
  search: "",
  status: "" as SalesOrderFilter | "",
  customerId: "",
});

const hasFilters = computed(
  () => !!filters.search || !!filters.status || !!filters.customerId,
);

const list = usePagedList(
  (page) => store.fetchOrders({ ...filters, page }),
  "تعذر تحميل أوامر البيع",
);

let searchTimer: ReturnType<typeof setTimeout> | null = null;
const onSearchInput = () => {
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = setTimeout(() => list.load(1), SEARCH_DELAY_MS);
};

const setStatus = (status: SalesOrderFilter | "") => {
  filters.status = status;
  list.load(1);
};

const hasInvoiced = (order: SalesOrder) =>
  (order.lines ?? []).some((line) => line.invoicedQuantity > 0);

const hasPendingDrafts = (order: SalesOrder) =>
  (order.invoices ?? []).some((inv) => inv.status === "draft");

/** الإغلاق ناقصاً: بعد تسليم جزء، وبلا مسودات فواتير معلّقة */
const canClose = (order: SalesOrder) =>
  hasInvoiced(order) && !hasPendingDrafts(order);

/** مستند الطباعة: القائمة لا تحمل الأسطر، فيُحمَّل الأمر كاملاً أولاً */
const orderDoc = async (order: SalesOrder) =>
  salesOrderDoc(order.lines ? order : await store.getOrder(order.id));

// ─── العرض (المسودة تُفتح في صفحة الإدخال) ────────────────────────────────────
const ENTRY_PAGE = "/dashboard/sales/order";
const createLink = computed(() =>
  filters.customerId
    ? `${ENTRY_PAGE}?customerId=${filters.customerId}`
    : ENTRY_PAGE,
);

/** أمر غير مسودة معروض للقراءة فقط */
const viewing = ref<SalesOrder | null>(null);
const confirmer = ref<InstanceType<typeof SalesOrderConfirm> | null>(null);
const acting = ref(false);

const openOrder = async (id: string) => {
  try {
    const full = await store.getOrder(id);
    if (full.status === "draft") await router.push(`${ENTRY_PAGE}?id=${id}`);
    else viewing.value = full;
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر تحميل أمر البيع"));
  }
};

// ─── التسليم ──────────────────────────────────────────────────────────────────
interface DeliverLine {
  orderLineId: string;
  name: string;
  unitName: string;
  /** المتاح للتسليم: المتبقي ناقص ما في مسودات فواتير سابقة */
  open: number;
  quantity: number | "";
}

const delivering = ref<SalesOrder | null>(null);
const deliverForm = reactive({
  invoiceDate: "",
  lines: [] as DeliverLine[],
});

const deliverTotal = computed(() =>
  deliverForm.lines.reduce((sum, l) => sum + (Number(l.quantity) || 0), 0),
);

const openDeliver = async (id: string) => {
  try {
    const order = await store.getOrder(id);
    delivering.value = order;
    Object.assign(deliverForm, {
      invoiceDate: companyToday(),
      lines: (order.lines ?? []).map((line): DeliverLine => {
        const open =
          Math.round(
            Math.max(
              (line.remainingQuantity ?? 0) - (line.pendingQuantity ?? 0),
              0,
            ) * 10000,
          ) / 10000;
        return {
          orderLineId: line.id,
          name: line.productName,
          unitName: line.unitName,
          open,
          quantity: open > 0 ? open : "",
        };
      }),
    });
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر تحميل أمر البيع"));
  }
};

const runDeliver = async () => {
  if (!delivering.value) return;
  const lines = deliverForm.lines
    .filter((l) => Number(l.quantity) > 0)
    .map((l) => ({ orderLineId: l.orderLineId, quantity: Number(l.quantity) }));
  if (!lines.length) return;
  acting.value = true;
  try {
    const invoice = await store.invoiceOrder(delivering.value.id, {
      invoiceDate: deliverForm.invoiceDate || undefined,
      lines,
    });
    toast.success("أُنشئت مسودة فاتورة التسليم — راجعها وأصدرها");
    delivering.value = null;
    viewing.value = null;
    await router.push(`/dashboard/sales?open=${invoice.id}`);
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر إنشاء فاتورة التسليم"));
  } finally {
    acting.value = false;
  }
};

// ─── الإغلاق ناقصاً / الإلغاء (بسبب من القائمة الثابتة) ──────────────────────
const showReason = ref(false);
const reasonAction = ref<"close" | "cancel">("cancel");
const reasonTarget = ref<Pick<SalesOrder, "id" | "number"> | null>(null);
const reasonForm = reactive({ reason: "", note: "" });

const reasonOptions = computed(() =>
  reasonAction.value === "close"
    ? SALES_ORDER_CLOSE_REASONS
    : SALES_ORDER_CANCEL_REASONS,
);

const reasonMessage = computed(() => {
  const number = reasonTarget.value?.number;
  if (reasonAction.value === "close") {
    return `إغلاق الأمر ${number ?? ""} يعني أن المتبقي لن يُسلَّم، ويُفك حجزه. ما سُلّم يبقى كما هو.`;
  }
  return number
    ? `إلغاء الأمر ${number} يفك حجز بضاعته كلها.`
    : "إلغاء هذه المسودة.";
});

const askReason = (
  action: "close" | "cancel",
  order: Pick<SalesOrder, "id" | "number">,
) => {
  reasonAction.value = action;
  reasonTarget.value = order;
  Object.assign(reasonForm, { reason: "", note: "" });
  showReason.value = true;
};

const runReason = async () => {
  if (!reasonTarget.value) return;
  if (!reasonForm.reason) {
    toast.error("اختر السبب");
    return;
  }
  if (reasonForm.reason === "other" && !reasonForm.note) {
    toast.error("اكتب السبب");
    return;
  }
  acting.value = true;
  try {
    const note = reasonForm.note || undefined;
    const updated =
      reasonAction.value === "close"
        ? await store.closeOrder(reasonTarget.value.id, {
            reason: reasonForm.reason as SalesOrderCloseReason,
            note,
          })
        : await store.cancelOrder(reasonTarget.value.id, {
            reason: reasonForm.reason as SalesOrderCancelReason,
            note,
          });
    toast.success(
      reasonAction.value === "close" ? "أُغلق أمر البيع" : "أُلغي أمر البيع",
    );
    showReason.value = false;
    if (viewing.value) viewing.value = await store.getOrder(updated.id);
    await list.load();
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر تنفيذ العملية"));
  } finally {
    acting.value = false;
  }
};

useOpenFromRoute(openOrder);
useOpenFromRoute(openDeliver, "deliver");
onMounted(() => {
  store.fetchCustomerOptions(true).catch(() => {});
  list.load(1);
});
</script>

<style lang="scss" scoped>
.modal.order-modal {
  max-width: 1000px;
}

.modal.deliver-modal {
  max-width: 720px;
}

.progress-mini {
  display: flex;
  align-items: center;
  gap: $space-2;
  min-width: 110px;

  &__track {
    flex: 1;
    height: 6px;
    border-radius: $radius-full;
    background: $stb-border;
    overflow: hidden;
  }

  &__bar {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: $stb-success;
  }
}

.receipts {
  display: flex;
  flex-direction: column;
  gap: $space-2;

  &__row {
    display: grid;
    grid-template-columns: 1fr 1fr auto 1fr;
    align-items: center;
    gap: $space-3;
    padding: $space-2 $space-3;
    border: 1px solid $stb-border;
    border-radius: $radius-md;
    color: inherit;
    text-decoration: none;

    &:hover {
      background: $stb-surface-2;
    }
  }
}
</style>
