<!--
  تقييمات فريقي (الملف الشخصي): ما أنا مقيّمه كمدير مباشر يوم فتح الدورة.
  أملؤه وأسلّمه هنا بلا صلاحية خاصة؛ لا تظهر البطاقة لمن لا فريق له.
-->
<template>
  <div v-if="items.length" id="team-reviews" class="card team-reviews">
    <div class="card__header">
      <h3 class="card__title">
        <ClipboardCheck :size="18" class="title-icon" /> تقييمات فريقي
      </h3>
      <span v-if="pending" class="badge badge--pending">{{ pending }} لم يُسلَّم</span>
    </div>
    <ul class="list">
      <li v-for="r in items" :key="r.id">
        <div class="info">
          <b>{{ r.employee?.fullName }}</b>
          <small class="text-muted">
            {{ r.cycle?.name }}
            <template v-if="r.cycle?.dueOn && r.status === 'pending'"> · التسليم {{ dayText(r.cycle.dueOn) }}</template>
          </small>
        </div>
        <div class="actions">
          <span :class="['badge', talentBadge(r.status)]">{{ REVIEW_STATUS_LABELS[r.status] }}</span>
          <button class="btn btn--sm" :class="fillable(r) ? 'btn--primary' : 'btn--ghost'" @click="show(r)">
            {{ fillable(r) ? "تقييم" : "عرض" }}
          </button>
        </div>
      </li>
    </ul>
    <ReviewModal v-model="open" :review="shown" can-edit @saved="load" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { ClipboardCheck } from "lucide-vue-next";
import { useTalentStore } from "@/stores/talent";
import ReviewModal from "./ReviewModal.vue";
import type { PerformanceReview } from "@/types/talent";

const store = useTalentStore();
const items = ref<PerformanceReview[]>([]);
const open = ref(false);
const shown = ref<PerformanceReview | null>(null);

const fillable = (r: PerformanceReview) =>
  r.status === "pending" && r.cycle?.status === "open";
const pending = computed(() => items.value.filter(fillable).length);

const load = async () => {
  try {
    items.value = await store.teamReviews();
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

.card__header {
  @include flex(row, space-between, center, $space-2);
}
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
</style>
