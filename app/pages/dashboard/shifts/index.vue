<!-- pages/dashboard/shifts/index.vue -->
<!-- أوقات العمل: الورديات بأشكالها، ودورات التناوب، وتعيين الدوام بتاريخ سريان. -->
<template>
  <div class="page-container">
    <div class="page-header">
      <div class="page-header__title">
        <h1>أوقات العمل</h1>
        <p>الورديات ودورات التناوب وتعيين دوام الموظفين</p>
      </div>
      <div v-if="tab === 'shifts'" class="page-header__actions">
        <HrViewSwitch v-model="view" />
        <button
          v-can="'create_shift'"
          class="btn btn--primary"
          @click="openModal(null)"
        >
          <Plus :size="18" />
          <span>إضافة وردية</span>
        </button>
      </div>
    </div>

    <div class="tabs-nav">
      <button
        :class="['tab-btn', { active: tab === 'shifts' }]"
        @click="tab = 'shifts'"
      >
        <Clock :size="18" /> الورديات
      </button>
      <button
        v-feature="'attendance_module'"
        :class="['tab-btn', { active: tab === 'rotations' }]"
        @click="tab = 'rotations'"
      >
        <Repeat :size="18" /> التناوب
      </button>
      <button
        v-feature="'attendance_module'"
        :class="['tab-btn', { active: tab === 'assign' }]"
        @click="tab = 'assign'"
      >
        <CalendarClock :size="18" /> تعيين الدوام
      </button>
    </div>

    <RotationsPanel v-if="tab === 'rotations'" />
    <AssignmentsPanel v-if="tab === 'assign'" />

    <template v-if="tab === 'shifts'">
      <div v-if="store.loading" class="empty-state">
        <div class="spinner spinner--lg" />
      </div>

      <div v-else-if="!store.shifts.length" class="card empty-card">
        <div class="empty-state">
          <Clock :size="40" class="empty-icon" />
          <div class="empty-state__title">لا توجد ورديات بعد</div>
          <button
            v-can="'create_shift'"
            class="btn btn--primary mt-4"
            @click="openModal(null)"
          >
            <Plus :size="16" />
            إضافة وردية
          </button>
        </div>
      </div>

      <div v-else class="card table-card" :class="{ 'is-cards': view === 'cards' }">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>الوردية</th>
                <th>الموعد</th>
                <th>النوع</th>
                <th>السماح</th>
                <th>أيام الراحة</th>
                <th>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="shift in store.shifts" :key="shift.id">
                <td class="shift-name-cell">
                  <Clock :size="14" class="inline-icon" />
                  {{ shift.name }}
                </td>
                <td>
                  <div dir="ltr" class="times">{{ timesOf(shift) }}</div>
                  <div v-for="line in extrasOf(shift)" :key="line" class="extra">
                    {{ line }}
                  </div>
                </td>
                <td>
                  <span :class="['badge', kindOf(shift).badge]">
                    {{ kindOf(shift).label }}
                  </span>
                </td>
                <td>{{ shift.gracePeriod }} دقيقة</td>
                <td>
                  {{
                    shift.offDays == null
                      ? "أيام راحة الشركة"
                      : shift.offDays.length
                        ? weekdaysText(shift.offDays)
                        : "تعمل كل الأسبوع"
                  }}
                </td>
                <td>
                  <button
                    v-can="'update_shift'"
                    class="btn btn--sm btn--ghost"
                    @click="openModal(shift)"
                  >
                    <Pencil :size="14" />
                    تعديل
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>

    <ShiftFormModal
      :open="modalOpen"
      :shift="editing"
      @close="modalOpen = false"
    />
  </div>
</template>

<script setup lang="ts">
import HrViewSwitch from "@/components/hr/HrViewSwitch.vue";
import { useViewMode } from "@/composables/useViewMode";
import { onMounted, ref } from "vue";
import {
  CalendarClock,
  Clock,
  Pencil,
  Plus,
  Repeat,
} from "lucide-vue-next";
import { useShiftsStore, type Shift } from "@/stores/shifts";
import ShiftFormModal from "@/components/shifts/ShiftFormModal.vue";
import RotationsPanel from "@/components/shifts/RotationsPanel.vue";
import AssignmentsPanel from "@/components/shifts/AssignmentsPanel.vue";

definePageMeta({ middleware: "auth" });

const view = useViewMode("shifts");

const store = useShiftsStore();
const tab = ref<"shifts" | "rotations" | "assign">("shifts");
const modalOpen = ref(false);
const editing = ref<Shift | null>(null);

const hhmm = (value?: string | null) => (value ?? "").slice(0, 5);

const timesOf = (shift: Shift) => {
  const first = `${hhmm(shift.startTime)} - ${hhmm(shift.endTime)}`;
  return shift.secondStart
    ? `${first} / ${hhmm(shift.secondStart)} - ${hhmm(shift.secondEnd)}`
    : first;
};

/** سطور إضافية تحت الموعد: المرونة، الاستراحة، اليوم القصير، رمضان */
const extrasOf = (shift: Shift): string[] => {
  const lines: string[] = [];
  if (shift.flexible && shift.latestStart) {
    lines.push(
      `حضور حتى ${hhmm(shift.latestStart)} و${minutesText(shift.requiredMinutes ?? 0)} عمل`,
    );
  }
  if (shift.breakMinutes) lines.push(`استراحة ${shift.breakMinutes} د`);
  for (const [day, t] of Object.entries(shift.weekdayTimes ?? {})) {
    if (!t) continue;
    const label = WEEKDAYS.find((d) => d.value === Number(day))?.label;
    lines.push(`${label}: ${hhmm(t.start)} - ${hhmm(t.end)}`);
  }
  if (shift.ramadanStart) {
    lines.push(`رمضان: ${hhmm(shift.ramadanStart)} - ${hhmm(shift.ramadanEnd)}`);
  }
  return lines;
};

const kindOf = (shift: Shift) => {
  if (shift.flexible) return { label: "مرنة", badge: "badge--trial" };
  if (shift.secondStart) return { label: "بفترتين", badge: "badge--system" };
  return shift.endTime <= shift.startTime
    ? { label: "ليلية", badge: "badge--inactive" }
    : { label: "نهارية", badge: "badge--active" };
};

const openModal = (shift: Shift | null) => {
  editing.value = shift;
  modalOpen.value = true;
};

onMounted(() => {
  store.fetchAll();
});
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.page-header__actions {
  display: flex;
  gap: $space-2;
}
.tabs-nav {
  display: flex;
  gap: $space-4;
  margin-bottom: $space-6;
  border-bottom: 1px solid $stb-border;
}
.tab-btn {
  @include flex(row, center, center, $space-2);
  padding: $space-3 $space-6;
  background: transparent;
  border: none;
  color: $stb-text-secondary;
  font-family: $font-family;
  font-size: $font-size-base;
  font-weight: 600;
  cursor: pointer;
  position: relative;
  transition: all $transition-fast;
  &.active {
    color: $stb-accent;
    &::after {
      content: "";
      position: absolute;
      bottom: -1px;
      left: 0;
      width: 100%;
      height: 2px;
      background: $stb-accent;
    }
  }
  &:hover:not(.active) {
    color: $stb-text-primary;
  }
}
.empty-card .empty-state {
  padding: $space-10 $space-4;
}
.empty-icon {
  color: $stb-text-muted;
  opacity: 0.4;
  margin-bottom: $space-3;
}
.table-card {
  padding: 0;
  overflow: hidden;
}
.table-responsive {
  overflow-x: auto;
  @include scrollbar;
}
.shift-name-cell {
  @include flex(row, center, flex-start, $space-2);
  font-weight: 600;
  color: $stb-text-primary;
}
.inline-icon {
  flex-shrink: 0;
  color: $stb-accent;
}
.times {
  font-weight: 600;
  text-align: right;
}
.extra {
  font-size: $font-size-xs;
  color: $stb-text-muted;
}
.mt-4 {
  margin-top: $space-4 !important;
}
</style>
