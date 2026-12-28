<!--
  pages/dashboard/sales/order.vue — إدخال أمر بيع (جديد أو مسودة)
  ?id= مسودة للتعديل، ?copy= أصناف أمر سابق، ?customerId= عميل محدد
-->
<template>
  <EntryPage
    ref="page"
    :title="title"
    back-to="/dashboard/sales/orders"
    back-label="أوامر البيع"
    :draft="draft"
    :loading="loading"
    :done="!!confirmed"
    hint="يُحفظ على هذا الجهاز أثناء الكتابة حتى تؤكده"
    @submit="review"
  >
    <!-- ══ تم التأكيد ══ -->
    <template v-if="confirmed" #done>
      <h2>أُكّد أمر البيع {{ confirmed.number }}</h2>
      <p>
        حُجزت بضاعته للعميل {{ confirmed.customer?.name }}
        <template v-if="confirmed.expectedDate">
          — موعد تسليمه {{ formatDate(confirmed.expectedDate) }}
        </template>
      </p>
      <div class="entry-done__actions">
        <PrintMenu kind="sales-order" :doc="() => salesOrderDoc(confirmed!)" />
        <NuxtLink
          :to="`/dashboard/sales/orders?deliver=${confirmed.id}`"
          class="btn btn--success"
        >
          <Truck :size="16" /> تسليم
        </NuxtLink>
        <NuxtLink
          :to="`/dashboard/sales/orders?open=${confirmed.id}`"
          class="btn btn--ghost"
        >
          <Eye :size="16" /> عرض الأمر
        </NuxtLink>
      </div>
      <div class="entry-done__actions">
        <button type="button" class="btn btn--primary" @click="startNew()">
          <Plus :size="16" /> أمر جديد
        </button>
        <button type="button" class="btn btn--secondary" @click="startNew(true)">
          أمر لنفس العميل
        </button>
      </div>
    </template>

    <section class="card entry__card">
      <div class="doc-grid entry__head">
        <div class="form-group">
          <label>العميل *</label>
          <PartyField
            ref="customerField"
            v-model="form.customerId"
            kind="customer"
            quick-add
            @pick="onCustomerPicked"
          />
        </div>
        <div class="form-group">
          <label>يخرج من مخزن *</label>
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
          <small v-if="form.lines.length" class="doc-hint">
            احذف الأصناف لتغيير المخزن
          </small>
        </div>
        <div class="form-group">
          <label>تاريخ الأمر *</label>
          <StbDateInput v-model="form.orderDate" class="form-input" required />
        </div>
        <div class="form-group">
          <label>موعد التسليم الموعود</label>
          <StbDateInput
            v-model="form.expectedDate"
            class="form-input"
            :min="form.orderDate"
          />
          <small class="doc-hint">
            منه يُعرف التأخر ومستوى الالتزام بالمواعيد
          </small>
        </div>
        <div class="form-group">
          <label>رقم طلب العميل</label>
          <input
            v-model.trim="form.customerReference"
            class="form-input"
            dir="ltr"
            maxlength="60"
            placeholder="أمر الشراء عند العميل (اختياري)"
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
      :date="form.orderDate"
      :warehouse-id="form.warehouseId"
      :vat-registered="doc.vatRegistered.value"
      :show-errors="flow.showErrors.value"
    />

    <template v-if="doc.customer.value" #aside>
      <PartyCard
        :name="doc.customer.value.name"
        :phone="doc.customer.value.phone"
        balance-label="عليه الآن"
        :balance="doc.customer.value.balance"
        recent-title="آخر أوامره"
        :recent="recent"
        :has-lines="form.lines.length > 0"
        :copy="copyOrder"
      />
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
          type="button"
          class="btn btn--primary"
          :disabled="flow.submitting.value || !form.lines.length"
          @click="review"
        >
          <CheckCheck :size="16" /> مراجعة وتأكيد
        </button>
      </div>
    </template>

    <template #modals>
      <EntryReview
        v-model="flow.showReview.value"
        title="تأكيد أمر البيع"
        :rows="reviewRows"
        :blockers="flow.blockers.value"
        :warnings="flow.warnings.value"
        hint="التأكيد يعطي الأمر رقمه ويحجز بضاعته للعميل حتى تُسلَّم."
        confirm-text="تأكيد"
        :loading="flow.submitting.value"
        @go="(line) => items?.focusLine(line)"
        @confirm="confirm"
      />
      <SalesOrderConfirm ref="confirmer" @confirmed="onConfirmed" />
    </template>
  </EntryPage>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref } from "vue";
import { CheckCheck, Eye, Plus, Truck } from "lucide-vue-next";
import { useRoute, useRouter } from "vue-router";
import type PartyField from "@/components/global/PartyField.vue";
import type SalesLinesEditor from "@/components/global/SalesLinesEditor.vue";
import EntryPage from "@/components/entry/EntryPage.vue";
import EntryReview from "@/components/entry/EntryReview.vue";
import EntryTotals from "@/components/entry/EntryTotals.vue";
import PartyCard from "@/components/entry/PartyCard.vue";
import SalesOrderConfirm from "@/components/sales/SalesOrderConfirm.vue";
import { useEntryFlow } from "@/composables/useEntryFlow";
import { useFormDraft } from "@/composables/useFormDraft";
import { RECENT_DOCS_LIMIT, useRecentDocs } from "@/composables/useRecentDocs";
import { useSalesDocument } from "@/composables/useSalesDocument";
import { useToast } from "@/composables/useToast";
import { useSalesStore } from "@/stores/sales";
import type { SalesOrder, SalesOrderPayload } from "@/types/sales";
import type { SalesEditorLine } from "@/utils/sales-lines";

definePageMeta({ middleware: "auth" });

const route = useRoute();
const router = useRouter();
const store = useSalesStore();
const toast = useToast();

const blankForm = () => ({
  id: null as string | null,
  customerId: "",
  warehouseId: "",
  orderDate: "",
  expectedDate: "",
  customerReference: "",
  note: "",
  pricesIncludeTax: true,
  priceListId: "",
  lines: [] as SalesEditorLine[],
});
const form = reactive(blankForm());
const doc = useSalesDocument(form);

const loading = ref(true);
const confirmed = ref<SalesOrder | null>(null);

const page = ref<InstanceType<typeof EntryPage> | null>(null);
const customerField = ref<InstanceType<typeof PartyField> | null>(null);
const items = ref<InstanceType<typeof SalesLinesEditor> | null>(null);
const confirmer = ref<InstanceType<typeof SalesOrderConfirm> | null>(null);

const title = computed(() => {
  if (confirmed.value) return "أمر بيع";
  return form.id ? "تعديل مسودة أمر بيع" : "أمر بيع جديد";
});

const draft = useFormDraft("sales-order", {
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
  header: () => {
    if (form.customerId) return page.value?.reportValidity() ?? false;
    toast.error("اختر العميل");
    customerField.value?.focus();
    return false;
  },
  focusLine: (key) => items.value?.focusLine(key),
});
const review = () => {
  if (!confirmed.value) flow.review();
};

const onCustomerPicked = () => {
  void items.value?.applyCustomer();
  items.value?.focusSearch();
};

const recent = useRecentDocs(
  () => form.customerId,
  async (customerId) =>
    (
      await store.fetchOrders({ customerId, limit: RECENT_DOCS_LIMIT + 1 })
    ).data
      .filter((o) => o.customerId === customerId && o.id !== form.id)
      .map(({ id, orderDate, total }) => ({ id, date: orderDate, total })),
);
const copyOrder = async (id: string) =>
  items.value?.copyLines((await store.getOrder(id)).lines ?? []);

const reviewRows = computed<EntryRow[]>(() => [
  { label: "العميل", value: doc.customer.value?.name },
  { label: "يخرج من مخزن", value: doc.warehouseName.value },
  ...(form.expectedDate
    ? [{ label: "موعد التسليم", value: formatDate(form.expectedDate) }]
    : []),
  { label: "الأصناف", value: formatNumber(form.lines.length) },
  {
    label: "الإجمالي",
    value: formatCurrency(doc.totals.value.total),
    grand: true,
  },
]);

// ─── الحفظ والتأكيد ───────────────────────────────────────────────────────────
const payload = (): SalesOrderPayload => ({
  customerId: form.customerId,
  warehouseId: form.warehouseId,
  orderDate: form.orderDate,
  // null يمسح القيمة السابقة عند تعديل المسودة
  expectedDate: form.expectedDate || null,
  customerReference: form.customerReference || null,
  pricesIncludeTax: form.pricesIncludeTax,
  priceListId: form.priceListId || null,
  note: form.note || null,
  lines: form.lines.map(salesLinePayload),
});

const save = async () => {
  const saved = form.id
    ? await store.updateOrder(form.id, payload())
    : await store.createOrder(payload());
  form.id = saved.id;
  draft.saved(saved.updatedAt ?? null);
  return saved;
};

const saveDraft = () => {
  if (!flow.isComplete()) return;
  return flow.run(async () => {
    await save();
    toast.success("تم حفظ أمر البيع كمسودة — يأخذ رقمه عند التأكيد");
    await router.push("/dashboard/sales/orders");
  }, "تعذر حفظ أمر البيع");
};

const confirm = () =>
  flow.run(async () => {
    const saved = await save();
    // فشل التأكيد بعد الحفظ: تحديث الصفحة يفتح المسودة نفسها
    await router.replace({ query: { id: saved.id } });
    await confirmer.value?.confirm(saved.id);
    flow.showReview.value = false;
  }, "تعذر حفظ أمر البيع");

const onConfirmed = async (order: SalesOrder) => {
  // كاملاً بأسطره وعميله للطباعة
  confirmed.value = await store.getOrder(order.id).catch(() => order);
  window.scrollTo({ top: 0 });
};

// ─── الفتح ────────────────────────────────────────────────────────────────────
const open = async (customerId = "", warehouseId = "") => {
  Object.assign(form, blankForm(), {
    customerId,
    warehouseId: warehouseId || doc.defaultWarehouse(),
    orderDate: companyToday(),
    pricesIncludeTax: doc.defaultIncludesTax(),
  });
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
  confirmed.value = null;
  flow.clear();
  await open(sameCustomer ? customerId : "", warehouseId);
};

const fill = async (order: SalesOrder) => {
  if (order.customer) store.rememberCustomers([order.customer]);
  const lines = await doc.loadLines(order);
  Object.assign(form, blankForm(), {
    id: order.id,
    customerId: order.customerId,
    warehouseId: order.warehouseId,
    orderDate: order.orderDate,
    expectedDate: order.expectedDate ?? "",
    customerReference: order.customerReference ?? "",
    note: order.note ?? "",
    pricesIncludeTax: order.pricesIncludeTax,
    priceListId: order.priceListId ?? "",
    lines,
  });
};

onMounted(async () => {
  await doc.prepare();
  try {
    const id = queryText(route.query.id);
    if (id) {
      const order = await store.getOrder(id);
      if (order.status !== "draft") {
        await router.replace(`/dashboard/sales/orders?open=${id}`);
        return;
      }
      await fill(order);
      loading.value = false;
      draft.start(order.updatedAt ?? null);
      return;
    }
    const copyOf = queryText(route.query.copy);
    if (!copyOf) return await open(queryText(route.query.customerId));
    const source = await store.getOrder(copyOf);
    if (source.customer) store.rememberCustomers([source.customer]);
    await open(source.customerId, source.warehouseId);
    await items.value?.copyLines(source.lines ?? []);
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر تحميل أمر البيع"));
    await router.replace("/dashboard/sales/orders");
  }
});
</script>
