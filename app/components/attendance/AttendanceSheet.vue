<!--
  كشف الحضور الشهري: كل موظف بدوام يوماً بيوم بنفس أرقام المسير، ومجاميعه.
  مرّر المؤشر على خانة اليوم لتفاصيلها. تصدير Excel (يوماً بيوم) وPDF (المجاميع).
-->
<template>
  <div class="sheet">
    <div class="filters card">
      <select v-model.number="month" class="form-select">
        <option v-for="m in 12" :key="m" :value="m">{{ MONTHS[m - 1] }}</option>
      </select>
      <select v-model.number="year" class="form-select">
        <option v-for="y in years" :key="y" :value="y">{{ y }}</option>
      </select>
      <select v-if="branches.hasMany" v-model="branchId" class="form-select">
        <option value="">كل الفروع</option>
        <option v-for="b in branches.options" :key="b.id" :value="b.id">
          {{ b.name }}
        </option>
      </select>
      <div class="filters__export">
        <ReportExport
          path="/attendance/sheet/export"
          :query="query"
          :filename="`attendance_sheet_${year}_${String(month).padStart(2, '0')}`"
          :disabled="!sheet?.rows.length"
        />
      </div>
    </div>

    <div class="legend">
      <span v-for="(item, key) in LEGEND" :key="key" class="legend__item">
        <span :class="['cell-mark', `cell-mark--${item.tone}`]">{{ item.short }}</span>
        {{ item.label }}
      </span>
    </div>

    <div v-if="loading" class="empty-state">
      <div class="spinner spinner--lg" />
    </div>
    <div v-else-if="!sheet?.rows.length" class="card empty-card">
      <div class="empty-state">
        <CalendarRange :size="40" class="empty-icon" />
        <div class="empty-state__title">لا موظفين بدوام في هذا الشهر</div>
      </div>
    </div>

    <div v-else class="card table-card">
      <div class="table-responsive">
        <table class="sheet-table">
          <thead>
            <tr>
              <th class="sticky">الموظف</th>
              <th v-for="d in sheet.days" :key="d" class="day-col">
                {{ Number(d.slice(8)) }}
              </th>
              <th>حضور</th>
              <th>غياب</th>
              <th>بصمة واحدة</th>
              <th>تأخير وانصراف</th>
              <th>إضافي</th>
              <th>إجازة</th>
              <th>مأمورية</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in sheet.rows" :key="row.employeeId">
              <td class="sticky">
                <strong>{{ row.fullName }}</strong>
                <small class="text-muted block">{{ row.employeeCode }}</small>
              </td>
              <td v-for="cell in row.cells" :key="cell.date" class="day-col">
                <span
                  :class="['cell-mark', `cell-mark--${markOf(cell).tone}`]"
                  :title="titleOf(cell)"
                >
                  {{ markOf(cell).short }}
                </span>
              </td>
              <td>{{ row.totals.present }}</td>
              <td>{{ row.totals.absent || "—" }}</td>
              <td>{{ row.totals.incomplete || "—" }}</td>
              <td>
                {{
                  minutesText(
                    row.totals.lateMinutes +
                      row.totals.earlyMinutes +
                      row.totals.gapMinutes,
                  )
                }}
              </td>
              <td>{{ minutesText(row.totals.overtimeMinutes) }}</td>
              <td>{{ row.totals.leave || "—" }}</td>
              <td>{{ row.totals.mission || "—" }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { CalendarRange } from "lucide-vue-next";
import { useAttendanceStore } from "@/stores/attendance";
import { useBranchesStore } from "@/stores/branches";
import { useToast } from "@/composables/useToast";
import type { AttendanceSheet, AttendanceSheetCell, AttendanceStatus } from "@/types";

const MONTHS = [
  "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
  "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
];

type Tone = "ok" | "warn" | "bad" | "info" | "muted";
const MARKS: Record<AttendanceStatus, { short: string; tone: Tone }> = {
  present: { short: "ح", tone: "ok" },
  late: { short: "ت", tone: "warn" },
  early_leave: { short: "م", tone: "warn" },
  late_and_early_leave: { short: "تم", tone: "warn" },
  incomplete: { short: "ب", tone: "warn" },
  absent: { short: "غ", tone: "bad" },
  on_leave: { short: "إ", tone: "info" },
  on_mission: { short: "مأ", tone: "info" },
  off_day: { short: "ر", tone: "muted" },
  holiday: { short: "ع", tone: "muted" },
  unclassified: { short: "؟", tone: "muted" },
  not_employed: { short: "", tone: "muted" },
};
const LEGEND = {
  present: { ...MARKS.present, label: "حاضر" },
  late: { ...MARKS.late, label: "تأخير" },
  early: { ...MARKS.early_leave, label: "انصراف مبكر" },
  incomplete: { ...MARKS.incomplete, label: "بصمة واحدة" },
  absent: { ...MARKS.absent, label: "غياب" },
  leave: { ...MARKS.on_leave, label: "إجازة" },
  mission: { ...MARKS.on_mission, label: "مأمورية" },
  off: { ...MARKS.off_day, label: "راحة" },
  holiday: { ...MARKS.holiday, label: "عطلة" },
};

const store = useAttendanceStore();
const branches = useBranchesStore();
const toast = useToast();

const today = companyToday();
const month = ref(Number(today.slice(5, 7)));
const year = ref(Number(today.slice(0, 4)));
const years = [year.value - 1, year.value];
const branchId = ref("");
const sheet = ref<AttendanceSheet | null>(null);
const loading = ref(false);

const query = computed(() => ({
  month: month.value,
  year: year.value,
  branchId: branchId.value || undefined,
}));

const markOf = (cell: AttendanceSheetCell) =>
  MARKS[cell.status] ?? { short: "", tone: "muted" as Tone };

const titleOf = (cell: AttendanceSheetCell): string =>
  [
    cell.date,
    ATTENDANCE_STATUS[cell.status]?.label,
    cell.shift ? `الموعد ${cell.shift}` : "",
    cell.minutes ? `عمل ${minutesText(cell.minutes)}` : "",
    cell.late ? `تأخير ${minutesText(cell.late)}` : "",
    cell.early ? `انصراف مبكر ${minutesText(cell.early)}` : "",
    cell.gap ? `خروج ${minutesText(cell.gap)}` : "",
    cell.overtime ? `إضافي ${minutesText(cell.overtime)}` : "",
  ]
    .filter(Boolean)
    .join(" · ");

let run = 0;
const load = async () => {
  const current = ++run;
  loading.value = true;
  try {
    const data = await store.fetchSheet(query.value);
    if (current === run) sheet.value = data;
  } catch (e) {
    if (current === run) toast.error(getErrorMessage(e));
  } finally {
    if (current === run) loading.value = false;
  }
};

watch(query, load);
onMounted(async () => {
  await branches.fetchOptions().catch(() => null);
  await load();
});
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.filters {
  display: flex;
  flex-wrap: wrap;
  gap: $space-2;
  padding: $space-3;
  margin-bottom: $space-3;
  align-items: center;
  .form-select {
    width: auto;
    min-width: 130px;
  }
  &__export {
    display: flex;
    gap: $space-2;
    margin-inline-start: auto;
  }
}
.legend {
  display: flex;
  flex-wrap: wrap;
  gap: $space-3;
  margin-bottom: $space-3;
  font-size: $font-size-xs;
  color: $stb-text-muted;
  &__item {
    @include flex(row, center, flex-start, $space-1);
  }
}
.table-card {
  padding: 0;
  overflow: hidden;
}
.table-responsive {
  overflow-x: auto;
  @include scrollbar;
}
.sheet-table {
  border-collapse: collapse;
  font-size: $font-size-sm;
  min-width: 100%;
  th,
  td {
    padding: $space-2;
    border-bottom: 1px solid $stb-border;
    text-align: center;
    white-space: nowrap;
  }
  th {
    font-weight: 600;
    color: $stb-text-secondary;
    background: $stb-surface-2;
  }
  .sticky {
    position: sticky;
    right: 0;
    background: $stb-surface;
    text-align: right;
    z-index: 1;
    min-width: 160px;
  }
  th.sticky {
    background: $stb-surface-2;
  }
  .day-col {
    padding: $space-1;
    min-width: 28px;
  }
}
.block {
  display: block;
}
.cell-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 22px;
  height: 22px;
  border-radius: $radius-sm;
  font-size: 11px;
  font-weight: 700;
  cursor: default;
  &--ok {
    background: $stb-success-soft;
    color: $stb-success;
  }
  &--warn {
    background: $stb-warning-soft;
    color: $stb-warning;
  }
  &--bad {
    background: $stb-danger-soft;
    color: $stb-danger;
  }
  &--info {
    background: rgba($stb-accent, 0.12);
    color: $stb-accent;
  }
  &--muted {
    background: rgba($stb-text-muted, 0.08);
    color: $stb-text-muted;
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
</style>
