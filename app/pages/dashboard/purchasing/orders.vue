<!-- pages/dashboard/purchasing/orders.vue — أوامر الشراء: نطلب من المورد ثم نستلم على دفعات -->
<template>
  <div class="page-container">
    <div class="page-header">
      <div class="page-header__title">
        <h1>أوامر الشراء</h1>
        <p>
          اطلب من المورد ثم استلم ما يصل على دفعات — كل استلام فاتورة شراء
          تُعتمد كالمعتاد
        </p>
      </div>
      <div class="page-header__actions">
        <NuxtLink to="/dashboard/purchasing" class="btn btn--ghost">
          <ShoppingCart :size="16" />
          <span>فواتير الشراء</span>
        </NuxtLink>
        <NuxtLink
          v-can="'manage_purchases'"
          :to="createLink"
          class="btn btn--primary"
        >
          <Plus :size="18" />
          <span>أمر شراء</span>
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
          placeholder="بحث برقم الأمر أو اسم المورد..."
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
    </div>

    <!-- ══ القائمة ══ -->
    <div v-if="!list.ready.value" class="empty-state">
      <div class="spinner spinner--lg" />
    </div>

    <div v-else-if="!list.rows.value.length" class="card">
      <div class="empty-state">
        <ClipboardCheck :size="44" class="empty-state__icon" />
        <div class="empty-state__title">
          {{ hasFilters ? "لا توجد أوامر مطابقة" : "لا توجد أوامر شراء بعد" }}
        </div>
        <div class="empty-state__text">
          {{
            hasFilters
              ? "جرّب تغيير كلمة البحث أو الفلاتر"
              : "أنشئ أمر شراء بما تطلبه من المورد، ثم استلم عليه حين تصل البضاعة"
          }}
        </div>
        <NuxtLink
          v-if="!hasFilters"
          v-can="'manage_purchases'"
          :to="createLink"
          class="btn btn--primary"
        >
          <Plus :size="16" /> أمر شراء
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
                <th>الاستلام</th>
                <th>الحالة</th>
                <th>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="po in list.rows.value" :key="po.id">
                <td>
                  <code v-if="po.number" class="doc-code">{{ po.number }}</code>
                  <span v-else class="doc-cell__sub">مسودة</span>
                </td>
                <td>
                  <div class="doc-cell">
                    <span class="doc-cell__main">{{ po.supplier?.name }}</span>
                    <span class="doc-cell__sub">{{ po.warehouse?.name }}</span>
                  </div>
                </td>
                <td>
                  <div class="doc-cell">
                    <span class="doc-num">{{ formatDate(po.orderDate) }}</span>
                    <span
                      v-if="po.expectedDate"
                      class="doc-cell__sub"
                      :class="{ 'text-danger': po.overdue }"
                    >
                      يصل {{ formatDate(po.expectedDate) }}
                      <template v-if="po.overdue"> · متأخر</template>
                    </span>
                  </div>
                </td>
                <td>
                  <span class="doc-money doc-money--strong">
                    {{ formatCurrency(po.total) }}
                  </span>
                </td>
                <td>
                  <div
                    v-if="po.status !== 'draft' && po.status !== 'cancelled'"
                    class="progress-mini"
                  >
                    <span class="progress-mini__track">
                      <span
                        class="progress-mini__bar"
                        :style="{ width: `${po.receivedPercent ?? 0}%` }"
                      />
                    </span>
                    <span class="doc-num">{{ po.receivedPercent ?? 0 }}%</span>
                  </div>
                  <span v-else>—</span>
                </td>
                <td>
                  <div class="doc-cell">
                    <span>
                      <span
                        :class="[
                          'badge',
                          `doc-status--${PURCHASE_ORDER_STATUS[po.status].tone}`,
                        ]"
                      >
                        {{ PURCHASE_ORDER_STATUS[po.status].label }}
                      </span>
                    </span>
                    <span v-if="po.cancelReason" class="doc-cell__sub">
                      {{ PURCHASE_ORDER_CANCEL_REASON_LABELS[po.cancelReason] }}
                    </span>
                    <span v-if="po.closeReason" class="doc-cell__sub">
                      أُغلق ناقصاً:
                      {{ PURCHASE_ORDER_CLOSE_REASON_LABELS[po.closeReason] }}
                    </span>
                  </div>
                </td>
                <td>
                  <div class="doc-actions">
                    <AuditButton
                      entity="purchase_order"
                      :entity-id="po.id"
                      :name="po.number ?? 'مسودة'"
                      icon-only
                    />
                    <template v-if="po.status === 'draft'">
                      <button
                        v-can="'post_purchases'"
                        class="btn btn--sm btn--primary"
                        @click="askApprove(po)"
                      >
                        <CheckCheck :size="14" /> اعتماد
                      </button>
                      <NuxtLink
                        v-can="'manage_purchases'"
                        :to="`${ENTRY_PAGE}?id=${po.id}`"
                        class="btn btn--sm btn--ghost"
                      >
                        <Pencil :size="14" /> تعديل
                      </NuxtLink>
                      <button
                        v-can="'post_purchases'"
                        class="btn btn--sm btn--ghost btn--icon text-danger"
                        title="إلغاء المسودة"
                        @click="askReason('cancel', po)"
                      >
                        <Ban :size="14" />
                      </button>
                    </template>
                    <template v-else>
                      <button
                        v-if="po.status === 'approved'"
                        v-can="'manage_purchases'"
                        class="btn btn--sm btn--success"
                        @click="openReceive(po.id)"
                      >
                        <PackageCheck :size="14" /> استلام
                      </button>
                      <button
                        class="btn btn--sm btn--ghost btn--icon"
                        title="عرض"
                        @click="openOrder(po.id)"
                      >
                        <Eye :size="14" />
                      </button>
                    </template>
                    <PrintMenu
                      kind="purchase-order"
                      :doc="() => orderDoc(po)"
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
                <ClipboardCheck :size="20" class="doc-modal__icon" />
                أمر شراء {{ viewing.number }}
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
                  <span class="doc-cell__sub">المورد</span>
                  <span class="doc-cell__main">{{
                    viewing.supplier?.name
                  }}</span>
                </div>
                <div class="doc-cell">
                  <span class="doc-cell__sub">يدخل مخزن</span>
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
                  <span class="doc-cell__sub">موعد الوصول</span>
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
                <div class="doc-cell">
                  <span class="doc-cell__sub">الحالة</span>
                  <span>
                    <span
                      :class="[
                        'badge',
                        `doc-status--${PURCHASE_ORDER_STATUS[viewing.status].tone}`,
                      ]"
                    >
                      {{ PURCHASE_ORDER_STATUS[viewing.status].label }}
                    </span>
                  </span>
                </div>
                <div class="doc-cell">
                  <span class="doc-cell__sub">استُلم</span>
                  <span class="doc-num doc-num--strong"
                    >{{ viewing.receivedPercent ?? 0 }}%</span
                  >
                </div>
              </div>
              <p v-if="viewing.cancelReason" class="doc-hint text-danger">
                أُلغي:
                {{ PURCHASE_ORDER_CANCEL_REASON_LABELS[viewing.cancelReason] }}
                <template v-if="viewing.cancelNote">
                  — {{ viewing.cancelNote }}</template
                >
              </p>
              <p v-if="viewing.closeReason" class="doc-hint">
                أُغلق قبل اكتمال الاستلام:
                {{ PURCHASE_ORDER_CLOSE_REASON_LABELS[viewing.closeReason] }}
                <template v-if="viewing.closeNote">
                  — {{ viewing.closeNote }}</template
                >
              </p>
              <p v-if="viewing.note" class="doc-hint">{{ viewing.note }}</p>

              <div class="doc-lines" :style="{ '--doc-cols': VIEW_COLS }">
                <div class="doc-lines__head">
                  <span>الصنف</span>
                  <span>المطلوب</span>
                  <span>المستلم</span>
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
                    <span class="doc-cell__main">{{ line.product?.name }}</span>
                    <span class="doc-cell__sub">
                      {{ line.product?.sku }}
                      <template v-if="(line.pendingQuantity ?? 0) > 0">
                        · في مسودة استلام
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
                      <span class="doc-cell__sub">{{ line.unit?.name }}</span>
                    </span>
                  </div>
                  <div>
                    <span class="doc-lines__label">المستلم</span>
                    <span class="doc-num">{{
                      formatNumber(line.receivedQuantity)
                    }}</span>
                  </div>
                  <div>
                    <span class="doc-lines__label">المتبقي</span>
                    <span
                      class="doc-num"
                      :class="{
                        'text-danger':
                          viewing.status === 'closed' &&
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
                <h4 class="doc-section__title">فواتير الاستلام</h4>
                <div class="receipts">
                  <NuxtLink
                    v-for="inv in viewing.invoices"
                    :key="inv.id"
                    :to="`/dashboard/purchasing?open=${inv.id}`"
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
                        `doc-status--${PURCHASE_INVOICE_STATUS[inv.status].tone}`,
                      ]"
                    >
                      {{ PURCHASE_INVOICE_STATUS[inv.status].label }}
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
                  v-can="'manage_purchases'"
                  :to="`${ENTRY_PAGE}?copy=${viewing.id}`"
                  class="btn btn--ghost"
                >
                  <Copy :size="16" /> أمر مثله
                </NuxtLink>
                <PrintMenu
                  kind="purchase-order"
                  :doc="() => purchaseOrderDoc(viewing!)"
                />
                <template v-if="viewing.status === 'approved'">
                  <button
                    v-if="canClose(viewing)"
                    v-can="'post_purchases'"
                    type="button"
                    class="btn btn--secondary"
                    @click="askReason('close', viewing)"
                  >
                    <Lock :size="16" /> إغلاق ناقصاً
                  </button>
                  <button
                    v-if="!hasReceived(viewing)"
                    v-can="'post_purchases'"
                    type="button"
                    class="btn btn--danger"
                    @click="askReason('cancel', viewing)"
                  >
                    <Ban :size="16" /> إلغاء الأمر
                  </button>
                  <button
                    v-can="'manage_purchases'"
                    type="button"
                    class="btn btn--success"
                    @click="openReceive(viewing.id)"
                  >
                    <PackageCheck :size="16" /> استلام
                  </button>
                </template>
              </div>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- ══ الاستلام: ما وصل فعلاً ← مسودة فاتورة شراء ══ -->
    <Teleport to="body">
      <Transition name="fade">
        <div
          v-if="receiving"
          class="modal-overlay"
          @click.self="receiving = null"
        >
          <div class="modal doc-modal receive-modal">
            <div class="modal__header">
              <h3>
                <PackageCheck :size="20" class="doc-modal__icon" />
                استلام على {{ receiving.number }}
              </h3>
              <button
                class="btn btn--icon btn--ghost"
                aria-label="إغلاق"
                @click="receiving = null"
              >
                <X :size="20" />
              </button>
            </div>
            <form class="doc-form" @submit.prevent="runReceive">
              <div class="doc-note">
                <Info :size="16" />
                <span>
                  اكتب ما وصل فعلاً. تُنشأ مسودة فاتورة شراء بأسعار الأمر — راجع
                  أسعار فاتورة المورد ثم اعتمدها لتدخل البضاعة المخزن.
                </span>
              </div>
              <div class="doc-grid">
                <div class="form-group">
                  <label>تاريخ فاتورة المورد</label>
                  <StbDateInput
                    v-model="receiveForm.invoiceDate"
                    class="form-input"
                    :min="receiving.orderDate"
                  />
                </div>
                <div class="form-group">
                  <label>رقم فاتورة المورد</label>
                  <input
                    v-model.trim="receiveForm.supplierReference"
                    class="form-input"
                    dir="ltr"
                    maxlength="60"
                    placeholder="كما هو مطبوع على فاتورته"
                  />
                </div>
              </div>

              <div
                class="doc-lines"
                :style="{ '--doc-cols': RECEIVE_COLS }"
                @focusin="selectCell"
                @keydown="onLineKey"
              >
                <div class="doc-lines__head">
                  <span>الصنف</span>
                  <span>المتبقي</span>
                  <span>وصل الآن</span>
                </div>
                <div
                  v-for="line in receiveForm.lines"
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
                    <span class="doc-lines__label">وصل الآن</span>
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
                  @click="receiving = null"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  class="btn btn--primary"
                  :class="{ 'btn--loading': acting }"
                  :disabled="acting || !receiveTotal"
                >
                  <PackageCheck :size="16" /> إنشاء فاتورة الاستلام
                </button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <ConfirmDialog
      v-model="showApprove"
      title="اعتماد أمر الشراء"
      :message="approveMessage"
      confirm-text="اعتماد"
      :loading="acting"
      @confirm="runApprove"
    />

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
  ClipboardCheck,
  Copy,
  Eye,
  Info,
  Lock,
  PackageCheck,
  Pencil,
  Plus,
  Search,
  ShoppingCart,
  X,
} from "lucide-vue-next";
import { usePurchasingStore } from "@/stores/purchasing";
import { usePagedList } from "@/composables/usePagedList";
import { useToast } from "@/composables/useToast";
import type { PurchaseOrder, PurchaseOrderFilter } from "@/types/purchasing";
import {
  PURCHASE_ORDER_CANCEL_REASON_LABELS,
  PURCHASE_ORDER_CANCEL_REASONS,
  PURCHASE_ORDER_CLOSE_REASON_LABELS,
  PURCHASE_ORDER_CLOSE_REASONS,
} from "@/utils/commerce-reasons";

definePageMeta({ middleware: "auth" });

const store = usePurchasingStore();
const toast = useToast();
const router = useRouter();

const VIEW_COLS = "2fr 0.9fr 0.8fr 0.8fr 1fr 1fr";
const RECEIVE_COLS = "2fr 1fr 1fr";
const SEARCH_DELAY_MS = 350;

const STATUS_TABS: { value: PurchaseOrderFilter | ""; label: string }[] = [
  { value: "", label: "الكل" },
  { value: "draft", label: "مسودة" },
  { value: "approved", label: "بانتظار الاستلام" },
  { value: "overdue", label: "متأخرة" },
  { value: "closed", label: "مُغلقة" },
  { value: "cancelled", label: "ملغاة" },
];

// ─── الفلاتر والقائمة ─────────────────────────────────────────────────────────
const filters = reactive({
  search: "",
  status: "" as PurchaseOrderFilter | "",
  supplierId: "",
});

const hasFilters = computed(
  () => !!filters.search || !!filters.status || !!filters.supplierId,
);

const list = usePagedList(
  (page) => store.fetchOrders({ ...filters, page }),
  "تعذر تحميل أوامر الشراء",
);

let searchTimer: ReturnType<typeof setTimeout> | null = null;
const onSearchInput = () => {
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = setTimeout(() => list.load(1), SEARCH_DELAY_MS);
};

const setStatus = (status: PurchaseOrderFilter | "") => {
  filters.status = status;
  list.load(1);
};

const hasReceived = (order: PurchaseOrder) =>
  (order.lines ?? []).some((line) => line.receivedQuantity > 0);

const hasPendingDrafts = (order: PurchaseOrder) =>
  (order.invoices ?? []).some((inv) => inv.status === "draft");

/** الإغلاق ناقصاً: بعد استلام جزء، وبلا مسودات استلام معلّقة */
const canClose = (order: PurchaseOrder) =>
  hasReceived(order) && !hasPendingDrafts(order);

/** مستند الطباعة: القائمة لا تحمل الأسطر، فيُحمَّل الأمر كاملاً أولاً */
const orderDoc = async (order: PurchaseOrder) =>
  purchaseOrderDoc(order.lines ? order : await store.getOrder(order.id));

// ─── العرض (المسودة تُفتح في صفحة الإدخال) ────────────────────────────────────
const ENTRY_PAGE = "/dashboard/purchasing/order";
const createLink = computed(() =>
  filters.supplierId
    ? `${ENTRY_PAGE}?supplierId=${filters.supplierId}`
    : ENTRY_PAGE,
);

/** أمر غير مسودة معروض للقراءة فقط */
const viewing = ref<PurchaseOrder | null>(null);

const openOrder = async (id: string) => {
  try {
    const full = await store.getOrder(id);
    if (full.status === "draft") await router.push(`${ENTRY_PAGE}?id=${id}`);
    else viewing.value = full;
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر تحميل أمر الشراء"));
  }
};

const acting = ref(false);

// ─── الاعتماد من القائمة ──────────────────────────────────────────────────────
const showApprove = ref(false);
const approveTarget = ref<PurchaseOrder | null>(null);

const approveMessage = computed(() => {
  const order = approveTarget.value;
  if (!order) return "";
  return `اعتماد الأمر يُعطيه رقمه ويجعله جاهزاً للاستلام من "${order.supplier?.name}" بإجمالي ${formatCurrency(order.total)}. لا يمس المخزون حتى تُعتمد فاتورة الاستلام.`;
});

const askApprove = (order: PurchaseOrder) => {
  approveTarget.value = order;
  showApprove.value = true;
};

const runApprove = async () => {
  if (!approveTarget.value) return;
  acting.value = true;
  try {
    const approved = await store.approveOrder(approveTarget.value.id);
    toast.success(`تم اعتماد أمر الشراء ${approved.number}`);
    showApprove.value = false;
    await list.load();
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر اعتماد الأمر"));
  } finally {
    acting.value = false;
  }
};

// ─── الاستلام ─────────────────────────────────────────────────────────────────
interface ReceiveLine {
  orderLineId: string;
  name: string;
  unitName: string;
  /** المتاح للاستلام: المتبقي ناقص ما في مسودات استلام سابقة */
  open: number;
  quantity: number | "";
}

const receiving = ref<PurchaseOrder | null>(null);
const receiveForm = reactive({
  invoiceDate: "",
  supplierReference: "",
  lines: [] as ReceiveLine[],
});

const receiveTotal = computed(() =>
  receiveForm.lines.reduce((sum, l) => sum + (Number(l.quantity) || 0), 0),
);

const openReceive = async (id: string) => {
  try {
    const order = await store.getOrder(id);
    receiving.value = order;
    Object.assign(receiveForm, {
      invoiceDate: companyToday(),
      supplierReference: "",
      lines: (order.lines ?? []).map((line): ReceiveLine => {
        const open = Math.max(
          (line.remainingQuantity ?? 0) - (line.pendingQuantity ?? 0),
          0,
        );
        return {
          orderLineId: line.id,
          name: line.product?.name ?? "",
          unitName: line.unit?.name ?? "",
          open: Math.round(open * 10000) / 10000,
          // الافتراضي: كل المتبقي (يعدّله المستخدم لما وصل فعلاً)
          quantity: open > 0 ? Math.round(open * 10000) / 10000 : "",
        };
      }),
    });
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر تحميل أمر الشراء"));
  }
};

const runReceive = async () => {
  if (!receiving.value) return;
  const lines = receiveForm.lines
    .filter((l) => Number(l.quantity) > 0)
    .map((l) => ({ orderLineId: l.orderLineId, quantity: Number(l.quantity) }));
  if (!lines.length) return;
  acting.value = true;
  try {
    const invoice = await store.receiveOrder(receiving.value.id, {
      invoiceDate: receiveForm.invoiceDate || undefined,
      supplierReference: receiveForm.supplierReference || undefined,
      lines,
    });
    toast.success("أُنشئت مسودة فاتورة الاستلام — راجعها واعتمدها");
    receiving.value = null;
    viewing.value = null;
    await router.push(`/dashboard/purchasing?open=${invoice.id}`);
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر إنشاء فاتورة الاستلام"));
  } finally {
    acting.value = false;
  }
};

// ─── الإغلاق ناقصاً / الإلغاء (بسبب من القائمة الثابتة) ──────────────────────
const showReason = ref(false);
const reasonAction = ref<"close" | "cancel">("cancel");
const reasonTarget = ref<Pick<PurchaseOrder, "id" | "number"> | null>(null);
const reasonForm = reactive({ reason: "", note: "" });

const reasonOptions = computed(() =>
  reasonAction.value === "close"
    ? PURCHASE_ORDER_CLOSE_REASONS
    : PURCHASE_ORDER_CANCEL_REASONS,
);

const reasonMessage = computed(() => {
  const number = reasonTarget.value?.number;
  if (reasonAction.value === "close") {
    return `إغلاق الأمر ${number ?? ""} يعني أن المتبقي لن يصل. ما استُلم يبقى كما هو.`;
  }
  return number
    ? `إلغاء الأمر ${number} — لم يُستلم عليه شيء بعد.`
    : "إلغاء هذه المسودة.";
});

const askReason = (
  action: "close" | "cancel",
  order: Pick<PurchaseOrder, "id" | "number">,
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
    const payload = {
      reason: reasonForm.reason,
      note: reasonForm.note || undefined,
    };
    const updated =
      reasonAction.value === "close"
        ? await store.closeOrder(reasonTarget.value.id, payload)
        : await store.cancelOrder(reasonTarget.value.id, payload);
    toast.success(
      reasonAction.value === "close" ? "أُغلق أمر الشراء" : "أُلغي أمر الشراء",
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
useOpenFromRoute(openReceive, "receive");
onMounted(() => {
  store.fetchSupplierOptions(true).catch(() => {});
  list.load(1);
});
</script>

<style lang="scss" scoped>
.modal.order-modal {
  max-width: 1000px;
}

.modal.receive-modal {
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
