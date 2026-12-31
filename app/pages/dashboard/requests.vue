<!--
  مركز الطلبات: ما ينتظر قراري (فريقي في الهيكل وما تعتمده صلاحياتي)، طلباتي، وكل
  ما أملك عرضه — إجازة، سلفة، قرض، استقالة، حضور (تصحيح بصمة، إذن، مأمورية، إضافي). الضغط على طلب يفتحه في الدرج: بياناته
  ومن وافق عليه. رابط مباشر: ‎?open=leave:<id>
-->
<template>
  <div class="page-container">
    <div class="page-header">
      <div class="page-header__title">
        <h1>مركز الطلبات</h1>
        <p>كل طلبات الموظفين في مكان واحد، ومن وافق عليها حسب الهيكل</p>
      </div>
    </div>

    <div class="doc-tabs" role="tablist">
      <button
        v-for="t in TABS"
        :key="t.key"
        type="button"
        role="tab"
        class="doc-tab"
        :class="{ 'is-active': tab === t.key }"
        :aria-selected="tab === t.key"
        @click="setTab(t.key)"
      >
        {{ t.label }}
        <span v-if="t.key !== 'all' && store.counts[t.key]" class="req-count">{{
          store.counts[t.key]
        }}</span>
      </button>
    </div>

    <div class="req-filters">
      <select
        v-model="filters.type"
        class="form-select"
        aria-label="نوع الطلب"
        @change="load(1)"
      >
        <option value="">كل الأنواع</option>
        <option v-for="type in CENTER_TYPES" :key="type" :value="type">
          {{ REQUEST_TYPE_LABEL[type] }}
        </option>
      </select>
      <select
        v-if="tab !== 'inbox'"
        v-model="filters.status"
        class="form-select"
        aria-label="الحالة"
        @change="load(1)"
      >
        <option value="">كل الحالات</option>
        <option value="pending">بانتظار الاعتماد</option>
        <option value="approved">معتمد</option>
        <option value="rejected">مرفوض</option>
        <option value="done">مكتمل / مسحوب</option>
      </select>
      <input
        v-if="tab !== 'mine'"
        v-model="filters.search"
        type="search"
        class="form-input"
        placeholder="ابحث باسم الموظف أو كوده"
        aria-label="بحث"
        @input="onSearch"
      />
      <HrViewSwitch v-model="view" />
    </div>

    <div v-if="loading && !rows.length" class="empty-state">
      <span class="spinner spinner--lg" />
    </div>
    <div v-else-if="!rows.length" class="card">
      <div class="empty-state">
        <Inbox :size="40" class="empty-state__icon" />
        <div class="empty-state__title">{{ emptyText }}</div>
      </div>
    </div>
    <div v-else class="card req-card" :class="{ 'is-loading': loading, 'is-cards': view === 'cards' }">
      <div class="table-responsive">
        <table class="data-table no-actions">
          <thead>
            <tr>
              <th>الطلب</th>
              <th v-if="tab !== 'mine'">الموظف</th>
              <th>التفاصيل</th>
              <th>الحالة</th>
              <th>عند من الآن</th>
              <th>تاريخ الطلب</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in rows"
              :key="`${row.type}:${row.id}`"
              class="req-row"
              tabindex="0"
              @click="store.open(row.type, row.id)"
              @keydown.enter="store.open(row.type, row.id)"
            >
              <td>
                <span class="req-type">
                  <component :is="ICON[row.type]" :size="15" />
                  {{ row.typeLabel }}
                </span>
              </td>
              <td v-if="tab !== 'mine'">
                <strong>{{ row.employee.fullName }}</strong>
                <small>
                  {{
                    [row.employee.jobTitle, row.employee.departmentName]
                      .filter(Boolean)
                      .join(" · ") || row.employee.employeeCode
                  }}
                </small>
              </td>
              <td>{{ summaryOf(row) }}</td>
              <td>
                <span :class="['badge', requestStatus(row.status).badge]">
                  {{ requestStatus(row.status).label }}
                </span>
              </td>
              <td>{{ row.awaiting || "—" }}</td>
              <td>{{ formatDateTime(row.createdAt) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
    <DocPager
      v-if="totalPages > 1"
      :page="page"
      :total-pages="totalPages"
      :total="total"
      label="طلب"
      @change="load"
    />
  </div>
</template>

<script setup lang="ts">
import HrViewSwitch from "@/components/hr/HrViewSwitch.vue";
import { useViewMode } from "@/composables/useViewMode";
import { computed, onMounted, reactive, ref, watch, type Component } from "vue";
import {
  CalendarDays,
  Fingerprint,
  HandCoins,
  Inbox,
  Landmark,
  LogOut,
} from "lucide-vue-next";
import { useRequestsStore } from "@/stores/requests";
import { useToast } from "@/composables/useToast";
import { useAuthStore } from "@/stores/auth";
import {
  parseRequestRef,
  REQUEST_TYPE_LABEL,
  requestStatus,
} from "@/utils/requests";
import type { CenterType, RequestRow } from "@/types/hr";

definePageMeta({ middleware: "auth" });

const view = useViewMode("requests");

type Tab = "inbox" | "mine" | "all";
const TABS: { key: Tab; label: string }[] = [
  { key: "inbox", label: "بانتظار قراري" },
  { key: "mine", label: "طلباتي" },
  { key: "all", label: "كل الطلبات" },
];
const CENTER_TYPES: CenterType[] = [
  "leave",
  "advance",
  "loan",
  "resignation",
  "attendance",
];
const ICON: Record<CenterType, Component> = {
  leave: CalendarDays,
  advance: HandCoins,
  loan: Landmark,
  resignation: LogOut,
  attendance: Fingerprint,
};

const store = useRequestsStore();
const auth = useAuthStore();
const toast = useToast();

const tab = ref<Tab>("inbox");
const filters = reactive({ type: "", status: "", search: "" });
const rows = ref<RequestRow[]>([]);
const page = ref(1);
const total = ref(0);
const totalPages = ref(0);
const loading = ref(false);

const emptyText = computed(
  () =>
    ({
      inbox: "لا طلبات تنتظر قرارك",
      mine: "لم تقدّم طلبات بعد",
      all: "لا طلبات مطابقة",
    })[tab.value],
);

const dayText = (day: string | null) =>
  day ? formatDate(`${day.slice(0, 10)}T00:00:00`) : "—";

const summaryOf = (row: RequestRow): string => {
  switch (row.type) {
    case "leave":
      return `${row.detail ?? ""} — ${dayText(row.startDate)} إلى ${dayText(row.endDate)}`;
    case "advance":
      return `${formatCurrency(row.amount ?? 0)} — تُخصم ${dayText(row.startDate)}`;
    case "loan":
      return `${formatCurrency(row.amount ?? 0)} على ${row.count} قسط`;
    case "resignation":
      return `آخر يوم عمل ${dayText(row.endDate)}`;
    case "attendance":
      return [
        row.detail,
        row.startDate !== row.endDate
          ? `${dayText(row.startDate)} إلى ${dayText(row.endDate)}`
          : dayText(row.startDate),
        row.count ? minutesText(row.count) : "",
      ]
        .filter(Boolean)
        .join(" — ");
  }
};

let run = 0;
const load = async (next = page.value) => {
  const current = ++run;
  loading.value = true;
  try {
    const res = await store.list(tab.value, {
      page: next,
      limit: 20,
      type: filters.type || undefined,
      status: tab.value === "inbox" ? undefined : filters.status || undefined,
      search: filters.search.trim() || undefined,
    });
    if (current !== run) return;
    rows.value = res.data;
    page.value = res.page;
    total.value = res.total;
    totalPages.value = res.totalPages;
  } catch (e) {
    if (current === run) toast.error(getErrorMessage(e, "تعذر تحميل الطلبات"));
  } finally {
    if (current === run) loading.value = false;
  }
};

const setTab = (next: Tab) => {
  if (tab.value === next) return;
  tab.value = next;
  rows.value = [];
  void load(1);
};

let timer: ReturnType<typeof setTimeout> | null = null;
const onSearch = () => {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => load(1), 350);
};

watch(
  () => store.version,
  () => load(),
);

useOpenFromRoute((value) => {
  const ref = parseRequestRef(value);
  if (ref) store.open(ref.type, ref.id);
});

onMounted(async () => {
  await store.fetchCounts();
  // لا شيء ينتظرني ولي ملف موظف: طلباتي أولاً
  if (!store.counts.inbox && auth.employeeId) tab.value = "mine";
  await load(1);
});
</script>

<style lang="scss" scoped>
@use "~/assets/scss/mixins" as *;

.req-count {
  display: inline-block;
  min-width: 18px;
  padding: 0 5px;
  border-radius: $radius-full;
  background: $stb-warning-soft;
  color: $stb-warning;
  font-size: 11px;
  font-weight: 600;
  text-align: center;
}

.req-filters {
  @include flex(row, center, flex-start, $space-2);
  flex-wrap: wrap;
  margin: $space-4 0;

  > * {
    flex: 1 1 180px;
    max-width: 280px;

    @include respond-to("sm") {
      max-width: none;
    }
  }
}

.req-card {
  padding: 0;
  overflow: hidden;
  transition: opacity $transition-fast;

  &.is-loading {
    opacity: 0.6;
  }
}

.table-responsive {
  overflow-x: auto;
  @include scrollbar;
}

.req-row {
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid $stb-focus-ring;
    outline-offset: -2px;
  }

  strong {
    display: block;
    font-weight: 600;
  }

  small {
    color: $stb-text-muted;
    font-size: $font-size-xs;
  }
}

.req-type {
  @include flex(row, center, flex-start, $space-2);

  svg {
    color: $stb-text-muted;
  }
}
</style>
