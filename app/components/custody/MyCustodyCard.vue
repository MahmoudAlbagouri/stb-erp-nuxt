<!--
  عهدتي (الملف الشخصي): ما سُلّم لي وأقرّ باستلامه. الإقرار مرة واحدة ويثبت
  وقته؛ تعديل العهدة وإغلاقها للإدارة.
-->
<template>
  <div v-if="items.length" id="custody" class="card my-custody">
    <div class="card__header">
      <h3 class="card__title">
        <PackageCheck :size="18" class="title-icon" /> عهدتي
      </h3>
    </div>
    <ul class="list">
      <li v-for="c in items" :key="c.id" :class="{ closed: c.status !== 'issued' }">
        <div class="info">
          <b>{{ c.name }}</b>
          <small class="text-muted">
            {{ CUSTODY_CATEGORY_LABELS[c.category] }}
            <template v-if="c.serialNumber"> · <span dir="ltr">{{ c.serialNumber }}</span></template>
            · سُلّمت {{ formatDate(`${c.issuedOn}T00:00:00`) }}
            <template v-if="c.expectedReturnOn && c.status === 'issued'">
              · تُعاد {{ formatDate(`${c.expectedReturnOn}T00:00:00`) }}</template
            >
          </small>
        </div>
        <span v-if="c.status !== 'issued'" class="state">{{ custodyClosedText(c) }}</span>
        <span v-else-if="c.acknowledgedAt" class="state state--done">
          أقررت {{ formatDate(c.acknowledgedAt) }}
        </span>
        <button
          v-else
          class="btn btn--primary btn--sm"
          :disabled="busy === c.id"
          @click="acknowledge(c)"
        >
          <span v-if="busy === c.id" class="spinner spinner--sm" />
          أقرّ باستلامها
        </button>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from "vue";
import { PackageCheck } from "lucide-vue-next";
import { useCustodyStore } from "@/stores/custody";
import { useToast } from "@/composables/useToast";
import { getErrorMessage } from "@/utils/errors";
import type { Custody } from "@/types/custody";

const store = useCustodyStore();
const toast = useToast();
const items = ref<Custody[]>([]);
const busy = ref<string | null>(null);

const load = async () => {
  try {
    items.value = await store.mine();
  } catch {
    items.value = [];
  }
};

const acknowledge = async (custody: Custody) => {
  busy.value = custody.id;
  try {
    const saved = await store.acknowledge(custody.id);
    items.value = items.value.map((c) => (c.id === saved.id ? saved : c));
    toast.success("سُجّل إقرارك باستلامها");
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
    &.closed {
      opacity: 0.7;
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
.state {
  font-size: $font-size-sm;
  color: $stb-text-muted;
  white-space: nowrap;
  &--done {
    color: $stb-success;
  }
}
</style>
