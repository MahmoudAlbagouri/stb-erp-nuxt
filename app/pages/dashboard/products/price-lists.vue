<!--
  pages/dashboard/products/price-lists.vue — قوائم الأسعار (جملة، موزعون، عملاء
  كبار): سعر لكل صنف ووحدة بشرائح كمية، ونسبة لما لا تذكره القائمة. تُربط
  بالعميل وتملأ أسعار الفاتورة وأمر البيع وعرض السعر في المكتب (لا الكاشير).
-->
<template>
  <div class="page-container">
    <div class="page-header">
      <div class="page-header__title">
        <h1>قوائم الأسعار</h1>
        <p>
          أسعار الجملة والموزعين: تُربط بالعميل وتملأ أسعار مستندات البيع في
          المكتب
        </p>
      </div>
      <div class="page-header__actions">
        <button
          v-can="'update_product'"
          class="btn btn--primary"
          @click="openCreate"
        >
          <Plus :size="18" /> <span>قائمة جديدة</span>
        </button>
      </div>
    </div>

    <div class="card filters">
      <div class="search-bar">
        <Search :size="16" class="search-bar__icon" />
        <input
          v-model="search"
          class="form-input"
          placeholder="بحث باسم القائمة..."
          @input="onSearch"
        />
      </div>
    </div>

    <div v-if="!list.ready.value" class="empty-state">
      <div class="spinner spinner--lg" />
    </div>
    <div v-else-if="!list.rows.value.length" class="card">
      <div class="empty-state">
        <BadgeDollarSign :size="40" class="empty-state__icon" />
        <div class="empty-state__title">
          {{ search ? "لا قوائم مطابقة" : "لا توجد قوائم أسعار بعد" }}
        </div>
        <p v-if="!search" class="empty-state__text">
          أنشئ قائمة «جملة» بأسعار أصنافها، ثم اربطها بالعميل من صفحة العملاء:
          تمتلئ أسعاره تلقائياً في الفاتورة وأمر البيع وعرض السعر.
        </p>
      </div>
    </div>
    <div v-else class="card doc-table-card">
      <div class="table-responsive">
        <table class="data-table">
          <thead>
            <tr>
              <th>القائمة</th>
              <th>غير المذكور فيها</th>
              <th>السريان</th>
              <th>الأصناف</th>
              <th>العملاء</th>
              <th>الحالة</th>
              <th>إجراءات</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in list.rows.value" :key="row.id">
              <td>
                <strong>{{ row.name }}</strong>
                <div v-if="row.note" class="doc-hint">{{ row.note }}</div>
              </td>
              <td>{{ adjustmentLabel(row.adjustmentPercent) }}</td>
              <td>{{ validityLabel(row) }}</td>
              <td>{{ formatNumber(row.itemsCount ?? 0) }}</td>
              <td>{{ formatNumber(row.customersCount ?? 0) }}</td>
              <td>
                <span
                  :class="[
                    'badge',
                    row.isActive ? 'badge--active' : 'badge--inactive',
                  ]"
                >
                  {{ row.isActive ? "نشطة" : "موقوفة" }}
                </span>
              </td>
              <td>
                <div class="row-actions">
                  <AuditButton
                    entity="price_list"
                    :entity-id="row.id"
                    :name="row.name"
                    icon-only
                  />
                  <button class="btn btn--sm btn--ghost" @click="openEdit(row.id)">
                    <Pencil :size="14" />
                    {{ canEdit ? "تعديل" : "عرض" }}
                  </button>
                  <button
                    v-can="'update_product'"
                    class="btn btn--sm btn--danger btn--icon"
                    title="حذف"
                    @click="askDelete(row)"
                  >
                    <Trash2 :size="14" />
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <DocPager
        :total="list.total.value"
        :page="list.page.value"
        :total-pages="list.totalPages.value"
        label="قائمة"
        @change="list.load"
      />
    </div>

    <!-- ══ المحرر ══ -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showForm" class="modal-overlay" @click.self="closeForm">
          <div class="modal doc-modal doc-modal--lg">
            <div class="modal__header">
              <h3>
                <BadgeDollarSign :size="20" class="doc-modal__icon" />
                {{ form.id ? form.name || "قائمة أسعار" : "قائمة أسعار جديدة" }}
              </h3>
              <button
                class="btn btn--icon btn--ghost"
                aria-label="إغلاق"
                @click="closeForm"
              >
                <X :size="20" />
              </button>
            </div>

            <form class="doc-form" @submit.prevent="save">
              <fieldset :disabled="!canEdit" class="plain-fieldset">
                <div class="doc-grid">
                  <div class="form-group">
                    <label>اسم القائمة *</label>
                    <input
                      v-model="form.name"
                      class="form-input"
                      required
                      maxlength="100"
                      placeholder="جملة، موزعين..."
                    />
                  </div>
                  <div class="form-group">
                    <label>غير المذكور في القائمة</label>
                    <div class="adjust-row">
                      <select v-model="form.adjustmentMode" class="form-select">
                        <option value="none">بسعر الصنف</option>
                        <option value="down">أقل من سعر الصنف بـ</option>
                        <option value="up">أعلى من سعر الصنف بـ</option>
                      </select>
                      <StbNumberInput
                        v-if="form.adjustmentMode !== 'none'"
                        v-model.number="form.adjustmentValue"
                        class="form-input adjust-row__value"
                        min="0"
                        max="100"
                        step="0.01"
                        required
                      />
                      <span v-if="form.adjustmentMode !== 'none'">%</span>
                    </div>
                  </div>
                  <div class="form-group">
                    <label>سارية من</label>
                    <StbDateInput v-model="form.validFrom" />
                  </div>
                  <div class="form-group">
                    <label>سارية حتى</label>
                    <StbDateInput v-model="form.validTo" :min="form.validFrom" />
                  </div>
                  <div class="form-group doc-grid__full">
                    <label>ملاحظة</label>
                    <input v-model="form.note" class="form-input" maxlength="500" />
                  </div>
                  <label class="checkbox-label">
                    <input v-model="form.isActive" type="checkbox" />
                    <span>نشطة</span>
                  </label>
                </div>
              </fieldset>

              <div class="doc-section">
                <div class="items-head">
                  <div class="doc-section__title">
                    أسعار الأصناف ({{ formatNumber(form.items.length) }})
                  </div>
                  <input
                    v-if="form.items.length > 8"
                    v-model="itemFilter"
                    class="form-input items-head__filter"
                    placeholder="تصفية بالاسم أو الكود..."
                  />
                </div>
                <CatalogProductPicker
                  v-if="canEdit"
                  placeholder="أضف صنفاً بالاسم أو الكود أو الباركود..."
                  @pick="addProduct"
                />
                <p class="doc-hint">
                  السعر بنفس أساس سعر الصنف (شامل الضريبة إن كان سعره شاملاً). لأكثر
                  من سعر حسب الكمية أضف الصنف ثانيةً بكمية دنيا أكبر. سعر وحدة
                  الأساس يُطبَّق على الوحدات الأكبر إن لم يكن لها سطر.
                </p>
                <div v-if="form.items.length" class="table-responsive">
                  <table class="data-table items-table">
                    <thead>
                      <tr>
                        <th>الصنف</th>
                        <th>الوحدة</th>
                        <th>من كمية</th>
                        <th>سعر القائمة</th>
                        <th>سعر الصنف</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      <tr v-for="item in visibleItems" :key="item.key">
                        <td>
                          <span class="doc-cell">
                            <span class="doc-cell__main">{{ item.productName }}</span>
                            <span class="doc-cell__sub">{{ item.sku }}</span>
                          </span>
                        </td>
                        <td>
                          <select
                            v-if="item.unitOptions.length > 1"
                            v-model="item.unitId"
                            class="form-select"
                            :disabled="!canEdit"
                            @change="onUnitChange(item)"
                          >
                            <option
                              v-for="u in item.unitOptions"
                              :key="u.id"
                              :value="u.id"
                            >
                              {{ u.name }}
                            </option>
                          </select>
                          <span v-else>{{ item.unitName }}</span>
                        </td>
                        <td>
                          <StbNumberInput
                            v-model.number="item.minQuantity"
                            class="form-input qty-input"
                            min="0.0001"
                            step="any"
                            :disabled="!canEdit"
                            required
                          />
                        </td>
                        <td>
                          <StbNumberInput
                            v-model.number="item.price"
                            class="form-input qty-input"
                            min="0"
                            :step="moneyStep()"
                            :disabled="!canEdit"
                            required
                          />
                        </td>
                        <td class="muted">{{ formatMoney(item.productPrice) }}</td>
                        <td>
                          <button
                            v-if="canEdit"
                            type="button"
                            class="btn btn--sm btn--danger btn--icon"
                            title="حذف السطر"
                            @click="removeItem(item.key)"
                          >
                            <Trash2 :size="14" />
                          </button>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <div class="modal__footer">
                <button type="button" class="btn btn--ghost" @click="closeForm">
                  {{ canEdit ? "إلغاء" : "إغلاق" }}
                </button>
                <button
                  v-if="canEdit"
                  type="submit"
                  class="btn btn--primary"
                  :class="{ 'btn--loading': saving }"
                  :disabled="saving"
                >
                  حفظ
                </button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <ConfirmDialog
      v-model="showDelete"
      title="حذف القائمة"
      :message="deleteMessage"
      confirm-text="حذف"
      :loading="saving"
      @confirm="doDelete"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import {
  BadgeDollarSign,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-vue-next";
import { useCatalogStore } from "@/stores/catalog";
import { usePriceListsStore } from "@/stores/priceLists";
import { useToast } from "@/composables/useToast";
import { useAccess } from "@/composables/useAccess";
import { usePagedList } from "@/composables/usePagedList";
import type { PriceList, PriceListItem, Product } from "@/types/catalog";

definePageMeta({ middleware: "auth" });

const store = usePriceListsStore();
const catalog = useCatalogStore();
const toast = useToast();
const access = useAccess();
const canEdit = computed(() => access.can(PERMS.PRODUCT_UPDATE));

// ─── القائمة ──────────────────────────────────────────────────────────────────
const search = ref("");
const list = usePagedList<PriceList>(
  (page) => store.fetchList({ search: search.value.trim(), page }),
  "تعذر تحميل قوائم الأسعار",
);
let searchTimer: ReturnType<typeof setTimeout> | null = null;
const onSearch = () => {
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = setTimeout(() => list.load(1), 300);
};

const adjustmentLabel = (percent: number | null) => {
  if (percent === null || percent === undefined || Number(percent) === 0) {
    return "بسعر الصنف";
  }
  const value = formatNumber(Math.abs(Number(percent)));
  return Number(percent) < 0 ? `أقل ${value}%` : `أعلى ${value}%`;
};

const validityLabel = (row: PriceList) => {
  if (!row.validFrom && !row.validTo) return "مفتوحة";
  if (row.validFrom && row.validTo) {
    return `${formatDate(row.validFrom)} — ${formatDate(row.validTo)}`;
  }
  return row.validFrom
    ? `من ${formatDate(row.validFrom)}`
    : `حتى ${formatDate(row.validTo)}`;
};

// ─── المحرر ───────────────────────────────────────────────────────────────────
interface EditorItem {
  key: number;
  productId: string;
  productName: string;
  sku: string;
  unitId: string;
  unitName: string;
  /** وحدات الصنف (للسطر المضاف الآن — المحفوظ يظهر بوحدته) */
  unitOptions: { id: string; name: string; price: number }[];
  minQuantity: number | "";
  price: number | "";
  productPrice: number;
}

let itemKey = 0;
const showForm = ref(false);
const saving = ref(false);
const itemFilter = ref("");
const emptyForm = () => ({
  id: "" as string,
  name: "",
  adjustmentMode: "none" as "none" | "down" | "up",
  adjustmentValue: "" as number | "",
  validFrom: "" as string,
  validTo: "" as string,
  isActive: true,
  note: "",
  items: [] as EditorItem[],
});
const form = reactive(emptyForm());

const visibleItems = computed(() => {
  const term = itemFilter.value.trim().toLowerCase();
  if (!term) return form.items;
  return form.items.filter(
    (i) =>
      i.productName.toLowerCase().includes(term) ||
      i.sku.toLowerCase().includes(term),
  );
});

const openCreate = () => {
  Object.assign(form, emptyForm());
  itemFilter.value = "";
  showForm.value = true;
};

const fromSaved = (item: PriceListItem): EditorItem => ({
  key: ++itemKey,
  productId: item.productId,
  productName: item.productName,
  sku: item.sku,
  unitId: item.unitId,
  unitName: item.unitName,
  unitOptions: [],
  minQuantity: item.minQuantity,
  price: item.price,
  productPrice: item.productPrice,
});

const openEdit = async (id: string) => {
  try {
    const detail = await store.get(id);
    const percent = detail.adjustmentPercent;
    Object.assign(form, emptyForm(), {
      id: detail.id,
      name: detail.name,
      adjustmentMode:
        percent === null || Number(percent) === 0
          ? "none"
          : Number(percent) < 0
            ? "down"
            : "up",
      adjustmentValue:
        percent === null || Number(percent) === 0 ? "" : Math.abs(Number(percent)),
      validFrom: detail.validFrom ?? "",
      validTo: detail.validTo ?? "",
      isActive: detail.isActive,
      note: detail.note ?? "",
      items: detail.items.map(fromSaved),
    });
    itemFilter.value = "";
    showForm.value = true;
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر فتح القائمة"));
  }
};

const closeForm = () => {
  if (!saving.value) showForm.value = false;
};

/** وحدات الصنف بأسعارها المعرّفة (الأساس أولاً) */
const unitOptionsOf = (product: Product) => [
  {
    id: product.baseUnitId,
    name: product.baseUnit?.name ?? "وحدة الأساس",
    price: product.salePrice,
  },
  ...(product.units ?? []).map((u) => ({
    id: u.unitId,
    name: u.unit?.name ?? "",
    price: u.salePrice ?? roundMoney(product.salePrice * u.factor),
  })),
];

const addProduct = async (picked: Product) => {
  try {
    // الوحدات الإضافية ليست في نتيجة البحث
    const product = await catalog.getProduct(picked.id);
    const options = unitOptionsOf(product);
    form.items.unshift({
      key: ++itemKey,
      productId: product.id,
      productName: product.name,
      sku: product.sku,
      unitId: options[0]!.id,
      unitName: options[0]!.name,
      unitOptions: options,
      minQuantity: 1,
      price: "",
      productPrice: options[0]!.price,
    });
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر تحميل الصنف"));
  }
};

const onUnitChange = (item: EditorItem) => {
  const option = item.unitOptions.find((u) => u.id === item.unitId);
  if (!option) return;
  item.unitName = option.name;
  item.productPrice = option.price;
};

const removeItem = (key: number) => {
  form.items = form.items.filter((i) => i.key !== key);
};

const save = async () => {
  const adjustment =
    form.adjustmentMode === "none"
      ? null
      : (form.adjustmentMode === "down" ? -1 : 1) *
        (Number(form.adjustmentValue) || 0);
  const payload = {
    name: form.name.trim(),
    adjustmentPercent: adjustment,
    validFrom: form.validFrom || null,
    validTo: form.validTo || null,
    isActive: form.isActive,
    note: form.note.trim() || null,
    items: form.items.map((i) => ({
      productId: i.productId,
      unitId: i.unitId,
      minQuantity: Number(i.minQuantity) || 1,
      price: Number(i.price) || 0,
    })),
  };
  saving.value = true;
  try {
    if (form.id) await store.update(form.id, payload);
    else await store.create(payload);
    toast.success("تم حفظ القائمة");
    showForm.value = false;
    await list.load();
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر حفظ القائمة"));
  } finally {
    saving.value = false;
  }
};

// ─── الحذف ────────────────────────────────────────────────────────────────────
const showDelete = ref(false);
const deleteTarget = ref<PriceList | null>(null);
const deleteMessage = computed(() => {
  const row = deleteTarget.value;
  if (!row) return "";
  const customers = row.customersCount ?? 0;
  return customers
    ? `حذف «${row.name}»؟ ${formatNumber(customers)} عميل مربوط بها يعود لسعر الصنف.`
    : `حذف «${row.name}»؟`;
});
const askDelete = (row: PriceList) => {
  deleteTarget.value = row;
  showDelete.value = true;
};
const doDelete = async () => {
  if (!deleteTarget.value) return;
  saving.value = true;
  try {
    await store.remove(deleteTarget.value.id);
    toast.success("حُذفت القائمة");
    showDelete.value = false;
    await list.reloadAfterRemoval();
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر الحذف"));
  } finally {
    saving.value = false;
  }
};

onMounted(() => list.load(1));
</script>

<style lang="scss" scoped>
.filters {
  margin-bottom: $space-4;
}

.row-actions {
  display: flex;
  align-items: center;
  gap: $space-2;
}

.plain-fieldset {
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.adjust-row {
  display: flex;
  align-items: center;
  gap: $space-2;

  &__value {
    max-width: 110px;
  }
}

.items-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: $space-3;

  &__filter {
    max-width: 260px;
  }
}

.items-table {
  td {
    vertical-align: middle;
  }
}

.qty-input {
  max-width: 120px;
}

.muted {
  color: $stb-text-secondary;
}
</style>
