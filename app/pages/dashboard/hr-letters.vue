<!--
  خطابات الموارد البشرية: كل ما صدر (تعريف بالراتب، خطاب تعريف، شهادة خبرة،
  إنذار) برقمه ويومه، وطباعته كما صدر، وإصدار جديد أو إلغاء ما صدر خطأً.
-->
<template>
  <div class="page-container">
    <div class="page-header">
      <div class="page-header__title">
        <h1>الخطابات</h1>
        <p>تعريف بالراتب، خطاب تعريف، شهادة خبرة، وإنذارات — برقم ونص محفوظ</p>
      </div>
      <div class="page-header__actions">
        <button
          v-if="can(P.HR_LETTER_ISSUE)"
          class="btn btn--primary"
          @click="issueOpen = true"
        >
          <Plus :size="18" /><span>إصدار خطاب</span>
        </button>
      </div>
    </div>

    <div class="filters">
      <select v-model="type" class="form-select" @change="load">
        <option value="">كل الأنواع</option>
        <option v-for="(label, key) in LETTER_TYPE_LABELS" :key="key" :value="key">
          {{ label }}
        </option>
      </select>
      <HrViewSwitch v-model="view" />
    </div>

    <div v-if="store.loading && !store.items.length" class="empty-state">
      <div class="spinner spinner--lg" />
    </div>
    <div v-else-if="!store.items.length" class="card empty-state">
      <FileSignature :size="36" />
      <p>لم يصدر خطاب {{ type ? "من هذا النوع" : "بعد" }}</p>
    </div>
    <div v-else class="card table-card" :class="{ 'is-cards': view === 'cards' }">
      <LettersTable
        :items="store.items"
        show-employee
        :can-cancel="can(P.HR_LETTER_ISSUE)"
        @cancel="askCancel"
      />
    </div>

    <LetterIssueModal v-model="issueOpen" @issued="load" />
    <LetterCancelModal v-model="cancelOpen" :letter="cancelling" @cancelled="load" />
  </div>
</template>

<script setup lang="ts">
import HrViewSwitch from "@/components/hr/HrViewSwitch.vue";
import { useViewMode } from "@/composables/useViewMode";
import { onMounted, ref } from "vue";
import { FileSignature, Plus } from "lucide-vue-next";
import { useHrLettersStore } from "@/stores/hrLetters";
import { useAccess } from "@/composables/useAccess";
import { useToast } from "@/composables/useToast";
import { getErrorMessage } from "@/utils/errors";
import LettersTable from "@/components/letters/LettersTable.vue";
import LetterIssueModal from "@/components/letters/LetterIssueModal.vue";
import LetterCancelModal from "@/components/letters/LetterCancelModal.vue";
import type { HrLetterRow, LetterType } from "@/types/hr-letters";

definePageMeta({ middleware: "auth" });

const view = useViewMode("hr-letters");

const store = useHrLettersStore();
const toast = useToast();
const { can, P } = useAccess();
const type = ref<LetterType | "">("");
const issueOpen = ref(false);
const cancelOpen = ref(false);
const cancelling = ref<HrLetterRow | null>(null);

const load = async () => {
  try {
    await store.fetchAll({ type: type.value });
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذّر تحميل الخطابات"));
  }
};
const askCancel = (letter: HrLetterRow) => {
  cancelling.value = letter;
  cancelOpen.value = true;
};

onMounted(load);
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.filters {
  display: flex;
  gap: $space-3;
  margin-bottom: $space-4;
  .form-select {
    max-width: 240px;
  }
}
.empty-state {
  @include flex(column, center, center, $space-2);
  padding: $space-8;
  color: $stb-text-muted;
}
</style>
