<!--
  pages/dashboard/delivery/settings.vue — إعدادات التوصيل.

  كود التسليم (إلزامي على شاشة الطيار أم لا)، وربط واتساب الأعمال (Meta Cloud
  API): رقم الإرسال ومفتاح الوصول وأسماء القوالب المعتمدة في Meta لكل حدث،
  ورسالة تجريبية. المفتاح يُحفظ مشفّراً ولا يعود للمتصفح أبداً.
-->
<template>
  <div class="page-container dlv-settings">
    <div class="page-header">
      <div class="page-header__title">
        <h1>إعدادات التوصيل</h1>
        <p>إثبات التسليم برسائل العميل التلقائية</p>
      </div>
    </div>

    <div v-if="!loaded" class="empty-state">
      <span v-if="!error" class="spinner spinner--lg" />
      <p v-else>{{ error }}</p>
    </div>

    <form v-else @submit.prevent="save">
      <fieldset :disabled="!canManage">
        <section class="card">
          <h2>كود التسليم</h2>
          <p class="hint">
            لكل أوردر كود من 4 أرقام يصل العميل في رابط التتبع ورسالة الخروج،
            ويقوله للطيار عند الاستلام: هذا إثبات أن البضاعة وصلت صاحبها.
          </p>
          <label class="switch">
            <input v-model="form.requireDeliveryCode" type="checkbox" />
            <span
              >لا يُسجَّل التسليم من شاشة الطيار إلا بالكود الصحيح
              <small
                >بدون إنترنت يُقبل التسليم دائماً ويُعلَّم «بلا كود» أو «كود
                خاطئ» ليظهر في تقرير الطيارين. من المكتب يُسجَّل بكود أو بدونه
                باسم من سجّله.</small
              ></span
            >
          </label>
        </section>

        <section class="card">
          <h2>رسائل واتساب للعميل</h2>
          <p class="hint">
            رسالة تلقائية عند خروج الأوردر (بالكود ورابط التتبع)، وعند تسليمه،
            وعند تعذّر تسليمه — من رقم واتساب الأعمال الخاص بشركتك عبر Meta.
            ترسل كل رسالة مرة واحدة فقط لكل أوردر.
          </p>
          <label class="switch">
            <input v-model="form.whatsappEnabled" type="checkbox" />
            <span>تفعيل الإرسال التلقائي</span>
          </label>

          <div class="grid">
            <div class="form-group">
              <label>Phone number ID</label>
              <input
                v-model.trim="form.whatsappPhoneNumberId"
                class="form-input"
                dir="ltr"
                placeholder="من لوحة Meta ← WhatsApp ← API Setup"
              />
            </div>
            <div class="form-group">
              <label>مفتاح الوصول الدائم</label>
              <input
                v-model.trim="token"
                type="password"
                class="form-input"
                dir="ltr"
                autocomplete="new-password"
                :placeholder="
                  settings?.whatsappTokenSet
                    ? 'محفوظ — اكتب مفتاحاً جديداً لتغييره'
                    : 'System User access token'
                "
              />
              <button
                v-if="settings?.whatsappTokenSet"
                type="button"
                class="btn btn--ghost btn--sm clear-token"
                @click="clearToken"
              >
                مسح المفتاح المحفوظ
              </button>
            </div>
            <div class="form-group">
              <label>لغة القوالب</label>
              <input
                v-model.trim="form.whatsappLanguage"
                class="form-input"
                dir="ltr"
                placeholder="ar"
              />
              <small>نفس رمز اللغة في Meta (ar، en، ar_EG…)</small>
            </div>
          </div>

          <h3>القوالب</h3>
          <p class="hint">
            أنشئ في Meta قالباً من نوع «Utility» لكل حدث بالنص المقترح (أو بنصك
            بنفس عدد المتغيرات وترتيبها)، ثم اكتب اسمه هنا كما اعتمدته Meta. حدث
            بلا قالب لا تُرسل رسالته.
          </p>
          <div class="templates">
            <div v-for="t in TEMPLATES" :key="t.event" class="template">
              <div class="form-group">
                <label>{{ t.label }}</label>
                <input
                  v-model.trim="form.whatsappTemplates[t.event]"
                  class="form-input"
                  dir="ltr"
                  :placeholder="t.name"
                />
              </div>
              <div class="template__body">
                <span>النص المقترح</span>
                <p>{{ t.body }}</p>
                <small>المتغيرات بالترتيب: {{ t.vars }}</small>
              </div>
            </div>
          </div>

          <div class="status" :class="{ 'is-ready': settings?.whatsappReady }">
            <CheckCircle2 v-if="settings?.whatsappReady" :size="16" />
            <AlertCircle v-else :size="16" />
            <span>{{
              settings?.whatsappReady
                ? "الربط جاهز: الرسائل تُرسل تلقائياً"
                : "غير مفعّل أو ينقصه رقم الإرسال أو المفتاح"
            }}</span>
          </div>
        </section>
      </fieldset>

      <div v-if="canManage" class="actions">
        <button type="submit" class="btn btn--primary" :disabled="saving">
          {{ saving ? "جارٍ الحفظ…" : "حفظ الإعدادات" }}
        </button>
      </div>
    </form>

    <section v-if="loaded && canManage" class="card test-card">
      <h2>رسالة تجريبية</h2>
      <p class="hint">
        تُرسل ببيانات تجريبية بعد الحفظ، لتتأكد أن القالب يعمل قبل أول أوردر.
      </p>
      <div class="grid">
        <div class="form-group">
          <label>رقم واتساب المستلم</label>
          <input
            v-model.trim="testPhone"
            class="form-input"
            dir="ltr"
            inputmode="tel"
          />
        </div>
        <div class="form-group">
          <label>القالب</label>
          <select v-model="testEvent" class="form-select">
            <option v-for="t in TEMPLATES" :key="t.event" :value="t.event">
              {{ t.label }}
            </option>
          </select>
        </div>
      </div>
      <div class="actions">
        <button
          type="button"
          class="btn btn--ghost"
          :disabled="!testPhone || testing || !settings?.whatsappReady"
          @click="sendTest"
        >
          <Send :size="16" />
          {{ testing ? "جارٍ الإرسال…" : "أرسل رسالة تجريبية" }}
        </button>
      </div>
      <div
        v-if="testResult"
        class="status"
        :class="{ 'is-ready': testResult.status === 'sent' }"
      >
        <CheckCircle2 v-if="testResult.status === 'sent'" :size="16" />
        <AlertCircle v-else :size="16" />
        <span>{{
          testResult.status === "sent"
            ? "أُرسلت: تحقق من واتساب المستلم"
            : `لم تُرسل — ${testResult.error ?? ""}`
        }}</span>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { AlertCircle, CheckCircle2, Send } from "lucide-vue-next";
import { useAccess } from "@/composables/useAccess";
import { useToast } from "@/composables/useToast";
import { useDeliveryStore } from "@/stores/delivery";
import type {
  DeliveryNotification,
  DeliverySettings,
  DeliverySettingsPayload,
  WhatsAppTemplates,
} from "@/types/delivery";

definePageMeta({ middleware: "auth" });

type TemplateEvent = keyof WhatsAppTemplates & ("dispatched" | "delivered" | "failed");

/** نصوص القوالب المقترحة: المتغيرات بنفس ترتيب ما يرسله السيرفر */
const TEMPLATES: {
  event: TemplateEvent;
  label: string;
  name: string;
  body: string;
  vars: string;
}[] = [
  {
    event: "dispatched",
    label: "عند خروج الأوردر",
    name: "order_out_for_delivery",
    body: "أهلاً {{1}}، طلبك من {{2}} رقم {{3}} خرج للتوصيل. كود الاستلام: {{4}} — قله للمندوب عند الاستلام. تتبّع طلبك: {{5}}",
    vars: "الاسم، الشركة، رقم الأوردر، كود التسليم، رابط التتبع",
  },
  {
    event: "delivered",
    label: "عند التسليم",
    name: "order_delivered",
    body: "أهلاً {{1}}، تم تسليم طلبك من {{2}} رقم {{3}}. شكراً لتعاملك معنا.",
    vars: "الاسم، الشركة، رقم الأوردر",
  },
  {
    event: "failed",
    label: "عند تعذّر التسليم",
    name: "order_delivery_failed",
    body: "أهلاً {{1}}، لم نتمكن من تسليم طلبك من {{2}} رقم {{3}}. للتفاصيل والتواصل: {{4}}",
    vars: "الاسم، الشركة، رقم الأوردر، رابط التتبع",
  },
];

const store = useDeliveryStore();
const toast = useToast();
const access = useAccess();
const canManage = computed(() => access.can("manage_delivery_agents"));

const loaded = ref(false);
const error = ref("");
const saving = ref(false);
const settings = ref<DeliverySettings | null>(null);
/** المفتاح لا يعود من السيرفر: فارغ = بلا تغيير */
const token = ref("");
const form = reactive({
  requireDeliveryCode: false,
  whatsappEnabled: false,
  whatsappPhoneNumberId: "" as string | null,
  whatsappLanguage: "ar",
  whatsappTemplates: {
    dispatched: "",
    delivered: "",
    failed: "",
  } as Record<TemplateEvent, string | null>,
});

const fill = (s: DeliverySettings) => {
  settings.value = s;
  form.requireDeliveryCode = s.requireDeliveryCode;
  form.whatsappEnabled = s.whatsappEnabled;
  form.whatsappPhoneNumberId = s.whatsappPhoneNumberId ?? "";
  form.whatsappLanguage = s.whatsappLanguage || "ar";
  for (const t of TEMPLATES) {
    form.whatsappTemplates[t.event] = s.whatsappTemplates?.[t.event] ?? "";
  }
  token.value = "";
};

const orNull = (value: string | null | undefined) => value?.trim() || null;

const save = async () => {
  saving.value = true;
  try {
    const payload: DeliverySettingsPayload = {
      requireDeliveryCode: form.requireDeliveryCode,
      whatsappEnabled: form.whatsappEnabled,
      whatsappPhoneNumberId: orNull(form.whatsappPhoneNumberId),
      whatsappLanguage: form.whatsappLanguage.trim() || "ar",
      whatsappTemplates: {
        dispatched: orNull(form.whatsappTemplates.dispatched),
        delivered: orNull(form.whatsappTemplates.delivered),
        failed: orNull(form.whatsappTemplates.failed),
      },
      ...(token.value ? { whatsappToken: token.value } : {}),
    };
    fill(await store.updateSettings(payload));
    toast.success("حُفظت إعدادات التوصيل");
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر حفظ الإعدادات"));
  } finally {
    saving.value = false;
  }
};

const clearToken = async () => {
  try {
    fill(await store.updateSettings({ whatsappToken: null }));
    toast.success("مُسح المفتاح");
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر مسح المفتاح"));
  }
};

// ─── رسالة تجريبية ────────────────────────────────────────────────────────────
const testPhone = ref("");
const testEvent = ref<TemplateEvent>("dispatched");
const testing = ref(false);
const testResult = ref<DeliveryNotification | null>(null);

const sendTest = async () => {
  testing.value = true;
  testResult.value = null;
  try {
    testResult.value = await store.testWhatsApp(testPhone.value, testEvent.value);
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر الإرسال"));
  } finally {
    testing.value = false;
  }
};

onMounted(async () => {
  try {
    fill(await store.fetchSettings());
    loaded.value = true;
  } catch (e) {
    error.value = getErrorMessage(e, "تعذر تحميل الإعدادات");
  }
});
</script>

<style lang="scss" scoped>
@use "~/assets/scss/mixins" as *;

.dlv-settings {
  max-width: 920px;

  form,
  fieldset {
    display: flex;
    flex-direction: column;
    gap: $space-4;
  }

  fieldset {
    margin: 0;
    padding: 0;
    border: 0;
    min-width: 0;
  }

  .card {
    display: flex;
    flex-direction: column;
    gap: $space-4;
    padding: $space-5;

    h2 {
      margin: 0;
      font-size: $font-size-base;
      font-weight: 600;
    }

    h3 {
      margin: 0;
      font-size: $font-size-sm;
      font-weight: 600;
    }
  }

  .test-card {
    margin-top: $space-4;
  }

  .hint {
    margin: 0;
    color: $stb-text-muted;
    font-size: $font-size-sm;
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
    gap: $space-4;
  }

  small {
    color: $stb-text-muted;
    font-size: $font-size-xs;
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
      margin-top: 2px;
    }
  }

  .clear-token {
    align-self: flex-start;
    margin-top: $space-1;
  }

  .templates {
    display: flex;
    flex-direction: column;
    gap: $space-3;
  }

  .template {
    display: grid;
    grid-template-columns: minmax(200px, 1fr) 2fr;
    gap: $space-4;
    padding: $space-3;
    border: 1px solid $stb-border;
    border-radius: $radius-md;

    &__body {
      display: flex;
      flex-direction: column;
      gap: $space-1;
      font-size: $font-size-sm;

      span {
        color: $stb-text-muted;
        font-size: $font-size-xs;
      }

      p {
        margin: 0;
        user-select: all;
      }
    }
  }

  .status {
    @include flex(row, center, flex-start, $space-2);
    padding: $space-3;
    border-radius: $radius-md;
    font-size: $font-size-sm;
    background: $stb-warning-soft;
    color: $stb-text-secondary;

    svg {
      color: $stb-warning;
    }

    &.is-ready {
      background: $stb-success-soft;

      svg {
        color: $stb-success;
      }
    }
  }

  .actions {
    @include flex(row, center, flex-start, $space-2);
  }
}

@media (max-width: 700px) {
  .dlv-settings .template {
    grid-template-columns: 1fr;
  }
}
</style>
