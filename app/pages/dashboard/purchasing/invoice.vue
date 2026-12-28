<!--
  pages/dashboard/purchasing/invoice.vue — إدخال فاتورة شراء (جديدة أو مسودة)
  ?id= مسودة للتعديل، ?copy= أصناف فاتورة سابقة، ?supplierId= مورد محدد
-->
<template>
  <div class="page-container entry">
    <div class="page-header">
      <div class="page-header__title">
        <h1>{{ title }}</h1>
        <p v-if="!posted" class="entry__saved">
          <template v-if="draft.savedAt.value">
            <CloudCheck :size="14" /> محفوظة على هذا الجهاز
            {{ formatTime(draft.savedAt.value) }}
          </template>
          <template v-else>
            تُحفظ على هذا الجهاز أثناء الكتابة حتى تعتمدها
          </template>
        </p>
      </div>
      <div class="page-header__actions">
        <NuxtLink to="/dashboard/purchasing" class="btn btn--ghost">
          <ArrowRight :size="16" /> فواتير الشراء
        </NuxtLink>
      </div>
    </div>

    <div v-if="loading" class="empty-state">
      <div class="spinner spinner--lg" />
    </div>

    <!-- ══ تم الاعتماد ══ -->
    <div v-else-if="posted" class="card entry-done">
      <CircleCheck :size="44" class="entry-done__icon" />
      <h2>
        {{
          waiting
            ? "سُجّلت الفاتورة وتنتظر الاتصال"
            : `اعتُمدت الفاتورة ${posted.number}`
        }}
      </h2>
      <p>
        {{
          waiting
            ? "تأخذ رقمها وتدخل بضاعتها المخزن عند رجوع الاتصال"
            : `دخلت بضاعتها المخزن وسُجّل ${formatCurrency(posted.total)} للمورد ${posted.supplier?.name ?? ""}`
        }}
      </p>
      <div class="entry-done__actions">
        <button
          v-if="!waiting && posted.remaining > 0"
          v-can="'manage_supplier_payments'"
          type="button"
          class="btn btn--success"
          @click="showPayment = true"
        >
          <Wallet :size="16" /> سداد
        </button>
        <NuxtLink
          v-if="!waiting"
          v-can="'view_products'"
          :to="`/dashboard/products/labels?invoiceId=${posted.id}`"
          class="btn btn--ghost"
        >
          <Barcode :size="16" /> ملصقات
        </NuxtLink>
        <PrintMenu
          v-if="!waiting"
          kind="purchase-invoice"
          :doc="() => purchaseInvoiceDoc(posted!)"
        />
        <NuxtLink
          v-if="!waiting"
          :to="`/dashboard/purchasing?open=${posted.id}`"
          class="btn btn--ghost"
        >
          <Eye :size="16" /> عرض الفاتورة
        </NuxtLink>
      </div>
      <PriceReviewList v-if="!waiting" :invoice-id="posted.id" />
      <div class="entry-done__actions">
        <button type="button" class="btn btn--primary" @click="startNew(true)">
          <Plus :size="16" /> فاتورة جديدة لنفس المورد
        </button>
        <button type="button" class="btn btn--secondary" @click="startNew()">
          فاتورة لمورد آخر
        </button>
      </div>
    </div>

    <!-- ══ الإدخال ══ -->
    <form
      v-else
      ref="formEl"
      class="entry__form"
      @submit.prevent
      @keydown.capture="onShortcut"
    >
      <FormDraftNotice :draft="draft" />
      <div v-if="form.purchaseOrderId" class="doc-note">
        <Info :size="16" />
        <span>
          استلام على أمر الشراء
          <code class="doc-code">{{ form.purchaseOrderNumber }}</code>
          — راجع الأسعار والكميات كما وصلت ثم اعتمد. السطر الذي تضيفه بنفسك
          يُسجَّل خارج الأمر.
        </span>
      </div>

      <div class="entry__body">
        <div class="entry__main">
          <section class="card entry__card">
            <div class="doc-grid entry__head">
              <div class="form-group">
                <label>المورد *</label>
                <input
                  v-if="form.purchaseOrderId"
                  class="form-input"
                  :value="entry.supplier.value?.name"
                  disabled
                />
                <PosPartyPicker
                  v-else
                  ref="supplierPicker"
                  class="entry__supplier"
                  :class="{ 'has-value': form.supplierId }"
                  :model-value="form.supplierId"
                  :options="supplierOptions"
                  placeholder="ابحث باسم المورد أو هاتفه..."
                  @update:model-value="pickSupplier"
                  @search="onSupplierSearch"
                >
                  <template #empty="{ search, close }">
                    <button
                      v-can="'manage_suppliers'"
                      type="button"
                      class="btn btn--sm btn--secondary"
                      @mousedown.prevent
                      @click="
                        close();
                        openSupplierAdd(search);
                      "
                    >
                      <Plus :size="14" /> إضافته مورداً جديداً
                    </button>
                  </template>
                </PosPartyPicker>
                <button
                  v-if="!form.supplierId"
                  v-can="'manage_suppliers'"
                  type="button"
                  class="entry__link"
                  @click="openSupplierAdd('')"
                >
                  <Plus :size="12" /> مورد جديد
                </button>
              </div>
              <div class="form-group">
                <label>رقم فاتورة المورد</label>
                <input
                  ref="referenceInput"
                  v-model.trim="form.supplierReference"
                  class="form-input"
                  :class="{ 'is-invalid': entry.duplicate.value }"
                  dir="ltr"
                  maxlength="60"
                  placeholder="كما هو مطبوع على فاتورته"
                />
                <small v-if="entry.duplicate.value" class="entry__error">
                  مسجّلة من قبل
                  <NuxtLink
                    :to="`/dashboard/purchasing?open=${entry.duplicate.value.id}`"
                    target="_blank"
                  >
                    {{ entry.duplicate.value.number ?? "مسودة" }}
                  </NuxtLink>
                  بتاريخ {{ formatDate(entry.duplicate.value.invoiceDate) }}
                  بمبلغ {{ formatCurrency(entry.duplicate.value.total) }}
                </small>
              </div>
              <div class="form-group">
                <label>تاريخ الفاتورة *</label>
                <StbDateInput
                  v-model="form.invoiceDate"
                  class="form-input"
                  required
                  @update:model-value="entry.suggestDueDate"
                />
              </div>
              <div class="form-group">
                <label>تاريخ الاستحقاق</label>
                <StbDateInput
                  v-model="form.dueDate"
                  class="form-input"
                  :min="form.invoiceDate"
                />
              </div>
              <div class="form-group">
                <label>يدخل مخزن *</label>
                <select v-model="form.warehouseId" class="form-select" required>
                  <option value="" disabled>اختر المخزن...</option>
                  <option
                    v-for="w in entry.activeWarehouses.value"
                    :key="w.id"
                    :value="w.id"
                  >
                    {{ w.name }}
                  </option>
                </select>
              </div>
            </div>
            <button
              type="button"
              class="entry__link"
              :aria-expanded="showDetails"
              @click="showDetails = !showDetails"
            >
              <ChevronDown
                :size="14"
                class="entry__chevron"
                :class="{ 'is-open': showDetails }"
              />
              تفاصيل أكثر
            </button>
            <div v-if="showDetails" class="doc-grid">
              <div class="form-group">
                <label>تاريخ الطلب من المورد</label>
                <StbDateInput
                  v-model="form.orderDate"
                  class="form-input"
                  :max="form.invoiceDate"
                />
                <small class="doc-hint">
                  متى طلبت البضاعة؟ منه تُعرف مدة توريد المورد
                </small>
              </div>
              <div class="form-group">
                <label>ملاحظة</label>
                <input
                  v-model.trim="form.note"
                  class="form-input"
                  maxlength="500"
                  placeholder="اختياري"
                />
              </div>
            </div>
          </section>

          <section class="card entry__card">
            <div class="entry__tools">
              <h4 class="doc-section__title">
                الأصناف
                <span v-if="form.lines.length" class="doc-hint">
                  {{ formatNumber(form.lines.length) }}
                </span>
              </h4>
              <div class="entry__tool-buttons">
                <button
                  v-if="entry.bought.value?.items.length"
                  type="button"
                  class="btn btn--sm btn--ghost"
                  @click="showItems = true"
                >
                  <History :size="14" /> أصناف هذا المورد
                </button>
                <button
                  type="button"
                  class="btn btn--sm btn--ghost"
                  :disabled="!form.warehouseId"
                  @click="showPaste = true"
                >
                  <ClipboardPaste :size="14" /> لصق من Excel
                </button>
              </div>
            </div>

            <StockProductPicker
              ref="productPicker"
              :warehouse-id="form.warehouseId"
              @pick="onPick"
            >
              <template #empty="{ search, close }">
                <button
                  v-if="search"
                  v-can="'create_product'"
                  type="button"
                  class="btn btn--sm btn--secondary"
                  @click="
                    close();
                    openProductAdd(search);
                  "
                >
                  <Plus :size="14" /> إضافة «{{ search }}» صنفاً جديداً
                </button>
              </template>
            </StockProductPicker>

            <div class="entry__checks">
              <label class="checkbox-label">
                <input v-model="form.pricesIncludeTax" type="checkbox" />
                <span>الأسعار شاملة الضريبة</span>
              </label>
              <label v-if="entry.zeroRate.value" class="checkbox-label">
                <input
                  type="checkbox"
                  :checked="form.taxFree"
                  @change="
                    entry.setTaxFree(
                      ($event.target as HTMLInputElement).checked,
                    )
                  "
                />
                <span>فاتورة بلا ضريبة</span>
              </label>
              <small v-if="suggestTaxFree" class="doc-hint">
                هذا المورد بلا رقم ضريبي — فاتورته غالباً بلا ضريبة
              </small>
            </div>

            <PurchaseLines
              ref="linesEl"
              :lines="form.lines"
              :tax-rates="entry.taxRates.value"
              :includes-tax="form.pricesIncludeTax"
              :last-of="entry.lastOf"
              :last-price-of="entry.lastPriceOf"
              :issues-of="entry.issuesOf"
              :show-errors="showErrors"
              @unit="entry.reprice"
              @tax="entry.setLineTax"
              @remove="removeLine"
              @done="productPicker?.focus()"
            />
            <p class="doc-hint entry__keys">
              Enter ينقلك من الكمية للسعر ثم للصنف التالي، والأسهم بين الأسطر،
              وCtrl+Enter للاعتماد
            </p>
          </section>
        </div>

        <aside class="entry__aside">
          <section v-if="entry.supplier.value" class="card entry__card">
            <div class="doc-cell">
              <span class="doc-cell__main">{{
                entry.supplier.value.name
              }}</span>
              <span
                v-if="entry.supplier.value.phone"
                class="doc-cell__sub"
                dir="ltr"
                style="text-align: end"
              >
                {{ entry.supplier.value.phone }}
              </span>
            </div>
            <div v-if="entry.supplier.value.balance != null" class="entry__fact">
              <span>المستحق له الآن</span>
              <span class="doc-money doc-money--strong">
                {{ formatCurrency(entry.supplier.value.balance) }}
              </span>
            </div>
            <template v-if="recent.length">
              <h4 class="doc-section__title">آخر فواتيره</h4>
              <div v-for="inv in recent" :key="inv.id" class="entry__recent">
                <div class="doc-cell">
                  <span class="doc-num">{{ formatDate(inv.invoiceDate) }}</span>
                  <span class="doc-cell__sub">
                    {{ formatCurrency(inv.total) }}
                  </span>
                </div>
                <button
                  v-if="!form.purchaseOrderId"
                  type="button"
                  class="btn btn--sm btn--ghost"
                  title="أصنافها وأسعارها في هذه الفاتورة"
                  :disabled="copying"
                  @click="askCopy(inv.id)"
                >
                  <Copy :size="14" /> نسخ
                </button>
              </div>
            </template>
          </section>
          <section class="card entry__card">
            <h4 class="doc-section__title">مرفقات الفاتورة</h4>
            <PurchaseAttachments
              editable
              :model-value="entry.attachments.value"
              @update:model-value="entry.setAttachments"
            />
          </section>
        </aside>
      </div>

      <!-- ══ الشريط السفلي: المطابقة والإجمالي والحفظ ══ -->
      <footer class="entry__footer">
        <div class="entry__paper">
          <label for="paper-total">إجمالي ورقة المورد</label>
          <StbNumberInput
            id="paper-total"
            v-model.number="form.supplierTotal"
            class="form-input"
            min="0"
            :step="moneyStep()"
            placeholder="للمطابقة"
          />
          <span
            v-if="paperText"
            class="entry__match"
            :class="{ 'is-off': entry.paperDifference.value }"
          >
            {{ paperText }}
          </span>
        </div>
        <div class="entry__totals">
          <span>
            الضريبة
            <span class="doc-money">{{
              formatCurrency(entry.totals.value.tax)
            }}</span>
          </span>
          <span class="entry__grand">
            الإجمالي
            <strong class="doc-money">{{
              formatCurrency(entry.totals.value.total)
            }}</strong>
          </span>
        </div>
        <div class="entry__buttons">
          <button
            type="button"
            class="btn btn--secondary"
            :disabled="submitting || !form.lines.length"
            @click="saveDraft"
          >
            حفظ كمسودة
          </button>
          <button
            v-can="'post_purchases'"
            type="button"
            class="btn btn--primary"
            :disabled="submitting || !form.lines.length"
            @click="review"
          >
            <CheckCheck :size="16" /> مراجعة واعتماد
          </button>
        </div>
      </footer>
    </form>

    <!-- ══ المراجعة قبل الاعتماد ══ -->
    <Teleport to="body">
      <Transition name="fade">
        <div
          v-if="showReview"
          class="modal-overlay"
          @click.self="closeReview"
          @keydown.esc="closeReview"
        >
          <div class="modal doc-modal doc-modal--sm">
            <div class="modal__header">
              <h3>اعتماد الفاتورة</h3>
            </div>
            <div class="doc-form">
              <div class="doc-totals doc-totals--box entry-review__box">
                <div>
                  <span>المورد</span>
                  <span>{{ entry.supplier.value?.name }}</span>
                </div>
                <div>
                  <span>تدخل مخزن</span>
                  <span>{{ warehouseName }}</span>
                </div>
                <div>
                  <span>الأصناف</span>
                  <span>{{ formatNumber(form.lines.length) }}</span>
                </div>
                <div class="is-grand">
                  <span>الإجمالي</span>
                  <span class="doc-money">{{
                    formatCurrency(entry.totals.value.total)
                  }}</span>
                </div>
              </div>
              <div v-if="blockers.length" class="entry-review is-blocker">
                <strong>لا يمكن الاعتماد قبل إكمال:</strong>
                <button
                  v-for="item in blockers"
                  :key="item.key"
                  type="button"
                  @click="goToLine(item.line)"
                >
                  {{ item.text }}
                </button>
              </div>
              <div v-if="warnings.length" class="entry-review">
                <strong>راجع قبل الاعتماد:</strong>
                <template v-for="item in warnings" :key="item.key">
                  <button
                    v-if="item.line"
                    type="button"
                    @click="goToLine(item.line)"
                  >
                    {{ item.text }}
                  </button>
                  <span v-else>{{ item.text }}</span>
                </template>
              </div>
              <p class="doc-hint">
                بعد الاعتماد تدخل البضاعة المخزن ولا تُعدَّل الفاتورة.
              </p>
              <div class="modal__footer">
                <button
                  type="button"
                  class="btn btn--ghost"
                  :disabled="submitting"
                  @click="closeReview"
                >
                  رجوع للتعديل
                </button>
                <button
                  ref="confirmButton"
                  type="button"
                  class="btn btn--primary"
                  :class="{ 'btn--loading': submitting }"
                  :disabled="submitting || blockers.length > 0"
                  @click="post"
                >
                  <CheckCheck :size="16" /> اعتماد
                </button>
              </div>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <SupplierQuickAdd
      v-model="showSupplierAdd"
      :name="quickName"
      @saved="onSupplierAdded"
    />
    <ProductQuickAdd
      v-model="showProductAdd"
      :search="quickName"
      @saved="onProductAdded"
    />
    <SupplierItemsModal
      v-model="showItems"
      :supplier-name="entry.supplier.value?.name ?? ''"
      :items="entry.bought.value?.items ?? []"
      @add="(items) => addMany(items, true)"
    />
    <PurchasePasteModal
      v-model="showPaste"
      :warehouse-id="form.warehouseId"
      @add="(items) => addMany(items)"
    />
    <SupplierPaymentModal
      v-model="showPayment"
      :invoice="posted"
      @saved="refreshPosted"
    />
    <ConfirmDialog
      v-model="showCopyConfirm"
      title="نسخ أصناف الفاتورة"
      message="أصناف الفاتورة الحالية تُستبدل بأصناف الفاتورة المنسوخة."
      confirm-text="استبدال"
      :loading="copying"
      @confirm="copy(copyId)"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import {
  ArrowRight,
  Barcode,
  CheckCheck,
  ChevronDown,
  CircleCheck,
  ClipboardPaste,
  CloudCheck,
  Copy,
  Eye,
  History,
  Info,
  Plus,
  Wallet,
} from "lucide-vue-next";
import { useRoute, useRouter } from "vue-router";
import type PosPartyPicker from "@/components/global/PosPartyPicker.vue";
import type StockProductPicker from "@/components/global/StockProductPicker.vue";
import PriceReviewList from "@/components/purchasing/PriceReviewList.vue";
import ProductQuickAdd from "@/components/purchasing/ProductQuickAdd.vue";
import PurchaseAttachments from "@/components/purchasing/PurchaseAttachments.vue";
import PurchaseLines from "@/components/purchasing/PurchaseLines.vue";
import PurchasePasteModal from "@/components/purchasing/PurchasePasteModal.vue";
import SupplierItemsModal from "@/components/purchasing/SupplierItemsModal.vue";
import SupplierQuickAdd from "@/components/purchasing/SupplierQuickAdd.vue";
import { useFormDraft } from "@/composables/useFormDraft";
import {
  isTempId,
  usePurchaseInvoiceForm,
  type PurchaseEntryItem,
} from "@/composables/usePurchaseInvoiceForm";
import { useToast } from "@/composables/useToast";
import { useCatalogStore } from "@/stores/catalog";
import { useCompanyStore } from "@/stores/company";
import { useInventoryStore } from "@/stores/inventory";
import { usePurchasingStore } from "@/stores/purchasing";
import type { Product } from "@/types/catalog";
import type { StockLookupRow } from "@/types/inventory";
import type { PurchaseInvoice, Supplier } from "@/types/purchasing";

definePageMeta({ middleware: "auth" });

const route = useRoute();
const router = useRouter();
const store = usePurchasingStore();
const toast = useToast();
const entry = usePurchaseInvoiceForm();
const { form } = entry;

const loading = ref(true);
const submitting = ref(false);
const showErrors = ref(false);
const showDetails = ref(false);
const posted = ref<PurchaseInvoice | null>(null);
/** اعتُمدت بلا اتصال: لا رقم لها ولا حركة مخزون حتى تُرفع */
const waiting = computed(
  () => !!posted.value?.pendingSync || isTempId(posted.value?.id),
);

const formEl = ref<HTMLFormElement | null>(null);
const supplierPicker = ref<InstanceType<typeof PosPartyPicker> | null>(null);
const referenceInput = ref<HTMLInputElement | null>(null);
const productPicker = ref<InstanceType<typeof StockProductPicker> | null>(null);
const linesEl = ref<InstanceType<typeof PurchaseLines> | null>(null);

const title = computed(() => {
  if (posted.value) return "فاتورة شراء";
  return form.id ? "تعديل مسودة فاتورة شراء" : "فاتورة شراء جديدة";
});

// فاتورة طويلة لا تضيع إن أُغلقت الصفحة أو انقطع النت قبل الحفظ
const editing = ref(true);
const draft = useFormDraft("purchase-invoice", {
  open: editing,
  documentId: () => form.id,
  snapshot: () => form,
  apply: entry.applyDraft,
});

// ─── المورد ───────────────────────────────────────────────────────────────────
const supplierOptions = computed(() =>
  entry.suppliers.value.map((s) => ({
    id: s.id,
    name: s.name,
    phone: s.phone,
    code: s.taxNumber,
    sub: s.balance ? `المستحق ${formatCurrency(s.balance)}` : null,
  })),
);

/** القائمة المحمّلة محدودة: ما ليس فيها يُبحث عنه على السيرفر */
let supplierTimer: ReturnType<typeof setTimeout> | null = null;
const onSupplierSearch = (search: string) => {
  if (supplierTimer) clearTimeout(supplierTimer);
  if (search.length < 2) return;
  supplierTimer = setTimeout(async () => {
    try {
      const page = await store.fetchSuppliers({
        search,
        isActive: "true",
        limit: 20,
      });
      entry.rememberSuppliers(page.data);
    } catch {
      // البحث المحلي يكفي بلا اتصال
    }
  }, 300);
};

const pickSupplier = async (id: string) => {
  form.supplierId = id;
  entry.suggestDueDate();
  await nextTick();
  referenceInput.value?.focus();
};

const suggestTaxFree = computed(
  () =>
    !!entry.supplier.value &&
    !entry.supplier.value.taxNumber &&
    !form.taxFree &&
    !!entry.zeroRate.value &&
    form.lines.some((line) => line.taxRate > 0),
);

const recent = ref<PurchaseInvoice[]>([]);
watch(
  () => form.supplierId,
  async (supplierId) => {
    recent.value = [];
    if (!supplierId || isTempId(supplierId)) return;
    try {
      const page = await store.fetchInvoices({
        supplierId,
        status: "posted",
        limit: 3,
      });
      // بلا اتصال قد يعود رد محفوظ لفلتر آخر
      if (form.supplierId === supplierId) {
        recent.value = page.data
          .filter((i) => i.supplierId === supplierId && i.status === "posted")
          .slice(0, 3);
      }
    } catch {
      // مكمّلة: فشلها لا يعطل الإدخال
    }
  },
);

// ─── الإضافة السريعة ──────────────────────────────────────────────────────────
const quickName = ref("");
const showSupplierAdd = ref(false);
const showProductAdd = ref(false);
const showItems = ref(false);
const showPaste = ref(false);

const openSupplierAdd = (name: string) => {
  quickName.value = name;
  showSupplierAdd.value = true;
};
const openProductAdd = (name: string) => {
  quickName.value = name;
  showProductAdd.value = true;
};

const onSupplierAdded = (supplier: Supplier) => {
  entry.rememberSuppliers([supplier]);
  store.fetchSupplierOptions(true).catch(() => {});
  void pickSupplier(supplier.id);
};

const onProductAdded = async (product: Product) => {
  const line = await entry.addProduct(product);
  void linesEl.value?.focus(line.key);
};

const onPick = async (row: StockLookupRow, typed: string) => {
  try {
    const { line, scanned } = await entry.addPicked(row, typed);
    // الماسح يكمل صنفاً بعد صنف؛ والاختيار بالاسم تُكتب كميته
    if (scanned) productPicker.value?.focus();
    else void linesEl.value?.focus(line.key);
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر إضافة الصنف"));
  }
};

const addMany = async (items: PurchaseEntryItem[], merge = false) => {
  const missed = await entry.addItems(items, merge);
  if (missed) {
    toast.error(`تعذر تحميل ${formatNumber(missed)} من الأصناف — راجع الاتصال`);
  }
  const incomplete = form.lines.find((line) => line.quantity === "");
  if (incomplete) void linesEl.value?.focus(incomplete.key);
  else productPicker.value?.focus();
};

const removeLine = (line: PurchaseFormLine) => {
  form.lines.splice(form.lines.indexOf(line), 1);
};

// ─── نسخ فاتورة سابقة ─────────────────────────────────────────────────────────
const copying = ref(false);
const copyId = ref("");
const showCopyConfirm = ref(false);

const copy = async (id: string) => {
  copying.value = true;
  try {
    await entry.copyFrom(await store.getInvoice(id));
    toast.success("نُسخت الأصناف — راجع الكميات والأسعار");
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر نسخ الفاتورة"));
  } finally {
    copying.value = false;
    showCopyConfirm.value = false;
  }
};

const askCopy = (id: string) => {
  copyId.value = id;
  if (form.lines.length) showCopyConfirm.value = true;
  else void copy(id);
};

// ─── المطابقة والمراجعة ───────────────────────────────────────────────────────
const paperText = computed(() => {
  const difference = entry.paperDifference.value;
  if (difference === null || !form.lines.length) return "";
  if (difference === 0) return "مطابق";
  return `الورقة ${difference > 0 ? "أكثر" : "أقل"} بـ ${formatCurrency(Math.abs(difference))}`;
});

const warehouseName = computed(
  () =>
    entry.activeWarehouses.value.find((w) => w.id === form.warehouseId)?.name,
);

const lineProblems = computed(() =>
  form.lines.flatMap((line) =>
    entry.issuesOf(line).map((issue) => ({
      key: `${line.key}-${issue.text}`,
      line: line as PurchaseFormLine | null,
      level: issue.level,
      text: `${line.name}: ${issue.text}`,
    })),
  ),
);
const blockers = computed(() =>
  lineProblems.value.filter((item) => item.level !== "warn"),
);
const warnings = computed(() => [
  ...(entry.paperDifference.value
    ? [{ key: "paper", line: null, text: paperText.value }]
    : []),
  ...(entry.duplicate.value
    ? [{ key: "reference", line: null, text: "رقم فاتورة المورد مسجّل من قبل" }]
    : []),
  ...lineProblems.value.filter((item) => item.level === "warn"),
]);

const showReview = ref(false);
const confirmButton = ref<HTMLButtonElement | null>(null);
const closeReview = () => {
  if (!submitting.value) showReview.value = false;
};
const goToLine = (line: PurchaseFormLine | null) => {
  if (!line) return;
  showReview.value = false;
  void linesEl.value?.focus(line.key);
};

/** ما يمنع الحفظ نفسه: رأس الفاتورة، والكمية والسعر في كل سطر */
const isComplete = (): boolean => {
  showErrors.value = true;
  if (!form.supplierId) {
    toast.error("اختر المورد");
    supplierPicker.value?.focus();
    return false;
  }
  if (!formEl.value?.reportValidity()) return false;
  const missing = lineProblems.value.find((item) => item.level === "save");
  if (missing) {
    toast.error(missing.text);
    if (missing.line) void linesEl.value?.focus(missing.line.key);
    return false;
  }
  return form.lines.length > 0;
};

// ─── الحفظ والاعتماد ──────────────────────────────────────────────────────────
const saveDraft = async () => {
  if (submitting.value || !isComplete()) return;
  submitting.value = true;
  try {
    const saved = await entry.save();
    draft.saved(saved.updatedAt ?? null);
    toast.success("تم حفظ الفاتورة كمسودة — تأخذ رقمها عند الاعتماد");
    await router.push("/dashboard/purchasing");
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر حفظ الفاتورة"));
  } finally {
    submitting.value = false;
  }
};

const review = async () => {
  if (submitting.value || !isComplete()) return;
  showReview.value = true;
  await nextTick();
  confirmButton.value?.focus();
};

const post = async () => {
  submitting.value = true;
  try {
    const saved = await entry.save();
    draft.saved(saved.updatedAt ?? null);
    // فشل الاعتماد بعد الحفظ: تحديث الصفحة يفتح المسودة نفسها
    await router.replace({ query: { id: saved.id } });
    const result = await store.postInvoice(saved.id);
    showReview.value = false;
    posted.value = { ...saved, ...result };
    if (!waiting.value) await refreshPosted();
    window.scrollTo({ top: 0 });
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر اعتماد الفاتورة"));
  } finally {
    submitting.value = false;
  }
};

/** بأسطرها وموردها (للطباعة) وما بقي منها بعد السداد */
const refreshPosted = async () => {
  if (!posted.value) return;
  try {
    posted.value = await store.getInvoice(posted.value.id);
  } catch {
    // اعتُمدت فعلاً: يبقى رد الاعتماد معروضاً
  }
};
const showPayment = ref(false);

/** Ctrl+Enter قبل أن يصل للحقل: خانة البحث تضيف صنفاً بـ Enter */
const onShortcut = (event: KeyboardEvent) => {
  if (event.key !== "Enter" || !(event.ctrlKey || event.metaKey)) return;
  event.preventDefault();
  event.stopPropagation();
  void review();
};

// ─── الفتح ────────────────────────────────────────────────────────────────────
const focusStart = async () => {
  await nextTick();
  if (form.supplierId) productPicker.value?.focus();
  else supplierPicker.value?.focus();
};

const startNew = async (sameSupplier = false) => {
  const { supplierId, warehouseId } = form;
  await router.replace({ query: {} });
  posted.value = null;
  showErrors.value = false;
  entry.reset(sameSupplier ? supplierId : "", warehouseId);
  // رصيد المورد زاد بالفاتورة السابقة
  store.fetchSupplierOptions(true).catch(() => {});
  draft.start();
  void focusStart();
};

const queryId = (key: string) => {
  const value = route.query[key];
  return typeof value === "string" ? value : "";
};

onMounted(async () => {
  useCompanyStore().fetchBranding();
  await Promise.allSettled([
    store.fetchSupplierOptions(true),
    useInventoryStore().fetchWarehouses(),
    useCatalogStore().fetchSettings(),
  ]);
  try {
    const id = queryId("id");
    if (id) {
      const invoice = await store.getInvoice(id);
      if (invoice.status !== "draft") {
        await router.replace(`/dashboard/purchasing?open=${id}`);
        return;
      }
      await entry.fill(invoice);
      showDetails.value = !!(form.orderDate || form.note);
      loading.value = false;
      draft.start(invoice.updatedAt ?? null);
      return;
    }
    entry.reset(queryId("supplierId"));
    const copyOf = queryId("copy");
    if (copyOf) {
      await entry.copyFrom(await store.getInvoice(copyOf));
      entry.suggestDueDate();
    }
    loading.value = false;
    draft.start();
    void focusStart();
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر تحميل الفاتورة"));
    await router.replace("/dashboard/purchasing");
  }
});

onBeforeUnmount(() => {
  if (supplierTimer) clearTimeout(supplierTimer);
});
</script>

<style lang="scss" scoped>
@use "~/assets/scss/mixins" as *;

.entry {
  &__saved {
    display: flex;
    align-items: center;
    gap: $space-1;
  }

  &__form,
  &__main,
  &__aside {
    display: flex;
    flex-direction: column;
    gap: $space-4;
    min-width: 0;
  }

  &__body {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 260px;
    align-items: start;
    gap: $space-4;

    @media (max-width: 1280px) {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  &__card {
    display: flex;
    flex-direction: column;
    gap: $space-3;
    padding: $space-4;
  }

  &__head {
    grid-template-columns: repeat(3, minmax(0, 1fr));

    @include respond-to("lg") {
      grid-template-columns: 1fr 1fr;
    }
    @include respond-to("sm") {
      grid-template-columns: 1fr;
    }
  }

  // المورد المختار يظهر في الحقل نفسه بلون النص، لا كتلميح
  &__supplier {
    :deep(.party-picker__selected) {
      display: none;
    }

    &.has-value :deep(.form-input::placeholder) {
      color: $stb-text-primary;
      opacity: 1;
    }
  }

  &__link {
    display: inline-flex;
    align-items: center;
    align-self: flex-start;
    gap: $space-1;
    padding: $space-1 0;
    font: inherit;
    font-size: $font-size-xs;
    color: $stb-primary;
    background: none;
    border: 0;
    cursor: pointer;
  }

  &__chevron {
    transition: transform $transition-fast;

    &.is-open {
      transform: rotate(180deg);
    }
  }

  &__error {
    font-size: $font-size-xs;
    color: $stb-danger;

    a {
      font-weight: 600;
      color: inherit;
      text-decoration: underline;
    }
  }

  &__tools,
  &__tool-buttons,
  &__checks {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: $space-2 $space-4;
  }

  &__tools {
    justify-content: space-between;
  }

  &__tool-buttons {
    gap: $space-2;
  }

  &__keys {
    @media (hover: none) {
      display: none;
    }
  }

  &__fact,
  &__recent {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: $space-2;
    font-size: $font-size-sm;
    color: $stb-text-secondary;
  }

  &__footer {
    position: sticky;
    bottom: 0;
    z-index: 20;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: $space-3 $space-6;
    padding: $space-3 $space-4;
    background: $stb-surface-2;
    border: 1px solid $stb-border;
    border-radius: $radius-lg;
    box-shadow: 0 -6px 20px rgb(0 0 0 / 8%);

    @include respond-to("sm") {
      bottom: calc(var(--tabbar-height) + var(--safe-bottom));
      gap: $space-2;
      padding: $space-2 $space-3;
    }
  }

  &__paper {
    display: flex;
    align-items: center;
    gap: $space-2;
    font-size: $font-size-sm;
    color: $stb-text-secondary;

    .form-input {
      width: 120px;
    }
  }

  &__match {
    font-size: $font-size-xs;
    font-weight: 600;
    color: $stb-success;

    &.is-off {
      color: $stb-warning;
    }
  }

  &__totals {
    display: flex;
    align-items: baseline;
    gap: $space-4;
    margin-inline-start: auto;
    font-size: $font-size-sm;
    color: $stb-text-secondary;
  }

  &__grand strong {
    font-size: $font-size-lg;
    font-weight: 600;
    color: $stb-text-primary;
  }

  &__buttons {
    display: flex;
    gap: $space-2;
  }

  @include respond-to("sm") {
    &__paper,
    &__totals,
    &__buttons {
      width: 100%;
    }
    &__totals {
      justify-content: space-between;
    }
    &__buttons .btn {
      flex: 1;
    }
  }
}

.entry-done {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: $space-4;
  padding: $space-8 $space-4;
  text-align: center;

  &__icon {
    color: $stb-success;
  }

  h2 {
    font-size: $font-size-lg;
    font-weight: 600;
  }

  p {
    font-size: $font-size-sm;
    color: $stb-text-secondary;
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: $space-2;
  }

  .price-review {
    width: min(100%, 760px);
  }
}

.entry-review {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: $space-1;
  max-height: 32vh;
  padding: $space-3;
  overflow-y: auto;
  font-size: $font-size-sm;
  background: $stb-warning-soft;
  border-radius: $radius-md;

  &.is-blocker {
    background: $stb-danger-soft;
  }

  &__box {
    width: 100%;
  }

  button {
    padding: 0;
    font: inherit;
    color: inherit;
    text-align: start;
    text-decoration: underline;
    text-underline-offset: 3px;
    background: none;
    border: 0;
    cursor: pointer;
  }
}
</style>

<style lang="scss">
// الشريط السفلي يثبت على الشاشة: حاويات التمرير فوقه (التي لا تتمرر فعلاً)
// تكسر ‎sticky، فتُلغى لهذه الصفحة وحدها. ‎html‎ يبقى يمنع التمرير الأفقي.
html:has(.entry__footer) body,
.app-content:has(.entry__footer) {
  overflow: visible;
}

// الرسائل فوق الشريط لا فوق أزراره: كانت تأكل ضغطة الحفظ
body:has(.entry__footer) .toast-container {
  bottom: 96px;

  @media (max-width: 640px) {
    bottom: calc(var(--tabbar-height) + var(--safe-bottom) + 180px);
  }
}
</style>
