<!-- مرفقات سجل (طلب، رسالة): بطاقات صغيرة تفتح معاينتها -->
<template>
  <div v-if="files.length" class="attachments">
    <button
      v-for="file in files"
      :key="file.id"
      type="button"
      class="attachments__item"
      :title="file.name"
      :disabled="!file.url"
      @click="open = true"
    >
      <img v-if="isImageFile(file) && file.url" :src="file.url" alt="" />
      <FileText v-else :size="22" />
      <span dir="auto">{{ file.name }}</span>
    </button>
    <FileViewerModal v-model="open" :files="files" :title="title" />
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { FileText } from "lucide-vue-next";
import { isImageFile } from "@/utils/files";
import type { FileRef } from "@/types";

withDefaults(defineProps<{ files: FileRef[]; title?: string }>(), {
  title: "المرفقات",
});
const open = ref(false);
</script>

<style lang="scss" scoped>
@use "~/assets/scss/mixins" as *;

.attachments {
  display: flex;
  flex-wrap: wrap;
  gap: $space-2;

  &__item {
    @include flex(row, center, flex-start, $space-2);
    max-width: 220px;
    padding: $space-2 $space-3;
    border: 1px solid $stb-border;
    border-radius: $radius-md;
    background: $stb-surface-2;
    color: $stb-text-secondary;
    font: inherit;
    font-size: $font-size-xs;
    cursor: pointer;
    transition: border-color $transition-fast;

    &:hover:not(:disabled) {
      border-color: $stb-accent;
      color: $stb-text-primary;
    }

    img {
      width: 30px;
      height: 30px;
      border-radius: $radius-sm;
      object-fit: cover;
    }

    svg {
      flex-shrink: 0;
    }

    span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }
}
</style>
