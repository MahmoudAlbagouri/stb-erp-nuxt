<!--
  استثناءات الحضور: ما يحتاج متابعة في فترة (حتى 62 يوماً) — غياب، بصمة واحدة،
  تأخير، انصراف مبكر، خروج أثناء الدوام، حضور بلا وردية. يُعلَّم ما عليه طلب حضور
  معلّق حتى لا يُتابَع مرتين. اليوم الجاري يظهر فيه الغياب فقط.
-->
<template>
  <div class="exceptions">
    <div class="filters card">
      <StbDateInput v-model="from" type="date" class="form-input" :max="to" />
      <StbDateInput v-model="to" type="date" class="form-input" :min="from" />
      <select v-if="branches.hasMany" v-model="branchId" class="form-select">
        <option value="">كل الفروع</option>
        <option v-for="b in branches.options" :key="b.id" :value="b.id">
          {{ b.name }}
        </option>
      </select>
      <HrViewSwitch v-model="view" />
    </div>

    <div class="kinds">
      <button
        :class="['kind-chip', { active: !kind }]"
        @click="kind = ''"
      >
        الكل <b>{{ rows.length }}</b>
      </button>
      <button
        v-for="(count, key) in counts"
        :key="key"
        :class="['kind-chip', { active: kind === key }]"
        @click="kind = key"
      >
        {{ labelOf(key) }} <b>{{ count }}</b>
      </button>
    </div>

    <div v-if="loading" class="empty-state">
      <div class="spinner spinner--lg" />
    </div>
    <div v-else-if="!shown.length" class="card empty-card">
      <div class="empty-state">
        <CheckCircle2 :size="40" class="empty-icon" />
        <div class="empty-state__title">لا استثناءات في الفترة</div>
      </div>
    </div>

    <div v-else class="card table-card" :class="{ 'is-cards': view === 'cards' }">
      <div class="table-responsive">
        <table class="data-table">
          <thead>
            <tr>
              <th>اليوم</th>
              <th>الموظف</th>
              <th v-if="branches.hasMany">الفرع</th>
              <th>الاستثناء</th>
              <th>المدة</th>
              <th>الموعد</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, i) in shown" :key="`${row.employeeId}-${row.date}-${row.kind}-${i}`">
              <td dir="ltr" class="nowrap">{{ row.date }}</td>
              <td>
                <strong>{{ row.fullName }}</strong>
                <small class="text-muted block">{{ row.employeeCode }}</small>
              </td>
              <td v-if="branches.hasMany">{{ row.branchName ?? "" }}</td>
              <td>
                <span :class="['badge', EXCEPTION_BADGES[row.kind]]">{{ row.kindLabel }}</span>
              </td>
              <td>{{ row.minutes ? minutesText(row.minutes) : "—" }}</td>
              <td dir="ltr" class="nowrap">{{ row.shift ?? "" }}</td>
              <td>
                <span v-if="row.pendingRequest" class="badge badge--pending">
                  عليه طلب معلّق
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import HrViewSwitch from "@/components/hr/HrViewSwitch.vue";
import { useViewMode } from "@/composables/useViewMode";
import { computed, onMounted, ref, watch } from "vue";
import { CheckCircle2 } from "lucide-vue-next";
import { useAttendanceStore } from "@/stores/attendance";
import { useBranchesStore } from "@/stores/branches";
import { useToast } from "@/composables/useToast";
import type { AttendanceException, AttendanceExceptionKind } from "@/types";

const view = useViewMode("attendance");

const store = useAttendanceStore();
const branches = useBranchesStore();
const toast = useToast();

const shiftDays = (day: string, days: number) => {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};
const to = ref(companyToday());
const from = ref(shiftDays(to.value, -6));
const branchId = ref("");
const kind = ref<AttendanceExceptionKind | "">("");
const rows = ref<AttendanceException[]>([]);
const loading = ref(false);

const counts = computed(() => {
  const result: Partial<Record<AttendanceExceptionKind, number>> = {};
  for (const row of rows.value) result[row.kind] = (result[row.kind] ?? 0) + 1;
  return result;
});
const labelOf = (key: string) =>
  rows.value.find((r) => r.kind === key)?.kindLabel ?? key;
const shown = computed(() =>
  kind.value ? rows.value.filter((r) => r.kind === kind.value) : rows.value,
);

let run = 0;
const load = async () => {
  if (!from.value || !to.value) return;
  const current = ++run;
  loading.value = true;
  try {
    const data = await store.fetchExceptions(
      from.value,
      to.value,
      branchId.value || undefined,
    );
    if (current !== run) return;
    rows.value = data;
    if (kind.value && !data.some((r) => r.kind === kind.value)) kind.value = "";
  } catch (e) {
    if (current === run) toast.error(getErrorMessage(e));
  } finally {
    if (current === run) loading.value = false;
  }
};

watch([from, to, branchId], load);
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
  > * {
    flex: 1;
    min-width: 150px;
    max-width: 240px;
  }
}
.kinds {
  display: flex;
  flex-wrap: wrap;
  gap: $space-2;
  margin-bottom: $space-3;
}
.kind-chip {
  padding: $space-1 $space-3;
  border: 1px solid $stb-border;
  border-radius: 999px;
  background: transparent;
  color: $stb-text-secondary;
  font-family: $font-family;
  font-size: $font-size-sm;
  cursor: pointer;
  b {
    margin-right: $space-1;
    color: $stb-text-primary;
  }
  &.active {
    border-color: $stb-accent;
    color: $stb-accent;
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
.block {
  display: block;
}
.nowrap {
  white-space: nowrap;
  text-align: right;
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
