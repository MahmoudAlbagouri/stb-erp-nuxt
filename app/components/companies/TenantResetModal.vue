<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="tenant" class="modal-overlay" @click.self="close">
        <div class="modal reset-modal">
          <div class="modal__header">
            <h3>
              <RotateCcw :size="20" class="modal-icon" />
              تصفير حساب {{ tenant.companyName }}
            </h3>
            <button
              class="btn btn--icon btn--ghost"
              aria-label="إغلاق"
              @click="close"
            >
              <X :size="20" />
            </button>
          </div>

          <div v-if="loading" class="reset-loading">
            <span class="spinner" />
          </div>
          <p v-else-if="loadError" class="reset-error">{{ loadError }}</p>

          <form v-else-if="preview" class="modal-form" @submit.prevent="submit">
            <div class="reset-warning">
              <TriangleAlert :size="18" />
              <span>
                تصفير نهائي: تعود الشركة كأنها سجّلت الآن، وتبدأ الأرقام كلها من
                أولها. يُحفظ المحذوف في أرشيف على السيرفر 30 يوماً.
              </span>
            </div>

            <section class="reset-section">
              <h4>يبقى</h4>
              <ul class="reset-keep">
                <li>
                  <Building2 :size="15" />
                  بيانات الشركة: الاسم والشعار والهاتف والعنوان والدولة والعملة
                </li>
                <li>
                  <Crown :size="15" />
                  الاشتراك:
                  {{ subscriptionText }}
                </li>
                <li>
                  <UserRound :size="15" />
                  حساب المدير:
                  <strong dir="ltr">{{ preview.owner.email }}</strong>
                </li>
              </ul>
            </section>

            <section class="reset-section">
              <h4>يُحذف</h4>
              <p v-if="!preview.totalRows && !preview.files.count" class="text-muted">
                لا توجد بيانات لحذفها.
              </p>
              <template v-else>
                <div class="reset-counts">
                  <div
                    v-for="item in preview.highlights"
                    :key="item.table"
                    class="reset-count"
                  >
                    <strong>{{ formatNumber(item.rows) }}</strong>
                    <span>{{ item.label }}</span>
                  </div>
                  <div v-if="preview.otherRows" class="reset-count">
                    <strong>{{ formatNumber(preview.otherRows) }}</strong>
                    <span>سجل آخر</span>
                  </div>
                  <div v-if="preview.files.count" class="reset-count">
                    <strong>{{ formatNumber(preview.files.count) }}</strong>
                    <span>ملف ({{ sizeText }})</span>
                  </div>
                </div>
                <p class="reset-note">
                  ومعها الفروع والأدوار والإعدادات وسجل التدقيق والإشعارات. أول
                  رقم وظيفي بعد التصفير:
                  <strong dir="ltr">{{ preview.nextEmployeeCode }}</strong>
                </p>
              </template>
            </section>

            <div class="form-group">
              <label>
                للتأكيد اكتب اسم الشركة:
                <strong>{{ preview.companyName }}</strong>
              </label>
              <input
                v-model="confirmName"
                type="text"
                class="form-input"
                autocomplete="off"
              />
            </div>
            <div class="form-group">
              <label>كلمة مرورك (مالك المنصة)</label>
              <input
                v-model="password"
                type="password"
                class="form-input"
                autocomplete="current-password"
              />
            </div>

            <div class="modal__footer">
              <button type="button" class="btn btn--ghost" @click="close">
                إلغاء
              </button>
              <button
                type="submit"
                class="btn btn--danger"
                :disabled="!ready || saving"
              >
                <span v-if="saving" class="spinner spinner--sm" />
                <span v-else>تصفير نهائي</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
// تصفير حساب شركة بطلب صاحبها (مالك المنصة): معاينة ما يبقى وما يُحذف، ثم
// التنفيذ باسم الشركة كما هو وكلمة مرور مالك المنصة.
import { computed, ref, watch } from "vue";
import {
  Building2,
  Crown,
  RotateCcw,
  TriangleAlert,
  UserRound,
  X,
} from "lucide-vue-next";
import { useTenantStore } from "@/stores/tenants";
import { useToast } from "@/composables/useToast";
import { getErrorMessage } from "@/utils/errors";
import type { Tenant, TenantResetPreview, TenantResetResult } from "@/types";

const props = defineProps<{ tenant: Tenant | null }>();
const emit = defineEmits<{ close: []; done: [result: TenantResetResult] }>();

const store = useTenantStore();
const toast = useToast();

const preview = ref<TenantResetPreview | null>(null);
const loading = ref(false);
const loadError = ref("");
const saving = ref(false);
const confirmName = ref("");
const password = ref("");

const SUBSCRIPTION_LABEL: Record<string, string> = {
  active: "فعّال",
  trial: "تجريبي",
  expired: "منتهٍ",
  cancelled: "ملغى",
  suspended: "موقوف",
  pending: "بانتظار التفعيل",
};

watch(
  () => props.tenant,
  async (tenant) => {
    preview.value = null;
    loadError.value = "";
    confirmName.value = "";
    password.value = "";
    if (!tenant) return;
    loading.value = true;
    try {
      const result = await store.resetPreview(tenant.id);
      if (props.tenant?.id === tenant.id) preview.value = result;
    } catch (e) {
      loadError.value = getErrorMessage(e, "تعذّر تحميل المعاينة");
    } finally {
      loading.value = false;
    }
  },
  { immediate: true },
);

const subscriptionText = computed(() => {
  const sub = preview.value?.subscription;
  if (!sub) return "لا يوجد";
  const status = SUBSCRIPTION_LABEL[sub.status] ?? sub.status;
  return sub.endDate ? `${status} حتى ${formatDate(sub.endDate)}` : status;
});

const sizeText = computed(() => {
  const bytes = preview.value?.files.bytes ?? 0;
  return bytes >= 1048576
    ? `${formatNumber(Math.round((bytes / 1048576) * 10) / 10)} م.ب`
    : `${formatNumber(Math.max(1, Math.round(bytes / 1024)))} ك.ب`;
});

const ready = computed(
  () =>
    !!preview.value &&
    confirmName.value.trim() === preview.value.companyName.trim() &&
    !!password.value,
);

const close = () => {
  if (!saving.value) emit("close");
};

const submit = async () => {
  if (!props.tenant || !ready.value) return;
  saving.value = true;
  try {
    const result = await store.resetAccount(props.tenant.id, {
      confirmName: confirmName.value,
      password: password.value,
    });
    toast.success(
      `تم تصفير حساب ${result.companyName} — حُذف ${formatNumber(result.totalRows)} سجل`,
    );
    emit("done", result);
    emit("close");
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذّر التصفير"));
  } finally {
    saving.value = false;
  }
};
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.reset-modal {
  max-width: 560px;
}

.modal-form {
  @include flex(column, stretch, flex-start, $space-4);
}

.modal-icon {
  color: $stb-danger;
  margin-left: $space-2;
}

.reset-loading {
  @include flex(row, center, center);
  padding: $space-8 0;
}

.reset-error {
  margin: 0;
  padding: $space-4 0;
  color: $stb-danger;
}

.reset-warning {
  @include flex(row, flex-start, flex-start, $space-2);
  padding: $space-3 $space-4;
  border: 1px solid $stb-danger;
  border-radius: $radius-md;
  background: $stb-danger-soft;
  color: $stb-danger;
  font-size: $font-size-sm;
  line-height: 1.7;

  svg {
    flex-shrink: 0;
    margin-top: 3px;
  }
}

.reset-section {
  h4 {
    margin: 0 0 $space-2;
    color: $stb-text-muted;
    font-size: $font-size-xs;
    font-weight: 600;
  }
}

.reset-keep {
  @include flex(column, stretch, flex-start, $space-2);
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: $font-size-sm;

  li {
    @include flex(row, center, flex-start, $space-2);
    flex-wrap: wrap;
    color: $stb-text-secondary;
  }
}

.reset-counts {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
  gap: $space-2;
}

.reset-count {
  @include flex(column, flex-start, flex-start, 2px);
  padding: $space-2 $space-3;
  border: 1px solid $stb-border;
  border-radius: $radius-md;
  background: $stb-surface-2;

  strong {
    font-variant-numeric: tabular-nums;
    color: $stb-text-primary;
  }

  span {
    color: $stb-text-muted;
    font-size: $font-size-xs;
  }
}

.reset-note {
  margin: $space-2 0 0;
  color: $stb-text-muted;
  font-size: $font-size-xs;
  line-height: 1.7;
}
</style>
