<!--
  pages/dashboard/purchasing/invoice.vue — إدخال فاتورة شراء (جديدة أو مسودة)
  ?id= مسودة للتعديل، ?copy= أصناف فاتورة سابقة، ?supplierId= مورد محدد
-->
<template>
  <EntryPage
    ref="page"
    :title="title"
    back-to="/dashboard/purchasing"
    back-label="فواتير الشراء"
    :draft="draft"
    :loading="loading"
    :done="!!posted"
    @submit="flow.review"
  >
    <!-- ══ تم الاعتماد ══ -->
    <template v-if="posted" #done>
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
    </template>

    <template #notice>
      <div v-if="form.purchaseOrderId" class="doc-note">
        <Info :size="16" />
        <span>
          استلام على أمر الشراء
          <code class="doc-code">{{ form.purchaseOrderNumber }}</code>
          — راجع الأسعار والكميات كما وصلت ثم اعتمد. السطر الذي تضيفه بنفسك
          يُسجَّل خارج الأمر.
        </span>
      </div>
    </template>

    <section class="card entry__card">
      <div class="doc-grid entry__head">
        <div class="form-group">
          <label>المورد *</label>
          <PartyField
            ref="supplierField"
            v-model="form.supplierId"
            kind="supplier"
            quick-add
            :disabled="!!form.purchaseOrderId"
            @pick="onSupplierPicked"
          />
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
        class="entry-link"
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

    <PurchaseItemsCard
      ref="items"
      :entry="entry"
      :show-errors="flow.showErrors.value"
    />

    <template #aside>
      <PartyCard
        v-if="entry.supplier.value"
        :name="entry.supplier.value.name"
        :phone="entry.supplier.value.phone"
        balance-label="المستحق له الآن"
        :balance="entry.supplier.value.balance"
        recent-title="آخر فواتيره"
        :recent="recent"
        :has-lines="form.lines.length > 0"
        :copy="form.purchaseOrderId ? undefined : copyInvoice"
      />
      <section class="card entry__card">
        <h4 class="doc-section__title">مرفقات الفاتورة</h4>
        <PurchaseAttachments
          editable
          :model-value="entry.attachments.value"
          @update:model-value="entry.setAttachments"
        />
      </section>
    </template>

    <!-- ══ الشريط السفلي: المطابقة والإجمالي والحفظ ══ -->
    <template #footer>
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
      <EntryTotals :totals="entry.totals.value" />
      <div class="entry__buttons">
        <button
          type="button"
          class="btn btn--secondary"
          :disabled="flow.submitting.value || !form.lines.length"
          @click="saveDraft"
        >
          حفظ كمسودة
        </button>
        <button
          v-can="'post_purchases'"
          type="button"
          class="btn btn--primary"
          :disabled="flow.submitting.value || !form.lines.length"
          @click="flow.review"
        >
          <CheckCheck :size="16" /> مراجعة واعتماد
        </button>
      </div>
    </template>

    <template #modals>
      <EntryReview
        v-model="flow.showReview.value"
        title="اعتماد الفاتورة"
        :rows="reviewRows"
        :blockers="flow.blockers.value"
        :warnings="warnings"
        hint="بعد الاعتماد تدخل البضاعة المخزن ولا تُعدَّل الفاتورة."
        confirm-text="اعتماد"
        :loading="flow.submitting.value"
        @go="(line) => items?.focusLine(line)"
        @confirm="post"
      />
      <SupplierPaymentModal
        v-model="showPayment"
        :invoice="posted"
        @saved="refreshPosted"
      />
    </template>
  </EntryPage>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from "vue";
import {
  Barcode,
  CheckCheck,
  ChevronDown,
  Eye,
  Info,
  Plus,
  Wallet,
} from "lucide-vue-next";
import { useRoute, useRouter } from "vue-router";
import type PartyField from "@/components/global/PartyField.vue";
import EntryPage from "@/components/entry/EntryPage.vue";
import EntryReview from "@/components/entry/EntryReview.vue";
import EntryTotals from "@/components/entry/EntryTotals.vue";
import PartyCard from "@/components/entry/PartyCard.vue";
import PriceReviewList from "@/components/purchasing/PriceReviewList.vue";
import PurchaseAttachments from "@/components/purchasing/PurchaseAttachments.vue";
import PurchaseItemsCard from "@/components/purchasing/PurchaseItemsCard.vue";
import { useEntryFlow } from "@/composables/useEntryFlow";
import { useFormDraft } from "@/composables/useFormDraft";
import { usePurchaseInvoiceForm } from "@/composables/usePurchaseInvoiceForm";
import { RECENT_DOCS_LIMIT, useRecentDocs } from "@/composables/useRecentDocs";
import { useToast } from "@/composables/useToast";
import { useCatalogStore } from "@/stores/catalog";
import { useCompanyStore } from "@/stores/company";
import { useInventoryStore } from "@/stores/inventory";
import { usePurchasingStore } from "@/stores/purchasing";
import type { PurchaseInvoice } from "@/types/purchasing";

definePageMeta({ middleware: "auth" });

const route = useRoute();
const router = useRouter();
const store = usePurchasingStore();
const toast = useToast();
const entry = usePurchaseInvoiceForm();
const { form } = entry;

const loading = ref(true);
const showDetails = ref(false);
const posted = ref<PurchaseInvoice | null>(null);
/** اعتُمدت بلا اتصال: لا رقم لها ولا حركة مخزون حتى تُرفع */
const waiting = computed(
  () => !!posted.value?.pendingSync || isTempId(posted.value?.id),
);

const page = ref<InstanceType<typeof EntryPage> | null>(null);
const supplierField = ref<InstanceType<typeof PartyField> | null>(null);
const referenceInput = ref<HTMLInputElement | null>(null);
const items = ref<InstanceType<typeof PurchaseItemsCard> | null>(null);

const title = computed(() => {
  if (posted.value) return "فاتورة شراء";
  return form.id ? "تعديل مسودة فاتورة شراء" : "فاتورة شراء جديدة";
});

// فاتورة طويلة لا تضيع إن أُغلقت الصفحة أو انقطع النت قبل الحفظ
const draft = useFormDraft("purchase-invoice", {
  open: ref(true),
  documentId: () => form.id,
  snapshot: () => form,
  apply: entry.applyDraft,
});

const flow = useEntryFlow({
  problems: () => entry.problems.value,
  lineCount: () => form.lines.length,
  header: () => {
    if (form.supplierId) return page.value?.reportValidity() ?? false;
    toast.error("اختر المورد");
    supplierField.value?.focus();
    return false;
  },
  focusLine: (key) => items.value?.focusLine(key),
});

// ─── المورد وفواتيره السابقة ──────────────────────────────────────────────────
const onSupplierPicked = () => {
  entry.suggestDueDate();
  referenceInput.value?.focus();
};

const recent = useRecentDocs(
  () => form.supplierId,
  async (supplierId) =>
    (
      await store.fetchInvoices({
        supplierId,
        status: "posted",
        limit: RECENT_DOCS_LIMIT,
      })
    ).data
      // بلا اتصال قد يعود رد محفوظ لفلتر آخر
      .filter((i) => i.supplierId === supplierId && i.status === "posted")
      .map(({ id, invoiceDate, total }) => ({ id, date: invoiceDate, total })),
);
const copyInvoice = async (id: string) =>
  entry.copyFrom(await store.getInvoice(id));

// ─── المطابقة والمراجعة ───────────────────────────────────────────────────────
const paperText = computed(() => {
  const difference = entry.paperDifference.value;
  if (difference === null || !form.lines.length) return "";
  if (difference === 0) return "مطابق";
  return `الورقة ${difference > 0 ? "أكثر" : "أقل"} بـ ${formatCurrency(Math.abs(difference))}`;
});

const reviewRows = computed<EntryRow[]>(() => [
  { label: "المورد", value: entry.supplier.value?.name },
  {
    label: "تدخل مخزن",
    value: entry.activeWarehouses.value.find((w) => w.id === form.warehouseId)
      ?.name,
  },
  { label: "الأصناف", value: formatNumber(form.lines.length) },
  {
    label: "الإجمالي",
    value: formatCurrency(entry.totals.value.total),
    grand: true,
  },
]);
const warnings = computed<EntryNote[]>(() => [
  ...(entry.paperDifference.value
    ? [{ key: "paper", text: paperText.value }]
    : []),
  ...(entry.duplicate.value
    ? [{ key: "reference", text: "رقم فاتورة المورد مسجّل من قبل" }]
    : []),
  ...flow.warnings.value,
]);

// ─── الحفظ والاعتماد ──────────────────────────────────────────────────────────
const saveDraft = () => {
  if (!flow.isComplete()) return;
  return flow.run(async () => {
    const saved = await entry.save();
    draft.saved(saved.updatedAt ?? null);
    toast.success("تم حفظ الفاتورة كمسودة — تأخذ رقمها عند الاعتماد");
    await router.push("/dashboard/purchasing");
  }, "تعذر حفظ الفاتورة");
};

const post = () =>
  flow.run(async () => {
    const saved = await entry.save();
    draft.saved(saved.updatedAt ?? null);
    // فشل الاعتماد بعد الحفظ: تحديث الصفحة يفتح المسودة نفسها
    await router.replace({ query: { id: saved.id } });
    const result = await store.postInvoice(saved.id);
    flow.showReview.value = false;
    posted.value = { ...saved, ...result };
    if (!waiting.value) await refreshPosted();
    window.scrollTo({ top: 0 });
  }, "تعذر اعتماد الفاتورة");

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

// ─── الفتح ────────────────────────────────────────────────────────────────────
const focusStart = async () => {
  await nextTick();
  if (form.supplierId) items.value?.focusSearch();
  else supplierField.value?.focus();
};

const startNew = async (sameSupplier = false) => {
  const { supplierId, warehouseId } = form;
  await router.replace({ query: {} });
  posted.value = null;
  flow.clear();
  entry.reset(sameSupplier ? supplierId : "", warehouseId);
  // رصيد المورد زاد بالفاتورة السابقة
  store.fetchSupplierOptions(true).catch(() => {});
  draft.start();
  void focusStart();
};

onMounted(async () => {
  useCompanyStore().fetchBranding();
  await Promise.allSettled([
    store.fetchSupplierOptions(true),
    useInventoryStore().fetchWarehouses(),
    useCatalogStore().fetchSettings(),
  ]);
  try {
    const id = queryText(route.query.id);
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
    entry.reset(queryText(route.query.supplierId));
    const copyOf = queryText(route.query.copy);
    if (copyOf) {
      await copyInvoice(copyOf);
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
</script>
