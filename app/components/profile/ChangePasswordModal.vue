<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="modelValue" class="modal-overlay" @click.self="close">
        <div
          class="modal password-modal"
          role="dialog"
          aria-labelledby="password-modal-title"
        >
          <div class="modal__header">
            <h3 id="password-modal-title">
              <KeyRound :size="20" class="modal-icon" />
              تغيير كلمة المرور
            </h3>
            <button
              class="btn btn--icon btn--ghost"
              aria-label="إغلاق"
              @click="close"
            >
              <X :size="20" />
            </button>
          </div>

          <form class="modal-form" @submit.prevent="submit">
            <p class="password-note">
              <ShieldCheck :size="16" />
              <span>
                بعد التغيير يخرج حسابك من باقي الأجهزة (والتطبيق)، ويبقى هذا
                الجهاز داخلاً.
              </span>
            </p>

            <div v-for="field in FIELDS" :key="field.key" class="form-group">
              <label :for="`password-${field.key}`">{{ field.label }}</label>
              <div class="password-field">
                <input
                  :id="`password-${field.key}`"
                  v-model="form[field.key]"
                  :type="visible[field.key] ? 'text' : 'password'"
                  class="form-input"
                  :autocomplete="field.autocomplete"
                  maxlength="128"
                  dir="ltr"
                  :disabled="saving"
                />
                <button
                  type="button"
                  class="password-field__toggle"
                  :aria-label="visible[field.key] ? 'إخفاء' : 'إظهار'"
                  @click="visible[field.key] = !visible[field.key]"
                >
                  <EyeOff v-if="visible[field.key]" :size="17" />
                  <Eye v-else :size="17" />
                </button>
              </div>
              <p v-if="hints[field.key]" class="password-hint">
                {{ hints[field.key] }}
              </p>
            </div>

            <p v-if="error" class="form-error" role="alert">{{ error }}</p>

            <div class="modal__footer">
              <button type="button" class="btn btn--ghost" @click="close">
                إلغاء
              </button>
              <button
                type="submit"
                class="btn btn--primary"
                :disabled="!ready || saving"
              >
                <span v-if="saving" class="spinner spinner--sm" />
                <span v-else>حفظ كلمة المرور</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
// تغيير كلمة المرور من الملف الشخصي: بالحالية، والجديدة مرتين. السيرفر يُبقي
// هذا الجهاز داخلاً ويُخرج باقي الأجهزة، ويوقف التغيير بعد 5 محاولات خاطئة.
import { computed, nextTick, reactive, ref, watch } from "vue";
import { Eye, EyeOff, KeyRound, ShieldCheck, X } from "lucide-vue-next";
import { useAuthStore } from "@/stores/auth";
import { useToast } from "@/composables/useToast";
import { getErrorMessage } from "@/utils/errors";

type FieldKey = "currentPassword" | "newPassword" | "confirmPassword";

const MIN_LENGTH = 8;
const FIELDS: { key: FieldKey; label: string; autocomplete: string }[] = [
  {
    key: "currentPassword",
    label: "كلمة المرور الحالية",
    autocomplete: "current-password",
  },
  {
    key: "newPassword",
    label: "كلمة المرور الجديدة",
    autocomplete: "new-password",
  },
  {
    key: "confirmPassword",
    label: "تأكيد كلمة المرور الجديدة",
    autocomplete: "new-password",
  },
];

const props = defineProps<{ modelValue: boolean }>();
const emit = defineEmits<{ "update:modelValue": [value: boolean] }>();

const auth = useAuthStore();
const toast = useToast();

const form = reactive<Record<FieldKey, string>>({
  currentPassword: "",
  newPassword: "",
  confirmPassword: "",
});
const visible = reactive<Record<FieldKey, boolean>>({
  currentPassword: false,
  newPassword: false,
  confirmPassword: false,
});
const saving = ref(false);
const error = ref("");

/** ما ينقص كل حقل، يظهر أثناء الكتابة */
const hints = computed<Partial<Record<FieldKey, string>>>(() => ({
  newPassword:
    form.newPassword && form.newPassword.length < MIN_LENGTH
      ? `${MIN_LENGTH} أحرف على الأقل`
      : form.newPassword && form.newPassword === form.currentPassword
        ? "هي نفس كلمة المرور الحالية — اختر غيرها"
        : undefined,
  confirmPassword:
    form.confirmPassword && form.confirmPassword !== form.newPassword
      ? "لا يطابق كلمة المرور الجديدة"
      : undefined,
}));

const ready = computed(
  () =>
    !!form.currentPassword &&
    form.newPassword.length >= MIN_LENGTH &&
    form.newPassword !== form.currentPassword &&
    form.confirmPassword === form.newPassword,
);

/** كل فتح يبدأ نظيفاً، والمؤشر في الحقل الأول */
watch(
  () => props.modelValue,
  async (open) => {
    if (!open) return;
    (Object.keys(form) as FieldKey[]).forEach((key) => {
      form[key] = "";
      visible[key] = false;
    });
    error.value = "";
    await nextTick();
    document.getElementById("password-currentPassword")?.focus();
  },
);

const close = () => {
  if (!saving.value) emit("update:modelValue", false);
};

const submit = async () => {
  if (!ready.value || saving.value) return;
  saving.value = true;
  error.value = "";
  try {
    const result = await auth.changePassword({
      currentPassword: form.currentPassword,
      newPassword: form.newPassword,
    });
    toast.success(
      result.signedOutSessions > 0
        ? "تم تغيير كلمة المرور، وخرج حسابك من باقي الأجهزة"
        : "تم تغيير كلمة المرور",
    );
    emit("update:modelValue", false);
  } catch (e) {
    error.value = getErrorMessage(e, "تعذّر تغيير كلمة المرور");
  } finally {
    saving.value = false;
  }
};
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.password-modal {
  max-width: 440px;
}

.modal-form {
  @include flex(column, stretch, flex-start, $space-4);
}

.modal-icon {
  color: $stb-accent;
  margin-left: $space-2;
}

.password-note {
  @include flex(row, flex-start, flex-start, $space-2);
  margin: 0;
  padding: $space-3;
  border-radius: $radius-md;
  background: $stb-surface-2;
  color: $stb-text-secondary;
  font-size: $font-size-sm;
  line-height: 1.7;

  svg {
    flex-shrink: 0;
    margin-top: 3px;
    color: $stb-accent;
  }
}

.password-field {
  position: relative;

  .form-input {
    width: 100%;
    padding-left: $space-10;
  }

  &__toggle {
    position: absolute;
    left: $space-3;
    top: 50%;
    transform: translateY(-50%);
    @include flex(row, center, center);
    padding: 0;
    border: none;
    background: none;
    color: $stb-text-muted;
    cursor: pointer;
    transition: color $transition-fast;

    &:hover {
      color: $stb-accent;
    }
  }
}

.password-hint {
  margin: 0;
  color: $stb-warning;
  font-size: $font-size-xs;
}
</style>
