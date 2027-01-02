// stores/tenants.ts
import { defineStore } from "pinia";
import { ref } from "vue";
import { useApi } from "../composables/useApi";

import type { CountryChangePreview } from "@/types/countries";
import type { Tenant, TenantResetPreview, TenantResetResult } from "@/types";

export type { Tenant };

export const useTenantStore = defineStore("tenants", () => {
  const api = useApi();
  const tenants = ref<Tenant[]>([]);
  const loading = ref(false);
  const error = ref<string | null>(null);

  // جلب كل الشركات
  const fetchAll = async () => {
    loading.value = true;
    error.value = null;
    try {
      // المسار حسب الـ API المرفق: GET /tenants
      const res = await api.get<Tenant[]>("/tenants");
      tenants.value = res.data;
    } catch (e) {
      error.value = getErrorMessage(e);
    } finally {
      loading.value = false;
    }
  };

  // إضافة شركة جديدة
  const create = async (data: Partial<Tenant>) => {
    // POST /tenants
    const res = await api.post<Tenant>("/tenants", data);
    tenants.value.unshift(res.data);
    return res.data;
  };

  // تحديث شركة
  const update = async (id: string, data: Partial<Tenant>) => {
    // PATCH /tenants/:id
    const res = await api.patch<Tenant>(`/tenants/${id}`, data);
    const index = tenants.value.findIndex((t) => t.id === id);
    if (index !== -1) {
      // ردّ التعديل بلا حالة الاشتراك: تبقى الحالة المعروضة كما هي
      tenants.value[index] = { ...tenants.value[index], ...res.data };
    }
    return res.data;
  };

  /** ما يمنع نقل الشركة لدولة أخرى وما يحتاج مراجعة بعده */
  const countryChange = async (id: string, to: string) =>
    (await api.get<CountryChangePreview>(`/tenants/${id}/country-change/${to}`))
      .data;

  // حذف شركة
  const deleteTenant = async (id: string) => {
    // DELETE /tenants/:id
    await api.del(`/tenants/${id}`);
    tenants.value = tenants.value.filter((t) => t.id !== id);
  };

  // تصفير حساب شركة (مالك المنصة): المعاينة ثم التنفيذ باسمها وكلمة مروره
  const resetPreview = async (id: string) =>
    (await api.get<TenantResetPreview>(`/tenants/${id}/reset-preview`)).data;

  const resetAccount = async (
    id: string,
    payload: { confirmName: string; password: string },
  ) =>
    (await api.post<TenantResetResult>(`/tenants/${id}/reset`, payload)).data;

  const reset = () => {
    tenants.value = [];
    loading.value = false;
    error.value = null;
  };

  return {
    tenants,
    loading,
    error,
    fetchAll,
    create,
    update,
    countryChange,
    delete: deleteTenant, // rename for clarity in component
    resetPreview,
    resetAccount,
    reset,
  };
});
