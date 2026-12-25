<!-- pages/dashboard/attendance/index.vue -->
<template>
  <div class="page-container">
    <!-- ══ Page Header ══════════════════════════════════════════════════════ -->
    <div class="page-header">
      <div class="page-header__title">
        <h1>نظام البصمة والحضور</h1>
        <p>إدارة أجهزة البصمة ومتابعة سجلات الدخول والخروج والإجازات</p>
      </div>
    </div>

    <!-- ══ Tabs Navigation ══════════════════════════════════════════════════ -->
    <div class="tabs-nav">
      <button
        v-if="canDevices"
        :class="['tab-btn', { active: activeTab === 'devices' }]"
        @click="activeTab = 'devices'"
      >
        <Fingerprint :size="18" />
        الأجهزة المسجلة
      </button>
      <button
        :class="['tab-btn', { active: activeTab === 'logs' }]"
        @click="activeTab = 'logs'"
      >
        <ClipboardList :size="18" />
        سجل الحضور والانصراف
      </button>
      <button
        v-can="'view_attendance_summary'"
        :class="['tab-btn', { active: activeTab === 'summary' }]"
        @click="activeTab = 'summary'"
      >
        <CalendarCheck :size="18" />
        الملخص اليومي
      </button>
      <button
        v-can="'view_attendance_reports'"
        :class="['tab-btn', { active: activeTab === 'monthly' }]"
        @click="activeTab = 'monthly'"
      >
        <CalendarRange :size="18" />
        التقرير الشهري
      </button>
      <button
        v-can="'view_attendance_reports'"
        :class="['tab-btn', { active: activeTab === 'sheet' }]"
        @click="activeTab = 'sheet'"
      >
        <Table2 :size="18" />
        كشف الشهر
      </button>
      <button
        v-can="'view_attendance_summary'"
        :class="['tab-btn', { active: activeTab === 'exceptions' }]"
        @click="activeTab = 'exceptions'"
      >
        <TriangleAlert :size="18" />
        الاستثناءات
      </button>
      <button
        v-can="'view_attendance_requests'"
        :class="['tab-btn', { active: activeTab === 'requests' }]"
        @click="activeTab = 'requests'"
      >
        <Inbox :size="18" />
        طلبات الحضور
      </button>
      <button
        v-can="'view_attendance_summary'"
        :class="['tab-btn', { active: activeTab === 'settings' }]"
        @click="activeTab = 'settings'"
      >
        <Settings2 :size="18" />
        الإعدادات والعطلات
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
    <AttendanceDevicesTab v-if="canDevices" v-show="activeTab === 'devices'" />
    <AttendanceLogsTab v-show="activeTab === 'logs'" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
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
/** أجهزة البصمة للشركة كلها: لا تظهر لنطاق «فريقه فقط» ولا لمن لا يملكها */
const { can, P } = useAccess();
const canDevices = computed(() => can(P.BIOMETRIC_DEVICE_VIEW));

// ─── State ──────────────────────────────────────────────────────────────────
type AttendanceTab =
  | "devices"
  | "logs"
  | "summary"
  | "monthly"
  | "sheet"
  | "exceptions"
  | "requests"
  | "settings";
const ATTENDANCE_TABS: AttendanceTab[] = [
  "devices",
  "logs",
  "summary",
  "monthly",
  "sheet",
  "exceptions",
  "requests",
  "settings",
];
const tabOfRoute = (): AttendanceTab =>
  ATTENDANCE_TABS.find((tab) => tab === useRoute().query.tab) ??
  (canDevices.value ? "devices" : "logs");
/** قادماً من إشعار أو من النافذة السريعة: ‎?tab=summary */
const activeTab = ref<AttendanceTab>(tabOfRoute());

onMounted(() => {
  if (employeesStore.employees.length === 0) {
    employeesStore.fetchAll();
  }
});
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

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

.tabs-nav {
  flex-wrap: wrap;
}
.tab-btn {
  white-space: nowrap;
}
</style>
