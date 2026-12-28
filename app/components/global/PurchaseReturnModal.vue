<!--
  مرتجع شراء من فاتورة معتمدة: يعرض أسطر الفاتورة وما بقي منها للإرجاع،
  والمرتجع يرث السعر والضريبة من الفاتورة.
-->
<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="modelValue" class="modal-overlay" @click.self="close">
        <div class="modal doc-modal">
          <div class="modal__header">
            <h3>
              <Undo2 :size="20" class="doc-modal__icon" />
              مرتجع شراء
              <template v-if="invoice"
                >من الفاتورة {{ invoice.number }}</template
              >
            </h3>
            <button
              class="btn btn--icon btn--ghost"
              aria-label="إغلاق"
              @click="close"
            >
              <X :size="20" />
            </button>
          </div>

          <div v-if="!invoice" class="empty-state">
            <div class="spinner spinner--lg" />
          </div>

          <form v-else class="doc-form" @submit.prevent="submit(false)">
            <div class="doc-grid">
              <div class="doc-cell">
                <span class="doc-cell__sub">المورد</span>
                <span class="doc-cell__main">{{ invoice.supplier?.name }}</span>
              </div>
              <div class="doc-cell">
                <span class="doc-cell__sub">يخرج من مخزن</span>
                <span class="doc-cell__main">{{
                  invoice.warehouse?.name
                }}</span>
              </div>
              <div class="form-group">
                <label>تاريخ المرتجع *</label>
                <StbDateInput
                  v-model="form.returnDate"
                  class="form-input"
                  required
                />
              </div>
              <div class="form-group">
                <label>سبب الإرجاع</label>
                <select v-model="form.reasonCode" class="form-select">
                  <option value="">اختر السبب...</option>
                  <option
                    v-for="r in PURCHASE_RETURN_REASONS"
                    :key="r.value"
                    :value="r.value"
                  >
                    {{ r.label }}
                  </option>
                </select>
              </div>
              <div class="form-group">
                <label>
                  التفاصيل{{ form.reasonCode === "other" ? " *" : "" }}
                </label>
                <input
                  v-model.trim="form.reason"
                  class="form-input"
                  maxlength="500"
                  :required="form.reasonCode === 'other'"
                  placeholder="اختياري: ما حدث بالضبط"
                />
              </div>
            </div>

            <div class="doc-lines" :style="{ '--doc-cols': COLS }" @focusin="selectCell" @keydown="onLineKey($event)">
              <div class="doc-lines__head">
                <span>الصنف</span>
                <span>المتاح للإرجاع</span>
                <span>الكمية المُرجعة</span>
                <span>القيمة</span>
              </div>
              <div v-if="!lines.length" class="doc-lines__empty">
                أُرجعت كل أصناف هذه الفاتورة بالفعل
              </div>
              <div v-for="line in lines" :key="line.id" class="doc-lines__row">
                <div class="doc-cell">
                  <span class="doc-cell__main">{{ line.name }}</span>
                  <span class="doc-cell__sub">{{ line.unit }}</span>
                  <template v-if="line.tracksSerials && Number(line.quantity) > 0">
                    <div v-if="line.receivedSerials.length" class="serial-chips">
                      <button
                        v-for="s in line.receivedSerials"
                        :key="s"
                        type="button"
                        class="serial-chip"
                        :class="{ 'is-on': line.serials.includes(s) }"
                        @click="toggleSerial(line, s)"
                      >
                        {{ s }}
                      </button>
                    </div>
                    <SerialsInput
                      v-model="line.serials"
                      :expected="Number(line.quantity) * line.factor"
                      placeholder="الأرقام المُرجعة للمورد"
                    />
                  </template>
                </div>
                <div>
                  <span class="doc-lines__label">المتاح للإرجاع</span>
                  <span class="doc-num doc-num--strong">
                    {{ formatNumber(line.available) }}
                  </span>
                </div>
                <div>
                  <span class="doc-lines__label">الكمية المُرجعة</span>
                  <StbNumberInput
                    v-model.number="line.quantity"
                    class="form-input"
                    data-column="quantity"
                    min="0"
                    :max="line.available"
                    step="any"
                    placeholder="0"
                  />
                </div>
                <div>
                  <span class="doc-lines__label">القيمة</span>
                  <span class="doc-money">{{
                    formatCurrency(valueOf(line))
                  }}</span>
                </div>
              </div>
            </div>

            <div class="doc-totals">
              <span>إجمالي المرتجع (شامل الضريبة)</span>
              <strong class="doc-money">{{ formatCurrency(total) }}</strong>
            </div>

            <div class="doc-note">
              <Info :size="16" />
              <span>
                عند الاعتماد تخرج البضاعة من المخزن وينقص المستحق للمورد بقيمة
                المرتجع.
              </span>
            </div>

            <div class="modal__footer">
              <button type="button" class="btn btn--ghost" @click="close">
                إلغاء
              </button>
              <button
                type="submit"
                class="btn btn--secondary"
                :disabled="submitting || total <= 0"
              >
                حفظ كمسودة
              </button>
              <button
                type="button"
                class="btn btn--primary"
                :class="{ 'btn--loading': submitting }"
                :disabled="submitting || total <= 0"
                @click="submitAndPost"
              >
                <CheckCheck :size="16" /> حفظ واعتماد
              </button>
            </div>
          </form>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import { CheckCheck, Info, Undo2, X } from "lucide-vue-next";
import { usePurchasingStore } from "@/stores/purchasing";
import { useToast } from "@/composables/useToast";
import type { PurchaseInvoice } from "@/types/purchasing";
import {
  PURCHASE_RETURN_REASONS,
  type PurchaseReturnReason,
} from "@/utils/commerce-reasons";

const props = defineProps<{
  modelValue: boolean;
  invoiceId: string | null;
}>();

const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  saved: [];
}>();

const store = usePurchasingStore();
const toast = useToast();

const COLS = "2fr 0.9fr 1fr 0.9fr";

interface ReturnLine {
  id: string;
  name: string;
  unit: string;
  available: number;
  /** قيمة الوحدة الواحدة شاملة الضريبة (من سطر الفاتورة) */
  unitTotal: number;
  quantity: number | "";
  /** معامل وحدة السطر (عدد الأرقام = الكمية × المعامل) */
  factor: number;
  /** صنف يتتبع أرقامه: المستلمة في الفاتورة، والمُرجعة الآن (إلزامية) */
  tracksSerials: boolean;
  receivedSerials: string[];
  serials: string[];
}

/** اختيار رقم من أرقام الفاتورة بضغطة */
const toggleSerial = (line: ReturnLine, serial: string) => {
  line.serials = line.serials.includes(serial)
    ? line.serials.filter((s) => s !== serial)
    : [...line.serials, serial];
};

const invoice = ref<PurchaseInvoice | null>(null);
const lines = ref<ReturnLine[]>([]);
const submitting = ref(false);
const form = reactive({
  returnDate: "",
  reasonCode: "" as PurchaseReturnReason | "",
  reason: "",
});

const valueOf = (line: ReturnLine) =>
  (Number(line.quantity) || 0) * line.unitTotal;

const total = computed(() => sumMoney(lines.value.map(valueOf)));

watch(
  () => props.modelValue,
  async (open) => {
    if (!open || !props.invoiceId) return;
    invoice.value = null;
    lines.value = [];
    form.returnDate = companyToday();
    form.reason = "";
    form.reasonCode = "";
    try {
      const full = await store.getInvoice(props.invoiceId);
      lines.value = (full.lines ?? [])
        .map((line) => ({
          id: line.id,
          name: line.product?.name ?? "",
          unit: line.unit?.name ?? "",
          available: line.quantity - line.returnedQuantity,
          unitTotal: line.total / line.quantity,
          quantity: "" as number | "",
          factor: line.factor || 1,
          tracksSerials: !!line.product?.tracksSerials,
          receivedSerials: line.serials ?? [],
          serials: [] as string[],
        }))
        .filter((line) => line.available > 0);
      invoice.value = full;
    } catch (e) {
      toast.error(getErrorMessage(e, "تعذر تحميل الفاتورة"));
      emit("update:modelValue", false);
    }
  },
);

const close = () => {
  if (!submitting.value) emit("update:modelValue", false);
};

/** بلا اتصال: ما تعرضه قائمة المرتجعات حتى يحسبه السيرفر (لا يُرسل) */
const returnPreview = () => ({
  total: total.value,
  invoice: invoice.value,
  supplier: invoice.value?.supplier,
  warehouse: invoice.value?.warehouse,
});

/** يحفظ المرتجع كمسودة، ثم يعتمده إن طُلب */
const submit = async (post: boolean) => {
  if (!invoice.value) return;
  submitting.value = true;
  let savedDraft = false;
  try {
    const saved = await store.createReturn({
      invoiceId: invoice.value.id,
      returnDate: form.returnDate,
      reasonCode: form.reasonCode || undefined,
      reason: form.reason || undefined,
      lines: lines.value
        .filter((l) => Number(l.quantity) > 0)
        .map((l) => ({
          invoiceLineId: l.id,
          quantity: Number(l.quantity),
          ...(l.tracksSerials && l.serials.length
            ? { serials: l.serials }
            : {}),
        })),
    }, returnPreview());
    savedDraft = true;

    if (post) {
      // الرقم يُعطى عند الاعتماد
      const posted = await store.postReturn(saved.id);
      toast.success(`تم اعتماد المرتجع ${posted.number}`);
    } else {
      toast.success("تم حفظ المرتجع كمسودة — يأخذ رقمه عند الاعتماد");
    }
    emit("update:modelValue", false);
    emit("saved");
  } catch (e) {
    if (savedDraft) {
      // المسودة حُفظت وفشل الاعتماد: لا نكرر إنشاءها
      toast.error(
        `${getErrorMessage(e, "تعذر اعتماد المرتجع")} — حُفظ كمسودة`,
      );
      emit("update:modelValue", false);
      emit("saved");
    } else {
      toast.error(getErrorMessage(e, "تعذر حفظ المرتجع"));
    }
  } finally {
    submitting.value = false;
  }
};

const submitAndPost = (event: MouseEvent) => {
  const formEl = (event.currentTarget as HTMLElement).closest("form");
  if (formEl && !formEl.reportValidity()) return;
  submit(true);
};
</script>
