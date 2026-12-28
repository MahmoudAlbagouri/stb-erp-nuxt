<!--
  بعد اعتماد فاتورة الشراء: أصناف زادت تكلفتها أو صارت تُباع بخسارة، وسعر بيعها
  يُعدَّل من هنا. من لا يملك تعديل الأصناف يراها فقط. لا يظهر شيء إن لم يوجد.
-->
<template>
  <section v-if="items.length" class="price-review">
    <div class="price-review__head">
      <div class="doc-cell">
        <h4 class="doc-section__title">راجع أسعار البيع</h4>
        <span class="doc-cell__sub">
          أصناف زادت تكلفتها في هذه الفاتورة أو تُباع بأقل من تكلفتها
        </span>
      </div>
      <button
        v-if="canEdit && pending.length > 1"
        type="button"
        class="btn btn--sm btn--secondary"
        :disabled="!!busy"
        @click="applyAll"
      >
        تحديث الكل
      </button>
    </div>
    <div v-for="item in items" :key="item.productId" class="price-review__row">
      <div class="doc-cell">
        <span class="doc-cell__main">{{ item.name }}</span>
        <span class="doc-cell__sub">
          <span v-if="item.changePercent" class="price-review__up">
            التكلفة زادت {{ formatNumber(item.changePercent, 1) }}%
          </span>
          <span v-if="item.belowCost" class="price-review__loss">
            يُباع بأقل من تكلفته
          </span>
          <span v-if="item.hasUnitPrices">
            له سعر خاص لوحدة أخرى، راجعه من بطاقته
          </span>
        </span>
      </div>
      <div class="doc-cell">
        <span class="doc-cell__sub">
          سعر البيع{{ item.unitName ? ` (${item.unitName})` : "" }}
        </span>
        <span class="doc-money">{{ formatCurrency(item.salePrice) }}</span>
      </div>
      <template v-if="canEdit">
        <span v-if="done.has(item.productId)" class="price-review__done">
          <Check :size="14" /> تم التحديث
        </span>
        <form
          v-else
          class="price-review__edit"
          @submit.prevent="apply([item])"
        >
          <StbNumberInput
            v-model.number="prices[item.productId]"
            class="form-input form-input--sm"
            min="0"
            :step="moneyStep()"
            :aria-label="`سعر البيع الجديد لـ ${item.name}`"
            placeholder="السعر الجديد"
          />
          <button
            type="submit"
            class="btn btn--sm btn--primary"
            :disabled="!!busy || !isChanged(item)"
          >
            {{ busy === item.productId ? "..." : "تحديث" }}
          </button>
        </form>
      </template>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { Check } from "lucide-vue-next";
import { useAccess } from "@/composables/useAccess";
import { useToast } from "@/composables/useToast";
import { useCatalogStore } from "@/stores/catalog";
import { usePurchasingStore } from "@/stores/purchasing";
import type { PriceReviewItem } from "@/types/purchasing";

const props = defineProps<{ invoiceId: string }>();

const store = usePurchasingStore();
const catalog = useCatalogStore();
const toast = useToast();
const { can } = useAccess();
const canEdit = computed(() => can("update_product"));

const items = ref<PriceReviewItem[]>([]);
const prices = ref<Record<string, number | "">>({});
const done = ref(new Set<string>());
const busy = ref<string | null>(null);

const load = async (id: string) => {
  items.value = [];
  done.value = new Set();
  try {
    const rows = await store.fetchPriceReview(id);
    if (id !== props.invoiceId) return;
    prices.value = Object.fromEntries(
      rows.map((row) => [row.productId, row.suggestedPrice ?? ""]),
    );
    items.value = rows;
  } catch {
    // مراجعة إضافية: الفاتورة اعتُمدت، فلا نزعج بخطأ (بلا اتصال مثلاً)
  }
};
watch(() => props.invoiceId, load, { immediate: true });

const isChanged = (item: PriceReviewItem) => {
  const price = prices.value[item.productId];
  return (
    price !== "" && price !== undefined && Number(price) !== item.salePrice
  );
};
const pending = computed(() =>
  items.value.filter(
    (item) => !done.value.has(item.productId) && isChanged(item),
  ),
);

const apply = async (rows: PriceReviewItem[]) => {
  for (const item of rows) {
    if (!isChanged(item)) continue;
    busy.value = item.productId;
    try {
      const salePrice = Number(prices.value[item.productId]);
      await catalog.updateProduct(item.productId, { salePrice });
      item.salePrice = salePrice;
      done.value.add(item.productId);
    } catch (e) {
      toast.error(getErrorMessage(e, `تعذر تحديث سعر ${item.name}`));
    }
  }
  busy.value = null;
};
const applyAll = () => apply([...pending.value]);
</script>

<style lang="scss" scoped>
@use "~/assets/scss/mixins" as *;

.price-review {
  text-align: start;
  border: 1px solid $stb-border;
  border-radius: $radius-md;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: $space-3;
    padding: $space-3;
  }

  &__row {
    display: grid;
    grid-template-columns: 2fr 1fr minmax(210px, auto);
    align-items: center;
    gap: $space-2 $space-3;
    padding: $space-2 $space-3;
    border-top: 1px solid $stb-border;

    .doc-cell__sub {
      display: flex;
      flex-wrap: wrap;
      gap: $space-2;
    }

    @include respond-to("sm") {
      grid-template-columns: 1fr;
    }
  }

  &__up {
    color: $stb-warning;
  }

  &__loss {
    font-weight: 600;
    color: $stb-danger;
  }

  &__edit {
    display: flex;
    gap: $space-2;
  }

  &__done {
    display: inline-flex;
    align-items: center;
    gap: $space-1;
    font-size: $font-size-sm;
    color: $stb-success;
  }
}
</style>
