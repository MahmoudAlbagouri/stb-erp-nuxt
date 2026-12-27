<!-- pages/dashboard/inventory/serials.vue — الأرقام التسلسلية (IMEI / سيريال) والضمان -->
<template>
  <div class="page-container">
    <div class="page-header">
      <div class="page-header__title">
        <h1>الأرقام التسلسلية والضمان</h1>
        <p>
          ابحث بالـ IMEI أو السيريال: من أي مورد جاء، ولمن بِيع، وهل ضمانه
          ساري
        </p>
      </div>
      <div class="page-header__actions">
        <button
          v-can="'adjust_stock'"
          class="btn btn--secondary"
          @click="openRegister"
        >
          <Plus :size="16" />
          <span>تسجيل أرقام بضاعة موجودة</span>
        </button>
      </div>
    </div>

    <div class="doc-tabs">
      <button
        v-for="t in TABS"
        :key="t.value"
        class="doc-tab"
        :class="{ 'is-active': filters.status === t.value }"
        @click="setStatus(t.value)"
      >
        {{ t.label }}
      </button>
    </div>
    <div class="card doc-filters">
      <div class="search-bar">
        <ScanBarcode :size="16" class="search-bar__icon" />
        <input
          v-model="filters.search"
          class="form-input"
          placeholder="امسح أو اكتب الرقم التسلسلي، أو اسم الصنف..."
          @input="onSearch"
          @keydown.enter.prevent="openSingle"
        />
      </div>
      <select
        v-model="filters.warehouseId"
        class="form-select"
        @change="list.load(1)"
      >
        <option value="">كل المخازن</option>
        <option v-for="w in inventory.warehouses" :key="w.id" :value="w.id">
          {{ w.name }}
        </option>
      </select>
    </div>

    <div v-if="!list.ready.value" class="empty-state">
      <div class="spinner spinner--lg" />
    </div>
    <div v-else-if="!list.rows.value.length" class="card">
      <div class="empty-state">
        <Fingerprint :size="44" class="empty-state__icon" />
        <div class="empty-state__title">لا أرقام</div>
        <div class="empty-state__text">
          فعّل "تتبع الأرقام التسلسلية" على الصنف، وتُكتب الأرقام في فاتورة
          الشراء
        </div>
      </div>
    </div>
    <template v-else>
      <div class="card doc-table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>الرقم</th>
                <th>الصنف</th>
                <th>الحالة</th>
                <th>المخزن</th>
                <th>الضمان حتى</th>
                <th />
              </tr>
            </thead>
            <tbody>
              <tr v-for="s in list.rows.value" :key="s.id">
                <td>
                  <code class="doc-code">{{ s.serial }}</code>
                </td>
                <td>
                  <div class="doc-cell">
                    <span class="doc-cell__main">{{ s.product?.name }}</span>
                    <span class="doc-cell__sub">{{ s.product?.sku }}</span>
                  </div>
                </td>
                <td>
                  <span
                    :class="['badge', `doc-status--${SERIAL_STATUS[s.status].tone}`]"
                  >
                    {{ SERIAL_STATUS[s.status].label }}
                  </span>
                </td>
                <td>{{ s.warehouse?.name ?? "—" }}</td>
                <td>
                  <span v-if="s.warrantyEndsAt" class="doc-num">{{
                    formatDate(s.warrantyEndsAt)
                  }}</span>
                  <span v-else class="doc-cell__sub">—</span>
                </td>
                <td>
                  <button
                    class="btn btn--sm btn--ghost btn--icon"
                    title="عرض"
                    @click="openDetails(s.id)"
                  >
                    <Eye :size="14" />
                  </button>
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
        label="رقم"
        @change="list.load"
      />
    </template>

    <!-- ══ تفاصيل الرقم ══ -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="details" class="modal-overlay" @click.self="details = null">
          <div class="modal doc-modal serial-modal">
            <div class="modal__header">
              <h3>
                <Fingerprint :size="20" class="doc-modal__icon" />
                <code class="doc-code">{{ details.serial }}</code>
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
                  <span class="doc-cell__sub">الصنف</span>
                  <span class="doc-cell__main">{{ details.product?.name }}</span>
                </div>
                <div class="doc-cell">
                  <span class="doc-cell__sub">الحالة</span>
                  <span
                    :class="[
                      'badge',
                      `doc-status--${SERIAL_STATUS[details.status].tone}`,
                    ]"
                  >
                    {{ SERIAL_STATUS[details.status].label }}
                  </span>
                </div>
                <div class="doc-cell">
                  <span class="doc-cell__sub">المخزن</span>
                  <span>{{ details.warehouse?.name ?? "—" }}</span>
                </div>
              </div>

              <div class="serial-cards">
                <div class="serial-card">
                  <h4>الشراء</h4>
                  <p v-if="details.supplierName">
                    {{ details.supplierName }}
                  </p>
                  <NuxtLink
                    v-if="details.purchaseInvoiceId"
                    :to="`/dashboard/purchasing?open=${details.purchaseInvoiceId}`"
                    class="doc-code"
                    >{{ details.purchaseInvoiceNumber }}</NuxtLink
                  >
                  <p v-if="details.receivedAt" class="doc-cell__sub">
                    {{ formatDate(details.receivedAt) }}
                  </p>
                  <p
                    v-if="!details.purchaseInvoiceId"
                    class="doc-cell__sub"
                  >
                    سُجّل يدوياً
                  </p>
                </div>
                <div class="serial-card">
                  <h4>البيع</h4>
                  <template v-if="details.salesInvoiceId">
                    <p>{{ details.customerName ?? "عميل نقدي" }}</p>
                    <NuxtLink
                      :to="`/dashboard/sales?open=${details.salesInvoiceId}`"
                      class="doc-code"
                      >{{ details.salesInvoiceNumber }}</NuxtLink
                    >
                    <p v-if="details.soldAt" class="doc-cell__sub">
                      {{ formatDate(details.soldAt) }}
                    </p>
                  </template>
                  <p v-else class="doc-cell__sub">لم يُبع</p>
                </div>
                <div class="serial-card">
                  <h4>الضمان</h4>
                  <template v-if="details.warrantyEndsAt">
                    <p>حتى {{ formatDate(details.warrantyEndsAt) }}</p>
                    <span
                      class="badge"
                      :class="
                        details.warrantyActive ? 'badge--success' : 'badge--danger'
                      "
                    >
                      {{ details.warrantyActive ? "ساري" : "منتهي" }}
                    </span>
                  </template>
                  <p v-else-if="details.warrantyMonths" class="doc-cell__sub">
                    {{ details.warrantyMonths }} شهر من تاريخ البيع
                  </p>
                  <p v-else class="doc-cell__sub">بلا ضمان</p>
                </div>
              </div>

              <section class="doc-section">
                <h4 class="doc-section__title">ما حدث للرقم</h4>
                <ol class="serial-timeline">
                  <li v-for="e in details.events" :key="e.id">
                    <span class="serial-timeline__dot" />
                    <div class="doc-cell">
                      <span class="doc-cell__main">
                        {{ EVENT_LABELS[e.event] }}
                        <code v-if="e.referenceNumber" class="doc-code">{{
                          e.referenceNumber
                        }}</code>
                      </span>
                      <span class="doc-cell__sub">
                        {{ formatDateTime(e.occurredAt) }}
                        <template v-if="warehouseName(e.warehouseId)">
                          · {{ warehouseName(e.warehouseId) }}
                        </template>
                      </span>
                      <span v-if="e.issue" class="badge badge--warning">
                        {{ ISSUE_LABELS[e.issue] }}
                      </span>
                      <span v-if="e.note" class="doc-cell__sub">{{
                        e.note
                      }}</span>
                    </div>
                  </li>
                </ol>
              </section>

              <div class="modal__footer">
                <AuditButton
                  entity="product_serial"
                  :entity-id="details.id"
                  :name="details.serial"
                />
                <span class="footer-spacer" />
                <button
                  type="button"
                  class="btn btn--ghost"
                  @click="details = null"
                >
                  إغلاق
                </button>
              </div>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- ══ تسجيل أرقام بضاعة موجودة ══ -->
    <Teleport to="body">
      <Transition name="fade">
        <div
          v-if="showRegister"
          class="modal-overlay"
          @click.self="showRegister = false"
        >
          <div class="modal doc-modal serial-modal">
            <div class="modal__header">
              <h3>
                <Plus :size="20" class="doc-modal__icon" />
                تسجيل أرقام بضاعة موجودة
              </h3>
              <button
                class="btn btn--icon btn--ghost"
                aria-label="إغلاق"
                @click="showRegister = false"
              >
                <X :size="20" />
              </button>
            </div>
            <form class="doc-form" @submit.prevent="submitRegister">
              <div class="doc-note">
                <Info :size="16" />
                <span>
                  لرصيد موجود قبل تفعيل التتبع. لا يغيّر الكميات — البضاعة
                  الجديدة تُسجَّل أرقامها في فاتورة الشراء.
                </span>
              </div>
              <div class="form-group">
                <label>المخزن *</label>
                <select
                  v-model="registerForm.warehouseId"
                  class="form-select"
                  required
                >
                  <option value="" disabled>اختر المخزن...</option>
                  <option
                    v-for="w in inventory.warehouses"
                    :key="w.id"
                    :value="w.id"
                  >
                    {{ w.name }}
                  </option>
                </select>
              </div>
              <div class="form-group">
                <label>الصنف *</label>
                <div v-if="registerForm.product" class="picked">
                  <span class="doc-cell__main">{{
                    registerForm.product.name
                  }}</span>
                  <span class="doc-cell__sub">
                    رصيده هنا {{ formatNumber(registerForm.product.quantity) }}
                  </span>
                  <button
                    type="button"
                    class="btn btn--sm btn--ghost btn--icon"
                    title="تغيير"
                    @click="registerForm.product = null"
                  >
                    <X :size="14" />
                  </button>
                </div>
                <StockProductPicker
                  v-else
                  :warehouse-id="registerForm.warehouseId"
                  @pick="pickProduct"
                />
              </div>
              <div class="form-group">
                <label>الأرقام * <small>(رقم في كل سطر)</small></label>
                <textarea
                  v-model="registerForm.text"
                  class="form-input"
                  rows="6"
                  dir="ltr"
                  placeholder="356938035643809&#10;356938035643817"
                />
                <small class="doc-hint">{{ parsedSerials.length }} رقم</small>
              </div>
              <div class="form-group">
                <input
                  v-model.trim="registerForm.note"
                  class="form-input"
                  maxlength="300"
                  placeholder="ملاحظة (اختياري)"
                />
              </div>
              <div class="modal__footer">
                <button
                  type="button"
                  class="btn btn--ghost"
                  @click="showRegister = false"
                >
                  إغلاق
                </button>
                <button
                  type="submit"
                  class="btn btn--primary"
                  :disabled="
                    registering ||
                    !registerForm.product ||
                    !parsedSerials.length
                  "
                >
                  تسجيل
                </button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import {
  Eye,
  Fingerprint,
  Info,
  Plus,
  ScanBarcode,
  X,
} from "lucide-vue-next";
import { useInventoryStore } from "@/stores/inventory";
import { usePagedList } from "@/composables/usePagedList";
import { useToast } from "@/composables/useToast";
import type {
  SerialDetails,
  SerialEventType,
  SerialIssue,
  SerialStatus,
  StockLookupRow,
} from "@/types/inventory";
import { splitSerials } from "@/utils/serials";

definePageMeta({ middleware: "auth" });

const inventory = useInventoryStore();
const toast = useToast();

const SERIAL_STATUS: Record<
  SerialStatus,
  { label: string; tone: "done" | "info" | "cancelled" | "progress" }
> = {
  in_stock: { label: "في المخزن", tone: "done" },
  sold: { label: "مباع", tone: "info" },
  supplier_returned: { label: "مرتجع للمورد", tone: "cancelled" },
  in_transit: { label: "في الطريق", tone: "progress" },
  missing: { label: "مفقود", tone: "cancelled" },
  written_off: { label: "مشطوب تالفاً", tone: "cancelled" },
};

const EVENT_LABELS: Record<SerialEventType, string> = {
  received: "استُلم من المورد",
  registered: "سُجّل يدوياً",
  sold: "بِيع",
  customer_returned: "أعاده العميل",
  supplier_returned: "أُعيد للمورد",
  purchase_cancelled: "أُلغيت فاتورة شرائه",
  transfer_sent: "خرج في تحويل",
  transfer_received: "وصل في تحويل",
  transfer_cancelled: "أُلغي التحويل وعاد",
  transfer_missing: "لم يصل في التحويل",
  stocktake_found: "وُجد في الجرد",
  stocktake_missing: "لم يُعثر عليه في الجرد",
  written_off: "شُطب تالفاً",
};

const ISSUE_LABELS: Record<SerialIssue, string> = {
  not_received: "لم يكن مسجّلاً في المخزن",
  already_sold: "كان مباعاً من قبل",
  other_warehouse: "كان في مخزن آخر",
  in_transit: "كان في الطريق بتحويل",
  was_missing: "كان مسجّلاً مفقوداً",
  not_sent: "لم يكن ضمن أرقام التحويل المرسلة",
  unconfirmed: "استُلم التحويل ناقصاً بلا تحديد الأرقام",
  not_on_invoice: "لم يكن مبيعاً على فاتورة المرتجع",
  written_off: "كان مشطوباً تالفاً",
};

const TABS: { value: SerialStatus | ""; label: string }[] = [
  { value: "", label: "الكل" },
  { value: "in_stock", label: "في المخزن" },
  { value: "in_transit", label: "في الطريق" },
  { value: "missing", label: "مفقود" },
  { value: "sold", label: "مباع" },
  { value: "supplier_returned", label: "مرتجع للمورد" },
  { value: "written_off", label: "مشطوب تالفاً" },
];

const filters = reactive({
  search: "",
  status: "" as SerialStatus | "",
  warehouseId: "",
});

const list = usePagedList(
  (page) =>
    inventory.fetchSerials({
      search: filters.search || undefined,
      status: filters.status,
      warehouseId: filters.warehouseId || undefined,
      page,
    }),
  "تعذر تحميل الأرقام",
);

const setStatus = (status: SerialStatus | "") => {
  filters.status = status;
  list.load(1);
};

let timer: ReturnType<typeof setTimeout> | null = null;
const onSearch = () => {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => list.load(1), 300);
};

/** Enter بعد مسح الباركود: نتيجة واحدة تُفتح مباشرة */
const openSingle = async () => {
  if (timer) clearTimeout(timer);
  await list.load(1);
  const rows = list.rows.value;
  if (rows.length === 1 && rows[0]) await openDetails(rows[0].id);
};

const warehouseName = (id?: string | null) =>
  id ? inventory.warehouses.find((w) => w.id === id)?.name : undefined;

// ─── التفاصيل ─────────────────────────────────────────────────────────────────
const details = ref<SerialDetails | null>(null);

const openDetails = async (id: string) => {
  try {
    details.value = await inventory.getSerial(id);
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر تحميل الرقم"));
  }
};

// ─── التسجيل اليدوي ──────────────────────────────────────────────────────────
const showRegister = ref(false);
const registering = ref(false);
const registerForm = reactive({
  warehouseId: "",
  product: null as StockLookupRow | null,
  text: "",
  note: "",
});

const parsedSerials = computed(() => splitSerials(registerForm.text));

const openRegister = () => {
  Object.assign(registerForm, {
    warehouseId: filters.warehouseId || inventory.warehouses[0]?.id || "",
    product: null,
    text: "",
    note: "",
  });
  showRegister.value = true;
};

const pickProduct = (row: StockLookupRow) => {
  if (!row.tracksSerials) {
    toast.error(
      `الصنف "${row.name}" لا يتتبع الأرقام التسلسلية — فعّلها من بطاقة الصنف`,
    );
    return;
  }
  registerForm.product = row;
};

const submitRegister = async () => {
  if (!registerForm.product) return;
  registering.value = true;
  try {
    const rows = await inventory.registerSerials({
      productId: registerForm.product.productId,
      warehouseId: registerForm.warehouseId,
      serials: parsedSerials.value,
      note: registerForm.note || undefined,
    });
    toast.success(`سُجّل ${rows.length} رقم`);
    showRegister.value = false;
    await list.load(1);
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر التسجيل"));
  } finally {
    registering.value = false;
  }
};

onMounted(() => {
  inventory.fetchWarehouses().catch(() => {});
  list.load(1);
});
</script>

<style lang="scss" scoped>
.modal.serial-modal {
  max-width: 720px;
}

.footer-spacer {
  flex: 1;
}

.serial-cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: $space-3;
}

.serial-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: $space-1;
  padding: $space-3;
  border: 1px solid $stb-border;
  border-radius: $radius-md;

  h4 {
    margin: 0 0 $space-1;
    font-size: 0.85rem;
    color: $stb-text-muted;
  }

  p {
    margin: 0;
  }
}

.serial-timeline {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: $space-3;

  li {
    display: flex;
    gap: $space-3;
    align-items: flex-start;
  }

  &__dot {
    flex: none;
    width: 10px;
    height: 10px;
    margin-top: 6px;
    border-radius: $radius-full;
    background: $stb-primary;
  }
}

.picked {
  display: flex;
  align-items: center;
  gap: $space-3;
  padding: $space-2 $space-3;
  border: 1px solid $stb-border;
  border-radius: $radius-md;

  > :last-child {
    margin-inline-start: auto;
  }
}
</style>
