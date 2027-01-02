<!--
  PosZatcaModal — ربط هذه الشاشة مع هيئة الزكاة والضريبة (المرحلة الثانية).
  مرة واحدة برمز تفعيل من بوابة فاتورة؛ بعده توقّع الشاشة فواتيرها بلا إنترنت.
-->
<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="modelValue" class="modal-overlay" @click.self="close">
        <div class="modal doc-modal doc-modal--sm">
          <div class="modal__header">
            <h3>
              <ShieldCheck :size="20" class="doc-modal__icon" />
              الربط مع هيئة الزكاة
            </h3>
            <button
              class="btn btn--icon btn--ghost"
              aria-label="إغلاق"
              :disabled="busy"
              @click="close"
            >
              <X :size="20" />
            </button>
          </div>

          <form class="doc-form" @submit.prevent="submit">
            <p v-if="pos.zatcaReady" class="doc-hint">
              الشاشة مربوطة وتوقّع فواتيرها بنفسها، حتى بلا إنترنت.
              <template v-if="expiresAt">
                شهادتها سارية حتى {{ formatDate(expiresAt) }}.
              </template>
            </p>
            <p v-else class="doc-hint">
              خطوة واحدة لكل جهاز كاشير، وبعدها يعمل بلا إنترنت كالمعتاد.
            </p>

            <ol class="pos-zatca__steps">
              <li>
                يفتح صاحب المنشأة بوابة فاتورة (fatoora.zatca.gov.sa) بحسابه.
              </li>
              <li>يختار «تسجيل جهاز جديد» ثم «توليد رمز التفعيل».</li>
              <li>اكتب الرمز هنا خلال ساعة من توليده.</li>
            </ol>

            <div class="form-group">
              <label for="zatca-otp">رمز التفعيل (6 أرقام)</label>
              <input
                id="zatca-otp"
                v-model="otp"
                class="form-input"
                dir="ltr"
                inputmode="numeric"
                autocomplete="one-time-code"
                maxlength="6"
                placeholder="000000"
                :disabled="busy"
              />
            </div>
            <p v-if="error" class="form-error" role="alert">{{ error }}</p>

            <div class="modal__footer">
              <button
                type="button"
                class="btn btn--ghost"
                :disabled="busy"
                @click="close"
              >
                لاحقاً
              </button>
              <button
                type="submit"
                class="btn btn--primary"
                :class="{ 'btn--loading': busy }"
                :disabled="busy || !/^\d{6}$/.test(otp)"
              >
                {{ pos.zatcaReady ? "تجديد الربط" : "ربط الشاشة" }}
              </button>
            </div>
          </form>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { ShieldCheck, X } from "lucide-vue-next";
import { useToast } from "@/composables/useToast";
import { usePosStore } from "@/stores/pos";
import { getErrorMessage } from "@/utils/errors";
import { formatDate } from "@/utils/format";

const props = defineProps<{ modelValue: boolean }>();
const emit = defineEmits<{ "update:modelValue": [value: boolean] }>();

const pos = usePosStore();
const toast = useToast();
const otp = ref("");
const busy = ref(false);
const error = ref("");

const expiresAt = computed(() => pos.zatca?.unit?.expiresAt ?? null);

watch(
  () => props.modelValue,
  (open) => {
    if (!open) return;
    otp.value = "";
    error.value = "";
  },
);

const close = () => {
  if (!busy.value) emit("update:modelValue", false);
};

const submit = async () => {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  try {
    await pos.activateZatca(otp.value);
    toast.success("تم ربط الشاشة مع هيئة الزكاة والضريبة");
    emit("update:modelValue", false);
  } catch (e) {
    error.value = getErrorMessage(e, "تعذر ربط الشاشة — حاول مرة أخرى");
  } finally {
    busy.value = false;
  }
};
</script>

<style lang="scss" scoped>
.pos-zatca__steps {
  margin: 0;
  padding-inline-start: 20px;
  display: grid;
  gap: 6px;
  color: $stb-text-secondary;
  font-size: 14px;
}
</style>
