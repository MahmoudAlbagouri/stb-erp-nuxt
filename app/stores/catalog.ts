// stores/catalog.ts — موديول الأصناف: المنتجات + التصنيفات + الوحدات + الضرائب
// + الخصائص وعائلات المتغيرات + الباركود الداخلي
import { defineStore } from "pinia";
import { ref } from "vue";
import { useApi } from "../composables/useApi";
import type {
  AttributePayload,
  CategoryPayload,
  CreateFamilyPayload,
  FamilyAttributeChoice,
  FamilyView,
  Paginated,
  Product,
  ProductAttribute,
  ProductFamily,
  ProductCategory,
  ProductFilters,
  ProductPayload,
  TaxRate,
  TaxRatePayload,
  Unit,
  UnitPayload,
} from "@/types/catalog";

const BASE = "/catalog";

export const useCatalogStore = defineStore("catalog", () => {
  const api = useApi();

  // ─── الأصناف (القائمة مُرقَّمة من السيرفر) ─────────────────────────────────
  const products = ref<Product[]>([]);
  const total = ref(0);
  const page = ref(1);
  const totalPages = ref(1);
  const loading = ref(false);

  const fetchProducts = async (filters: ProductFilters = {}) => {
    loading.value = true;
    try {
      const res = await api.get<Paginated<Product>>(
        `${BASE}/products${toQueryString(filters)}`,
      );
      products.value = res.data.data;
      total.value = res.data.total;
      page.value = res.data.page;
      totalPages.value = Math.max(res.data.totalPages, 1);
    } finally {
      loading.value = false;
    }
  };

  const getProduct = async (id: string) =>
    (await api.get<Product>(`${BASE}/products/${id}`)).data;

  const createProduct = async (payload: ProductPayload) =>
    (await api.post<Product>(`${BASE}/products`, payload)).data;

  const updateProduct = async (id: string, payload: Partial<ProductPayload>) =>
    (await api.patch<Product>(`${BASE}/products/${id}`, payload)).data;

  const removeProduct = async (id: string) => {
    await api.del(`${BASE}/products/${id}`);
  };

  /** باركود داخلي (EAN-13 يبدأ بـ 040) لكل صنف بلا باركود — للملصقات */
  const generateBarcodes = async (productIds: string[]) =>
    (
      await api.post<{ generated: number; products: Product[] }>(
        `${BASE}/products/barcodes/generate`,
        { productIds },
      )
    ).data;

  // ─── الخصائص (المقاس، اللون) ──────────────────────────────────────────────
  const attributes = ref<ProductAttribute[]>([]);
  const fetchAttributes = async () => {
    attributes.value = (
      await api.get<ProductAttribute[]>(`${BASE}/attributes`)
    ).data;
    return attributes.value;
  };
  const attributeApi = {
    create: async (payload: AttributePayload) => {
      const res = await api.post<ProductAttribute>(`${BASE}/attributes`, payload);
      await fetchAttributes();
      return res.data;
    },
    update: async (id: string, payload: AttributePayload) => {
      const res = await api.patch<ProductAttribute>(
        `${BASE}/attributes/${id}`,
        payload,
      );
      await fetchAttributes();
      return res.data;
    },
    remove: async (id: string) => {
      await api.del(`${BASE}/attributes/${id}`);
      await fetchAttributes();
    },
  };

  // ─── عائلات المتغيرات ─────────────────────────────────────────────────────
  const fetchFamilies = async (
    filters: { search?: string; page?: number; limit?: number } = {},
  ) =>
    (
      await api.get<Paginated<ProductFamily>>(
        `${BASE}/families${toQueryString(filters)}`,
      )
    ).data;
  const getFamily = async (id: string) =>
    (await api.get<FamilyView>(`${BASE}/families/${id}`)).data;
  const createFamily = async (payload: CreateFamilyPayload) =>
    (await api.post<FamilyView>(`${BASE}/families`, payload)).data;
  const addVariants = async (
    id: string,
    payload: { attributes: FamilyAttributeChoice[]; salePrice?: number },
  ) =>
    (await api.post<FamilyView>(`${BASE}/families/${id}/variants`, payload))
      .data;
  const updateFamily = async (
    id: string,
    payload: { name?: string; salePrice?: number; isActive?: boolean },
  ) => (await api.patch<FamilyView>(`${BASE}/families/${id}`, payload)).data;
  const removeFamily = async (id: string) => {
    await api.del(`${BASE}/families/${id}`);
  };

  // ─── الإعدادات (قوائم صغيرة تُحمَّل كاملة وتُستخدم في النماذج) ──────────────
  const categories = ref<ProductCategory[]>([]);
  const units = ref<Unit[]>([]);
  const taxRates = ref<TaxRate[]>([]);
  const settingsLoaded = ref(false);
  const settingsLoading = ref(false);

  const fetchSettings = async (force = false) => {
    if (settingsLoaded.value && !force) return;
    settingsLoading.value = true;
    try {
      const [c, u, t] = await Promise.all([
        api.get<ProductCategory[]>(`${BASE}/categories`),
        api.get<Unit[]>(`${BASE}/units`),
        api.get<TaxRate[]>(`${BASE}/tax-rates`),
      ]);
      categories.value = c.data;
      units.value = u.data;
      taxRates.value = t.data;
      settingsLoaded.value = true;
    } finally {
      settingsLoading.value = false;
    }
  };

  /** عمليات CRUD متطابقة للتصنيفات/الوحدات/الضرائب */
  const settingsCrud = <T extends { id: string }, P>(resource: string) => ({
    create: async (payload: P) => {
      const res = await api.post<T>(`${BASE}/${resource}`, payload);
      await fetchSettings(true);
      return res.data;
    },
    update: async (id: string, payload: P) => {
      const res = await api.patch<T>(`${BASE}/${resource}/${id}`, payload);
      await fetchSettings(true);
      return res.data;
    },
    remove: async (id: string) => {
      await api.del(`${BASE}/${resource}/${id}`);
      await fetchSettings(true);
    },
  });

  const categoryApi = settingsCrud<ProductCategory, CategoryPayload>(
    "categories",
  );
  const unitApi = settingsCrud<Unit, UnitPayload>("units");
  const taxRateApi = settingsCrud<TaxRate, TaxRatePayload>("tax-rates");

  const reset = () => {
    products.value = [];
    total.value = 0;
    page.value = 1;
    totalPages.value = 1;
    categories.value = [];
    units.value = [];
    taxRates.value = [];
    attributes.value = [];
    settingsLoaded.value = false;
    loading.value = false;
    settingsLoading.value = false;
  };

  return {
    products,
    total,
    page,
    totalPages,
    loading,
    fetchProducts,
    getProduct,
    createProduct,
    updateProduct,
    removeProduct,
    generateBarcodes,
    attributes,
    fetchAttributes,
    attributeApi,
    fetchFamilies,
    getFamily,
    createFamily,
    addVariants,
    updateFamily,
    removeFamily,
    categories,
    units,
    taxRates,
    settingsLoaded,
    settingsLoading,
    fetchSettings,
    categoryApi,
    unitApi,
    taxRateApi,
    reset,
  };
});
