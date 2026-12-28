<!--
  pages/dashboard/sales/quote.vue — إدخال عرض سعر جديد من المكتب
  (يصدر مباشرة بلا مسودة على السيرفر). ?customerId= عميل محدد
-->
<template>
  <EntryPage
    ref="page"
    :title="issued ? 'عرض سعر' : 'عرض سعر جديد'"
    back-to="/dashboard/sales/quotes"
    back-label="عروض الأسعار"
    :draft="draft"
    :loading="loading"
    :done="!!issued"
    hint="يُحفظ على هذا الجهاز أثناء الكتابة حتى تصدره"
    @submit="review"
  >
    <!-- ══ صدر ══ -->
    <template v-if="issued" #done>
      <h2>صدر عرض السعر {{ issued.number }}</h2>
      <p>
        {{ issued.customerName }} — {{ formatCurrency(issued.total) }}، صالح حتى
        {{ formatDate(issued.validUntil) }}
      </p>
      <div class="entry-done__actions">
        <button type="button" class="btn btn--primary" @click="print('a4')">
          <Printer :size="16" /> طباعة A4
        </button>
        <button type="button" class="btn btn--ghost" @click="print('thermal')">
          80مم
        </button>
        <NuxtLink
          :to="`/dashboard/sales/quotes?convert=${issued.id}`"
          class="btn btn--success"
        >
          <ArrowLeftRight :size="16" /> تحويل لبيع
        </NuxtLink>
        <NuxtLink
          :to="`/dashboard/sales/quotes?open=${issued.id}`"
          class="btn btn--ghost"
        >
          <Eye :size="16" /> عرض
        </NuxtLink>
      </div>
      <div class="entry-done__actions">
        <button type="button" class="btn btn--secondary" @click="startNew">
          <Plus :size="16" /> عرض جديد
        </button>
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
            empty-label="عميل غير مسجّل (اكتب اسمه)"
            quick-add
            @pick="onCustomerPicked"
          />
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
              v-for="w in doc.activeWarehouses.value"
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
          <small class="doc-hint">
            فارغ = حسب مدة صلاحية العروض في الإعدادات
          </small>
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
    </section>

    <SalesLinesEditor
      ref="items"
      v-model:lines="form.lines"
      v-model:prices-include-tax="form.pricesIncludeTax"
      v-model:price-list-id="form.priceListId"
      :customer-id="form.customerId"
      :customer-name="doc.customer.value?.name"
      :warehouse-id="form.warehouseId"
      :vat-registered="doc.vatRegistered.value"
      :show-errors="flow.showErrors.value"
    />

    <template #footer>
      <EntryTotals :totals="doc.totals.value" />
      <div class="entry__buttons">
        <button
          type="button"
          class="btn btn--primary"
          :disabled="flow.submitting.value || !form.lines.length"
          @click="review"
        >
          <CheckCheck :size="16" /> مراجعة وإصدار
        </button>
      </div>
    </template>

    <template #modals>
      <EntryReview
        v-model="flow.showReview.value"
        title="إصدار عرض السعر"
        :rows="reviewRows"
        :blockers="flow.blockers.value"
        :warnings="flow.warnings.value"
        hint="يأخذ العرض رقمه ولا يُعدَّل بعدها. لا يمس المخزون ولا حساب العميل."
        confirm-text="إصدار العرض"
        :loading="flow.submitting.value"
        @go="(line) => items?.focusLine(line)"
        @confirm="issue"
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
  ArrowLeftRight,
  CheckCheck,
  Eye,
  Plus,
  Printer,
} from "lucide-vue-next";
import { useRoute, useRouter } from "vue-router";
import type PartyField from "@/components/global/PartyField.vue";
import type SalesLinesEditor from "@/components/global/SalesLinesEditor.vue";
import EntryPage from "@/components/entry/EntryPage.vue";
import EntryReview from "@/components/entry/EntryReview.vue";
import EntryTotals from "@/components/entry/EntryTotals.vue";
import { useEntryFlow } from "@/composables/useEntryFlow";
import { useFormDraft } from "@/composables/useFormDraft";
import { useSalesDocument } from "@/composables/useSalesDocument";
import { useToast } from "@/composables/useToast";
import { useSalesStore } from "@/stores/sales";
import type { PrintableInvoice, SalesQuote } from "@/types/sales";
import type { SalesEditorLine } from "@/utils/sales-lines";

definePageMeta({ middleware: "auth" });

const route = useRoute();
const router = useRouter();
const store = useSalesStore();
const toast = useToast();

const blankForm = () => ({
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
const form = reactive(blankForm());
const doc = useSalesDocument(form);

const loading = ref(true);
const issued = ref<SalesQuote | null>(null);

const page = ref<InstanceType<typeof EntryPage> | null>(null);
const customerField = ref<InstanceType<typeof PartyField> | null>(null);
const items = ref<InstanceType<typeof SalesLinesEditor> | null>(null);

const draft = useFormDraft("sales-quote", {
  open: ref(true),
  documentId: () => null,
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
const review = () => {
  if (!issued.value) flow.review();
};

const onCustomerPicked = () => {
  void items.value?.applyCustomer();
  if (form.customerId) items.value?.focusSearch();
};

const reviewRows = computed<EntryRow[]>(() => [
  {
    label: "العميل",
    value: doc.customer.value?.name ?? form.customerName,
  },
  ...(form.validUntil
    ? [{ label: "صالح حتى", value: formatDate(form.validUntil) }]
    : []),
  { label: "الأصناف", value: formatNumber(form.lines.length) },
  {
    label: "الإجمالي",
    value: formatCurrency(doc.totals.value.total),
    grand: true,
  },
]);

const issue = () =>
  flow.run(async () => {
    issued.value = await store.createQuote({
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
    flow.showReview.value = false;
    window.scrollTo({ top: 0 });
  }, "تعذر إصدار العرض");

// ─── الطباعة ──────────────────────────────────────────────────────────────────
const printer = ref<{
  print: (size: "a4" | "thermal") => Promise<void>;
} | null>(null);
const printTarget = ref<PrintableInvoice | null>(null);
const print = async (size: "a4" | "thermal") => {
  if (!issued.value) return;
  try {
    printTarget.value = quoteToPrintable(issued.value);
    await nextTick();
    await printer.value?.print(size);
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذرت الطباعة"));
  }
};

// ─── الفتح ────────────────────────────────────────────────────────────────────
const open = async (customerId = "") => {
  Object.assign(form, blankForm(), {
    customerId,
    warehouseId: form.warehouseId || doc.defaultWarehouse(),
    pricesIncludeTax: doc.defaultIncludesTax(),
  });
  loading.value = false;
  draft.start();
  await nextTick();
  if (customerId) {
    await items.value?.applyCustomer();
    items.value?.focusSearch();
  } else {
    customerField.value?.focus();
  }
};

const startNew = async () => {
  await router.replace({ query: {} });
  issued.value = null;
  flow.clear();
  await open();
};

onMounted(async () => {
  await doc.prepare();
  await open(queryText(route.query.customerId));
});
</script>
