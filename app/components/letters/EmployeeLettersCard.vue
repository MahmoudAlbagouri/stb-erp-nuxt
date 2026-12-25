<!--
  خطابات الموظف في ملفه: ما صدر له وطباعته، والإصدار والإلغاء لمن يملكهما.
-->
<template>
  <div id="letters" class="card detail-card full-width-card">
    <div class="card-header">
      <FileSignature :size="18" /> <span>الخطابات</span>
      <button
        v-if="can(P.HR_LETTER_ISSUE)"
        class="btn btn--ghost btn--sm header-action"
        @click="issueOpen = true"
      >
        <Plus :size="14" /> إصدار خطاب
      </button>
    </div>
    <div v-if="loading" class="empty"><div class="spinner" /></div>
    <p v-else-if="!items.length" class="empty text-muted">لم يصدر له خطاب بعد</p>
    <LettersTable
      v-else
      :items="items"
      :can-cancel="can(P.HR_LETTER_ISSUE)"
      @cancel="askCancel"
    />

    <LetterIssueModal
      v-model="issueOpen"
      :employee-id="employeeId"
      :initial-type="terminated ? 'experience_certificate' : 'salary_certificate'"
      @issued="load"
    />
    <LetterCancelModal v-model="cancelOpen" :letter="cancelling" @cancelled="load" />
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref, watch } from "vue";
import { FileSignature, Plus } from "lucide-vue-next";
import { useHrLettersStore } from "@/stores/hrLetters";
import { useAccess } from "@/composables/useAccess";
import LettersTable from "@/components/letters/LettersTable.vue";
import LetterIssueModal from "@/components/letters/LetterIssueModal.vue";
import LetterCancelModal from "@/components/letters/LetterCancelModal.vue";
import type { HrLetterRow } from "@/types/hr-letters";

const props = defineProps<{ employeeId: string; terminated?: boolean }>();
const store = useHrLettersStore();
const { can, P } = useAccess();
const items = ref<HrLetterRow[]>([]);
const loading = ref(false);
const issueOpen = ref(false);
const cancelOpen = ref(false);
const cancelling = ref<HrLetterRow | null>(null);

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
const askCancel = (letter: HrLetterRow) => {
  cancelling.value = letter;
  cancelOpen.value = true;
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
