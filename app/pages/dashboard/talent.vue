<!--
  إدارة المواهب (ميزة talent_module): تقييم الأداء، التدريب، التوظيف. كل تبويب
  يظهر لمن له صلاحية عرضه، والمدير المباشر يقيّم فريقه من ملفه الشخصي.
-->
<template>
  <div class="page-container talent-page">
    <div class="page-header">
      <div class="page-header__title">
        <h1>إدارة المواهب</h1>
        <p>تقييم الأداء، والتدريب، والتوظيف — في مكان واحد</p>
      </div>
    </div>

    <div v-if="tabs.length > 1" class="tabs-nav">
      <button
        v-for="t in tabs"
        :key="t.key"
        :class="['tab-btn', { active: active === t.key }]"
        @click="active = t.key"
      >
        <component :is="t.icon" :size="18" />
        {{ t.label }}
      </button>
    </div>

    <PerformanceTab v-if="active === 'performance'" />
    <TrainingTab v-else-if="active === 'training'" />
    <RecruitmentTab v-else-if="active === 'recruitment'" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { Briefcase, ClipboardCheck, GraduationCap } from "lucide-vue-next";
import { useAccess } from "@/composables/useAccess";
import PerformanceTab from "@/components/talent/PerformanceTab.vue";
import TrainingTab from "@/components/talent/TrainingTab.vue";
import RecruitmentTab from "@/components/talent/RecruitmentTab.vue";

definePageMeta({ middleware: "auth" });

type TabKey = "performance" | "training" | "recruitment";

const route = useRoute();
const router = useRouter();
const { can, P } = useAccess();

const tabs = computed(() =>
  [
    {
      key: "performance" as TabKey,
      label: "تقييم الأداء",
      icon: ClipboardCheck,
      allowed: can(P.PERFORMANCE_VIEW),
    },
    {
      key: "training" as TabKey,
      label: "التدريب",
      icon: GraduationCap,
      allowed: can(P.TRAINING_VIEW),
    },
    {
      key: "recruitment" as TabKey,
      label: "التوظيف",
      icon: Briefcase,
      allowed: can(P.RECRUITMENT_VIEW),
    },
  ].filter((t) => t.allowed),
);

const requested = route.query.tab as TabKey | undefined;
const active = ref<TabKey | null>(
  tabs.value.find((t) => t.key === requested)?.key ?? tabs.value[0]?.key ?? null,
);
watch(active, (tab) => {
  if (tab) router.replace({ query: { ...route.query, tab } });
});
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.tabs-nav {
  display: flex;
  flex-wrap: wrap;
  gap: $space-4;
  margin-bottom: $space-6;
  border-bottom: 1px solid $stb-border;
}
.tab-btn {
  @include flex(row, center, center, $space-2);
  padding: $space-3 $space-6;
  background: transparent;
  border: none;
  color: $stb-text-secondary;
  font-family: $font-family;
  font-size: $font-size-base;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  position: relative;
  transition: all $transition-fast;
  &.active {
    color: $stb-accent;
    &::after {
      content: "";
      position: absolute;
      bottom: -1px;
      left: 0;
      width: 100%;
      height: 2px;
      background: $stb-accent;
    }
  }
}
</style>
