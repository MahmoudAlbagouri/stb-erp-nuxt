<!--
  pages/dashboard/products/families.vue — متغيرات الأصناف: صنف بمقاسات وألوان.
  كل تركيبة صنف كامل (رصيد وباركود وسعر) مربوط بعائلته، فالبيع والمخزون
  والكاشير لا يتغيرون. هنا تُنشأ العائلة كمصفوفة وتُدار دفعة واحدة.
-->
<template>
  <div class="page-container">
    <div class="page-header">
      <div class="page-header__title">
        <h1>متغيرات الأصناف</h1>
        <p>
          صنف واحد بمقاسات وألوان: كل تركيبة صنف كامل برصيده وباركوده وسعره
        </p>
      </div>
      <div class="page-header__actions">
        <NuxtLink
          v-can="'manage_catalog_settings'"
          to="/dashboard/products/settings"
          class="btn btn--ghost"
        >
          <Tags :size="16" /> <span>الخصائص</span>
        </NuxtLink>
        <button
          v-can="'create_product'"
          v-quota="'max_products'"
          class="btn btn--primary"
          @click="openCreate"
        >
          <Plus :size="18" /> <span>عائلة جديدة</span>
        </button>
      </div>
    </div>

    <div class="card filters">
      <div class="search-bar">
        <Search :size="16" class="search-bar__icon" />
        <input
          v-model="search"
          class="form-input"
          placeholder="بحث باسم العائلة أو كودها..."
          @input="onSearch"
        />
      </div>
    </div>

    <div v-if="!list.ready.value" class="empty-state">
      <div class="spinner spinner--lg" />
    </div>
    <div v-else-if="!list.rows.value.length" class="card">
      <div class="empty-state">
        <Layers :size="40" class="empty-state__icon" />
        <div class="empty-state__title">
          {{ search ? "لا عائلات مطابقة" : "لا توجد عائلات أصناف بعد" }}
        </div>
        <p v-if="!search" class="empty-state__text">
          عرّف الخصائص (المقاس، اللون) من إعدادات الأصناف، ثم أنشئ العائلة
          واختر قيمها: تُولَّد كل التركيبات أصنافاً دفعة واحدة.
        </p>
      </div>
    </div>
    <div v-else class="card doc-table-card">
      <div class="table-responsive">
        <table class="data-table">
          <thead>
            <tr>
              <th>العائلة</th>
              <th>الكود الأساسي</th>
              <th>الخصائص</th>
              <th>المتغيرات</th>
              <th />
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="f in list.rows.value"
              :key="f.id"
              class="clickable-row"
              @click="openFamily(f.id)"
            >
              <td>
                <strong>{{ f.name }}</strong>
              </td>
              <td><code class="sku">{{ f.skuBase }}</code></td>
              <td>{{ attributeNames(f.attributeIds) }}</td>
              <td>{{ formatNumber(f.variantsCount) }}</td>
              <td>
                <button class="btn btn--sm btn--ghost">
                  <Grid3x3 :size="14" /> المصفوفة
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <DocPager
        :total="list.total.value"
        :page="list.page.value"
        :total-pages="list.totalPages.value"
        label="عائلة"
        @change="list.load"
      />
    </div>

    <!-- ══ المصفوفة ══ -->
    <SideDrawer
      v-model="drawerOpen"
      :title="family?.name ?? 'عائلة أصناف'"
      :icon="Layers"
      width="900px"
    >
      <div v-if="loadingFamily" class="empty-state">
        <div class="spinner" />
      </div>
      <div v-else-if="family" class="matrix-wrap">
        <div class="family-meta">
          <span>الكود <code class="sku">{{ family.skuBase }}</code></span>
          <span>{{ formatNumber(family.variants.length) }} متغير</span>
          <span>الرصيد {{ formatNumber(totalStock) }}</span>
        </div>

        <section
          v-for="section in matrix.sections"
          :key="section.key"
          class="matrix-section"
        >
          <h4 v-if="section.title" class="matrix-section__title">
            {{ section.title }}
          </h4>
          <div class="table-responsive">
            <table class="matrix">
              <thead>
                <tr>
                  <th>{{ matrix.rowAttr?.name ?? "" }}</th>
                  <th v-for="col in matrix.colAttr.values" :key="col.id">
                    {{ col.value }}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in matrix.rows" :key="row?.id ?? 'single'">
                  <th>{{ row?.value ?? "" }}</th>
                  <td
                    v-for="col in matrix.colAttr.values"
                    :key="col.id"
                    :class="{
                      'is-off': cellOf(section.fixed, row, col)?.isActive === false,
                    }"
                  >
                    <NuxtLink
                      v-if="cellOf(section.fixed, row, col)"
                      :to="`/dashboard/products?open=${cellOf(section.fixed, row, col)!.id}`"
                      class="matrix-cell"
                      :title="cellTitle(cellOf(section.fixed, row, col)!)"
                    >
                      <strong>{{
                        formatMoney(cellOf(section.fixed, row, col)!.salePrice)
                      }}</strong>
                      <span
                        :class="{
                          'matrix-cell__zero':
                            cellOf(section.fixed, row, col)!.stock <= 0,
                        }"
                      >
                        رصيد
                        {{ formatNumber(cellOf(section.fixed, row, col)!.stock) }}
                      </span>
                    </NuxtLink>
                    <span v-else class="matrix-cell matrix-cell--empty">—</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
        <p class="doc-hint">
          اضغط خانة لفتح الصنف وتعديل سعره أو باركوده وحده. الخانة الباهتة
          متغير موقوف.
        </p>
      </div>

      <template v-if="family" #footer>
        <div class="drawer-actions">
          <button
            v-can="'create_product'"
            class="btn btn--ghost btn--sm"
            @click="openAddValues"
          >
            <Plus :size="14" /> قيم جديدة
          </button>
          <button
            v-can="'update_product'"
            class="btn btn--ghost btn--sm"
            @click="openEditFamily"
          >
            <Pencil :size="14" /> تعديل الكل
          </button>
          <NuxtLink
            :to="`/dashboard/products/labels?familyId=${family.id}`"
            class="btn btn--ghost btn--sm"
          >
            <Barcode :size="14" /> ملصقات
          </NuxtLink>
          <AuditButton
            entity="product_family"
            :entity-id="family.id"
            :name="family.name"
            icon-only
          />
          <button
            v-can="'delete_product'"
            class="btn btn--danger btn--sm btn--icon"
            title="حذف العائلة"
            @click="showDelete = true"
          >
            <Trash2 :size="14" />
          </button>
        </div>
      </template>
    </SideDrawer>

    <!-- ══ عائلة جديدة ══ -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showCreate" class="modal-overlay" @click.self="closeCreate">
          <div class="modal doc-modal">
            <div class="modal__header">
              <h3><Layers :size="20" class="doc-modal__icon" /> عائلة جديدة</h3>
              <button
                class="btn btn--icon btn--ghost"
                aria-label="إغلاق"
                @click="closeCreate"
              >
                <X :size="20" />
              </button>
            </div>
            <form class="doc-form" @submit.prevent="submitCreate">
              <div class="doc-grid">
                <div class="form-group">
                  <label>اسم العائلة *</label>
                  <input
                    v-model="createForm.name"
                    class="form-input"
                    required
                    maxlength="150"
                    placeholder="تيشيرت قطن"
                  />
                </div>
                <div class="form-group">
                  <label>الكود الأساسي</label>
                  <input
                    v-model.trim="createForm.skuBase"
                    class="form-input"
                    maxlength="20"
                    dir="ltr"
                    placeholder="تلقائي"
                  />
                </div>
                <div class="form-group">
                  <label>التصنيف</label>
                  <select v-model="createForm.categoryId" class="form-select">
                    <option value="">بدون</option>
                    <option
                      v-for="c in catalog.categories"
                      :key="c.id"
                      :value="c.id"
                    >
                      {{ c.name }}
                    </option>
                  </select>
                </div>
                <div class="form-group">
                  <label>وحدة الأساس *</label>
                  <select
                    v-model="createForm.baseUnitId"
                    class="form-select"
                    required
                  >
                    <option
                      v-for="u in catalog.units.filter((x) => x.isActive)"
                      :key="u.id"
                      :value="u.id"
                    >
                      {{ u.name }}
                    </option>
                  </select>
                </div>
                <div class="form-group">
                  <label>سعر البيع *</label>
                  <StbNumberInput
                    v-model.number="createForm.salePrice"
                    class="form-input"
                    min="0"
                    :step="moneyStep()"
                    required
                  />
                </div>
                <div class="form-group">
                  <label>الضريبة</label>
                  <select v-model="createForm.taxRateId" class="form-select">
                    <option
                      v-for="t in catalog.taxRates.filter((x) => x.isActive)"
                      :key="t.id"
                      :value="t.id"
                    >
                      {{ t.name }}
                    </option>
                  </select>
                </div>
                <label class="checkbox-label doc-grid__full">
                  <input v-model="createForm.priceIncludesTax" type="checkbox" />
                  <span>السعر شامل الضريبة</span>
                </label>
              </div>

              <div class="doc-section">
                <div class="doc-section__title">
                  الخصائص والقيم (حتى 3 خصائص)
                </div>
                <div v-if="!catalog.attributes.length" class="doc-note">
                  <Info :size="16" />
                  <span>
                    لا خصائص بعد. أضف «المقاس» و«اللون» من
                    <NuxtLink to="/dashboard/products/settings">
                      إعدادات الأصناف
                    </NuxtLink>
                    أولاً.
                  </span>
                </div>
                <div
                  v-for="a in catalog.attributes"
                  :key="a.id"
                  class="attr-pick"
                  :class="{ 'is-on': picked[a.id] }"
                >
                  <label class="checkbox-label">
                    <input
                      type="checkbox"
                      :checked="!!picked[a.id]"
                      :disabled="!picked[a.id] && pickedCount >= 3"
                      @change="toggleAttribute(a.id)"
                    />
                    <strong>{{ a.name }}</strong>
                  </label>
                  <div v-if="picked[a.id]" class="value-toggles">
                    <button
                      v-for="v in a.values"
                      :key="v.id"
                      type="button"
                      class="value-toggle"
                      :class="{ 'is-on': picked[a.id]!.has(v.id) }"
                      @click="toggleValue(a.id, v.id)"
                    >
                      {{ v.value }}
                    </button>
                  </div>
                </div>
                <div v-if="combinationCount" class="combo-count">
                  سيُنشأ <strong>{{ formatNumber(combinationCount) }}</strong>
                  صنفاً
                  <span v-if="combinationCount > MAX_VARIANTS" class="text-danger">
                    — الحد {{ MAX_VARIANTS }} في المرة الواحدة
                  </span>
                </div>
              </div>

              <div class="modal__footer">
                <button type="button" class="btn btn--ghost" @click="closeCreate">
                  إلغاء
                </button>
                <button
                  type="submit"
                  class="btn btn--primary"
                  :class="{ 'btn--loading': saving }"
                  :disabled="saving || !combinationCount || combinationCount > MAX_VARIANTS"
                >
                  إنشاء المتغيرات
                </button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- ══ قيم جديدة لعائلة قائمة ══ -->
    <Teleport to="body">
      <Transition name="fade">
        <div
          v-if="showAddValues && family"
          class="modal-overlay"
          @click.self="showAddValues = false"
        >
          <div class="modal doc-modal doc-modal--sm">
            <div class="modal__header">
              <h3>
                <Plus :size="20" class="doc-modal__icon" /> قيم جديدة لـ
                {{ family.name }}
              </h3>
              <button
                class="btn btn--icon btn--ghost"
                aria-label="إغلاق"
                @click="showAddValues = false"
              >
                <X :size="20" />
              </button>
            </div>
            <form class="doc-form" @submit.prevent="submitAddValues">
              <p class="doc-hint">
                اختر القيم: تُضاف التركيبات الناقصة فقط، بنفس بيانات أول متغير.
              </p>
              <div v-for="a in familyAttributes" :key="a.id" class="attr-pick is-on">
                <strong>{{ a.name }}</strong>
                <div class="value-toggles">
                  <button
                    v-for="v in a.values"
                    :key="v.id"
                    type="button"
                    class="value-toggle"
                    :class="{ 'is-on': addPicked[a.id]?.has(v.id) }"
                    @click="toggleAddValue(a.id, v.id)"
                  >
                    {{ v.value }}
                  </button>
                </div>
              </div>
              <div class="form-group">
                <label>سعر المتغيرات الجديدة</label>
                <StbNumberInput
                  v-model.number="addPrice"
                  class="form-input"
                  min="0"
                  :step="moneyStep()"
                  placeholder="نفس سعر أول متغير"
                />
              </div>
              <div class="combo-count">
                جديد <strong>{{ formatNumber(newCombinationCount) }}</strong>
                صنفاً
              </div>
              <div class="modal__footer">
                <button
                  type="button"
                  class="btn btn--ghost"
                  @click="showAddValues = false"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  class="btn btn--primary"
                  :class="{ 'btn--loading': saving }"
                  :disabled="saving || !newCombinationCount"
                >
                  إضافة
                </button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- ══ تعديل الكل ══ -->
    <Teleport to="body">
      <Transition name="fade">
        <div
          v-if="showEdit && family"
          class="modal-overlay"
          @click.self="showEdit = false"
        >
          <div class="modal doc-modal doc-modal--sm">
            <div class="modal__header">
              <h3><Pencil :size="20" class="doc-modal__icon" /> تعديل كل المتغيرات</h3>
              <button
                class="btn btn--icon btn--ghost"
                aria-label="إغلاق"
                @click="showEdit = false"
              >
                <X :size="20" />
              </button>
            </div>
            <form class="doc-form" @submit.prevent="submitEdit">
              <div class="form-group">
                <label>اسم العائلة</label>
                <input
                  v-model="editForm.name"
                  class="form-input"
                  maxlength="150"
                  required
                />
                <span class="doc-hint">يعيد تسمية كل المتغيرات.</span>
              </div>
              <div class="form-group">
                <label>سعر موحد</label>
                <StbNumberInput
                  v-model.number="editForm.salePrice"
                  class="form-input"
                  min="0"
                  :step="moneyStep()"
                  placeholder="بدون تغيير"
                />
              </div>
              <div class="form-group">
                <label>الحالة</label>
                <select v-model="editForm.status" class="form-select">
                  <option value="">بدون تغيير</option>
                  <option value="on">تفعيل الكل</option>
                  <option value="off">إيقاف الكل</option>
                </select>
              </div>
              <div class="modal__footer">
                <button type="button" class="btn btn--ghost" @click="showEdit = false">
                  إلغاء
                </button>
                <button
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
      title="حذف العائلة"
      :message="`حذف «${family?.name}» وكل متغيراتها؟ المستندات السابقة تبقى كما هي.`"
      confirm-text="حذف"
      :loading="saving"
      @confirm="removeFamily"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import {
  Barcode,
  Grid3x3,
  Info,
  Layers,
  Pencil,
  Plus,
  Search,
  Tags,
  Trash2,
  X,
} from "lucide-vue-next";
import { useCatalogStore } from "@/stores/catalog";
import { useToast } from "@/composables/useToast";
import { usePagedList } from "@/composables/usePagedList";
import { useOpenFromRoute } from "@/composables/useOpenFromRoute";
import type {
  AttributeValue,
  FamilyVariant,
  FamilyView,
  ProductFamily,
} from "@/types/catalog";

definePageMeta({ middleware: "auth" });

/** حد السيرفر لعدد المتغيرات في طلب واحد */
const MAX_VARIANTS = 200;

const catalog = useCatalogStore();
const toast = useToast();

// ─── القائمة ──────────────────────────────────────────────────────────────────
const search = ref("");
const list = usePagedList<ProductFamily>(
  (page) => catalog.fetchFamilies({ search: search.value.trim(), page }),
  "تعذر تحميل العائلات",
);
let searchTimer: ReturnType<typeof setTimeout> | null = null;
const onSearch = () => {
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = setTimeout(() => list.load(1), 300);
};

const attributeNames = (ids: string[]) =>
  ids
    .map((id) => catalog.attributes.find((a) => a.id === id)?.name)
    .filter(Boolean)
    .join(" × ") || "—";

// ─── المصفوفة ─────────────────────────────────────────────────────────────────
const drawerOpen = ref(false);
const loadingFamily = ref(false);
const family = ref<FamilyView | null>(null);

const openFamily = async (id: string) => {
  drawerOpen.value = true;
  loadingFamily.value = true;
  try {
    family.value = await catalog.getFamily(id);
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر تحميل العائلة"));
    drawerOpen.value = false;
  } finally {
    loadingFamily.value = false;
  }
};
useOpenFromRoute(openFamily);

const totalStock = computed(() =>
  (family.value?.variants ?? []).reduce((sum, v) => sum + v.stock, 0),
);

/** مفتاح متغير: قيمه بترتيب خصائص العائلة */
const variantIndex = computed(() => {
  const index = new Map<string, FamilyVariant>();
  const attrs = family.value?.attributes ?? [];
  for (const variant of family.value?.variants ?? []) {
    index.set(attrs.map((a) => variant.values[a.id]).join("|"), variant);
  }
  return index;
});

/**
 * خاصية واحدة: صف واحد. خاصيتان: صفوف × أعمدة. ثلاث: قسم لكل قيمة من الأولى
 * وفيه مصفوفة الأخريين.
 */
const matrix = computed(() => {
  const attrs = family.value?.attributes ?? [];
  const count = attrs.length;
  const colAttr = attrs[count - 1] ?? { id: "", name: "", values: [] };
  const rowAttr = count >= 2 ? attrs[count - 2]! : null;
  const sections =
    count === 3
      ? attrs[0]!.values.map((v) => ({ key: v.id, title: v.value, fixed: [v.id] }))
      : [{ key: "all", title: "", fixed: [] as string[] }];
  const rows: (AttributeValue | null)[] = rowAttr ? rowAttr.values : [null];
  return { sections, rowAttr, colAttr, rows };
});

const cellOf = (
  fixed: string[],
  row: AttributeValue | null,
  col: AttributeValue,
): FamilyVariant | undefined =>
  variantIndex.value.get(
    [...fixed, ...(row ? [row.id] : []), col.id].join("|"),
  );

const cellTitle = (variant: FamilyVariant) =>
  [variant.sku, variant.barcode, variant.isActive ? "" : "موقوف"]
    .filter(Boolean)
    .join(" · ");

// ─── عائلة جديدة ──────────────────────────────────────────────────────────────
const showCreate = ref(false);
const saving = ref(false);
const emptyCreate = () => ({
  name: "",
  skuBase: "",
  categoryId: "",
  baseUnitId: catalog.units.find((u) => u.isActive)?.id ?? "",
  taxRateId:
    catalog.taxRates.find((t) => t.isDefault)?.id ?? catalog.taxRates[0]?.id ?? "",
  salePrice: "" as number | "",
  priceIncludesTax: true,
});
const createForm = reactive(emptyCreate());
/** الخصائص المختارة بترتيب اختيارها ← قيمها */
const picked = reactive<Record<string, Set<string>>>({});
const pickedOrder = ref<string[]>([]);
const pickedCount = computed(() => pickedOrder.value.length);

const toggleAttribute = (id: string) => {
  if (picked[id]) {
    delete picked[id];
    pickedOrder.value = pickedOrder.value.filter((x) => x !== id);
  } else {
    picked[id] = new Set();
    pickedOrder.value.push(id);
  }
};
const toggleValue = (attributeId: string, valueId: string) => {
  const set = picked[attributeId];
  if (!set) return;
  if (set.has(valueId)) set.delete(valueId);
  else set.add(valueId);
};
const combinationCount = computed(() => {
  if (!pickedOrder.value.length) return 0;
  return pickedOrder.value.reduce((n, id) => n * (picked[id]?.size ?? 0), 1);
});

const openCreate = async () => {
  await Promise.all([catalog.fetchSettings(), catalog.fetchAttributes()]);
  Object.assign(createForm, emptyCreate());
  for (const id of Object.keys(picked)) delete picked[id];
  pickedOrder.value = [];
  showCreate.value = true;
};
const closeCreate = () => {
  if (!saving.value) showCreate.value = false;
};

const submitCreate = async () => {
  saving.value = true;
  try {
    const created = await catalog.createFamily({
      name: createForm.name.trim(),
      skuBase: createForm.skuBase || undefined,
      template: {
        categoryId: createForm.categoryId || null,
        baseUnitId: createForm.baseUnitId,
        taxRateId: createForm.taxRateId || undefined,
        salePrice: Number(createForm.salePrice) || 0,
        priceIncludesTax: createForm.priceIncludesTax,
      },
      attributes: pickedOrder.value.map((id) => {
        // ترتيب القيم كترتيب الخاصية لا كترتيب الضغط
        const order = catalog.attributes.find((a) => a.id === id)?.values ?? [];
        return {
          attributeId: id,
          valueIds: order.filter((v) => picked[id]!.has(v.id)).map((v) => v.id),
        };
      }),
    });
    toast.success(`أُنشئ ${formatNumber(created.variants.length)} صنفاً`);
    showCreate.value = false;
    await list.load(1);
    family.value = created;
    drawerOpen.value = true;
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر إنشاء العائلة"));
  } finally {
    saving.value = false;
  }
};

// ─── قيم جديدة ────────────────────────────────────────────────────────────────
const showAddValues = ref(false);
const addPicked = reactive<Record<string, Set<string>>>({});
const addPrice = ref<number | "">("");

/** كل قيم الخاصية (لا المستخدمة وحدها) لاختيار الجديد منها */
const familyAttributes = computed(() =>
  (family.value?.attributes ?? []).map(
    (a) => catalog.attributes.find((x) => x.id === a.id) ?? a,
  ),
);
const toggleAddValue = (attributeId: string, valueId: string) => {
  const set = addPicked[attributeId] ?? (addPicked[attributeId] = new Set());
  if (set.has(valueId)) set.delete(valueId);
  else set.add(valueId);
};
const newCombinationCount = computed(() => {
  const attrs = family.value?.attributes ?? [];
  if (!attrs.length) return 0;
  let combos: string[][] = [[]];
  for (const a of attrs) {
    const values = [...(addPicked[a.id] ?? [])];
    combos = combos.flatMap((c) => values.map((v) => [...c, v]));
  }
  return combos.filter((c) => !variantIndex.value.has(c.join("|"))).length;
});

const openAddValues = async () => {
  await catalog.fetchAttributes();
  for (const id of Object.keys(addPicked)) delete addPicked[id];
  for (const a of family.value?.attributes ?? []) {
    addPicked[a.id] = new Set(a.values.map((v) => v.id));
  }
  addPrice.value = "";
  showAddValues.value = true;
};

const submitAddValues = async () => {
  if (!family.value) return;
  saving.value = true;
  try {
    const before = family.value.variants.length;
    const updated = await catalog.addVariants(family.value.id, {
      attributes: family.value.attributes.map((a) => ({
        attributeId: a.id,
        valueIds: [...(addPicked[a.id] ?? [])],
      })),
      salePrice: addPrice.value === "" ? undefined : Number(addPrice.value),
    });
    family.value = updated;
    toast.success(`أُضيف ${formatNumber(updated.variants.length - before)} صنفاً`);
    showAddValues.value = false;
    await list.load();
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر إضافة المتغيرات"));
  } finally {
    saving.value = false;
  }
};

// ─── تعديل الكل ───────────────────────────────────────────────────────────────
const showEdit = ref(false);
const editForm = reactive({
  name: "",
  salePrice: "" as number | "",
  status: "" as "" | "on" | "off",
});
const openEditFamily = () => {
  Object.assign(editForm, {
    name: family.value?.name ?? "",
    salePrice: "",
    status: "",
  });
  showEdit.value = true;
};
const submitEdit = async () => {
  if (!family.value) return;
  saving.value = true;
  try {
    family.value = await catalog.updateFamily(family.value.id, {
      name: editForm.name.trim(),
      salePrice:
        editForm.salePrice === "" ? undefined : Number(editForm.salePrice),
      isActive: editForm.status === "" ? undefined : editForm.status === "on",
    });
    toast.success("تم تحديث المتغيرات");
    showEdit.value = false;
    await list.load();
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر الحفظ"));
  } finally {
    saving.value = false;
  }
};

// ─── الحذف ────────────────────────────────────────────────────────────────────
const showDelete = ref(false);
const removeFamily = async () => {
  if (!family.value) return;
  saving.value = true;
  try {
    await catalog.removeFamily(family.value.id);
    toast.success("حُذفت العائلة ومتغيراتها");
    showDelete.value = false;
    drawerOpen.value = false;
    family.value = null;
    await list.reloadAfterRemoval();
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر الحذف"));
  } finally {
    saving.value = false;
  }
};

onMounted(async () => {
  try {
    await Promise.all([
      catalog.fetchSettings(),
      catalog.fetchAttributes(),
      list.load(1),
    ]);
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر تحميل البيانات"));
  }
});
</script>

<style lang="scss" scoped>
.filters {
  margin-bottom: $space-4;
}

.clickable-row {
  cursor: pointer;
}

.family-meta {
  display: flex;
  flex-wrap: wrap;
  gap: $space-4;
  margin-bottom: $space-4;
  font-size: $font-size-sm;
  color: $stb-text-secondary;
}

.matrix-section {
  margin-bottom: $space-5;

  &__title {
    margin: 0 0 $space-2;
    font-size: $font-size-sm;
    font-weight: 700;
  }
}

.matrix {
  width: 100%;
  border-collapse: collapse;
  font-size: $font-size-sm;

  th,
  td {
    padding: $space-2;
    text-align: center;
    border: 1px solid $stb-border;
  }

  thead th,
  tbody th {
    font-weight: 600;
    background: $stb-surface-2;
  }

  td.is-off {
    opacity: 0.45;
  }
}

.matrix-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
  color: inherit;
  text-decoration: none;

  span {
    font-size: $font-size-xs;
    color: $stb-text-secondary;
  }

  &__zero {
    color: $stb-danger !important;
  }

  &--empty {
    color: $stb-text-muted;
  }

  &:hover strong {
    color: $stb-accent;
  }
}

.drawer-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: $space-2;
}

.attr-pick {
  display: flex;
  flex-direction: column;
  gap: $space-2;
  padding: $space-3;
  border: 1px solid $stb-border;
  border-radius: $radius-md;

  &.is-on {
    border-color: $stb-accent;
  }
}

.value-toggles {
  display: flex;
  flex-wrap: wrap;
  gap: $space-2;
}

.value-toggle {
  padding: 4px $space-3;
  font-family: inherit;
  font-size: $font-size-sm;
  color: $stb-text-secondary;
  background: $stb-surface;
  border: 1px solid $stb-border;
  border-radius: $radius-full;
  cursor: pointer;

  &.is-on {
    color: #fff;
    background: $stb-accent;
    border-color: $stb-accent;
  }
}

.combo-count {
  font-size: $font-size-sm;
  color: $stb-text-secondary;
}

.text-danger {
  color: $stb-danger;
}
</style>
