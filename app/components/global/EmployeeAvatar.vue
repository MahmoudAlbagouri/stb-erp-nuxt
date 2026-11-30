<!-- صورة الموظف، أو أول حرفين من اسمه -->
<template>
  <span
    class="emp-avatar"
    :style="{ width: `${size}px`, height: `${size}px`, fontSize: `${size * 0.36}px` }"
    aria-hidden="true"
  >
    <img
      v-if="photo?.url && !broken"
      :src="photo.url"
      alt=""
      loading="lazy"
      draggable="false"
      @error="broken = true"
    />
    <template v-else>{{ initials }}</template>
  </span>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import type { FileRef } from "@/types";

const props = withDefaults(
  defineProps<{ name: string; photo?: FileRef | null; size?: number }>(),
  { photo: null, size: 36 },
);

/** رابط انتهت صلاحيته أو ملف حُذف: تعود الحروف */
const broken = ref(false);
watch(
  () => props.photo?.url,
  () => (broken.value = false),
);

const initials = computed(() =>
  props.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    // «العتيبي» حرفها العين لا الألف
    .map((word) => word.replace(/^ال(?=\S{2})/, "").charAt(0))
    .join(" "),
);
</script>

<style lang="scss" scoped>
@use "~/assets/scss/mixins" as *;

.emp-avatar {
  @include flex(row, center, center);
  display: inline-flex;
  flex-shrink: 0;
  overflow: hidden;
  border-radius: $radius-full;
  background: $stb-brand-soft;
  color: $stb-accent;
  font-weight: 600;
  user-select: none;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
}
</style>
