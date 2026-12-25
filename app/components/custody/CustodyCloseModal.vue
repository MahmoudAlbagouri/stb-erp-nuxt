<!--
  إغلاق عهدة: استرجاعها بحالتها أو تسجيل فقدها وسببه. التحميل (اختياري) يُنشئ
  خصماً «معلّقاً» ينتظر اعتماد الخصومات: من يسجّل العهد لا يقرر الخصم وحده.
-->
<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="open && custody" class="modal-overlay" @click.self="close">
        <div class="modal modal-close">
          <div class="modal__header">
            <h3>{{ mode === "return" ? "استرجاع عهدة" : "تسجيل فقد عهدة" }}</h3>
            <button class="btn btn--icon btn--ghost" aria-label="إغلاق" @click="close">
              <X :size="20" />
            </button>
          </div>

          <form class="modal-form" @submit.prevent="save">
            <div class="subject">
              <b>{{ custody.name }}</b>
              <small class="text-muted">
                {{ CUSTODY_CATEGORY_LABELS[custody.category] }}
                <template v-if="custody.employee"> · {{ custody.employee.fullName }}</template>
                <template v-if="custody.value !== null">
                  · قيمتها {{ formatCurrency(custody.value) }}</template
                >
              </small>
            </div>

            <div class="grid-2">
              <div v-if="mode === 'return'" class="form-group">
                <label>حالتها عند الاسترجاع *</label>
                <select v-model="form.condition" class="form-select" required>
                  <option v-for="(label, key) in RETURN_CONDITION_LABELS" :key="key" :value="key">
                    {{ label }}
                  </option>
                </select>
              </div>
              <div v-else class="form-group">
                <label>السبب *</label>
                <select v-model="form.reason" class="form-select" required>
                  <option v-for="(label, key) in CUSTODY_LOSS_LABELS" :key="key" :value="key">
                    {{ label }}
                  </option>
                </select>
              </div>
              <div class="form-group">
                <label>{{ mode === "return" ? "يوم الاسترجاع" : "يوم الفقد" }}</label>
                <StbDateInput v-model="form.closedOn" type="date" class="form-input" />
              </div>
            </div>

            <div class="form-group">
              <label>ملاحظة</label>
              <textarea v-model="form.note" class="form-input" rows="2" maxlength="1000" />
            </div>

            <label v-if="canCharge" class="switch">
              <input v-model="form.charge" type="checkbox" />
              <span>
                تحميل الموظف قيمة {{ mode === "return" ? "التلف" : "الفقد" }}
                <small>يُنشأ خصم ينتظر اعتماد الخصومات قبل أن يدخل المسير</small>
              </span>
            </label>
            <div v-if="canCharge && form.charge" class="grid-2">
              <div class="form-group">
                <label>المبلغ *</label>
                <StbNumberInput v-model="form.chargeAmount" class="form-input" required />
              </div>
              <div class="form-group">
                <label>على كم شهراً</label>
                <StbNumberInput v-model="form.chargeInstallments" class="form-input" placeholder="1" />
              </div>
            </div>

            <div class="modal__footer">
              <button type="button" class="btn btn--ghost" @click="close">إلغاء</button>
              <button
                type="submit"
                :class="['btn', mode === 'return' ? 'btn--primary' : 'btn--danger']"
                :disabled="saving"
              >
                <span v-if="saving" class="spinner spinner--sm" />
                {{ mode === "return" ? "تسجيل الاسترجاع" : "تسجيل الفقد" }}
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
import { X } from "lucide-vue-next";
import { useCustodyStore } from "@/stores/custody";
import { useAccess } from "@/composables/useAccess";
import { useToast } from "@/composables/useToast";
import { getErrorMessage } from "@/utils/errors";
import { companyToday } from "@/utils/timezone";
import type {
  Custody,
  CustodyLossReason,
  ReturnCondition,
} from "@/types/custody";

type NumberField = number | string | null;

const props = defineProps<{
  modelValue: boolean;
  custody: Custody | null;
  mode: "return" | "lost";
}>();
const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  saved: [custody: Custody];
}>();

const store = useCustodyStore();
const toast = useToast();
const { hasFeature, F } = useAccess();
const saving = ref(false);
const open = computed(() => props.modelValue);
/** التحميل خصم: يحتاج موديول الرواتب */
const canCharge = computed(() => hasFeature(F.PAYROLL_MODULE));

const blankForm = () => ({
  condition: "good" as ReturnCondition,
  reason: "lost" as CustodyLossReason,
  closedOn: companyToday(),
  note: "",
  charge: false,
  chargeAmount: null as NumberField,
  chargeInstallments: 1 as NumberField,
});
const form = reactive(blankForm());

watch(open, (value) => {
  if (value) Object.assign(form, blankForm());
});
// استرجاع تالف أو فقد: التحميل مقترح بقيمتها (يبقى قرار المستخدم)
watch(
  () => [form.condition, props.mode] as const,
  ([condition, mode]) => {
    const suggested = mode === "lost" || condition === "damaged";
    if (suggested && props.custody?.value && form.chargeAmount === null) {
      form.chargeAmount = props.custody.value;
    }
  },
);

const close = () => emit("update:modelValue", false);

const save = async () => {
  if (!props.custody) return;
  const amount =
    form.charge && form.chargeAmount !== null && form.chargeAmount !== ""
      ? Number(form.chargeAmount)
      : undefined;
  if (form.charge && !(amount && amount > 0)) {
    toast.error("اكتب مبلغ التحميل");
    return;
  }
  saving.value = true;
  try {
    const base = {
      closedOn: form.closedOn || undefined,
      note: form.note.trim() || null,
      ...(amount && {
        chargeAmount: amount,
        chargeInstallments: Number(form.chargeInstallments) || 1,
      }),
    };
    const saved =
      props.mode === "return"
        ? await store.returnBack(props.custody.id, { ...base, condition: form.condition })
        : await store.markLost(props.custody.id, { ...base, reason: form.reason });
    toast.success(
      amount
        ? "سُجّل الإغلاق، والخصم ينتظر الاعتماد"
        : props.mode === "return"
          ? "سُجّل الاسترجاع"
          : "سُجّل الفقد",
    );
    emit("saved", saved);
    close();
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذّر تسجيل الإغلاق"));
  } finally {
    saving.value = false;
  }
};
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.modal-close {
  max-width: 560px;
}
.modal-form {
  display: flex;
  flex-direction: column;
  gap: $space-4;
}
.subject {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: $space-3;
  border-radius: $radius-md;
  background: $stb-surface-2;
}
.grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: $space-3;
  @include respond-to("md") {
    grid-template-columns: 1fr;
  }
}
.form-group {
  display: flex;
  flex-direction: column;
  gap: $space-1;
  label {
    font-size: $font-size-sm;
    font-weight: 600;
    color: $stb-text-secondary;
  }
}
.switch {
  @include flex(row, flex-start, flex-start, $space-3);
  font-size: $font-size-sm;
  cursor: pointer;
  input {
    margin-top: 4px;
    accent-color: $stb-primary;
  }
  small {
    display: block;
    color: $stb-text-muted;
    font-size: $font-size-xs;
  }
}
</style>
