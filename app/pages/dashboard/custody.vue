<!--
  عهد الموظفين: ما سُلّم لكل موظف وحالته وإقراره، والمتأخر عن موعد إرجاعه،
  والاسترجاع أو الفقد مع تحميله القيمة (خصم ينتظر الاعتماد). إخلاء الطرف يقرأ
  ما بقي منها.
-->
<template>
  <div class="page-container custody-page">
    <div class="page-header">
      <div class="page-header__title">
        <h1>العهد</h1>
        <p>ما سُلّم لكل موظف، وإقراره باستلامه، واسترجاعه قبل إخلاء طرفه</p>
      </div>
      <div class="page-header__actions">
        <button
          v-if="can(P.CUSTODY_MANAGE)"
          class="btn btn--primary"
          @click="openIssue(null)"
        >
          <Plus :size="18" /><span>تسليم عهدة</span>
        </button>
      </div>
    </div>

    <div class="stats">
      <div class="stat">
        <span>في عهدة الموظفين</span>
        <strong>{{ counts.issued }}</strong>
      </div>
      <div class="stat">
        <span>لم يُقرّ باستلامها</span>
        <strong>{{ counts.unacknowledged }}</strong>
      </div>
      <div :class="['stat', { 'stat--alert': counts.overdue }]">
        <span>متأخرة عن موعد إرجاعها</span>
        <strong>{{ counts.overdue }}</strong>
      </div>
    </div>

    <div class="filters">
      <input
        v-model="filters.search"
        class="form-input"
        placeholder="بحث بالوصف أو الرقم أو الموظف"
        @input="searchLater"
      />
      <select v-model="filters.status" class="form-select" @change="load">
        <option value="">كل الحالات</option>
        <option v-for="(label, key) in CUSTODY_STATUS_LABELS" :key="key" :value="key">
          {{ label }}
        </option>
      </select>
      <select v-model="filters.category" class="form-select" @change="load">
        <option value="">كل الأصناف</option>
        <option v-for="(label, key) in CUSTODY_CATEGORY_LABELS" :key="key" :value="key">
          {{ label }}
        </option>
      </select>
      <label class="check">
        <input v-model="filters.overdue" type="checkbox" @change="load" />
        المتأخرة فقط
      </label>
      <HrViewSwitch v-model="view" />
    </div>

    <div v-if="store.loading && !store.items.length" class="empty-state">
      <div class="spinner spinner--lg" />
    </div>
    <div v-else-if="!store.items.length" class="card empty-state">
      <PackageOpen :size="36" />
      <p>لا عهد {{ filtered ? "تطابق البحث" : "مسجّلة بعد" }}</p>
    </div>
    <div v-else class="card table-card" :class="{ 'is-cards': view === 'cards' }">
      <CustodyTable
        :items="store.items"
        show-employee
        :can-manage="can(P.CUSTODY_MANAGE)"
        @edit="openIssue"
        @return="openClose($event, 'return')"
        @lost="openClose($event, 'lost')"
        @remove="askRemove"
      />
    </div>

    <CustodyIssueModal v-model="issueOpen" :custody="editing" @saved="load" />
    <CustodyCloseModal
      v-model="closeOpen"
      :custody="closing"
      :mode="closeMode"
      @saved="load"
    />
    <ConfirmDialog
      v-model="removeOpen"
      title="حذف العهدة"
      :message="`حذف «${removing?.name ?? ''}»؟ للعهدة المسجّلة خطأً فقط.`"
      confirm-text="حذف"
      :loading="removingBusy"
      @confirm="remove"
    />
  </div>
</template>

<script setup lang="ts">
import HrViewSwitch from "@/components/hr/HrViewSwitch.vue";
import { useViewMode } from "@/composables/useViewMode";
import { computed, onMounted, reactive, ref } from "vue";
import { PackageOpen, Plus } from "lucide-vue-next";
import { useCustodyStore } from "@/stores/custody";
import { useAccess } from "@/composables/useAccess";
import { useToast } from "@/composables/useToast";
import { getErrorMessage } from "@/utils/errors";
import CustodyTable from "@/components/custody/CustodyTable.vue";
import CustodyIssueModal from "@/components/custody/CustodyIssueModal.vue";
import CustodyCloseModal from "@/components/custody/CustodyCloseModal.vue";
import ConfirmDialog from "@/components/global/ConfirmDialog.vue";
import type { Custody, CustodyQuery } from "@/types/custody";

definePageMeta({ middleware: "auth" });

const view = useViewMode("custody");

const store = useCustodyStore();
const toast = useToast();
const { can, P } = useAccess();

const filters = reactive<Required<Omit<CustodyQuery, "employeeId">>>({
  search: "",
  status: "",
  category: "",
  overdue: false,
});
const filtered = computed(
  () => !!(filters.search || filters.status || filters.category || filters.overdue),
);

/** أرقام ما في القائمة الحالية */
const counts = computed(() => {
  const open = store.items.filter((c) => c.status === "issued");
  return {
    issued: open.length,
    unacknowledged: open.filter((c) => !c.acknowledgedAt).length,
    overdue: open.filter((c) => c.overdue).length,
  };
});

const load = async () => {
  try {
    await store.fetchAll(filters);
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذّر تحميل العهد"));
  }
};
let timer: ReturnType<typeof setTimeout> | undefined;
const searchLater = () => {
  clearTimeout(timer);
  timer = setTimeout(load, 350);
};

const issueOpen = ref(false);
const editing = ref<Custody | null>(null);
const openIssue = (custody: Custody | null) => {
  editing.value = custody;
  issueOpen.value = true;
};

const closeOpen = ref(false);
const closing = ref<Custody | null>(null);
const closeMode = ref<"return" | "lost">("return");
const openClose = (custody: Custody, mode: "return" | "lost") => {
  closing.value = custody;
  closeMode.value = mode;
  closeOpen.value = true;
};

const removeOpen = ref(false);
const removing = ref<Custody | null>(null);
const removingBusy = ref(false);
const askRemove = (custody: Custody) => {
  removing.value = custody;
  removeOpen.value = true;
};
const remove = async () => {
  if (!removing.value) return;
  removingBusy.value = true;
  try {
    await store.remove(removing.value.id);
    toast.success("حُذفت العهدة");
    removeOpen.value = false;
    await load();
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذّر الحذف"));
  } finally {
    removingBusy.value = false;
  }
};

onMounted(load);
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.stats {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: $space-3;
  margin-bottom: $space-4;
}
.stat {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: $space-4;
  border: 1px solid $stb-border;
  border-radius: $radius-md;
  background: $stb-surface;
  span {
    font-size: $font-size-sm;
    color: $stb-text-muted;
  }
  strong {
    font-size: $font-size-xl;
    color: $stb-text-primary;
  }
  &--alert strong {
    color: $stb-danger;
  }
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: $space-3;
  margin-bottom: $space-4;
  .form-input {
    flex: 1 1 260px;
  }
  .form-select {
    flex: 0 1 180px;
  }
}
.check {
  @include flex(row, flex-start, center, $space-2);
  font-size: $font-size-sm;
  cursor: pointer;
  input {
    accent-color: $stb-primary;
  }
}
.empty-state {
  @include flex(column, center, center, $space-2);
  padding: $space-8;
  color: $stb-text-muted;
}
</style>
