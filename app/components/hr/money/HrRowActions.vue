<!--
  أزرار الصف بترتيب واحد في كل صفحات مستحقات الموظفين:
  القرار (اعتماد، رفض) ← خطوة المال (slot: تسليم، صرف، سداد) ← الاستعراض
  ← السجل ← التصدير ← تعديل ← إلغاء ← حذف. ما لا يصح على الصف لا يظهر.
-->
<template>
  <div class="row-actions">
    <template v-if="decide">
      <button
        type="button"
        class="btn btn--success-outline btn--sm"
        @click="emit('approve')"
      >
        <Check :size="14" /> اعتماد
      </button>
      <button
        type="button"
        class="btn btn--danger-outline btn--sm"
        @click="emit('reject')"
      >
        <X :size="14" /> رفض
      </button>
    </template>
    <slot />
    <button
      v-if="view"
      type="button"
      class="btn btn--ghost btn--sm"
      title="استعراض الطلب ومن وافق عليه"
      aria-label="استعراض الطلب ومن وافق عليه"
      @click="emit('view')"
    >
      <Eye :size="14" />
    </button>
    <AuditButton :entity="entity" :entity-id="id" :name="name" icon-only />
    <template v-if="exportOne && canExport">
      <button
        ref="trigger"
        type="button"
        class="btn btn--ghost btn--sm"
        title="تصدير"
        aria-label="تصدير"
        aria-haspopup="menu"
        :aria-expanded="!!menu"
        @click.stop="toggleMenu"
      >
        <Download :size="14" />
      </button>
      <Teleport to="body">
        <div v-if="menu" class="export-menu" role="menu" :style="menu">
          <button type="button" role="menuitem" @click="download('pdf')">
            <FileText :size="14" /> ملف PDF
          </button>
          <button type="button" role="menuitem" @click="download('excel')">
            <FileSpreadsheet :size="14" /> ملف Excel
          </button>
        </div>
      </Teleport>
    </template>
    <button
      v-if="edit"
      type="button"
      class="btn btn--ghost btn--sm"
      title="تعديل"
      aria-label="تعديل"
      @click="emit('edit')"
    >
      <Edit :size="14" />
    </button>
    <button
      v-if="cancel"
      type="button"
      class="btn btn--ghost btn--sm"
      :title="cancel"
      :aria-label="cancel"
      @click="emit('cancel')"
    >
      <Ban :size="14" />
    </button>
    <button
      v-if="remove"
      type="button"
      class="btn btn--ghost btn--sm"
      title="حذف"
      aria-label="حذف"
      @click="emit('remove')"
    >
      <Trash2 :size="14" />
    </button>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref } from "vue";
import {
  Ban,
  Check,
  Download,
  Edit,
  Eye,
  FileSpreadsheet,
  FileText,
  Trash2,
  X,
} from "lucide-vue-next";
import { useToast } from "@/composables/useToast";

const props = defineProps<{
  /** اسم الكيان في سجل التدقيق */
  entity: string;
  id: string;
  name?: string;
  /** ينتظر قراراً، ولي أن أقرر */
  decide?: boolean;
  view?: boolean;
  edit?: boolean;
  /** عنوان زر الإلغاء (غيابه = لا يُلغى) */
  cancel?: string;
  remove?: boolean;
  canExport?: boolean;
  exportOne?: (id: string, type: "excel" | "pdf") => Promise<unknown>;
}>();
const emit = defineEmits<{
  approve: [];
  reject: [];
  view: [];
  edit: [];
  cancel: [];
  remove: [];
}>();

const toast = useToast();
const trigger = ref<HTMLButtonElement | null>(null);
/** مكان القائمة على الشاشة: خارج الجدول فلا يقصّها تمريره */
const menu = ref<{ top: string; left: string } | null>(null);
const MENU = { width: 140, height: 76 };

const closeMenu = () => {
  menu.value = null;
  document.removeEventListener("click", closeMenu);
  window.removeEventListener("scroll", closeMenu, true);
};
const toggleMenu = () => {
  if (menu.value) return closeMenu();
  const box = trigger.value!.getBoundingClientRect();
  const below = box.bottom + MENU.height < window.innerHeight;
  menu.value = {
    top: `${below ? box.bottom + 4 : box.top - MENU.height - 4}px`,
    left: `${Math.max(8, Math.min(box.left, window.innerWidth - MENU.width - 8))}px`,
  };
  document.addEventListener("click", closeMenu);
  window.addEventListener("scroll", closeMenu, true);
};
onBeforeUnmount(closeMenu);

const download = async (type: "excel" | "pdf") => {
  closeMenu();
  try {
    await props.exportOne!(props.id, type);
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر التصدير"));
  }
};
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;

.row-actions :slotted(.btn),
.row-actions .btn {
  white-space: nowrap;
  padding-inline: $space-2;
}

/* الأيقونات وحدها أضيق: صف القرض فيه حتى سبعة أزرار */
.row-actions :slotted(.btn--ghost),
.row-actions .btn--ghost {
  padding-inline: 4px;
}

.export-menu {
  position: fixed;
  z-index: $z-modal;
  width: 140px;
  overflow: hidden;
  background: $stb-surface;
  border: 1px solid $stb-border;
  border-radius: $radius-md;
  box-shadow: $shadow-lg;

  button {
    display: flex;
    align-items: center;
    gap: $space-2;
    width: 100%;
    padding: $space-2 $space-3;
    font: inherit;
    font-size: $font-size-xs;
    color: $stb-text-primary;
    background: transparent;
    border: 0;
    cursor: pointer;

    &:hover {
      background: $stb-surface-2;
    }
  }
}
</style>
