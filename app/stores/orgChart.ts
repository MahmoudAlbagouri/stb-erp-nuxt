// stores/orgChart.ts — الهيكل التنظيمي: الشجرة وتعديلها، وتراجع آخر نقل
import { defineStore } from "pinia";
import { computed, ref } from "vue";
import { useApi } from "../composables/useApi";
import type { OrgChart, OrgNode } from "@/types/hr";

interface MoveRecord {
  /** من نُقل ومن كان مديره */
  items: { id: string; managerId: string | null }[];
  label: string;
}

const MAX_UNDO = 20;

export const useOrgChartStore = defineStore("orgChart", () => {
  const api = useApi();

  const chart = ref<OrgChart | null>(null);
  const loading = ref(false);
  const history = ref<MoveRecord[]>([]);

  const nodes = computed<OrgNode[]>(() => chart.value?.nodes ?? []);
  const byId = computed(() => new Map(nodes.value.map((n) => [n.id, n])));
  const departments = computed(() => chart.value?.departments ?? []);

  const fetch = async () => {
    loading.value = true;
    try {
      chart.value = (await api.get<OrgChart>("/org-chart")).data;
    } finally {
      loading.value = false;
    }
  };

  const sendMove = (employeeIds: string[], managerId: string | null) =>
    api.patch("/org-chart/move", { employeeIds, managerId });

  const applyMove = (ids: string[], managerId: string | null) => {
    for (const id of ids) {
      const node = byId.value.get(id);
      if (node) node.managerId = managerId;
    }
  };

  /** ينقل ويظهر فوراً، ويعود كما كان إن رفض السيرفر */
  const move = async (
    ids: string[],
    managerId: string | null,
    label: string,
  ) => {
    const items = ids.map((id) => ({
      id,
      managerId: byId.value.get(id)?.managerId ?? null,
    }));
    applyMove(ids, managerId);
    try {
      await sendMove(ids, managerId);
      history.value = [...history.value, { items, label }].slice(-MAX_UNDO);
    } catch (e) {
      for (const item of items) applyMove([item.id], item.managerId);
      throw e;
    }
  };

  /** تراجع عن آخر نقل */
  const undo = async () => {
    const last = history.value.at(-1);
    if (!last) return;
    const groups = new Map<string | null, string[]>();
    for (const { id, managerId } of last.items) {
      groups.set(managerId, [...(groups.get(managerId) ?? []), id]);
    }
    for (const [managerId, ids] of groups) {
      await sendMove(ids, managerId);
      applyMove(ids, managerId);
    }
    history.value = history.value.slice(0, -1);
  };

  const reorder = (employeeIds: string[]) =>
    api.patch("/org-chart/reorder", { employeeIds });

  const updateEmployee = async (
    id: string,
    payload: {
      jobTitle?: string;
      departmentId?: string | null;
      managerId?: string | null;
      photoFileId?: string | null;
    },
  ) => {
    await api.patch(`/org-chart/employees/${id}`, payload);
    await fetch();
  };

  const updateDepartment = async (
    id: string,
    payload: { managerId?: string | null; color?: string | null },
  ) => {
    await api.patch(`/org-chart/departments/${id}`, payload);
    await fetch();
  };

  const autoAssignPreview = async (overwrite: boolean) =>
    (
      await api.post<
        { employeeId: string; fullName: string; managerName: string }[]
      >("/org-chart/auto-assign/preview", { overwrite })
    ).data;

  const autoAssign = async (overwrite: boolean) => {
    const res = await api.post<{ moved: number }>("/org-chart/auto-assign", {
      overwrite,
    });
    await fetch();
    return res.data.moved;
  };

  const reset = () => {
    chart.value = null;
    history.value = [];
  };

  return {
    chart,
    loading,
    history,
    nodes,
    byId,
    departments,
    fetch,
    move,
    undo,
    reorder,
    updateEmployee,
    updateDepartment,
    autoAssignPreview,
    autoAssign,
    reset,
  };
});
