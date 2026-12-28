<!--
  لصق أصناف من Excel (أو CSV): تُخمَّن الأعمدة ويصححها المستخدم، ثم تُعرف
  الأصناف بباركودها أو كودها أو اسمها. ما لم يُعرف يُختار صنفه بالبحث أو يُترك.
-->
<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="modelValue" class="modal-overlay" @click.self="close">
        <div class="modal doc-modal doc-modal--lg">
          <div class="modal__header">
            <h3>لصق أصناف من Excel</h3>
            <button
              type="button"
              class="btn btn--icon btn--ghost"
              aria-label="إغلاق"
              @click="close"
            >
              <X :size="20" />
            </button>
          </div>

          <div v-if="!matched" class="doc-form">
            <div class="form-group">
              <label>حدد الخلايا في Excel وانسخها، ثم الصقها هنا</label>
              <textarea
                ref="textInput"
                v-model="text"
                class="form-input"
                rows="5"
                dir="auto"
                placeholder="الباركود أو الكود، الاسم، الكمية، السعر"
              />
            </div>
            <template v-if="table.length">
              <label class="checkbox-label">
                <input v-model="hasHeader" type="checkbox" />
                <span>أول صف عناوين</span>
              </label>
              <div class="table-responsive">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th v-for="(_, index) in columns" :key="index">
                        <select
                          v-model="columns[index]"
                          class="form-select"
                          :aria-label="`معنى العمود ${index + 1}`"
                        >
                          <option
                            v-for="(label, value) in PASTE_COLUMN_LABELS"
                            :key="value"
                            :value="value"
                          >
                            {{ label }}
                          </option>
                        </select>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="(row, r) in body.slice(0, 5)" :key="r">
                      <td v-for="(cell, c) in row" :key="c" dir="auto">
                        {{ cell }}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p class="doc-hint">
                {{ formatNumber(body.length) }} صف
                <template v-if="body.length > 5"> — يظهر أول 5 منها</template>
              </p>
            </template>
          </div>

          <div v-else class="doc-form">
            <p class="doc-hint">
              عُرف {{ formatNumber(ready.length) }} من
              {{ formatNumber(matched.length) }} صنف
              <template v-if="ready.length < matched.length">
                — اختر الصنف لما لم يُعرف، وما تتركه لا يُضاف</template
              >
            </p>
            <div class="paste-rows">
              <div
                v-for="row in matched"
                :key="row.key"
                class="paste-row"
                :class="{ 'is-missing': !row.productId }"
              >
                <div class="doc-cell">
                  <span class="doc-cell__main" dir="auto">
                    {{ row.productName || row.label }}
                  </span>
                  <span
                    v-if="row.productName && row.productName !== row.label"
                    class="doc-cell__sub"
                    dir="auto"
                  >
                    {{ row.label }}
                  </span>
                  <span v-if="row.problem" class="paste-row__problem">
                    {{ row.problem }}
                  </span>
                </div>
                <span class="doc-num">
                  {{ row.quantity === "" ? "بلا كمية" : formatNumber(row.quantity) }}
                </span>
                <span class="doc-money">
                  {{ row.price === "" ? "سعر مقترح" : formatMoney(row.price) }}
                </span>
                <StockProductPicker
                  v-if="!row.productId"
                  class="paste-row__picker"
                  :warehouse-id="warehouseId"
                  @pick="(found) => choose(row, found)"
                />
              </div>
            </div>
          </div>

          <div class="modal__footer">
            <button
              v-if="matched"
              type="button"
              class="btn btn--ghost"
              @click="matched = null"
            >
              رجوع
            </button>
            <button v-else type="button" class="btn btn--ghost" @click="close">
              إلغاء
            </button>
            <button
              v-if="matched"
              type="button"
              class="btn btn--primary"
              :disabled="!ready.length"
              @click="add"
            >
              إضافة {{ formatNumber(ready.length) }} للفاتورة
            </button>
            <button
              v-else
              type="button"
              class="btn btn--primary"
              :class="{ 'btn--loading': loading }"
              :disabled="!body.length || loading"
              @click="match"
            >
              التالي
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import { X } from "lucide-vue-next";
import StockProductPicker from "@/components/global/StockProductPicker.vue";
import type { PurchaseEntryItem } from "@/composables/usePurchaseInvoiceForm";
import { useToast } from "@/composables/useToast";
import { usePurchasingStore } from "@/stores/purchasing";
import type { StockLookupRow } from "@/types/inventory";

interface MatchedRow {
  key: number;
  /** ما كُتب في الملف */
  label: string;
  productId: string | null;
  productName: string;
  unitId: string | null;
  quantity: number | "";
  price: number | "";
  discount: number | "";
  problem: string;
}

/** حد السيرفر لأسطر الفاتورة */
const MAX_ROWS = 500;

const props = defineProps<{ modelValue: boolean; warehouseId: string }>();
const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  add: [items: PurchaseEntryItem[]];
}>();

const store = usePurchasingStore();
const toast = useToast();

const text = ref("");
const columns = ref<PasteColumn[]>([]);
const hasHeader = ref(false);
const loading = ref(false);
const matched = ref<MatchedRow[] | null>(null);
const textInput = ref<HTMLTextAreaElement | null>(null);

const table = computed(() => parsePastedTable(text.value));
const body = computed(() => table.value.slice(hasHeader.value ? 1 : 0));
const ready = computed(
  () => matched.value?.filter((row) => row.productId) ?? [],
);

watch(table, (rows) => {
  const guess = guessColumns(rows);
  columns.value = guess.columns;
  hasHeader.value = guess.hasHeader;
});

watch(
  () => props.modelValue,
  async (open) => {
    if (!open) return;
    text.value = "";
    matched.value = null;
    await nextTick();
    textInput.value?.focus();
  },
);

const close = () => emit("update:modelValue", false);

const match = async () => {
  const at = (column: PasteColumn) => columns.value.indexOf(column);
  const [code, name] = [at("code"), at("name")];
  if (code < 0 && name < 0) {
    toast.error("حدد عمود الباركود أو الكود أو اسم الصنف");
    return;
  }
  const cell = (row: string[], index: number) =>
    index < 0 ? "" : (row[index] ?? "");
  const number = (row: string[], column: PasteColumn) => {
    const value = parseCellNumber(cell(row, at(column)));
    return value !== null && value >= 0 ? value : ("" as const);
  };
  const rows = body.value.filter((row) => cell(row, code) || cell(row, name));
  if (!rows.length || rows.length > MAX_ROWS) {
    toast.error(
      rows.length ? `أقصى عدد للأصناف ${MAX_ROWS}` : "لا أصناف في ما لُصق",
    );
    return;
  }

  loading.value = true;
  try {
    // الكود أولاً، ثم الاسم لما لم يُعرف كوده
    const resolve = async (codes: string[]) =>
      codes.length ? store.resolveProducts({ codes: [...new Set(codes)] }) : null;
    const byCode = await resolve(
      rows.map((row) => cell(row, code)).filter(Boolean),
    );
    const codeOf = new Map(byCode?.matches.map((m) => [m.code, m]));
    const byName = await resolve(
      rows
        .filter((row) => !codeOf.get(cell(row, code))?.productId)
        .map((row) => cell(row, name))
        .filter(Boolean),
    );
    const nameOf = new Map(byName?.matches.map((m) => [m.code, m]));
    const names = new Map(
      [...(byCode?.products ?? []), ...(byName?.products ?? [])].map((p) => [
        p.id,
        p.name,
      ]),
    );

    matched.value = rows.map((row, index): MatchedRow => {
      const first = codeOf.get(cell(row, code));
      const hit = first?.productId ? first : nameOf.get(cell(row, name));
      return {
        key: index,
        label: [cell(row, code), cell(row, name)].filter(Boolean).join(" — "),
        productId: hit?.productId ?? null,
        productName: hit?.productId ? (names.get(hit.productId) ?? "") : "",
        unitId: hit?.unitId ?? null,
        quantity: number(row, "quantity"),
        price: number(row, "price"),
        discount: number(row, "discount"),
        problem: hit?.productId
          ? ""
          : first?.ambiguous || hit?.ambiguous
            ? "أكثر من صنف بهذا الاسم"
            : "لم يُعرف",
      };
    });
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر التعرف على الأصناف — يحتاج اتصالاً"));
  } finally {
    loading.value = false;
  }
};

const choose = (row: MatchedRow, found: StockLookupRow) => {
  row.productId = found.productId;
  row.productName = found.name;
  row.problem = "";
};

const add = () => {
  emit(
    "add",
    ready.value.map((row) => ({
      productId: row.productId!,
      unitId: row.unitId,
      quantity: row.quantity,
      unitPrice: row.price,
      discount: row.discount,
    })),
  );
  close();
};
</script>

<style lang="scss" scoped>
.paste-rows {
  display: flex;
  flex-direction: column;
  border: 1px solid $stb-border;
  border-radius: $radius-md;
}

.paste-row {
  display: grid;
  grid-template-columns: 1fr auto auto;
  align-items: center;
  gap: $space-2 $space-4;
  padding: $space-2 $space-3;

  & + & {
    border-top: 1px solid $stb-border;
  }

  &.is-missing {
    background: $stb-warning-soft;
  }

  &__problem {
    font-size: $font-size-xs;
    color: $stb-warning;
  }

  &__picker {
    grid-column: 1 / -1;
  }
}
</style>
