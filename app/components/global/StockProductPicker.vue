<!--
  اختيار صنف مخزني لإضافته في مستند (تسوية / تحويل / جرد).
  يبحث بالاسم أو الكود أو الباركود، ويعرض رصيد الصنف في المخزن المحدد.
  Enter يضيف النتيجة المحددة (الأولى، والأسهم تغيّرها) — فيعمل قارئ الباركود
  مباشرة (يكتب الكود ثم Enter). مع كل اختيار يصل نص البحث: به تعرف الصفحة أنه
  باركود ووحدته. slot ‎empty‎ لما يظهر حين لا نتائج (إضافة صنف جديد).
-->
<template>
  <div ref="rootEl" class="doc-picker">
    <div class="search-bar">
      <ScanBarcode :size="16" class="search-bar__icon" />
      <input
        ref="inputEl"
        v-model="search"
        class="form-input"
        :placeholder="
          warehouseId
            ? 'ابحث بالاسم أو الكود أو امسح الباركود لإضافة صنف...'
            : 'اختر المخزن أولاً'
        "
        :disabled="!warehouseId"
        autocomplete="off"
        @focus="onFocus"
        @click="onFocus"
        @input="onInput"
        @keydown.enter.prevent="pickActive"
        @keydown.down.prevent="move(1)"
        @keydown.up.prevent="move(-1)"
        @keydown.esc="open = false"
      />
    </div>

    <div v-if="open" class="doc-picker__results">
      <div v-if="loading && !results.length" class="doc-picker__state">
        جارٍ البحث...
      </div>
      <div v-else-if="!results.length" class="doc-picker__state">
        لا توجد أصناف مخزنية مطابقة
        <slot name="empty" :search="search.trim()" :close="close" />
      </div>
      <button
        v-for="(row, index) in results"
        :key="row.productId"
        type="button"
        class="doc-picker__item"
        :class="{ 'is-focused': index === active }"
        :disabled="isExcluded(row)"
        @click="pick(row)"
      >
        <span class="doc-cell">
          <span class="doc-cell__main">{{ row.name }}</span>
          <span class="doc-cell__sub">
            {{ row.sku }}
            <template v-if="isExcluded(row)"> · مضاف بالفعل</template>
          </span>
        </span>
        <span class="doc-cell" style="align-items: flex-end">
          <span
            class="doc-num"
            :class="row.quantity < 0 ? 'doc-num--out' : 'doc-num--strong'"
          >
            {{ formatNumber(row.quantity) }}
          </span>
          <span class="doc-cell__sub">{{ row.unit || "الرصيد" }}</span>
        </span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  watch,
} from "vue";
import { ScanBarcode } from "lucide-vue-next";
import { useInventoryStore } from "@/stores/inventory";
import type { StockLookupRow } from "@/types/inventory";

const props = defineProps<{
  warehouseId: string;
  /** أصناف مضافة بالفعل في المستند */
  exclude?: string[];
}>();

const emit = defineEmits<{ pick: [row: StockLookupRow, search: string] }>();

const store = useInventoryStore();

const rootEl = ref<HTMLElement | null>(null);
const inputEl = ref<HTMLInputElement | null>(null);
const search = ref("");
const open = ref(false);
const loading = ref(false);
const results = ref<StockLookupRow[]>([]);

const isExcluded = (row: StockLookupRow) =>
  props.exclude?.includes(row.productId) ?? false;

const firstAvailable = computed(() =>
  results.value.findIndex((row) => !isExcluded(row)),
);

/** ما حُدد بالأسهم (null = أول نتيجة متاحة) */
const chosen = ref<number | null>(null);
const active = computed(() => chosen.value ?? firstAvailable.value);
watch(results, () => (chosen.value = null));

/** التالي المتاح في الاتجاه (المضاف بالفعل يُتخطى) */
const move = (step: number) => {
  if (!open.value) return onFocus();
  for (
    let i = active.value + step;
    i >= 0 && i < results.value.length;
    i += step
  ) {
    const row = results.value[i];
    if (row && !isExcluded(row)) {
      chosen.value = i;
      void nextTick(() =>
        rootEl.value
          ?.querySelector(".is-focused")
          ?.scrollIntoView({ block: "nearest" }),
      );
      return;
    }
  }
};

let timer: ReturnType<typeof setTimeout> | null = null;
let requestId = 0;
let pending: Promise<void> | null = null;

const runSearch = async () => {
  if (!props.warehouseId) return;
  const current = ++requestId;
  loading.value = true;
  try {
    const rows = await store.lookup(props.warehouseId, search.value.trim());
    if (current === requestId) results.value = rows;
  } catch {
    if (current === requestId) results.value = [];
  } finally {
    if (current === requestId) loading.value = false;
  }
};

const onFocus = () => {
  open.value = true;
  if (!results.value.length) pending = runSearch();
};

const onInput = () => {
  open.value = true;
  if (timer) clearTimeout(timer);
  // القارئ يكتب بسرعة ثم يرسل Enter: ننتظر توقف الكتابة
  pending = new Promise((resolve) => {
    timer = setTimeout(() => runSearch().then(resolve), 250);
  });
};

const close = () => {
  search.value = "";
  results.value = [];
  open.value = false;
};

const pick = (row: StockLookupRow) => {
  if (isExcluded(row)) return;
  const typed = search.value.trim();
  close();
  inputEl.value?.focus();
  open.value = false;
  emit("pick", row, typed);
};

const pickActive = async () => {
  // Enter قد يسبق نتيجة البحث (قارئ الباركود): ننتظرها أولاً
  await pending;
  const row = results.value[active.value];
  if (row) pick(row);
};

// تغيير المخزن يغيّر الأرصدة المعروضة
watch(
  () => props.warehouseId,
  () => {
    results.value = [];
    open.value = false;
  },
);

const onClickOutside = (event: MouseEvent) => {
  if (rootEl.value && !rootEl.value.contains(event.target as Node)) {
    open.value = false;
  }
};

onMounted(() => document.addEventListener("mousedown", onClickOutside));
onBeforeUnmount(() => {
  document.removeEventListener("mousedown", onClickOutside);
  if (timer) clearTimeout(timer);
});

/** التركيز من الصفحة لا يفتح القائمة فوق الأسطر: تفتح بالكتابة أو الضغط */
const focus = () => {
  inputEl.value?.focus();
  open.value = false;
};

defineExpose({ focus });
</script>
