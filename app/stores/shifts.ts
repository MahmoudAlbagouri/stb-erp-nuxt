// stores/shifts.ts
// الورديات وجدول الدوام: مواعيد الوردية (بفترتين، مرنة، باستراحة، يوم قصير،
// رمضان)، والتناوب، وتعيين الموظفين بتاريخ سريان.
import { defineStore } from "pinia";
import { ref } from "vue";
import { useApi } from "../composables/useApi";
import type { ShiftAssignment, ShiftRotation } from "@/types";

/** موعد يوم بعينه من الأسبوع */
export interface WeekdayTime {
  start: string;
  end: string;
}

export interface Shift {
  id: string;
  name: string;
  startTime: string; // "HH:mm"
  endTime: string; // "HH:mm"
  gracePeriod: number;
  /** أيام راحتها (0 = الأحد)؛ null = أيام راحة الشركة، [] = كل الأسبوع */
  offDays?: number[] | null;
  /** استراحة غير مدفوعة تُخصم من يوم أطول من خمس ساعات */
  breakMinutes?: number;
  /** الفترة الثانية لوردية مقسومة */
  secondStart?: string | null;
  secondEnd?: string | null;
  /** موعد مختلف ليوم من الأسبوع (المفتاح 0 = الأحد) */
  weekdayTimes?: Partial<Record<string, WeekdayTime>> | null;
  /** موعد رمضان (يسري في الفترات الخاصة من إعدادات الحضور) */
  ramadanStart?: string | null;
  ramadanEnd?: string | null;
  /** مرنة: يحضر بين البداية وآخر موعد، ويعمل الدقائق المطلوبة */
  flexible?: boolean;
  latestStart?: string | null;
  requiredMinutes?: number | null;
  tenantId: string;
  createdAt: string;
}

export interface CreateShiftPayload {
  name: string;
  startTime: string;
  endTime: string;
  gracePeriod: number;
  offDays?: number[] | null;
  breakMinutes?: number;
  secondStart?: string | null;
  secondEnd?: string | null;
  weekdayTimes?: Partial<Record<string, WeekdayTime>> | null;
  ramadanStart?: string | null;
  ramadanEnd?: string | null;
  flexible?: boolean;
  latestStart?: string | null;
  requiredMinutes?: number | null;
}

export type UpdateShiftPayload = Partial<CreateShiftPayload> & {
  /** المواعيد الجديدة تسري من هذا اليوم (اليوم أو قبله إن لم يُقفل) */
  applyFrom?: string;
};

export interface RotationPayload {
  name: string;
  cycle: (string | null)[];
  anchorDate: string;
}

export interface AssignPayload {
  employeeIds: string[];
  shiftId?: string | null;
  rotationId?: string | null;
  effectiveFrom: string;
  note?: string;
}

export const useShiftsStore = defineStore("shifts", () => {
  const api = useApi();

  const shifts = ref<Shift[]>([]);
  const rotations = ref<ShiftRotation[]>([]);
  const loading = ref(false);
  const error = ref<string | null>(null);

  const fetchAll = async () => {
    loading.value = true;
    error.value = null;
    try {
      const res = await api.get<Shift[]>("/shifts");
      shifts.value = res.data;
    } catch (e) {
      error.value = getErrorMessage(e);
    } finally {
      loading.value = false;
    }
  };

  const create = async (payload: CreateShiftPayload) => {
    const res = await api.post<Shift>("/shifts", payload);
    shifts.value.unshift(res.data);
    return res.data;
  };

  const update = async (id: string, payload: UpdateShiftPayload) => {
    const res = await api.patch<Shift>(`/shifts/${id}`, payload);
    const idx = shifts.value.findIndex((s) => s.id === id);
    if (idx !== -1) shifts.value[idx] = res.data;
    return res.data;
  };

  // ─── التناوب ───

  const fetchRotations = async () => {
    rotations.value = (
      await api.get<ShiftRotation[]>("/attendance/rotations")
    ).data;
    return rotations.value;
  };

  const createRotation = async (payload: RotationPayload) => {
    const res = await api.post<ShiftRotation>("/attendance/rotations", payload);
    await fetchRotations();
    return res.data;
  };

  const updateRotation = async (
    id: string,
    payload: Partial<RotationPayload>,
  ) => {
    const res = await api.patch<ShiftRotation>(
      `/attendance/rotations/${id}`,
      payload,
    );
    await fetchRotations();
    return res.data;
  };

  const removeRotation = async (id: string) => {
    await api.del(`/attendance/rotations/${id}`);
    rotations.value = rotations.value.filter((r) => r.id !== id);
  };

  // ─── التعيين بتاريخ سريان ───

  /** سجل دوام موظف، الأحدث أولاً */
  const fetchAssignments = async (employeeId: string) =>
    (
      await api.get<ShiftAssignment[]>(
        `/attendance/shift-assignments${toQueryString({ employeeId })}`,
      )
    ).data;

  const assign = async (payload: AssignPayload) =>
    (
      await api.post<{ assigned: number; effectiveFrom: string }>(
        "/attendance/shift-assignments",
        payload,
      )
    ).data;

  /** تعيين لم يبدأ بعد فقط */
  const removeAssignment = async (id: string) => {
    await api.del(`/attendance/shift-assignments/${id}`);
  };

  const reset = () => {
    shifts.value = [];
    rotations.value = [];
    loading.value = false;
    error.value = null;
  };

  return {
    shifts,
    rotations,
    loading,
    error,
    fetchAll,
    create,
    update,
    fetchRotations,
    createRotation,
    updateRotation,
    removeRotation,
    fetchAssignments,
    assign,
    removeAssignment,
    reset,
  };
});
