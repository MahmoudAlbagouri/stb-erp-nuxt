<!--
  مرفقات فاتورة الشراء (صورة فاتورة المورد أو PDF). الصورة الكبيرة من كاميرا
  الفون تُصغَّر قبل الرفع. الرفع يحتاج اتصالاً.
-->
<template>
  <div class="invoice-files">
    <ul v-if="modelValue.length" class="invoice-files__list">
      <li v-for="file in modelValue" :key="file.id">
        <button
          type="button"
          class="invoice-files__open"
          :title="file.name"
          :disabled="!file.url"
          @click="viewing = true"
        >
          <img v-if="isImageFile(file) && file.url" :src="file.url" alt="" />
          <FileText v-else :size="20" />
          <span dir="auto">{{ file.name }}</span>
        </button>
        <button
          v-if="editable"
          type="button"
          class="btn btn--ghost btn--icon btn--sm"
          title="إزالة المرفق"
          :disabled="busy"
          @click="remove(file.id)"
        >
          <X :size="14" />
        </button>
      </li>
    </ul>
    <p v-else-if="!editable" class="doc-hint">لا مرفقات</p>

    <template v-if="editable && modelValue.length < MAX_FILES">
      <button
        type="button"
        class="btn btn--ghost btn--sm"
        :disabled="busy"
        @click="input?.click()"
      >
        <span v-if="busy" class="spinner" />
        <Paperclip v-else :size="14" />
        {{ busy ? "جارٍ الرفع..." : "صورة الفاتورة أو PDF" }}
      </button>
      <input
        ref="input"
        type="file"
        hidden
        multiple
        accept="image/*,application/pdf"
        @change="onFiles"
      />
    </template>

    <FileViewerModal
      v-model="viewing"
      :files="modelValue"
      title="مرفقات الفاتورة"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { FileText, Paperclip, X } from "lucide-vue-next";
import FileViewerModal from "@/components/global/FileViewerModal.vue";
import { useToast } from "@/composables/useToast";
import { useUpload } from "@/composables/useUpload";
import type { FileRef } from "@/types";

const MAX_FILES = 10;
/** ما فوقها يُصغَّر؛ تكفي لقراءة الورقة مطبوعة */
const SHRINK_ABOVE = 2 * 1024 * 1024;
const MAX_SIDE = 2200;

const props = defineProps<{
  modelValue: FileRef[];
  editable: boolean;
  /** الصفحة تحفظ القائمة الآن */
  saving?: boolean;
}>();
const emit = defineEmits<{ "update:modelValue": [files: FileRef[]] }>();

const toast = useToast();
const input = ref<HTMLInputElement | null>(null);
const viewing = ref(false);
const preparing = ref(false);

const { upload, isUploading } = useUpload({
  endpoint: "/files/purchase",
  fieldName: "files",
  accept: ["image/*", "application/pdf"],
  multiple: true,
  maxFiles: MAX_FILES,
  onError: (message) => toast.error(message),
});
const busy = computed(
  () => preparing.value || isUploading.value || !!props.saving,
);

/** صورة أصغر بنفس الاتجاه، أو الملف كما هو إن تعذر رسمه */
const shrink = async (file: File): Promise<File> => {
  if (!file.type.startsWith("image/") || file.size <= SHRINK_ABOVE) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas
      .getContext("2d")!
      .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.85),
    );
    return blob && blob.size < file.size
      ? new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", {
          type: "image/jpeg",
        })
      : file;
  } catch {
    return file;
  }
};

const onFiles = async (event: Event) => {
  const target = event.target as HTMLInputElement;
  const files = Array.from(target.files ?? []);
  target.value = "";
  if (!files.length) return;
  if (props.modelValue.length + files.length > MAX_FILES) {
    toast.error(`أقصى عدد للمرفقات ${MAX_FILES}`);
    return;
  }
  preparing.value = true;
  const ready = await Promise.all(files.map(shrink));
  preparing.value = false;
  const saved = await upload(ready);
  if (!saved) return;
  emit("update:modelValue", [
    ...props.modelValue,
    ...saved.map(({ previewUrl: _preview, ...file }) => file),
  ]);
};

const remove = (id: string) =>
  emit(
    "update:modelValue",
    props.modelValue.filter((file) => file.id !== id),
  );
</script>

<style lang="scss" scoped>
.invoice-files {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: $space-2;

  &__list {
    display: flex;
    flex-direction: column;
    gap: $space-1;
    width: 100%;
    margin: 0;
    padding: 0;
    list-style: none;

    li {
      display: flex;
      align-items: center;
      gap: $space-1;
    }
  }

  &__open {
    display: flex;
    flex: 1;
    align-items: center;
    gap: $space-2;
    min-width: 0;
    padding: $space-1;
    font: inherit;
    font-size: $font-size-xs;
    color: $stb-text-secondary;
    text-align: start;
    background: none;
    border: 0;
    border-radius: $radius-sm;
    cursor: pointer;

    &:hover:not(:disabled) {
      background: $stb-surface-3;
    }

    img {
      width: 34px;
      height: 34px;
      object-fit: cover;
      border-radius: $radius-sm;
    }

    span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }
}
</style>
