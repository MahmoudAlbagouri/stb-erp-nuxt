<!--
  PartyCard — العميل أو المورد بجوار المستند: رصيده، وآخر مستنداته لنسخ
  أصنافها. النسخ فوق أصناف مكتوبة يستأذن أولاً.
-->
<template>
  <section class="card entry__card">
    <div class="doc-cell">
      <span class="doc-cell__main">{{ name }}</span>
      <span
        v-if="phone"
        class="doc-cell__sub"
        dir="ltr"
        style="text-align: end"
      >
        {{ phone }}
      </span>
    </div>
    <div v-if="balance != null" class="entry__fact">
      <span>{{ balanceLabel }}</span>
      <span class="doc-money doc-money--strong">
        {{ formatCurrency(balance) }}
      </span>
    </div>
    <slot />
    <template v-if="recent.length">
      <h4 class="doc-section__title">{{ recentTitle }}</h4>
      <div v-for="doc in recent" :key="doc.id" class="entry__recent">
        <div class="doc-cell">
          <span class="doc-num">{{ formatDate(doc.date) }}</span>
          <span class="doc-cell__sub">{{ formatCurrency(doc.total) }}</span>
        </div>
        <button
          v-if="copy"
          type="button"
          class="btn btn--sm btn--ghost"
          title="أصنافه في هذا المستند"
          :disabled="copying"
          @click="ask(doc.id)"
        >
          <Copy :size="14" /> نسخ
        </button>
      </div>
    </template>
    <ConfirmDialog
      v-model="showConfirm"
      title="نسخ الأصناف"
      message="الأصناف المكتوبة تُستبدل بأصناف المستند المنسوخ."
      confirm-text="استبدال"
      :loading="copying"
      @confirm="run(docId)"
    />
  </section>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { Copy } from "lucide-vue-next";
import { useToast } from "@/composables/useToast";

const props = defineProps<{
  name: string;
  phone?: string | null;
  balance?: number | null;
  balanceLabel: string;
  recentTitle: string;
  recent: RecentDoc[];
  /** ينسخ أصناف المستند؛ بدونه لا نسخ (مستند مربوط بغيره) */
  copy?: (id: string) => Promise<unknown>;
  /** في المستند أصناف ستُستبدل */
  hasLines: boolean;
}>();

const toast = useToast();
const copying = ref(false);
const showConfirm = ref(false);
const docId = ref("");

const run = async (id: string) => {
  copying.value = true;
  try {
    await props.copy?.(id);
    toast.success("نُسخت الأصناف — راجع الكميات والأسعار");
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر نسخ الأصناف"));
  } finally {
    copying.value = false;
    showConfirm.value = false;
  }
};

const ask = (id: string) => {
  docId.value = id;
  if (props.hasLines) showConfirm.value = true;
  else void run(id);
};
</script>
