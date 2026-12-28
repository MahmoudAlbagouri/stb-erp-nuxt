<!-- pages/dashboard/attendance/index.vue -->
<template>
  <div class="page-container">
    <!-- ══ Page Header ══════════════════════════════════════════════════════ -->
    <div class="page-header">
      <div class="page-header__title">
        <h1>الحضور والبصمة</h1>
        <p>حضور اليوم وتقارير الشهر وطلبات الموظفين وأجهزة البصمة</p>
      </div>
    </div>

    <!-- ثمانية أقسام في أربع مجموعات: اليوم أولاً، والأجهزة مع الإعدادات -->
    <div class="doc-tabs" role="tablist" aria-label="أقسام الحضور">
      <button
        v-for="group in groups"
        :key="group.label"
        type="button"
        role="tab"
        class="doc-tab"
        :class="{ 'is-active': group === activeGroup }"
        :aria-selected="group === activeGroup"
        @click="open(group.tabs[0]!.key)"
      >
        {{ group.label }}
      </button>
    </div>
    <div
      v-if="activeGroup && activeGroup.tabs.length > 1"
      class="sub-tabs"
      role="group"
      :aria-label="activeGroup.label"
    >
      <button
        v-for="tab in activeGroup.tabs"
        :key="tab.key"
        type="button"
        class="btn btn--sm btn--ghost"
        :class="{ 'is-active': activeTab === tab.key }"
        :aria-pressed="activeTab === tab.key"
        @click="open(tab.key)"
      >
        <component :is="tab.icon" :size="15" /> {{ tab.label }}
      </button>
    </div>

    <DailySummary v-if="activeTab === 'summary'" />
    <MonthlyReport
      v-if="activeTab === 'monthly'"
      :employees="employeesStore.employees"
    />
    <AttendanceSheet v-if="activeTab === 'sheet'" />
    <AttendanceExceptions v-if="activeTab === 'exceptions'" />
    <AttendanceRequestsPanel v-if="activeTab === 'requests'" />
    <AttendanceSettingsPanel v-if="activeTab === 'settings'" />

    <!-- الأجهزة والسجلات تُحمَّل مع الصفحة وتحفظ فلاترها بين التبويبات (v-show) -->
    <AttendanceDevicesTab v-if="allowed('devices')" v-show="activeTab === 'devices'" />
    <AttendanceLogsTab v-if="allowed('logs')" v-show="activeTab === 'logs'" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, type Component } from "vue";
import { useAccess } from "@/composables/useAccess";
import { useEmployeesStore } from "@/stores/employees";
import AttendanceDevicesTab from "@/components/attendance/AttendanceDevicesTab.vue";
import AttendanceLogsTab from "@/components/attendance/AttendanceLogsTab.vue";
import DailySummary from "@/components/attendance/DailySummary.vue";
import MonthlyReport from "@/components/attendance/MonthlyReport.vue";
import AttendanceSettingsPanel from "@/components/attendance/AttendanceSettingsPanel.vue";
import AttendanceSheet from "@/components/attendance/AttendanceSheet.vue";
import AttendanceExceptions from "@/components/attendance/AttendanceExceptions.vue";
import AttendanceRequestsPanel from "@/components/attendance/AttendanceRequestsPanel.vue";
import {
  CalendarCheck,
  CalendarRange,
  ClipboardList,
  Fingerprint,
  Inbox,
  Settings2,
  Table2,
  TriangleAlert,
} from "lucide-vue-next";

definePageMeta({ middleware: "auth" });

const employeesStore = useEmployeesStore();
const { can, P } = useAccess();
const route = useRoute();
const router = useRouter();

type AttendanceTab =
  | "devices"
  | "logs"
  | "summary"
  | "monthly"
  | "sheet"
  | "exceptions"
  | "requests"
  | "settings";

/** أجهزة البصمة للشركة كلها: لا تظهر لنطاق «فريقه فقط» ولا لمن لا يملكها */
const GROUPS: {
  label: string;
  tabs: {
    key: AttendanceTab;
    label: string;
    icon: Component;
    permission: string;
  }[];
}[] = [
  {
    label: "اليوم",
    tabs: [
      {
        key: "summary",
        label: "الملخص اليومي",
        icon: CalendarCheck,
        permission: P.ATTENDANCE_SUMMARY_VIEW,
      },
      {
        key: "exceptions",
        label: "الاستثناءات",
        icon: TriangleAlert,
        permission: P.ATTENDANCE_SUMMARY_VIEW,
      },
      {
        key: "logs",
        label: "سجل البصمات",
        icon: ClipboardList,
        permission: P.ATTENDANCE_LOGS_VIEW,
      },
    ],
  },
  {
    label: "الطلبات",
    tabs: [
      {
        key: "requests",
        label: "طلبات الحضور",
        icon: Inbox,
        permission: P.ATTENDANCE_REQUEST_VIEW,
      },
    ],
  },
  {
    label: "تقارير الشهر",
    tabs: [
      {
        key: "sheet",
        label: "كشف كل الموظفين",
        icon: Table2,
        permission: P.ATTENDANCE_REPORTS_VIEW,
      },
      {
        key: "monthly",
        label: "تقرير موظف",
        icon: CalendarRange,
        permission: P.ATTENDANCE_REPORTS_VIEW,
      },
    ],
  },
  {
    label: "الأجهزة والإعدادات",
    tabs: [
      {
        key: "devices",
        label: "أجهزة البصمة",
        icon: Fingerprint,
        permission: P.BIOMETRIC_DEVICE_VIEW,
      },
      {
        key: "settings",
        label: "الإعدادات والعطلات",
        icon: Settings2,
        permission: P.ATTENDANCE_SUMMARY_VIEW,
      },
    ],
  },
];
const groups = computed(() =>
  GROUPS.map((group) => ({
    label: group.label,
    tabs: group.tabs.filter((tab) => can(tab.permission)),
  })).filter((group) => group.tabs.length),
);
const allowed = (key: AttendanceTab) =>
  groups.value.some((group) => group.tabs.some((tab) => tab.key === key));

/** في الرابط: الإشعار والنافذة السريعة يفتحان قسمهما (‎?tab=summary) */
const activeTab = computed<AttendanceTab | null>(() => {
  const wanted = route.query.tab as AttendanceTab;
  return allowed(wanted) ? wanted : (groups.value[0]?.tabs[0]?.key ?? null);
});
const activeGroup = computed(() =>
  groups.value.find((group) =>
    group.tabs.some((tab) => tab.key === activeTab.value),
  ),
);
const open = (key: AttendanceTab) =>
  router.replace({ query: { ...route.query, tab: key } });

onMounted(() => {
  if (employeesStore.employees.length === 0) {
    employeesStore.fetchAll();
  }
});
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;

.sub-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: $space-1;
  margin-bottom: $space-4;

  .is-active {
    color: $stb-text-primary;
    background: $stb-surface-3;
  }
}
</style>
