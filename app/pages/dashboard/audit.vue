<!-- سجل التدقيق: كل أكشن في النظام — من نفّذه ومتى وماذا تغيّر، بفلاتره -->
<template>
  <div class="page-container">
    <div class="page-header">
      <div class="page-header__title">
        <h1>سجل التدقيق</h1>
        <p>كل ما حدث في النظام: من فعله، متى، ومن أين، وما تغيّر</p>
      </div>
      <div class="page-header__actions">
        <button
          type="button"
          class="btn btn--outline"
          :disabled="loading"
          @click="load(1)"
        >
          <RefreshCw :size="16" /> تحديث
        </button>
      </div>
    </div>

    <div class="audit-filters">
      <input
        v-model="filters.search"
        type="search"
        class="form-input"
        placeholder="ابحث في الأكشن أو المستخدم أو السجل"
        aria-label="بحث"
        @input="onSearch"
      />
      <select
        v-model="filters.userId"
        class="form-select"
        aria-label="المستخدم"
        @change="load(1)"
      >
        <option value="">كل المستخدمين</option>
        <option v-for="u in store.filterOptions?.users" :key="u.id" :value="u.id">
          {{ u.name }}
        </option>
      </select>
      <select
        v-model="filters.module"
        class="form-select"
        aria-label="القسم"
        @change="load(1)"
      >
        <option value="">كل الأقسام</option>
        <option
          v-for="m in store.filterOptions?.modules"
          :key="m.key"
          :value="m.key"
        >
          {{ m.label }}
        </option>
      </select>
      <select
        v-model="filters.action"
        class="form-select"
        aria-label="نوع الأكشن"
        @change="load(1)"
      >
        <option value="">كل الأكشنات</option>
        <option v-for="(def, key) in AUDIT_ACTION" :key="key" :value="key">
          {{ def.label }}
        </option>
      </select>
      <label>
        <span>من</span>
        <StbDateInput
          v-model="filters.from"
          type="date"
          class="form-input"
          :max="filters.to || undefined"
        />
      </label>
      <label>
        <span>إلى</span>
        <StbDateInput
          v-model="filters.to"
          type="date"
          class="form-input"
          :min="filters.from || undefined"
        />
      </label>
      <button
        v-if="hasFilters"
        type="button"
        class="btn btn--ghost"
        @click="clear"
      >
        مسح الفلاتر
      </button>
    </div>

    <div v-if="loading && !groups.length" class="empty-state">
      <span class="spinner spinner--lg" />
    </div>
    <div v-else-if="!groups.length" class="card">
      <div class="empty-state">
        <FileClock :size="40" class="empty-state__icon" />
        <div class="empty-state__title">لا حركات مطابقة</div>
      </div>
    </div>
    <div v-else class="audit-days" :class="{ 'is-loading': loading }">
      <section v-for="group in groups" :key="group.day" class="card audit-day">
        <h2>{{ group.label }}</h2>
        <ol>
          <AuditEntry
            v-for="log in group.logs"
            :key="log.id"
            :log="log"
            show-entity
          />
        </ol>
      </section>
    </div>
    <DocPager
      v-if="totalPages > 1"
      :page="page"
      :total-pages="totalPages"
      :total="total"
      label="حركة"
      @change="load"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from "vue";
import { FileClock, RefreshCw } from "lucide-vue-next";
import AuditEntry from "@/components/audit/AuditEntry.vue";
import { useAuditStore } from "@/stores/audit";
import { useToast } from "@/composables/useToast";
import { AUDIT_ACTION } from "@/utils/audit";
import type { AuditAction, AuditLog } from "@/types/hr";

definePageMeta({ middleware: "auth" });

const store = useAuditStore();
const toast = useToast();

const empty = () => ({
  search: "",
  userId: "",
  module: "",
  action: "" as AuditAction | "",
  from: "",
  to: "",
});
const filters = reactive(empty());
const hasFilters = computed(() => Object.values(filters).some(Boolean));

const logs = ref<AuditLog[]>([]);
const page = ref(1);
const total = ref(0);
const totalPages = ref(0);
const loading = ref(false);

/** مجمّعة بالأيام: «اليوم»، «أمس»، ثم التاريخ */
const groups = computed(() => {
  const list: { day: string; label: string; logs: AuditLog[] }[] = [];
  for (const log of logs.value) {
    const label = formatDate(log.createdAt);
    const last = list.at(-1);
    if (last?.label === label) last.logs.push(log);
    else list.push({ day: log.createdAt, label, logs: [log] });
  }
  return list;
});

let run = 0;
const load = async (next = page.value) => {
  const current = ++run;
  loading.value = true;
  try {
    const res = await store.list({
      page: next,
      limit: 50,
      search: filters.search.trim() || undefined,
      userId: filters.userId || undefined,
      module: filters.module || undefined,
      action: filters.action || undefined,
      from: filters.from || undefined,
      to: filters.to || undefined,
    });
    if (current !== run) return;
    logs.value = res.data;
    page.value = res.page;
    total.value = res.total;
    totalPages.value = res.totalPages;
  } catch (e) {
    if (current === run) toast.error(getErrorMessage(e, "تعذر تحميل السجل"));
  } finally {
    if (current === run) loading.value = false;
  }
};

const clear = () => {
  Object.assign(filters, empty());
  void load(1);
};

let timer: ReturnType<typeof setTimeout> | null = null;
const onSearch = () => {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => load(1), 350);
};
watch(
  () => [filters.from, filters.to],
  () => load(1),
);

onMounted(() => {
  store.fetchFilters().catch(() => undefined);
  void load(1);
});
</script>

<style lang="scss" scoped>
@use "~/assets/scss/mixins" as *;

.audit-filters {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: $space-2;
  align-items: end;
  margin-bottom: $space-4;

  @include respond-to("sm") {
    grid-template-columns: 1fr 1fr;

    > input,
    > label {
      grid-column: 1 / -1;
    }
  }

  label {
    @include flex(row, center, flex-start, $space-2);
    color: $stb-text-muted;
    font-size: $font-size-sm;

    > :last-child {
      flex: 1;
      min-width: 0;
    }
  }
}

.audit-days {
  display: flex;
  flex-direction: column;
  gap: $space-4;
  transition: opacity $transition-fast;

  &.is-loading {
    opacity: 0.6;
  }
}

.audit-day {
  padding: $space-3 $space-5;

  h2 {
    margin: 0;
    padding-bottom: $space-2;
    border-bottom: 1px solid $stb-border;
    color: $stb-text-muted;
    font-size: $font-size-sm;
    font-weight: 600;
  }

  ol {
    margin: 0;
    padding: 0;
    list-style: none;
  }
}
</style>
