<!--
  PrintMenu — زر «طباعة» لأي مستند أو تقرير: يختار المقاس (A4 / حراري 80مم /
  58مم، ويُحفظ آخر اختيار لكل نوع مستند على الجهاز) ثم: طباعة، صورة PNG، PDF،
  أو مشاركة من الجوال. القائمة تُنقل إلى body فلا يقصّها جدول أو نافذة.

    <PrintMenu kind="purchase-invoice" :doc="() => buildDoc(invoice)" compact />

  `doc` مستند جاهز أو دالة تجهّزه عند الضغط (تحمّل التفاصيل إن لزم). مستند
  له قالب خاص (فاتورة البيع الضريبية) يمرّر `handler` بدلاً منه: يستلم المقاس
  والإجراء ويرجع الملف للصورة وPDF (والطباعة يتولاها بنفسه).
-->
<template>
  <button
    ref="trigger"
    type="button"
    :class="compact ? 'btn btn--sm btn--ghost btn--icon' : 'btn btn--outline'"
    :title="label"
    :disabled="disabled || !!running"
    :aria-expanded="open"
    aria-haspopup="menu"
    @click="toggle"
  >
    <span v-if="running" class="spinner spinner--sm" />
    <Printer v-else :size="compact ? 14 : 16" />
    <span v-if="!compact">{{ label }}</span>
  </button>

  <Teleport to="body">
    <div
      v-if="open"
      ref="popover"
      class="print-menu"
      role="menu"
      :style="position"
      @keydown.esc="close"
    >
      <div class="print-menu__papers" role="radiogroup" aria-label="مقاس الورق">
        <button
          v-for="option in paperOptions"
          :key="option"
          type="button"
          role="radio"
          :aria-checked="paper === option"
          :class="{ 'is-active': paper === option }"
          @click="choosePaper(option)"
        >
          {{ PAPER_SPECS[option].label }}
        </button>
      </div>
      <button
        v-for="item in actions"
        :key="item.action"
        type="button"
        role="menuitem"
        class="print-menu__item"
        @click="execute(item.action)"
      >
        <component :is="item.icon" :size="16" />
        <span>{{ item.label }}</span>
      </button>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from "vue";
import { FileText, Image as ImageIcon, Printer, Share2 } from "lucide-vue-next";
import {
  rememberPaper,
  rememberedPaper,
  usePrinter,
} from "@/composables/usePrinter";
import { useToast } from "@/composables/useToast";
import type { PrintAction, PrintDoc, PrintPaper } from "@/types/print";
import {
  DocTooLargeError,
  PAPER_SPECS,
  canShareFiles,
  shareFile,
} from "@/utils/doc-export";
import { saveBlob } from "@/utils/download";

const props = withDefaults(
  defineProps<{
    /** نوع المستند: به يُحفظ آخر مقاس ("purchase-invoice"، "report:...") */
    kind: string;
    doc?: PrintDoc | (() => PrintDoc | Promise<PrintDoc>);
    /**
     * قالب خاص بدل PrintDoc: يطبع بنفسه (يرجع void)، أو يرجع ملف الصورة / PDF
     * ليحفظه الزر أو يشاركه
     */
    handler?: (
      paper: PrintPaper,
      action: PrintAction,
    ) => Promise<Blob | void>;
    /** اسم الملف بلا امتداد مع handler */
    filename?: string;
    papers?: PrintPaper[];
    defaultPaper?: PrintPaper;
    label?: string;
    /** زر أيقونة صغير (أسطر الجداول) */
    compact?: boolean;
    disabled?: boolean;
  }>(),
  {
    papers: () => ["a4", "80mm", "58mm"],
    defaultPaper: "a4",
    label: "طباعة",
    compact: false,
    disabled: false,
    doc: undefined,
    handler: undefined,
    filename: "document",
  },
);

const printer = usePrinter();
const toast = useToast();

const trigger = ref<HTMLButtonElement | null>(null);
const popover = ref<HTMLElement | null>(null);
const open = ref(false);
const running = ref<PrintAction | null>(null);
const position = ref<Record<string, string>>({});

const paperOptions = computed(() => props.papers);
const paper = ref<PrintPaper>(props.defaultPaper);

const actions = computed(() => {
  const list: { action: PrintAction; label: string; icon: unknown }[] = [
    { action: "print", label: "طباعة", icon: Printer },
    { action: "image", label: "صورة PNG", icon: ImageIcon },
    { action: "pdf", label: "ملف PDF", icon: FileText },
  ];
  if (canShareFiles()) {
    list.push({ action: "share", label: "مشاركة صورة", icon: Share2 });
  }
  return list;
});

const choosePaper = (option: PrintPaper) => {
  paper.value = option;
  rememberPaper(props.kind, option);
};

// ─── فتح القائمة وموضعها ─────────────────────────────────────────────────────

/** عرض ‎.print-menu */
const MENU_WIDTH = 230;

const place = async () => {
  const rect = trigger.value?.getBoundingClientRect();
  if (!rect) return;
  // بداية القائمة (يمينها في RTL) عند بداية الزر، ولا تخرج من حافتي الشاشة
  const right = Math.min(
    window.innerWidth - rect.right,
    window.innerWidth - MENU_WIDTH - 8,
  );
  position.value = {
    top: `${rect.bottom + 6}px`,
    right: `${Math.max(8, right)}px`,
  };
  await nextTick();
  const height = popover.value?.offsetHeight ?? 0;
  if (rect.bottom + 6 + height > window.innerHeight - 8) {
    position.value = {
      ...position.value,
      top: `${Math.max(8, rect.top - height - 6)}px`,
    };
  }
};

const onOutside = (event: PointerEvent) => {
  const target = event.target as Node;
  if (popover.value?.contains(target) || trigger.value?.contains(target)) {
    return;
  }
  close();
};

const close = () => {
  open.value = false;
  document.removeEventListener("pointerdown", onOutside, true);
  window.removeEventListener("scroll", close, true);
  window.removeEventListener("resize", close);
};

const toggle = async () => {
  if (open.value) return close();
  const allowed = props.papers.includes(paper.value);
  const saved = rememberedPaper(props.kind, props.defaultPaper);
  paper.value = props.papers.includes(saved)
    ? saved
    : allowed
      ? paper.value
      : (props.papers[0] ?? "a4");
  open.value = true;
  await place();
  document.addEventListener("pointerdown", onOutside, true);
  window.addEventListener("scroll", close, true);
  window.addEventListener("resize", close);
};

onBeforeUnmount(close);

// ─── التنفيذ ─────────────────────────────────────────────────────────────────

const FAILURE: Record<PrintAction, string> = {
  print: "تعذر تجهيز المستند للطباعة",
  image: "تعذر تصدير الصورة",
  pdf: "تعذر تصدير ملف PDF",
  share: "تعذرت المشاركة",
};

const execute = async (action: PrintAction) => {
  close();
  running.value = action;
  try {
    if (props.handler) {
      const blob = await props.handler(paper.value, action);
      if (blob) {
        const fileName = `${props.filename}.${action === "pdf" ? "pdf" : "png"}`;
        if (action === "share") await shareFile(blob, fileName, props.filename);
        else saveBlob(blob, fileName);
      }
      return;
    }
    if (!props.doc) return;
    const doc = typeof props.doc === "function" ? await props.doc() : props.doc;
    await printer.run(doc, paper.value, action);
  } catch (e) {
    toast.error(
      e instanceof DocTooLargeError
        ? e.message
        : getErrorMessage(e, FAILURE[action]),
    );
  } finally {
    running.value = null;
  }
};
</script>

<style scoped lang="scss">
.print-menu {
  position: fixed;
  z-index: $z-toast;
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: 230px;
  padding: $space-2;
  background: $stb-surface-2;
  border: 1px solid $stb-border;
  border-radius: $radius-lg;
  box-shadow: $shadow-lg;

  &__papers {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 2px;
    padding: 2px;
    margin-bottom: $space-1;
    background: $stb-surface-3;
    border-radius: $radius-md;

    button {
      padding: 6px 4px;
      font: inherit;
      font-size: $font-size-xs;
      color: $stb-text-secondary;
      cursor: pointer;
      background: transparent;
      border: 0;
      border-radius: $radius-sm;

      &.is-active {
        font-weight: 600;
        color: $stb-text-primary;
        background: $stb-surface-2;
        box-shadow: $shadow-sm;
      }
    }
  }

  &__item {
    display: flex;
    align-items: center;
    gap: $space-2;
    padding: $space-2;
    font: inherit;
    font-size: $font-size-sm;
    color: $stb-text-primary;
    text-align: start;
    cursor: pointer;
    background: transparent;
    border: 0;
    border-radius: $radius-md;

    &:hover,
    &:focus-visible {
      background: $stb-surface-3;
    }
  }
}
</style>
