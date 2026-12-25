<!--
  تقييماتي (الملف الشخصي): ما سلّمه مديري فقط (المعلّق لا يظهر)، بالتقدير
  وملاحظات كل معيار، وأقرّ بالاطلاع مرة واحدة ولي تعليق.
-->
<template>
  <div v-if="items.length" id="reviews" class="card my-reviews">
    <div class="card__header">
      <h3 class="card__title">
        <Star :size="18" class="title-icon" /> تقييمات أدائي
      </h3>
    </div>
    <ul class="list">
      <li v-for="r in items" :key="r.id">
        <div class="info">
          <b>{{ r.cycle?.name }}</b>
          <small class="text-muted">
            {{ dayText(r.cycle?.periodStart) }} — {{ dayText(r.cycle?.periodEnd) }}
            <template v-if="r.rating"> · {{ RATING_LABELS[r.rating] }}</template>
          </small>
        </div>
        <div class="actions">
          <span v-if="r.status === 'acknowledged'" class="state">اطّلعت عليه</span>
          <button
            class="btn btn--sm"
            :class="r.status === 'submitted' ? 'btn--primary' : 'btn--ghost'"
            @click="show(r)"
          >
            {{ r.status === "submitted" ? "اطّلع وأقرّ" : "عرض" }}
          </button>
        </div>
      </li>
    </ul>
    <ReviewModal v-model="open" :review="shown" as-employee @saved="load" />
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from "vue";
import { Star } from "lucide-vue-next";
import { useTalentStore } from "@/stores/talent";
import ReviewModal from "./ReviewModal.vue";
import type { PerformanceReview } from "@/types/talent";

const store = useTalentStore();
const items = ref<PerformanceReview[]>([]);
const open = ref(false);
const shown = ref<PerformanceReview | null>(null);

const load = async () => {
  try {
    items.value = await store.myReviews();
  } catch {
    items.value = [];
  }
};
const show = (review: PerformanceReview) => {
  shown.value = review;
  open.value = true;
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
