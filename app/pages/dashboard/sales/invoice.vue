<!--
  pages/dashboard/sales/invoice.vue — إدخال فاتورة بيع (جديدة أو مسودة)
  ?id= مسودة للتعديل، ?copy= أصناف فاتورة سابقة، ?customerId= عميل محدد
-->
<template>
  <EntryPage
    ref="page"
    :title="title"
    back-to="/dashboard/sales"
    back-label="فواتير البيع"
    :draft="draft"
    :loading="loading"
    :done="!!issued"
    hint="تُحفظ على هذا الجهاز أثناء الكتابة حتى تصدرها"
    @submit="saveAndIssue"
  >
    <!-- ══ صدرت ══ -->
    <template v-if="issued" #done>
      <h2>
        {{
          waiting
            ? "سُجّلت الفاتورة وتنتظر الاتصال"
            : `صدرت الفاتورة ${issued.number}`
        }}
      </h2>
      <p>
        {{
          waiting
            ? "تأخذ رقمها وتخرج بضاعتها من المخزن عند رجوع الاتصال"
            : `${customerLabel(issued.customer)} — ${formatCurrency(issued.total)}`
        }}
        <template v-if="!waiting && issued.remaining > 0">
          ، يبقى عليه {{ formatCurrency(issued.remaining) }}
        </template>
      </p>
      <div v-if="!waiting" class="entry-done__actions">
        <PrintMenu
          kind="sales-invoice"
          :handler="handlerFor(issued)"
          :filename="`فاتورة_${issued.number}`"
        />
        <button
          v-if="issued.remaining > 0"
          v-can="'manage_customer_payments'"
          type="button"
          class="btn btn--success"
          @click="showPayment = true"
        >
          <CircleDollarSign :size="16" /> قبض
        </button>
        <NuxtLink
          :to="`/dashboard/sales?open=${issued.id}`"
          class="btn btn--ghost"
        >
          <Eye :size="16" /> عرض الفاتورة
        </NuxtLink>
      </div>
      <div class="entry-done__actions">
        <button type="button" class="btn btn--primary" @click="startNew()">
          <Plus :size="16" /> فاتورة جديدة
        </button>
        <button
          v-if="form.customerId"
          type="button"
          class="btn btn--secondary"
          @click="startNew(true)"
        >
          فاتورة لنفس العميل
        </button>
      </div>
    </template>

    <template #notice>
      <div v-if="form.salesOrderId" class="doc-note">
        <Info :size="16" />
        <span>
          تسليم على أمر البيع
          <code class="doc-code">{{ form.salesOrderNumber }}</code>
          — العميل والمخزن من الأمر. إصدار الفاتورة يُسجّل الكميات مسلَّمة ويفك
          حجزها، والسطر الذي تضيفه بنفسك يُسجَّل خارج الأمر.
        </span>
      </div>
    </template>

    <section class="card entry__card">
      <div class="doc-grid entry__head">
        <div class="form-group">
          <label>العميل</label>
          <PartyField
            ref="customerField"
            v-model="form.customerId"
            kind="customer"
            allow-empty
            empty-label="عميل نقدي (بدون حساب)"
            quick-add
            :disabled="!!form.salesOrderId"
            @pick="onCustomerPicked"
          />
          <small v-if="!form.customerId" class="doc-hint">
            البيع الآجل والفاتورة الضريبية باسم العميل يحتاجان عميلاً
          </small>
        </div>
        <div class="form-group">
          <label>يخرج من مخزن *</label>
          <select
            v-model="form.warehouseId"
            class="form-select"
            required
            :disabled="form.lines.length > 0 || !!form.salesOrderId"
          >
            <option value="" disabled>اختر المخزن...</option>
            <option
              v-for="w in doc.activeWarehouses.value"
              :key="w.id"
              :value="w.id"
            >
              {{ w.name }}
            </option>
          </select>
          <small
            v-if="form.lines.length && !form.salesOrderId"
            class="doc-hint"
          >
            احذف الأصناف لتغيير المخزن
          </small>
        </div>
        <div class="form-group">
          <label>تاريخ الفاتورة *</label>
          <StbDateInput
            v-model="form.invoiceDate"
            class="form-input"
            required
            @update:model-value="suggestDueDate"
          />
        </div>
        <div v-if="form.customerId" class="form-group">
          <label>تاريخ الاستحقاق</label>
          <StbDateInput
            v-model="form.dueDate"
            class="form-input"
            :min="form.invoiceDate"
          />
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

    <SalesLinesEditor
      ref="items"
      v-model:lines="form.lines"
      v-model:prices-include-tax="form.pricesIncludeTax"
      v-model:price-list-id="form.priceListId"
      :customer-id="form.customerId"
      :customer-name="doc.customer.value?.name"
      :date="form.invoiceDate"
      :warehouse-id="form.warehouseId"
      :vat-registered="doc.vatRegistered.value"
      :show-errors="flow.showErrors.value"
      serials
    />

    <template v-if="doc.customer.value" #aside>
      <PartyCard
        :name="doc.customer.value.name"
        :phone="doc.customer.value.phone"
        balance-label="عليه الآن"
        :balance="doc.customer.value.balance"
        recent-title="آخر فواتيره"
        :recent="recent"
        :has-lines="form.lines.length > 0"
        :copy="form.salesOrderId ? undefined : copyInvoice"
      >
        <div v-if="doc.customer.value.creditLimit != null" class="entry__fact">
          <span>حد الائتمان</span>
          <span class="doc-money">
            {{ formatCurrency(doc.customer.value.creditLimit) }}
          </span>
        </div>
      </PartyCard>
    </template>

    <template #footer>
      <EntryTotals :totals="doc.totals.value" />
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
          v-can="'issue_sales'"
          v-quota="'max_invoices'"
          type="button"
          class="btn btn--primary"
          :class="{ 'btn--loading': flow.submitting.value }"
          :disabled="flow.submitting.value || !form.lines.length"
          @click="saveAndIssue"
        >
          <CheckCheck :size="16" /> إصدار الفاتورة
        </button>
      </div>
    </template>

    <template #modals>
      <IssueInvoiceModal
        v-model="issuing"
        :warnings="warnings"
        back-text="رجوع للتعديل"
        @go="(line) => items?.focusLine(line)"
        @issued="onIssued"
      />
      <CustomerPaymentModal
        v-model="showPayment"
        :invoice="issued"
        @saved="refreshIssued"
      />
      <SalesInvoicePrint
        ref="printer"
        :invoice="printTarget"
        :settings="store.settings"
      />
    </template>
  </EntryPage>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref } from "vue";
import {
  CheckCheck,
  CircleDollarSign,
  Eye,
  Info,
  Plus,
} from "lucide-vue-next";
import { useRoute, useRouter } from "vue-router";
import type PartyField from "@/components/global/PartyField.vue";
import type SalesLinesEditor from "@/components/global/SalesLinesEditor.vue";
import EntryPage from "@/components/entry/EntryPage.vue";
import EntryTotals from "@/components/entry/EntryTotals.vue";
import PartyCard from "@/components/entry/PartyCard.vue";
import IssueInvoiceModal from "@/components/sales/IssueInvoiceModal.vue";
import { useAccess } from "@/composables/useAccess";
import { useEntryFlow } from "@/composables/useEntryFlow";
import { useFormDraft } from "@/composables/useFormDraft";
import { useInvoicePrinter } from "@/composables/useInvoicePrinter";
import { RECENT_DOCS_LIMIT, useRecentDocs } from "@/composables/useRecentDocs";
import { useSalesDocument } from "@/composables/useSalesDocument";
import { useToast } from "@/composables/useToast";
import { useInventoryStore } from "@/stores/inventory";
import { useSalesStore } from "@/stores/sales";
import type { SalesInvoice, SalesInvoicePayload } from "@/types/sales";
import type { SalesEditorLine } from "@/utils/sales-lines";

definePageMeta({ middleware: "auth" });

const route = useRoute();
const router = useRouter();
const store = useSalesStore();
const inventory = useInventoryStore();
const access = useAccess();
const toast = useToast();

const blankForm = () => ({
  id: null as string | null,
  customerId: "",
  warehouseId: "",
  invoiceDate: "",
  dueDate: "",
  note: "",
  pricesIncludeTax: true,
  /** قائمة الأسعار ("" = سعر الصنف) */
  priceListId: "",
  /** مسودة تسليم على أمر بيع: العميل والمخزن ثابتان والأسطر المربوطة تُعاد بربطها */
  salesOrderId: null as string | null,
  salesOrderNumber: "",
  lines: [] as SalesEditorLine[],
});
const form = reactive(blankForm());
const doc = useSalesDocument(form);

const loading = ref(true);
const issued = ref<SalesInvoice | null>(null);
/** صدرت بلا اتصال: لا رقم لها ولا حركة مخزون حتى تُرفع */
const waiting = computed(
  () => !!issued.value?.pendingSync || isTempId(issued.value?.id),
);

const page = ref<InstanceType<typeof EntryPage> | null>(null);
const customerField = ref<InstanceType<typeof PartyField> | null>(null);
const items = ref<InstanceType<typeof SalesLinesEditor> | null>(null);

const title = computed(() => {
  if (issued.value) return "فاتورة بيع";
  return form.id ? "تعديل مسودة فاتورة بيع" : "فاتورة بيع جديدة";
});

// فاتورة طويلة لا تضيع إن أُغلقت الصفحة أو انقطع النت قبل الحفظ
const draft = useFormDraft("sales-invoice", {
  open: ref(true),
  documentId: () => form.id,
  snapshot: () => form,
  apply: (data) =>
    Object.assign(form, blankForm(), data, {
      lines: doc.draftLines(data.lines),
    }),
});

const flow = useEntryFlow({
  problems: () => items.value?.problems ?? [],
  lineCount: () => form.lines.length,
  header: () => page.value?.reportValidity() ?? false,
  focusLine: (key) => items.value?.focusLine(key),
});

// ─── العميل ───────────────────────────────────────────────────────────────────
/** تاريخ الاستحقاق = تاريخ الفاتورة + مهلة سداد العميل (النقدي: نفس اليوم) */
const suggestDueDate = () => {
  if (form.invoiceDate) {
    form.dueDate = addDays(
      form.invoiceDate,
      doc.customer.value?.paymentTermsDays ?? 0,
    );
  }
};

const onCustomerPicked = () => {
  suggestDueDate();
  void items.value?.applyCustomer();
  items.value?.focusSearch();
};

const recent = useRecentDocs(
  () => form.customerId,
  async (customerId) =>
    (
      await store.fetchInvoices({
        customerId,
        status: "issued",
        limit: RECENT_DOCS_LIMIT,
      })
    ).data
      // بلا اتصال قد يعود رد محفوظ لفلتر آخر
      .filter((i) => i.customerId === customerId && i.status === "issued")
      .map(({ id, invoiceDate, total }) => ({ id, date: invoiceDate, total })),
);
const copyInvoice = async (id: string) =>
  items.value?.copyLines((await store.getInvoice(id)).lines ?? []);

// ─── الحفظ والإصدار ───────────────────────────────────────────────────────────
const payload = (): SalesInvoicePayload => ({
  customerId: form.customerId || null,
  warehouseId: form.warehouseId,
  invoiceDate: form.invoiceDate,
  // null يمسح القيمة السابقة عند تعديل المسودة
  dueDate: form.dueDate || null,
  pricesIncludeTax: form.pricesIncludeTax,
  priceListId: form.priceListId || null,
  note: form.note || null,
  lines: form.lines.map(salesInvoiceLinePayload),
});

const save = async () => {
  // بلا اتصال: تظهر في القوائم بإجماليها وأسمائها حتى يحسبها السيرفر
  const preview = {
    ...salesInvoicePreview(form.lines, form.pricesIncludeTax),
    customer: doc.customer.value,
    warehouse: doc.activeWarehouses.value.find(
      (w) => w.id === form.warehouseId,
    ),
  };
  const saved = form.id
    ? await store.updateInvoice(form.id, payload(), preview)
    : await store.createInvoice(payload(), preview);
  form.id = saved.id;
  draft.saved(saved.updatedAt ?? null);
  return saved;
};

const saveDraft = () => {
  if (!flow.isComplete()) return;
  return flow.run(async () => {
    await save();
    toast.success("تم حفظ الفاتورة كمسودة");
    await router.push("/dashboard/sales");
  }, "تعذر حفظ الفاتورة");
};

/**
 * أرقام ليست في هذا المخزن (غير مسجّلة، مباعة، أو في مخزن آخر). تنبيه فقط —
 * البيع لا يُرفض بها، والسيرفر يسجّل المخالفة.
 */
const serialNotes = ref<EntryNote[]>([]);
const checkSerials = async () => {
  const checked = await Promise.allSettled(
    form.lines
      .filter((line) => line.tracksSerials && line.serials?.length)
      .map(async (line): Promise<EntryNote[]> => {
        const checks = await inventory.checkSerials({
          productId: line.productId,
          warehouseId: form.warehouseId || undefined,
          serials: line.serials!,
        });
        const missing = checks.filter((c) => !c.available).map((c) => c.serial);
        return missing.length
          ? [
              {
                key: `serials-${line.key}`,
                line: line.key,
                text: `${line.name}: أرقام غير موجودة في هذا المخزن ${missing.join("، ")}`,
              },
            ]
          : [];
      }),
  );
  // التنبيه اختياري: انقطاع الشبكة لا يوقف الإصدار
  serialNotes.value = checked.flatMap((result) =>
    result.status === "fulfilled" ? result.value : [],
  );
};
const warnings = computed(() => [
  ...flow.warnings.value,
  ...serialNotes.value,
]);

const issuing = ref<SalesInvoice | null>(null);

/** تُحفظ مسودة أولاً، ثم نافذة الإصدار بإجماليها كما حسبه السيرفر */
const saveAndIssue = () => {
  if (issued.value || issuing.value) return;
  if (!access.can(PERMS.SALES_ISSUE)) return saveDraft();
  if (!flow.isComplete()) return;
  return flow.run(async () => {
    const [saved] = await Promise.all([save(), checkSerials()]);
    // فشل الإصدار بعد الحفظ: تحديث الصفحة يفتح المسودة نفسها
    await router.replace({ query: { id: saved.id } });
    issuing.value = {
      ...saved,
      customer: saved.customer ?? doc.customer.value,
    };
  }, "تعذر حفظ الفاتورة");
};

const onIssued = async (invoice: SalesInvoice) => {
  issued.value = invoice;
  window.scrollTo({ top: 0 });
  if (!waiting.value) await refreshIssued();
};
/** بأسطرها ورمزها (للطباعة) وما بقي منها بعد القبض */
const refreshIssued = async () => {
  if (!issued.value) return;
  try {
    issued.value = await store.getInvoice(issued.value.id);
  } catch {
    // صدرت فعلاً: يبقى رد الإصدار معروضاً
  }
};
const showPayment = ref(false);
const { printer, printTarget, handlerFor } = useInvoicePrinter();

// ─── الفتح ────────────────────────────────────────────────────────────────────
/** فاتورة جديدة جاهزة للكتابة */
const open = async (customerId = "", warehouseId = "") => {
  Object.assign(form, blankForm(), {
    customerId,
    warehouseId: warehouseId || doc.defaultWarehouse(),
    invoiceDate: companyToday(),
    pricesIncludeTax: doc.defaultIncludesTax(),
  });
  suggestDueDate();
  loading.value = false;
  draft.start();
  await nextTick();
  // عميل محدد مسبقاً: قائمته تُطبَّق من البداية
  if (customerId) {
    await items.value?.applyCustomer();
    items.value?.focusSearch();
  } else {
    customerField.value?.focus();
  }
};

const startNew = async (sameCustomer = false) => {
  const { customerId, warehouseId } = form;
  await router.replace({ query: {} });
  issued.value = null;
  serialNotes.value = [];
  flow.clear();
  // رصيد العميل تغيّر بالفاتورة السابقة
  store.fetchCustomerOptions(true).catch(() => {});
  await open(sameCustomer ? customerId : "", warehouseId);
};

const fill = async (invoice: SalesInvoice) => {
  if (invoice.customer) store.rememberCustomers([invoice.customer]);
  const lines = await doc.loadLines(invoice);
  Object.assign(form, blankForm(), {
    id: invoice.id,
    customerId: invoice.customerId ?? "",
    warehouseId: invoice.warehouseId,
    invoiceDate: invoice.invoiceDate,
    dueDate: invoice.dueDate ?? "",
    note: invoice.note ?? "",
    pricesIncludeTax: invoice.pricesIncludeTax,
    priceListId: invoice.priceListId ?? "",
    salesOrderId: invoice.salesOrderId ?? null,
    salesOrderNumber: invoice.salesOrderNumber ?? "",
    lines,
  });
};

onMounted(async () => {
  await doc.prepare();
  try {
    const id = queryText(route.query.id);
    if (id) {
      const invoice = await store.getInvoice(id);
      // مسودة أوردر التوصيل تُدار من شاشة التوصيل
      if (invoice.status !== "draft" || invoice.isDelivery) {
        await router.replace(`/dashboard/sales?open=${id}`);
        return;
      }
      await fill(invoice);
      loading.value = false;
      draft.start(invoice.updatedAt ?? null);
      return;
    }
    const copyOf = queryText(route.query.copy);
    if (!copyOf) return await open(queryText(route.query.customerId));
    const source = await store.getInvoice(copyOf);
    if (source.customer) store.rememberCustomers([source.customer]);
    await open(source.customerId ?? "", source.warehouseId);
    await items.value?.copyLines(source.lines ?? []);
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر تحميل الفاتورة"));
    await router.replace("/dashboard/sales");
  }
});
</script>
