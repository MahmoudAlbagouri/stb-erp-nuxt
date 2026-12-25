<!--
  دوراتي (الملف الشخصي): الدورات المسجّل فيها بموعدها ونتيجتي فيها.
-->
<template>
  <div v-if="items.length" id="training" class="card my-training">
    <div class="card__header">
      <h3 class="card__title">
        <GraduationCap :size="18" class="title-icon" /> دوراتي التدريبية
      </h3>
    </div>
    <ul class="list">
      <li v-for="e in items" :key="e.id">
        <div class="info">
          <b>{{ e.course?.title }}</b>
          <small class="text-muted">
            <template v-if="e.course">
              {{ COURSE_MODE_LABELS[e.course.mode] }} · {{ dayText(e.course.startsOn) }}
              <template v-if="e.course.location"> · {{ e.course.location }}</template>
            </template>
          </small>
        </div>
        <span v-if="e.course?.status === 'cancelled'" class="badge badge--inactive">أُلغيت الدورة</span>
        <span v-else :class="['badge', talentBadge(e.outcome)]">
          {{ ENROLLMENT_OUTCOME_LABELS[e.outcome] }}
        </span>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from "vue";
import { GraduationCap } from "lucide-vue-next";
import { useTalentStore } from "@/stores/talent";
import type { TrainingEnrollment } from "@/types/talent";

const store = useTalentStore();
const items = ref<TrainingEnrollment[]>([]);

onMounted(async () => {
  try {
    items.value = await store.myTraining();
  } catch {
    items.value = [];
  }
});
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
</style>
