<!--
  عهد الموظف في ملفه: ما في عهدته وما أُغلق، والتسليم والاسترجاع من هنا لمن
  يدير العهد. يتحدث معه إخلاء الطرف (emit changed).
-->
<template>
  <div id="custody" class="card detail-card full-width-card">
    <div class="card-header">
      <PackageCheck :size="18" /> <span>العهد</span>
      <small v-if="openCount" class="count">{{ openCount }} في عهدته</small>
      <button
        v-if="canManage && !terminated"
        class="btn btn--ghost btn--sm header-action"
        @click="openIssue(null)"
      >
        <Plus :size="14" /> تسليم عهدة
      </button>
    </div>
    <div v-if="loading" class="empty"><div class="spinner" /></div>
    <p v-else-if="!items.length" class="empty text-muted">لا عهد مسجّلة له</p>
    <CustodyTable
      v-else
      :items="items"
      :can-manage="canManage"
      @edit="openIssue"
      @return="openClose($event, 'return')"
      @lost="openClose($event, 'lost')"
      @remove="remove"
    />

    <CustodyIssueModal
      v-model="issueOpen"
      :custody="editing"
      :employee-id="employeeId"
      @saved="changed"
    />
    <CustodyCloseModal v-model="closeOpen" :custody="closing" :mode="closeMode" @saved="changed" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { PackageCheck, Plus } from "lucide-vue-next";
import { useCustodyStore } from "@/stores/custody";
import { useAccess } from "@/composables/useAccess";
import { useToast } from "@/composables/useToast";
import { getErrorMessage } from "@/utils/errors";
import CustodyTable from "@/components/custody/CustodyTable.vue";
import CustodyIssueModal from "@/components/custody/CustodyIssueModal.vue";
import CustodyCloseModal from "@/components/custody/CustodyCloseModal.vue";
import type { Custody } from "@/types/custody";

const props = defineProps<{ employeeId: string; terminated?: boolean }>();
const emit = defineEmits<{ changed: [] }>();

const store = useCustodyStore();
const toast = useToast();
const { can, P } = useAccess();
const canManage = computed(() => can(P.CUSTODY_MANAGE));

const items = ref<Custody[]>([]);
const loading = ref(false);
const openCount = computed(() => items.value.filter((c) => c.status === "issued").length);

const load = async () => {
  loading.value = true;
  try {
    items.value = await store.ofEmployee(props.employeeId);
  } catch {
    items.value = [];
  } finally {
    loading.value = false;
  }
};
const changed = async () => {
  await load();
  emit("changed");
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

const remove = async (custody: Custody) => {
  if (!window.confirm(`حذف «${custody.name}»؟ للعهدة المسجّلة خطأً فقط.`)) return;
  try {
    await store.remove(custody.id);
    toast.success("حُذفت العهدة");
    await changed();
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذّر الحذف"));
  }
};

watch(() => props.employeeId, load);
onMounted(load);
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;

.card-header {
  padding: $space-4;
  background: $stb-surface-2;
  border-bottom: 1px solid $stb-border;
  display: flex;
  align-items: center;
  gap: $space-2;
  font-weight: 600;
  color: $stb-text-primary;
  svg {
    color: $stb-accent;
  }
  .count {
    font-weight: 400;
    color: $stb-text-muted;
  }
  .header-action {
    margin-inline-start: auto;
  }
}
.empty {
  padding: $space-5;
  margin: 0;
  text-align: center;
}
</style>
