<!--
  زر الحضور في الشريط العلوي (بجوار الوضع الداكن/الفاتح): نافذة سريعة لسجلات
  الحضور من أي صفحة — اليوم لكل الموظفين، وسجل البصمات بفلاتره، وحضوري أنا.
-->
<template>
  <template v-if="tabs.length">
    <button
      type="button"
      class="topbar-toggle"
      title="سجلات الحضور"
      aria-label="سجلات الحضور"
      aria-haspopup="dialog"
      @click="show"
    >
      <Fingerprint :size="18" />
    </button>

    <ClientOnly>
      <Teleport to="body">
        <Transition name="fade">
          <div v-if="open" class="modal-overlay" @click.self="open = false">
            <div
              class="modal att-quick"
              role="dialog"
              aria-modal="true"
              aria-label="سجلات الحضور"
            >
              <header class="att-quick__head">
                <Fingerprint :size="18" />
                <h3>سجلات الحضور</h3>
                <div class="att-quick__tabs" role="tablist">
                  <button
                    v-for="t in tabs"
                    :key="t.key"
                    type="button"
                    role="tab"
                    :aria-selected="tab === t.key"
                    :class="{ 'is-active': tab === t.key }"
                    @click="tab = t.key"
                  >
                    {{ t.label }}
                  </button>
                </div>
                <NuxtLink
                  v-if="canPage"
                  :to="`/dashboard/attendance?tab=${tab === 'today' ? 'summary' : 'logs'}`"
                  class="btn btn--ghost btn--sm"
                  @click="open = false"
                >
                  صفحة الحضور
                </NuxtLink>
                <button
                  type="button"
                  class="btn btn--icon btn--ghost"
                  aria-label="إغلاق"
                  @click="open = false"
                >
                  <X :size="18" />
                </button>
              </header>

              <!-- اليوم -->
              <section v-if="tab === 'today'" class="att-quick__body">
                <div class="att-quick__filters">
                  <StbDateInput v-model="day" type="date" class="form-input" />
                  <input
                    v-model="search"
                    type="search"
                    class="form-input"
                    placeholder="ابحث بالاسم أو الكود"
                    aria-label="بحث"
                  />
                </div>
                <div class="att-quick__groups">
                  <button
                    v-for="g in groups"
                    :key="g.key"
                    type="button"
                    :class="{ 'is-active': group === g.key }"
                    :aria-pressed="group === g.key"
                    @click="group = group === g.key ? '' : g.key"
                  >
                    <strong>{{ g.count }}</strong> {{ g.label }}
                  </button>
                </div>
                <div v-if="loading" class="att-quick__state">
                  <span class="spinner" />
                </div>
                <p v-else-if="!rows.length" class="att-quick__state">
                  لا سجلات مطابقة لهذا اليوم
                </p>
                <div v-else class="att-quick__table">
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th>الموظف</th>
                        <th>الحضور</th>
                        <th>الانصراف</th>
                        <th>الساعات</th>
                        <th>تأخير</th>
                        <th>الحالة</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr v-for="row in rows" :key="row.employeeId ?? row.employeeCode">
                        <td>
                          <NuxtLink
                            v-if="row.employeeId && can(P.EMPLOYEE_VIEW)"
                            :to="`/dashboard/employees/${row.employeeId}?tab=attendance`"
                            @click="open = false"
                          >
                            {{ row.employeeName }}
                          </NuxtLink>
                          <span v-else>{{ row.employeeName || "رقم غير مربوط" }}</span>
                          <small class="mono">{{ row.employeeCode }}</small>
                        </td>
                        <td>{{ row.firstPunch ? formatTime(row.firstPunch) : "—" }}</td>
                        <td>
                          {{
                            row.lastPunch && row.lastPunch !== row.firstPunch
                              ? formatTime(row.lastPunch)
                              : "—"
                          }}
                        </td>
                        <td>{{ minutesText(row.totalMinutes) }}</td>
                        <td :class="{ 'is-late': row.lateMinutes }">
                          {{ minutesText(row.lateMinutes) }}
                        </td>
                        <td>
                          <span :class="['badge', ATTENDANCE_STATUS[row.status].badge]">
                            {{ ATTENDANCE_STATUS[row.status].label }}
                          </span>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </section>

              <!-- السجلات -->
              <section v-else-if="tab === 'logs'" class="att-quick__body">
                <div class="att-quick__filters">
                  <StbDateInput v-model="from" type="date" class="form-input" />
                  <StbDateInput v-model="to" type="date" class="form-input" />
                  <input
                    v-model="search"
                    type="search"
                    class="form-input"
                    placeholder="اسم الموظف"
                    aria-label="اسم الموظف"
                  />
                </div>
                <div v-if="loading && !logs.length" class="att-quick__state">
                  <span class="spinner" />
                </div>
                <p v-else-if="!logs.length" class="att-quick__state">
                  لا بصمات في هذه الفترة
                </p>
                <div v-else class="att-quick__table">
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th>الموظف</th>
                        <th>الوقت</th>
                        <th>البصمة</th>
                        <th>المصدر</th>
                        <th>ملاحظة</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr v-for="log in logs" :key="log.id">
                        <td>
                          {{ log.employee?.fullName || `PIN ${log.deviceUserId}` }}
                        </td>
                        <td>{{ formatDateTime(log.punchTime) }}</td>
                        <td>
                          <span
                            v-if="log.dayRole"
                            :class="['badge', PUNCH_ROLES[log.dayRole].badge]"
                            >{{ PUNCH_ROLES[log.dayRole].label }}</span
                          >
                          <span v-else class="badge badge--inactive">{{
                            PUNCH_TYPE_LABELS[log.punchType]
                          }}</span>
                        </td>
                        <td>
                          {{
                            log.isManualEntry
                              ? "يدوية"
                              : log.verifyMode === "mobile"
                                ? "الجوال"
                                : log.device?.alias ||
                                  log.device?.serialNumber ||
                                  "جهاز"
                          }}
                        </td>
                        <td>
                          {{
                            log.leaveReason ||
                            (log.isEdited
                              ? `عدّلها ${log.editedByName ?? ""}`
                              : log.createdByName
                                ? `سجّلها ${log.createdByName}`
                                : "—")
                          }}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <footer v-if="total > logs.length" class="att-quick__pager">
                  <button
                    type="button"
                    class="btn btn--ghost btn--sm"
                    :disabled="loading"
                    @click="loadMore"
                  >
                    <span v-if="loading" class="spinner spinner--sm" />
                    <template v-else>عرض المزيد ({{ total - logs.length }})</template>
                  </button>
                </footer>
              </section>

              <!-- حضوري -->
              <section v-else class="att-quick__body">
                <div v-if="loading && !month" class="att-quick__state">
                  <span class="spinner" />
                </div>
                <template v-else-if="month">
                  <div class="att-quick__month">
                    <button
                      type="button"
                      class="btn btn--icon btn--ghost"
                      aria-label="الشهر السابق"
                      @click="shiftMonth(-1)"
                    >
                      <ChevronRight :size="16" />
                    </button>
                    <strong>{{ monthLabel }}</strong>
                    <button
                      type="button"
                      class="btn btn--icon btn--ghost"
                      aria-label="الشهر التالي"
                      :disabled="isCurrentMonth"
                      @click="shiftMonth(1)"
                    >
                      <ChevronLeft :size="16" />
                    </button>
                  </div>
                  <div class="att-quick__groups">
                    <span><strong>{{ month.presentDays }}</strong> حضور</span>
                    <span><strong>{{ month.absentDays }}</strong> غياب</span>
                    <span><strong>{{ month.leaveDays }}</strong> إجازة</span>
                    <span>
                      <strong>{{ minutesText(month.totalLateMinutes) }}</strong>
                      تأخير
                    </span>
                    <span>
                      <strong>{{ formatNumber(month.totalWorkHours, 1) }}</strong>
                      ساعة عمل
                    </span>
                  </div>
                  <div class="att-quick__table">
                    <table class="data-table">
                      <thead>
                        <tr>
                          <th>اليوم</th>
                          <th>الحضور</th>
                          <th>الانصراف</th>
                          <th>الساعات</th>
                          <th>الحالة</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr v-for="d in month.dailyBreakdown.slice().reverse()" :key="d.date">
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
                <p v-else class="att-quick__state">لا بيانات حضور لحسابك</p>
              </section>
            </div>
          </div>
        </Transition>
      </Teleport>
    </ClientOnly>
  </template>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { ChevronLeft, ChevronRight, Fingerprint, X } from "lucide-vue-next";
import { useApi } from "@/composables/useApi";
import { useAccess } from "@/composables/useAccess";
import { useToast } from "@/composables/useToast";
import { useAuthStore } from "@/stores/auth";
import { useAttendanceStore } from "@/stores/attendance";
import {
  ATTENDANCE_STATUS,
  minutesText,
  PUNCH_ROLES,
  PUNCH_TYPE_LABELS,
} from "@/utils/attendance";
import type {
  AttendanceLog,
  AttendanceStatus,
  DailySummaryRow,
  MonthlyReport,
} from "@/types";

type Tab = "today" | "logs" | "mine";
const PAGE = 30;

const api = useApi();
const auth = useAuthStore();
const store = useAttendanceStore();
const toast = useToast();
const { can, canAny, hasFeature, P, F } = useAccess();

const tabs = computed<{ key: Tab; label: string }[]>(() => {
  if (auth.isSystemAdmin || !hasFeature(F.ATTENDANCE_MODULE)) return [];
  const list: { key: Tab; label: string }[] = [];
  if (can(P.ATTENDANCE_SUMMARY_VIEW)) list.push({ key: "today", label: "اليوم" });
  if (can(P.ATTENDANCE_LOGS_VIEW)) list.push({ key: "logs", label: "السجلات" });
  if (auth.decodedToken?.employeeId) list.push({ key: "mine", label: "حضوري" });
  return list;
});
const canPage = computed(() =>
  canAny([P.ATTENDANCE_LOGS_VIEW, P.ATTENDANCE_SUMMARY_VIEW]),
);

const open = ref(false);
const tab = ref<Tab>("today");
const loading = ref(false);
const search = ref("");

// ─── اليوم ──────────────────────────────────────────
const day = ref("");
const allRows = ref<DailySummaryRow[]>([]);
const group = ref("");
const GROUPS: { key: string; label: string; statuses: AttendanceStatus[] }[] = [
  {
    key: "present",
    label: "حاضر",
    statuses: ["present", "early_leave", "incomplete", "unclassified"],
  },
  { key: "late", label: "متأخر", statuses: ["late", "late_and_early_leave"] },
  { key: "absent", label: "غائب", statuses: ["absent"] },
  { key: "leave", label: "إجازة", statuses: ["on_leave"] },
  { key: "off", label: "راحة / عطلة", statuses: ["off_day", "holiday"] },
];
/** متأخر حضر ولم ينصرف بعد («بصمة واحدة») يُعدّ متأخراً، كما في الهيكل */
const groupOf = (row: DailySummaryRow) =>
  row.status === "incomplete" && row.lateMinutes
    ? "late"
    : GROUPS.find((g) => g.statuses.includes(row.status))?.key;
const groups = computed(() =>
  GROUPS.map((g) => ({
    ...g,
    count: allRows.value.filter((r) => groupOf(r) === g.key).length,
  })),
);
const rows = computed(() => {
  const term = search.value.trim().toLowerCase();
  return allRows.value.filter(
    (r) =>
      (!group.value || groupOf(r) === group.value) &&
      (!term ||
        `${r.employeeName ?? ""} ${r.employeeCode}`.toLowerCase().includes(term)),
  );
});

// ─── السجلات ────────────────────────────────────────
const from = ref("");
const to = ref("");
const logs = ref<AttendanceLog[]>([]);
const total = ref(0);
const page = ref(1);

// ─── حضوري ──────────────────────────────────────────
const month = ref<MonthlyReport | null>(null);
const monthNo = ref(1);
const year = ref(2026);
const monthLabel = computed(() =>
  new Date(year.value, monthNo.value - 1, 1).toLocaleDateString(
    "ar-u-nu-latn-ca-gregory",
    { month: "long", year: "numeric" },
  ),
);
const isCurrentMonth = computed(() => {
  const [y, m] = companyToday().split("-").map(Number);
  return y === year.value && m === monthNo.value;
});
const shiftMonth = (step: number) => {
  const date = new Date(year.value, monthNo.value - 1 + step, 1);
  year.value = date.getFullYear();
  monthNo.value = date.getMonth() + 1;
  void load();
};

/** كل تحميل يلغي ما قبله: آخر فلتر هو الذي يظهر */
let run = 0;
const load = async () => {
  if (!open.value) return;
  const current = ++run;
  const fresh = () => current === run;
  loading.value = true;
  try {
    if (tab.value === "today") {
      const result = await store.fetchDailySummary(day.value);
      if (fresh()) allRows.value = result;
    } else if (tab.value === "logs") {
      const res = await api.get<{ data: AttendanceLog[]; total: number }>(
        `/attendance/logs${toQueryString({
          from: from.value || undefined,
          to: to.value || undefined,
          employeeName: search.value.trim() || undefined,
          page: page.value,
          limit: PAGE,
        })}`,
      );
      if (fresh()) {
        logs.value =
          page.value === 1 ? res.data.data : [...logs.value, ...res.data.data];
        total.value = res.data.total;
      }
    } else {
      const res = await api.get<MonthlyReport>(
        `/attendance/me/month${toQueryString({ month: monthNo.value, year: year.value })}`,
      );
      if (fresh()) month.value = res.data;
    }
  } catch (e) {
    if (fresh()) toast.error(getErrorMessage(e, "تعذر تحميل الحضور"));
  } finally {
    if (fresh()) loading.value = false;
  }
};

const loadMore = () => {
  page.value += 1;
  void load();
};

const show = () => {
  const today = companyToday();
  day.value = today;
  from.value = today;
  to.value = today;
  [year.value, monthNo.value] = today.split("-").map(Number) as [number, number];
  search.value = "";
  group.value = "";
  page.value = 1;
  tab.value = tabs.value[0]!.key;
  open.value = true;
  void load();
};

watch([tab, day, from, to], () => {
  if (!open.value) return;
  page.value = 1;
  void load();
});
let timer: ReturnType<typeof setTimeout> | null = null;
watch(search, () => {
  if (tab.value !== "logs" || !open.value) return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    page.value = 1;
    void load();
  }, 350);
});

const onKey = (event: KeyboardEvent) => {
  if (event.key === "Escape") open.value = false;
};
watch(open, (isOpen) => {
  if (isOpen) window.addEventListener("keydown", onKey);
  else window.removeEventListener("keydown", onKey);
});
onBeforeUnmount(() => {
  if (import.meta.client) window.removeEventListener("keydown", onKey);
  if (timer) clearTimeout(timer);
});
</script>

<style lang="scss" scoped>
@use "~/assets/scss/mixins" as *;

.modal.att-quick {
  display: flex;
  flex-direction: column;
  width: min(960px, 94vw);
  max-width: 960px;
  height: min(720px, 88vh);
  padding: 0;
  overflow: hidden;
}

.att-quick {
  &__head {
    @include flex(row, center, flex-start, $space-3);
    flex-wrap: wrap;
    padding: $space-3 $space-5;
    border-bottom: 1px solid $stb-border;

    > svg {
      color: $stb-text-muted;
    }

    h3 {
      margin: 0;
      font-size: $font-size-base;
      font-weight: 600;
    }
  }

  &__tabs {
    @include flex(row, center, flex-start, $space-1);
    margin-inline-end: auto;

    button {
      padding: $space-1 $space-3;
      border: 0;
      border-radius: $radius-md;
      background: none;
      color: $stb-text-secondary;
      font: inherit;
      font-size: $font-size-sm;
      cursor: pointer;

      &:hover {
        background: $stb-surface-3;
      }

      &.is-active {
        background: $stb-brand-soft;
        color: $stb-accent;
        font-weight: 600;
      }
    }
  }

  &__body {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: $space-3;
    min-height: 0;
    padding: $space-4 $space-5;
  }

  &__filters {
    @include flex(row, center, flex-start, $space-2);
    flex-wrap: wrap;

    > * {
      flex: 1 1 170px;
      min-width: 0;
    }
  }

  &__groups {
    display: flex;
    flex-wrap: wrap;
    border: 1px solid $stb-border;
    border-radius: $radius-lg;
    overflow: hidden;

    > * {
      flex: 1 1 100px;
      padding: $space-2 $space-3;
      border: 0;
      border-inline-start: 1px solid $stb-border;
      background: none;
      color: $stb-text-muted;
      font: inherit;
      font-size: $font-size-xs;
      text-align: start;

      &:first-child {
        border-inline-start: 0;
      }
    }

    button {
      cursor: pointer;

      &:hover,
      &.is-active {
        background: $stb-brand-soft;
      }
    }

    strong {
      display: block;
      color: $stb-text-primary;
      font-size: $font-size-lg;
      font-weight: 500;
      font-variant-numeric: tabular-nums;
    }
  }

  &__table {
    flex: 1;
    min-height: 0;
    overflow: auto;
    border: 1px solid $stb-border;
    border-radius: $radius-lg;
    @include scrollbar;

    small {
      display: block;
      color: $stb-text-muted;
      font-size: 11px;
    }

    .is-late {
      color: $stb-warning;
    }

    thead th {
      position: sticky;
      top: 0;
      z-index: 1;
      background: $stb-surface;
    }
  }

  &__state {
    flex: 1;
    @include flex(row, center, center);
    margin: 0;
    color: $stb-text-muted;
    font-size: $font-size-sm;
  }

  &__pager {
    @include flex(row, center, center);
  }

  &__month {
    @include flex(row, center, center, $space-3);

    strong {
      min-width: 130px;
      font-weight: 600;
      text-align: center;
    }
  }
}
</style>
