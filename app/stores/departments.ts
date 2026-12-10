// stores/departments.ts
// الأقسام: القائمة البسيطة (نماذج الموظف والإشعارات)، ولوحة الأقسام برؤسائها
// (صفحة الأقسام ولوحة إعدادات الموارد البشرية).
import { defineStore } from "pinia";
import { ref } from "vue";
import { useApi } from "../composables/useApi";

import type { Department } from "@/types";
import type { AutoAssignItem, DepartmentsOverview } from "@/types/hr";

export type { Department };

export interface CreateDepartmentPayload {
  name: string;
  /** #RRGGBB؛ null = لون تلقائي */
  color?: string | null;
}

export type UpdateDepartmentPayload = Partial<CreateDepartmentPayload>;

export const useDepartmentsStore = defineStore("departments", () => {
  const api = useApi();

  const departments = ref<Department[]>([]);
  const departmentsWithCounts = ref<Department[]>([]);
  const overview = ref<DepartmentsOverview | null>(null);
  const loading = ref(false);
  const error = ref<string | null>(null);

  const fetchAll = async () => {
    loading.value = true;
    error.value = null;
    try {
      const res = await api.get<Department[]>("/departments");
      departments.value = res.data;
    } catch (e) {
      error.value = getErrorMessage(e);
    } finally {
      loading.value = false;
    }
  };

  const fetchStats = async () => {
    loading.value = true;
    error.value = null;
    try {
      const res = await api.get<Department[]>("/departments/stats");
      departmentsWithCounts.value = res.data;
    } catch (e) {
      error.value = getErrorMessage(e);
    } finally {
      loading.value = false;
    }
  };

  /** الأقسام ورؤساؤها ومن يستطيع منهم أن يعتمد، وحالة خيار الشركة */
  const fetchOverview = async () => {
    const res = await api.get<DepartmentsOverview>("/departments/overview");
    overview.value = res.data;
    return res.data;
  };

  const create = async (payload: CreateDepartmentPayload) => {
    const res = await api.post<Department>("/departments", payload);
    departments.value.unshift(res.data);
    return res.data;
  };

  const update = async (id: string, payload: UpdateDepartmentPayload) => {
    const res = await api.patch<Department>(`/departments/${id}`, payload);
    const idx = departments.value.findIndex((d) => d.id === id);
    if (idx !== -1) departments.value[idx] = res.data;
    return res.data;
  };

  /** رئيس القسم (صلاحية تعديل الهيكل)؛ null لإزالته */
  const setHead = async (id: string, managerId: string | null) => {
    await api.patch(`/org-chart/departments/${id}`, { managerId });
  };

  const remove = async (id: string) => {
    await api.del(`/departments/${id}`);
    departments.value = departments.value.filter((d) => d.id !== id);
  };

  /** من سيوضع تحت رئيس قسمه (بلا حفظ) */
  const autoAssignPreview = async (overwrite: boolean) =>
    (
      await api.post<AutoAssignItem[]>("/org-chart/auto-assign/preview", {
        overwrite,
      })
    ).data;

  /** يجعل رئيس القسم مديراً مباشراً لمن بلا مدير (أو للجميع مع overwrite) */
  const autoAssign = async (overwrite: boolean) =>
    (
      await api.post<{ moved: number }>("/org-chart/auto-assign", {
        overwrite,
      })
    ).data.moved;

  const reset = () => {
    departments.value = [];
    departmentsWithCounts.value = [];
    overview.value = null;
    loading.value = false;
    error.value = null;
  };

  return {
    departments,
    departmentsWithCounts,
    overview,
    loading,
    error,
    fetchAll,
    fetchStats,
    fetchOverview,
    create,
    update,
    setHead,
    remove,
    autoAssignPreview,
    autoAssign,
    reset,
  };
});
