<!--
  EntryPage — هيكل صفحة إدخال مستند (فاتورة، أمر، عرض): عنوان وحالة الحفظ على
  الجهاز، ثم الإدخال وعمود جانبي وشريط سفلي ثابت، أو لوحة «تم» بعد الإصدار.
  Ctrl+Enter = ‎submit‎. الأنماط في assets/scss/_entry.scss.

  slots: default (الإدخال)، aside، footer، done (بعد الإصدار)، modals.
-->
<template>
  <div class="page-container entry">
    <div class="page-header">
      <div class="page-header__title">
        <h1>{{ title }}</h1>
        <p v-if="!done" class="entry__saved">
          <template v-if="draft.savedAt.value">
            <CloudCheck :size="14" /> محفوظ على هذا الجهاز
            {{ formatTime(draft.savedAt.value) }}
          </template>
          <template v-else>{{ hint }}</template>
        </p>
      </div>
      <div class="page-header__actions">
        <NuxtLink :to="backTo" class="btn btn--ghost">
          <ArrowRight :size="16" /> {{ backLabel }}
        </NuxtLink>
      </div>
    </div>

    <div v-if="loading" class="empty-state">
      <div class="spinner spinner--lg" />
    </div>

    <div v-else-if="done" class="card entry-done">
      <CircleCheck :size="44" class="entry-done__icon" />
      <slot name="done" />
    </div>

    <form
      v-else
      ref="formEl"
      class="entry__form"
      @submit.prevent
    >
      <FormDraftNotice :draft="draft" />
      <slot name="notice" />
      <div class="entry__body" :class="{ 'is-single': !$slots.aside }">
        <div class="entry__main"><slot /></div>
        <aside v-if="$slots.aside" class="entry__aside">
          <slot name="aside" />
        </aside>
      </div>
      <footer class="entry__footer"><slot name="footer" /></footer>
    </form>

    <slot name="modals" />
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { ArrowRight, CircleCheck, CloudCheck } from "lucide-vue-next";
import type { FormDraft } from "@/composables/useFormDraft";

const props = withDefaults(
  defineProps<{
    title: string;
    backTo: string;
    backLabel: string;
    draft: FormDraft;
    loading?: boolean;
    /** صدر المستند: تُعرض لوحة ‎done‎ بدل الإدخال */
    done?: boolean;
    hint?: string;
  }>(),
  {
    loading: false,
    done: false,
    hint: "يُحفظ على هذا الجهاز أثناء الكتابة حتى تعتمده",
  },
);
const emit = defineEmits<{ submit: [] }>();

const formEl = ref<HTMLFormElement | null>(null);

/**
 * Ctrl+Enter قبل أن يصل للحقل (خانة البحث تضيف صنفاً بـ Enter)، ومن أي مكان في
 * الصفحة: مسودة فُتحت للتعديل لا تركيز فيها بعد. نافذة مفتوحة لها أزرارها.
 */
const onShortcut = (event: KeyboardEvent) => {
  if (event.key !== "Enter" || !(event.ctrlKey || event.metaKey)) return;
  if (props.loading || props.done) return;
  if (document.querySelector(".modal-overlay")) return;
  event.preventDefault();
  event.stopPropagation();
  emit("submit");
};

onMounted(() => document.addEventListener("keydown", onShortcut, true));
onBeforeUnmount(() =>
  document.removeEventListener("keydown", onShortcut, true),
);

defineExpose({ reportValidity: () => formEl.value?.reportValidity() ?? false });
</script>
