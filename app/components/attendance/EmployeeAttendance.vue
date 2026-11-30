<!--
  حضور موظف في شهر: أرقام الشهر وأيامه (التأخير والغياب مبرزان). `self`: حضوري أنا
  — مساره بلا صلاحية، فالموظف يرى حضوره هو دون أن يملك عرض حضور غيره.
-->
<template>
  <div class="emp-att">
    <div class="emp-att__bar">
      <button
        type="button"
        class="btn btn--icon btn--ghost btn--sm"
        aria-label="الشهر السابق"
        @click="shift(-1)"
      >
        <ChevronRight :size="16" />
      </button>
      <strong>{{ label }}</strong>
      <button
        type="button"
        class="btn btn--icon btn--ghost btn--sm"
        aria-label="الشهر التالي"
        :disabled="isCurrent"
        @click="shift(1)"
      >
        <ChevronLeft :size="16" />
      </button>
      <span v-if="loading" class="spinner spinner--sm" />
    </div>

    <p v-if="error" class="emp-att__empty">{{ error }}</p>
    <template v-else-if="report">
      <dl class="emp-att__stats">
        <div v-for="stat in stats" :key="stat.label">
          <dt>{{ stat.label }}</dt>
          <dd :class="{ 'is-warn': stat.warn }">{{ stat.value }}</dd>
        </div>
      </dl>
      <label class="emp-att__only">
        <input v-model="onlyIssues" type="checkbox" /> التأخير والغياب فقط
      </label>
      <p v-if="!days.length" class="emp-att__empty">لا أيام مطابقة</p>
      <div v-else class="emp-att__table">
        <table class="simple-table">
          <thead>
            <tr>
              <th>اليوم</th>
              <th>الحضور</th>
              <th>الانصراف</th>
              <th>الساعات</th>
              <th>تأخير</th>
              <th>الحالة</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="d in days" :key="d.date" :class="{ 'is-today': d.date === today }">
              <td>{{ formatDate(`${d.date}T00:00:00`) }}</td>
              <td>{{ d.checkIn ? formatTime(d.checkIn) : "—" }}</td>
              <td>
                {{
                  d.checkOut && d.checkOut !== d.checkIn
                    ? formatTime(d.checkOut)
                    : "—"
                }}
              </td>
              <td>{{ minutesText(d.minutes) }}</td>
              <td :class="{ 'is-warn': d.lateMinutes }">
                {{ minutesText(d.lateMinutes) }}
              </td>
              <td>
                <span :class="['badge', ATTENDANCE_STATUS[d.status].badge]">
                  {{ ATTENDANCE_STATUS[d.status].label }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { ChevronLeft, ChevronRight } from "lucide-vue-next";
import { useApi } from "@/composables/useApi";
import { ATTENDANCE_STATUS, minutesText } from "@/utils/attendance";
import type { MonthlyReport } from "@/types";

const props = defineProps<{ employeeId?: string; self?: boolean }>();

const api = useApi();
const today = companyToday();
const [startYear, startMonth] = today.split("-").map(Number) as [number, number];
const year = ref(startYear);
const month = ref(startMonth);
const report = ref<MonthlyReport | null>(null);
const loading = ref(false);
const error = ref("");
const onlyIssues = ref(false);

const label = computed(() =>
  new Date(year.value, month.value - 1, 1).toLocaleDateString(
    "ar-u-nu-latn-ca-gregory",
    { month: "long", year: "numeric" },
  ),
);
const isCurrent = computed(
  () => year.value === startYear && month.value === startMonth,
);

const ISSUES = new Set(["late", "late_and_early_leave", "early_leave", "absent", "incomplete"]);
const days = computed(() =>
  (report.value?.dailyBreakdown ?? [])
    .filter((d) => !onlyIssues.value || ISSUES.has(d.status) || d.lateMinutes)
    .slice()
    .reverse(),
);
const stats = computed(() => {
  const r = report.value!;
  return [
    { label: "أيام الحضور", value: `${r.presentDays} / ${r.workingDays}` },
    { label: "الغياب", value: `${r.absentDays} يوم`, warn: r.absentDays > 0 },
    { label: "الإجازات", value: `${r.leaveDays} يوم` },
    {
      label: "التأخير",
      value: minutesText(r.totalLateMinutes),
      warn: r.totalLateMinutes > 0,
    },
    { label: "الإضافي", value: minutesText(r.totalOvertimeMinutes) },
    { label: "ساعات العمل", value: formatNumber(r.totalWorkHours, 1) },
  ];
});

const load = async () => {
  loading.value = true;
  error.value = "";
  try {
    report.value = (
      await api.get<MonthlyReport>(
        `${
          props.self
            ? "/attendance/me/month"
            : `/attendance/summary/employee/${props.employeeId}/monthly`
        }${toQueryString({ month: month.value, year: year.value })}`,
      )
    ).data;
  } catch (e) {
    error.value = getErrorMessage(e, "تعذر تحميل الحضور");
  } finally {
    loading.value = false;
  }
};

const shift = (step: number) => {
  const date = new Date(year.value, month.value - 1 + step, 1);
  year.value = date.getFullYear();
  month.value = date.getMonth() + 1;
  void load();
};

onMounted(load);
</script>

<style lang="scss" scoped>
@use "~/assets/scss/mixins" as *;

.emp-att {
  display: flex;
  flex-direction: column;
  gap: $space-3;
  padding: $space-4;

  &__bar {
    @include flex(row, center, flex-start, $space-2);

    strong {
      min-width: 120px;
      font-weight: 600;
      text-align: center;
    }
  }

  &__stats {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));
    margin: 0;
    border: 1px solid $stb-border;
    border-radius: $radius-lg;

    > div {
      padding: $space-3;

      & + div {
        border-inline-start: 1px solid $stb-border;
      }
    }

    dt {
      color: $stb-text-muted;
      font-size: $font-size-xs;
    }

    dd {
      margin: 2px 0 0;
      font-weight: 500;
      font-variant-numeric: tabular-nums;
    }
  }

  .is-warn {
    color: $stb-warning;
  }

  &__only {
    @include flex(row, center, flex-start, $space-2);
    color: $stb-text-secondary;
    font-size: $font-size-sm;

    input {
      accent-color: $stb-primary;
    }
  }

  &__table {
    max-height: 380px;
    overflow: auto;
    border: 1px solid $stb-border;
    border-radius: $radius-md;
    @include scrollbar;

    table {
      width: 100%;
      border-collapse: collapse;
      font-size: $font-size-sm;
    }

    th,
    td {
      padding: $space-2 $space-3;
      border-bottom: 1px solid $stb-border;
      text-align: start;
    }

    th {
      position: sticky;
      top: 0;
      background: $stb-surface;
      color: $stb-text-muted;
      font-size: $font-size-xs;
      font-weight: 500;
    }

    .is-today td {
      background: $stb-brand-soft;
    }
  }

  &__empty {
    margin: 0;
    padding: $space-4;
    color: $stb-text-muted;
    font-size: $font-size-sm;
    text-align: center;
  }
}
</style>
