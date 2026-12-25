<!--
  خطاباتي (الملف الشخصي): ما صدر لي جاهزاً للطباعة، والإقرار باستلام الإنذار
  (مرة واحدة ويثبت وقته).
-->
<template>
  <div v-if="items.length" id="letters" class="card my-letters">
    <div class="card__header">
      <h3 class="card__title">
        <FileSignature :size="18" class="title-icon" /> خطاباتي
      </h3>
    </div>
    <ul class="list">
      <li v-for="l in items" :key="l.id">
        <div class="info">
          <b>{{ l.title }}</b>
          <small class="text-muted">
            <span dir="ltr">{{ l.number }}</span> · {{ formatDate(`${l.issuedOn}T00:00:00`) }}
          </small>
        </div>
        <div class="actions">
          <template v-if="l.type === 'warning'">
            <span v-if="l.acknowledgedAt" class="state">أقررت باستلامه</span>
            <button
              v-else
              class="btn btn--primary btn--sm"
              :disabled="busy === l.id"
              @click="acknowledge(l)"
            >
              <span v-if="busy === l.id" class="spinner spinner--sm" />
              أقرّ بالاستلام
            </button>
          </template>
          <PrintMenu
            kind="hr-letter"
            :doc="() => doc(l.id)"
            :papers="['a4']"
            default-paper="a4"
            compact
          />
        </div>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from "vue";
import { FileSignature } from "lucide-vue-next";
import PrintMenu from "@/components/global/PrintMenu.vue";
import { useHrLettersStore } from "@/stores/hrLetters";
import { useToast } from "@/composables/useToast";
import { getErrorMessage } from "@/utils/errors";
import type { HrLetterRow } from "@/types/hr-letters";
import type { PrintDoc } from "@/types/print";

const store = useHrLettersStore();
const toast = useToast();
const items = ref<HrLetterRow[]>([]);
const busy = ref<string | null>(null);

const load = async () => {
  try {
    items.value = await store.mine();
  } catch {
    items.value = [];
  }
};
const doc = async (id: string): Promise<PrintDoc> =>
  letterDoc((await store.mineOne(id)).content);

const acknowledge = async (letter: HrLetterRow) => {
  busy.value = letter.id;
  try {
    const saved = await store.acknowledge(letter.id);
    items.value = items.value.map((l) =>
      l.id === saved.id ? { ...l, acknowledgedAt: saved.acknowledgedAt } : l,
    );
    toast.success("سُجّل إقرارك بالاستلام");
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذّر تسجيل الإقرار"));
  } finally {
    busy.value = null;
  }
};

onMounted(load);
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.list {
  list-style: none;
  margin: 0;
  padding: 0 $space-4 $space-4;
  li {
    @include flex(row, space-between, center, $space-3);
    padding: $space-3 0;
    border-bottom: 1px solid $stb-border;
    &:last-child {
      border-bottom: 0;
    }
  }
}
.info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  small {
    font-size: $font-size-xs;
  }
}
.actions {
  @include flex(row, flex-end, center, $space-2);
}
.state {
  font-size: $font-size-sm;
  color: $stb-success;
  white-space: nowrap;
}
</style>
