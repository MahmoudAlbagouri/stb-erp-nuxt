// stores/employees.ts
import { defineStore } from "pinia";
import { ref } from "vue";
import { useApi } from "../composables/useApi";
import type {
  Employee,
  CreateEmployeePayload,
  EmployeeOption,
  OffboardingChecklist,
  TerminateEmployeePayload,
  TerminationView,
  UpdateEmployeePayload,
} from "@/types";

/** فلاتر صفحة الموظفين (تُرسل كـ query params) */
export type EmployeeFilters = Record<string, QueryValue>;

export const useEmployeesStore = defineStore("employees", () => {
  const api = useApi();
  const employees = ref<Employee[]>([]);
  const loading = ref(false);
  const error = ref<string | null>(null);

  const fetchAll = async () => {
    loading.value = true;
    error.value = null;
    try {
      const res = await api.get<Employee[]>("/employees");
      employees.value = res.data;
    } catch (e) {
      error.value = getErrorMessage(e);
    } finally {
      loading.value = false;
    }
  };

  // ─── قائمة الاختيار: لكل نموذج يختار موظفاً، ولو بلا صلاحية «عرض الموظفين» ───
  const options = ref<EmployeeOption[]>([]);
  const optionsLoaded = ref(false);
  const optionsLoading = ref(false);
  /** سبب عدم تحميلها: يظهر تحت حقل الاختيار بدل قائمة فارغة */
  const optionsError = ref<string | null>(null);

  const fetchOptions = async (force = false) => {
    if (optionsLoading.value || (optionsLoaded.value && !force)) return;
    optionsLoading.value = true;
    optionsError.value = null;
    try {
      options.value = (
        await api.get<EmployeeOption[]>("/employees/options")
      ).data;
      optionsLoaded.value = true;
    } catch (e) {
      optionsError.value = getErrorMessage(e, "تعذّر تحميل قائمة الموظفين");
    } finally {
      optionsLoading.value = false;
    }
  };
  /** تغيّر الموظفون: تُحمَّل من جديد عند أول حقل اختيار */
  const staleOptions = () => {
    optionsLoaded.value = false;
  };

  const getById = async (id: string) => {
    const res = await api.get<Employee>(`/employees/${id}`);
    return res.data;
  };

  const create = async (payload: CreateEmployeePayload) => {
    // كود الموظف يولّده الباك إند
    const { employeeCode: _code, ...cleanPayload } = payload;
    const res = await api.post<Employee>("/employees", cleanPayload);
    employees.value.unshift(res.data);
    staleOptions();
    return res.data;
  };

  const update = async (id: string, payload: UpdateEmployeePayload) => {
    const { employeeCode: _code, ...cleanPayload } = payload;
    const res = await api.patch<Employee>(`/employees/${id}`, cleanPayload);

    const idx = employees.value.findIndex((e: Employee) => e.id === id);
    if (idx !== -1) employees.value[idx] = res.data;
    staleOptions();

    return res.data;
  };

  // ─── إنهاء الخدمة: آخر يوم عمل وسببه، وما بقي لإخلاء الطرف ───
  const terminate = async (id: string, payload: TerminateEmployeePayload) => {
    const res = await api.post<TerminationView>(
      `/employees/${id}/terminate`,
      payload,
    );
    staleOptions();
    return res.data;
  };

  const cancelTermination = async (id: string) => {
    const res = await api.del<TerminationView>(`/employees/${id}/terminate`);
    staleOptions();
    return res.data;
  };

  const offboarding = async (id: string) => {
    const res = await api.get<OffboardingChecklist>(
      `/employees/${id}/offboarding`,
    );
    return res.data;
  };

  /** فك ربط الجوال: البصمة التالية تربط جواله الجديد */
  const unbindMobileDevice = async (id: string) => {
    await api.del(`/attendance/mobile-devices/${id}`);
  };

  const remove = async (id: string) => {
    await api.del(`/employees/${id}`);
    employees.value = employees.value.filter((e: Employee) => e.id !== id);
    staleOptions();
  };

  const exportData = async (type: "excel" | "pdf") => {
    await api.download(
      `/employees/export/${type}`,
      `employees_report_${todayStamp()}.${reportExtension(type)}`,
    );
  };

  const exportSingle = async (id: string, type: "excel" | "pdf") => {
    await api.download(
      `/employees/${id}/export/${type}`,
      `employee_profile_${id}_${todayStamp()}.${reportExtension(type)}`,
    );
  };

  const exportFiltered = async (
    type: "excel" | "pdf",
    filters: EmployeeFilters,
  ) => {
    await api.download(
      `/employees/export-filtered/${type}${toQueryString(filters)}`,
      `employees_filtered_${todayStamp()}.${reportExtension(type)}`,
    );
  };

  const reset = () => {
    employees.value = [];
    options.value = [];
    optionsLoaded.value = false;
    optionsLoading.value = false;
    optionsError.value = null;
    loading.value = false;
    error.value = null;
  };

  return {
    employees,
    loading,
    error,
    fetchAll,
    options,
    optionsLoaded,
    optionsLoading,
    optionsError,
    fetchOptions,
    staleOptions,
    getById,
    create,
    update,
    remove,
    unbindMobileDevice,
    terminate,
    cancelTermination,
    offboarding,
    exportData,
    exportSingle,
    exportFiltered,
    reset,
  };
});
