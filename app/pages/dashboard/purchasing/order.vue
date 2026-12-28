<!--
  pages/dashboard/purchasing/order.vue — إدخال أمر شراء (جديد أو مسودة)
  ?id= مسودة للتعديل، ?copy= أصناف أمر سابق، ?supplierId= مورد محدد
-->
<template>
  <EntryPage
    ref="page"
    :title="title"
    back-to="/dashboard/purchasing/orders"
    back-label="أوامر الشراء"
    :draft="draft"
    :loading="loading"
    :done="!!approved"
    @submit="flow.review"
  >
    <!-- ══ تم الاعتماد ══ -->
    <template v-if="approved" #done>
      <h2>اعتُمد أمر الشراء {{ approved.number }}</h2>
      <p>
        أرسله إلى {{ approved.supplier?.name }}، وعند وصول البضاعة سجّل
        استلامها عليه
        <template v-if="approved.expectedDate">
          — موعدها {{ formatDate(approved.expectedDate) }}
        </template>
      </p>
      <div class="entry-done__actions">
        <PrintMenu
          kind="purchase-order"
          :doc="() => purchaseOrderDoc(approved!)"
        />
        <NuxtLink
          :to="`/dashboard/purchasing/orders?receive=${approved.id}`"
          class="btn btn--success"
        >
          <PackageCheck :size="16" /> استلام
        </NuxtLink>
        <NuxtLink
          :to="`/dashboard/purchasing/orders?open=${approved.id}`"
          class="btn btn--ghost"
        >
          <Eye :size="16" /> عرض الأمر
        </NuxtLink>
      </div>
      <div class="entry-done__actions">
        <button type="button" class="btn btn--primary" @click="startNew(true)">
          <Plus :size="16" /> أمر جديد لنفس المورد
        </button>
        <button type="button" class="btn btn--secondary" @click="startNew()">
          أمر لمورد آخر
        </button>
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
            @pick="items?.focusSearch()"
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
        <div class="form-group">
          <label>تاريخ الأمر *</label>
          <StbDateInput v-model="form.orderDate" class="form-input" required />
        </div>
        <div class="form-group">
          <label>موعد الوصول المطلوب</label>
          <StbDateInput
            v-model="form.expectedDate"
            class="form-input"
            :min="form.orderDate"
          />
          <small class="doc-hint">
            {{
              usualArrival
                ? `فارغ = موعد المورد المعتاد ${formatDate(usualArrival)}`
                : "فارغ = حسب مدة توريد المورد المسجّلة"
            }}
          </small>
        </div>
        <div class="form-group">
          <label>ملاحظة</label>
          <input
            v-model.trim="form.note"
            class="form-input"
            maxlength="500"
            placeholder="اختياري — تُطبع على الأمر"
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
        recent-title="آخر أوامره"
        :recent="recent"
        :has-lines="form.lines.length > 0"
        :copy="copyOrder"
      />
    </template>

    <template #footer>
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
        title="اعتماد أمر الشراء"
        :rows="reviewRows"
        :blockers="flow.blockers.value"
        :warnings="flow.warnings.value"
        hint="يأخذ الأمر رقمه ويصبح جاهزاً للاستلام. لا يمس المخزون حتى تُعتمد فاتورة الاستلام."
        confirm-text="اعتماد"
        :loading="flow.submitting.value"
        @go="(line) => items?.focusLine(line)"
        @confirm="approve"
      />
    </template>
  </EntryPage>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from "vue";
import { CheckCheck, Eye, PackageCheck, Plus } from "lucide-vue-next";
import { useRoute, useRouter } from "vue-router";
import type PartyField from "@/components/global/PartyField.vue";
import EntryPage from "@/components/entry/EntryPage.vue";
import EntryReview from "@/components/entry/EntryReview.vue";
import EntryTotals from "@/components/entry/EntryTotals.vue";
import PartyCard from "@/components/entry/PartyCard.vue";
import PurchaseItemsCard from "@/components/purchasing/PurchaseItemsCard.vue";
import { useEntryFlow } from "@/composables/useEntryFlow";
import { useFormDraft } from "@/composables/useFormDraft";
import { usePurchaseOrderForm } from "@/composables/usePurchaseOrderForm";
import { RECENT_DOCS_LIMIT, useRecentDocs } from "@/composables/useRecentDocs";
import { useToast } from "@/composables/useToast";
import { useCatalogStore } from "@/stores/catalog";
import { useCompanyStore } from "@/stores/company";
import { useInventoryStore } from "@/stores/inventory";
import { usePurchasingStore } from "@/stores/purchasing";
import type { PurchaseOrder } from "@/types/purchasing";

definePageMeta({ middleware: "auth" });

const route = useRoute();
const router = useRouter();
const store = usePurchasingStore();
const toast = useToast();
const entry = usePurchaseOrderForm();
const { form } = entry;

const loading = ref(true);
const approved = ref<PurchaseOrder | null>(null);

const page = ref<InstanceType<typeof EntryPage> | null>(null);
const supplierField = ref<InstanceType<typeof PartyField> | null>(null);
const items = ref<InstanceType<typeof PurchaseItemsCard> | null>(null);

const title = computed(() => {
  if (approved.value) return "أمر شراء";
  return form.id ? "تعديل مسودة أمر شراء" : "أمر شراء جديد";
});

const draft = useFormDraft("purchase-order", {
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

/** ما سيضعه السيرفر إن تُرك الموعد فارغاً */
const usualArrival = computed(() => {
  const days = entry.supplier.value?.leadTimeDays;
  return days && form.orderDate ? addDays(form.orderDate, days) : "";
});

const recent = useRecentDocs(
  () => form.supplierId,
  async (supplierId) =>
    (
      await store.fetchOrders({ supplierId, limit: RECENT_DOCS_LIMIT + 1 })
    ).data
      .filter((o) => o.supplierId === supplierId && o.id !== form.id)
      .map(({ id, orderDate, total }) => ({ id, date: orderDate, total })),
);
const copyOrder = async (id: string) =>
  entry.copyFrom(await store.getOrder(id));

const reviewRows = computed<EntryRow[]>(() => [
  { label: "المورد", value: entry.supplier.value?.name },
  {
    label: "تدخل مخزن",
    value: entry.activeWarehouses.value.find((w) => w.id === form.warehouseId)
      ?.name,
  },
  ...(form.expectedDate || usualArrival.value
    ? [
        {
          label: "موعد الوصول",
          value: formatDate(form.expectedDate || usualArrival.value),
        },
      ]
    : []),
  { label: "الأصناف", value: formatNumber(form.lines.length) },
  {
    label: "الإجمالي",
    value: formatCurrency(entry.totals.value.total),
    grand: true,
  },
]);

// ─── الحفظ والاعتماد ──────────────────────────────────────────────────────────
const saveDraft = () => {
  if (!flow.isComplete()) return;
  return flow.run(async () => {
    const saved = await entry.save();
    draft.saved(saved.updatedAt ?? null);
    toast.success("تم حفظ أمر الشراء كمسودة — يأخذ رقمه عند الاعتماد");
    await router.push("/dashboard/purchasing/orders");
  }, "تعذر حفظ أمر الشراء");
};

const approve = () =>
  flow.run(async () => {
    const saved = await entry.save();
    draft.saved(saved.updatedAt ?? null);
    // فشل الاعتماد بعد الحفظ: تحديث الصفحة يفتح المسودة نفسها
    await router.replace({ query: { id: saved.id } });
    const result = await store.approveOrder(saved.id);
    flow.showReview.value = false;
    // كاملاً بأسطره ومورده للطباعة
    approved.value = await store.getOrder(result.id).catch(() => result);
    window.scrollTo({ top: 0 });
  }, "تعذر اعتماد أمر الشراء");

// ─── الفتح ────────────────────────────────────────────────────────────────────
const focusStart = async () => {
  await nextTick();
  if (form.supplierId) items.value?.focusSearch();
  else supplierField.value?.focus();
};

const startNew = async (sameSupplier = false) => {
  const { supplierId, warehouseId } = form;
  await router.replace({ query: {} });
  approved.value = null;
  flow.clear();
  entry.reset(sameSupplier ? supplierId : "", warehouseId);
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
      const order = await store.getOrder(id);
      if (order.status !== "draft") {
        await router.replace(`/dashboard/purchasing/orders?open=${id}`);
        return;
      }
      await entry.fill(order);
      loading.value = false;
      draft.start(order.updatedAt ?? null);
      return;
    }
    entry.reset(queryText(route.query.supplierId));
    const copyOf = queryText(route.query.copy);
    if (copyOf) await copyOrder(copyOf);
    loading.value = false;
    draft.start();
    void focusStart();
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر تحميل أمر الشراء"));
    await router.replace("/dashboard/purchasing/orders");
  }
});
</script>
