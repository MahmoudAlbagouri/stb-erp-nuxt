<!--
  إضافة جهاز بصمة أو تعديله: النوع (لا يتغير بعد الإضافة)، الرقم التسلسلي، الفرع
  والموقع والتوقيت، وقفل العنوان أو تثبيته. الجهاز الجديد يفتح طريقة توصيله
  ومعها مفتاحه الذي لا يظهر ثانية.
-->
<template>
  <Teleport to="body">
    <Transition name="fade">
      <div
        v-if="modelValue"
        class="modal-overlay"
        @click.self="close()"
      >
        <div class="modal modal-md">
          <div class="modal__header">
            <h3>
              <Fingerprint :size="20" class="modal-icon" />
              {{ device ? "تعديل جهاز بصمة" : "إضافة جهاز بصمة" }}
            </h3>
            <button
              class="btn btn--icon btn--ghost"
              @click="close()"
              aria-label="إغلاق"
            >
              <X :size="20" />
            </button>
          </div>
          <form @submit.prevent="handleSaveDevice" class="modal-form">
            <div class="form-group">
              <label>نوع الجهاز *</label>
              <select
                v-model="deviceForm.protocol"
                class="form-select"
                :disabled="!!device"
              >
                <option
                  v-for="(p, key) in DEVICE_PROTOCOLS"
                  :key="key"
                  :value="key"
                >
                  {{ p.label }}
                </option>
              </select>
              <small class="form-hint">
                {{ DEVICE_PROTOCOLS[deviceForm.protocol ?? "zk_adms"].hint }}.
                جهاز لا يتصل بالإنترنت؟ صدّر بصماته Excel واستوردها من السجل.
              </small>
            </div>
            <div class="form-group">
              <label>الرقم التسلسلي (Serial Number) *</label>
              <input
                v-model="deviceForm.serialNumber"
                class="form-input"
                required
                dir="ltr"
                placeholder="مثال: JHG3255001088"
              />
              <small
                v-if="deviceForm.protocol === 'zk_adms'"
                class="form-hint"
              >
                من قائمة الجهاز: System Info — به يتعرف السيرفر على الجهاز.
              </small>
            </div>
            <div class="grid-2">
              <div class="form-group">
                <label>اسم الجهاز (Alias)</label>
                <input
                  v-model="deviceForm.alias"
                  class="form-input"
                  placeholder="بوابة المدخل"
                />
              </div>
              <div class="form-group">
                <label>الموديل</label>
                <input
                  v-model="deviceForm.model"
                  class="form-input"
                  placeholder="MB10"
                />
              </div>
            </div>
            <div v-if="branches.hasMany" class="form-group">
              <label>الفرع</label>
              <select v-model="deviceForm.branchId" class="form-select">
                <option value="">الفرع الرئيسي</option>
                <option
                  v-for="b in branches.activeOptions.filter((o) => !o.isMain)"
                  :key="b.id"
                  :value="b.id"
                >
                  {{ b.name }}
                </option>
              </select>
            </div>
            <div class="form-group">
              <label>الموقع</label>
              <input
                v-model="deviceForm.location"
                class="form-input"
                placeholder="مبنى أ - الدور الأرضي"
              />
            </div>
            <div class="form-group">
              <label>توقيت الجهاز</label>
              <select v-model="deviceForm.timezone" class="form-select">
                <option value="">
                  نفس توقيت الشركة ({{ companyZoneLabel }})
                </option>
                <option
                  v-for="c in COUNTRIES"
                  :key="c.code"
                  :value="c.timezone"
                >
                  {{ c.nameAr }}
                </option>
              </select>
              <small class="form-hint">
                يُغيَّر فقط لجهاز في فرع بدولة أخرى. به تُضبط ساعة الجهاز
                وتُقرأ أوقات بصماته.
              </small>
            </div>
            <div class="form-group">
              <label>قفل الجهاز على عنوان IP (اختياري)</label>
              <input
                v-model="deviceForm.allowedIps"
                class="form-input"
                dir="ltr"
                placeholder="41.33.10.25 أو 41.33.10.0/24"
              />
              <small class="form-hint">
                عنوان إنترنت مكان الجهاز (أو أكثر مفصولة بفواصل): لا يُقبل
                اتصال باسم الجهاز من غيره. فارغ = حسب «التثبيت» أدناه.
                <template v-if="device?.ipAddress">
                  آخر عنوان اتصل منه:
                  <b dir="ltr">{{ device.ipAddress }}</b>
                </template>
              </small>
            </div>
            <div
              v-if="deviceForm.protocol === 'zk_adms' && !deviceForm.allowedIps"
              class="form-group"
            >
              <label>تثبيت على العنوان</label>
              <select v-model="deviceForm.ipLock" class="form-select">
                <option value="pinned">
                  مثبّت: عنوانه الأول فقط، والجديد ينتظر توثيقك
                </option>
                <option value="off">غير مثبّت: أي عنوان مع تنبيه</option>
              </select>
              <small class="form-hint">
                جهاز ZKTeco يعرّف نفسه برقمه التسلسلي فقط؛ التثبيت يمنع من يعرف
                الرقم من إرسال بصمات باسمه. الجهاز الموقوف يحتفظ ببصماته
                ويرسلها بعد التوثيق.
              </small>
            </div>
            <div class="modal__footer">
              <button
                type="button"
                class="btn btn--ghost"
                @click="close()"
              >
                إلغاء
              </button>
              <button
                type="submit"
                class="btn btn--primary"
                :disabled="submitting"
              >
                <span v-if="submitting" class="spinner spinner--sm" />
                <span v-else>حفظ</span>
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
import { Fingerprint, X } from "lucide-vue-next";
import { useAttendanceStore } from "@/stores/attendance";
import { useAuthStore } from "@/stores/auth";
import { useBranchesStore } from "@/stores/branches";
import { useToast } from "@/composables/useToast";
import type { BiometricDevice, CreateDevicePayload } from "@/types";

const props = defineProps<{ modelValue: boolean; device: BiometricDevice | null }>();
const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  created: [device: BiometricDevice];
}>();

const store = useAttendanceStore();
const auth = useAuthStore();
const branches = useBranchesStore();
const toast = useToast();
const submitting = ref(false);

/** اسم دولة منطقة الشركة الزمنية، للتوضيح بجانب حقول الوقت */
const companyZoneLabel = computed(
  () =>
    COUNTRIES.find((c) => c.timezone === auth.timezone)?.nameAr ??
    auth.timezone,
);

const emptyDeviceForm = (): CreateDevicePayload => ({
  serialNumber: "",
  alias: "",
  model: "",
  location: "",
  timezone: "",
  branchId: "",
  protocol: "zk_adms",
  allowedIps: "",
  ipLock: "pinned",
});
const deviceForm = reactive<CreateDevicePayload>(emptyDeviceForm());

watch(
  () => props.modelValue,
  (open) => {
    if (!open) return;
    const dev = props.device;
    Object.assign(
      deviceForm,
      dev
        ? {
            serialNumber: dev.serialNumber,
            alias: dev.alias ?? "",
            model: dev.model ?? "",
            location: dev.location ?? "",
            timezone: dev.timezone ?? "",
            branchId: dev.branchId ?? "",
            protocol: dev.protocol,
            allowedIps: dev.allowedIps ?? "",
            ipLock: dev.ipLock ?? "off",
          }
        : emptyDeviceForm(),
    );
  },
);

const close = () => emit("update:modelValue", false);

const handleSaveDevice = async () => {
  submitting.value = true;
  try {
    const payload = {
      ...deviceForm,
      timezone: deviceForm.timezone || undefined,
      branchId: deviceForm.branchId || undefined,
      allowedIps: deviceForm.allowedIps?.trim() || null,
    };
    if (props.device) {
      const { protocol: _fixed, ...changes } = payload;
      await store.updateDevice(props.device.id, changes);
      toast.success("تم حفظ الجهاز");
      close();
    } else {
      const created = await store.createDevice(payload);
      toast.success("تم إضافة الجهاز بنجاح");
      close();
      // التعليمات فوراً، ومعها المفتاح الذي لن يظهر ثانية
      emit("created", created);
    }
  } catch (e) {
    toast.error(getErrorMessage(e));
  } finally {
    submitting.value = false;
  }
};
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.form-group {
  display: flex;
  flex-direction: column;
  gap: $space-1;
  label {
    font-size: $font-size-xs;
    font-weight: 600;
    color: $stb-text-secondary;
  }
}

// ══ Modals (شارك مع الأنماط العامة) ══════════════════════════════════════
.modal-md {
  max-width: 560px;
}
.modal-form {
  display: flex;
  flex-direction: column;
  gap: $space-4;
}
.modal-icon {
  color: $stb-accent;
  margin-left: $space-2;
}
.grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: $space-4;
}
.device-info-banner {
  @include flex(row, center, flex-start, $space-2);
  background: rgba($stb-accent, 0.05);
  border: 1px solid rgba($stb-accent, 0.2);
  border-radius: $radius-md;
  padding: $space-3 $space-4;
  margin-bottom: $space-4;
  font-size: $font-size-sm;
  color: $stb-text-secondary;
  b {
    color: $stb-text-primary;
  }
}
.form-hint {
  color: $stb-text-muted;
  font-size: $font-size-xs;
  margin-top: 4px;
  display: block;
}
.form-textarea {
  width: 100%;
  background: $stb-surface-3;
  border: 1px solid $stb-line-strong;
  border-radius: $radius-md;
  padding: $space-3;
  color: $stb-text-primary;
  font-size: $font-size-sm;
  resize: vertical;
  font-family: inherit;
}
.info-note {
  @include flex(row, flex-start, flex-start, $space-2);
  padding: $space-3 $space-4;
  margin: 0 $space-5;
  margin-top: $space-2;
  background: rgba($stb-accent, 0.06);
  border: 1px solid rgba($stb-accent, 0.2);
  border-radius: $radius-md;
  font-size: $font-size-sm;
  color: $stb-text-secondary;

  svg {
    flex-shrink: 0;
    color: $stb-accent;
    margin-top: 1px;
  }
}
</style>
