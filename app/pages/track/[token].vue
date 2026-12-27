<!--
  pages/track/[token].vue — تتبع أوردر التوصيل للعميل (صفحة عامة).

  تُفتح من الرابط الذي يصل العميل في رسالة واتساب أو يرسله له المحل: بلا حساب
  ولا تسجيل دخول — المفتاح العشوائي في الرابط هو الإذن. تعرض الحالة وخطها
  الزمني ومتى يصل الطلب، وكود التسليم الذي يعطيه العميل للطيار، والمبلغ
  المطلوب عند الاستلام. لا عنوان ولا جوال ولا تفاصيل فاتورة.
-->
<template>
  <div class="track" dir="rtl">
    <div v-if="loading && !info" class="track__state">
      <Loader2 :size="36" class="track__spin" />
    </div>

    <div v-else-if="error" class="track__state">
      <PackageX :size="48" />
      <h1>تعذّر عرض الطلب</h1>
      <p>{{ error }}</p>
    </div>

    <template v-else-if="info">
      <header class="track__header">
        <img
          v-if="logo"
          :src="logo"
          :alt="info.company.name"
          class="track__logo"
        />
        <div>
          <small>{{ info.company.name }}</small>
          <h1>طلبك رقم {{ info.number }}</h1>
        </div>
      </header>

      <section class="track__hero" :class="`is-${tone}`">
        <component :is="heroIcon" :size="34" />
        <div>
          <h2>{{ headline }}</h2>
          <p v-if="subline">{{ subline }}</p>
        </div>
      </section>

      <section v-if="info.deliveryCode" class="track__code">
        <span>كود التسليم — أعطه للمندوب عند الاستلام فقط</span>
        <strong dir="ltr">{{ info.deliveryCode }}</strong>
      </section>

      <section class="track__facts">
        <div v-if="info.amountDue > 0">
          <span>المطلوب عند الاستلام</span>
          <strong>{{ formatCurrency(info.amountDue) }}</strong>
        </div>
        <div v-if="info.promisedAt">
          <span>الموعد المتفق عليه</span>
          <strong>{{ when(info.promisedAt) }}</strong>
        </div>
        <div v-if="info.agent">
          <span>{{
            info.agent.type === "carrier" ? "شركة الشحن" : "المندوب"
          }}</span>
          <strong>{{ info.agent.name }}</strong>
        </div>
        <div v-if="info.trackingNumber">
          <span>رقم الشحنة</span>
          <strong dir="ltr">{{ info.trackingNumber }}</strong>
        </div>
        <div v-if="info.zone">
          <span>المنطقة</span>
          <strong>{{ info.zone }}</strong>
        </div>
      </section>

      <ol class="track__timeline">
        <li
          v-for="step in steps"
          :key="step.label"
          :class="{ 'is-done': !!step.at, [`is-${step.tone}`]: !!step.tone }"
        >
          <span class="track__dot" />
          <div>
            <strong>{{ step.label }}</strong>
            <small v-if="step.at">{{ when(step.at) }}</small>
          </div>
        </li>
      </ol>

      <footer class="track__footer">
        <a
          v-if="info.company.phone"
          :href="`tel:${info.company.phone}`"
          class="track__call"
        >
          <Phone :size="16" /> اتصل بـ {{ info.company.name }}
        </a>
        <button class="track__refresh" :disabled="loading" @click="load">
          <RefreshCw :size="14" /> تحديث
        </button>
      </footer>
    </template>
  </div>
</template>

<script setup lang="ts">
import {
  Ban,
  CheckCircle2,
  Clock,
  Loader2,
  PackageX,
  Phone,
  RefreshCw,
  Truck,
  XCircle,
} from "lucide-vue-next";
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { useRoute } from "vue-router";
import { useAuthStore } from "@/stores/auth";
import type { PublicTracking } from "@/types/delivery";
import { DISPLAY_LOCALE, formatCurrency } from "@/utils/format";

definePageMeta({ layout: false });
useHead({
  title: "تتبع طلبك",
  meta: [{ name: "robots", content: "noindex, nofollow" }],
});

/** الحالة تتغير والطلب في الطريق: تحديث كل دقيقة والصفحة ظاهرة */
const POLL_MS = 60_000;

const route = useRoute();
const auth = useAuthStore();
const apiBase = useRuntimeConfig().public.apiBase;

const info = ref<PublicTracking | null>(null);
const loading = ref(false);
const error = ref("");

const token = computed(() => String(route.params.token ?? ""));
const logo = computed(() =>
  info.value?.company.logoUrl?.startsWith("http")
    ? info.value.company.logoUrl
    : null,
);

const load = async () => {
  loading.value = true;
  try {
    const res = await fetch(
      `${apiBase}/public/track/${encodeURIComponent(token.value)}`,
    );
    const json = (await res.json().catch(() => null)) as {
      data?: PublicTracking;
      message?: string | string[];
    } | null;
    if (!res.ok || !json?.data) {
      const message = Array.isArray(json?.message)
        ? json?.message[0]
        : json?.message;
      throw new Error(message || "الرابط غير صالح أو انتهى");
    }
    info.value = json.data;
    // المبالغ والساعة بعملة الشركة وتوقيتها (الصفحة بلا جلسة مستخدم)
    auth.setDeviceLocale({
      country: json.data.country,
      currency: json.data.currency,
      timezone: json.data.timezone,
    });
    error.value = "";
  } catch (e) {
    if (!info.value) error.value = (e as Error).message;
  } finally {
    loading.value = false;
  }
};

const when = (iso: string) =>
  new Date(iso).toLocaleString(DISPLAY_LOCALE, {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: info.value?.timezone,
  });

const tone = computed(() => {
  switch (info.value?.status) {
    case "delivered":
      return "success";
    case "failed":
    case "cancelled":
      return "danger";
    case "out_for_delivery":
      return "active";
    default:
      return "waiting";
  }
});

const heroIcon = computed(() => {
  switch (info.value?.status) {
    case "delivered":
      return CheckCircle2;
    case "failed":
      return XCircle;
    case "cancelled":
      return Ban;
    case "out_for_delivery":
      return Truck;
    default:
      return Clock;
  }
});

const headline = computed(() => {
  switch (info.value?.status) {
    case "delivered":
      return "تم تسليم طلبك";
    case "failed":
      return "لم يتم التسليم";
    case "cancelled":
      return "أُلغي الطلب";
    case "out_for_delivery":
      return "طلبك في الطريق إليك";
    case "assigned":
      return "يُجهَّز للخروج مع المندوب";
    default:
      return "استلمنا طلبك";
  }
});

const subline = computed(() => {
  const i = info.value;
  if (!i) return "";
  if (i.status === "out_for_delivery" && i.expectedBy) {
    return `متوقع الوصول قرابة ${when(i.expectedBy)}`;
  }
  if (i.status === "failed") {
    return i.failReason
      ? `السبب: ${i.failReason} — سيتواصل معك المحل`
      : "سيتواصل معك المحل لترتيب موعد آخر";
  }
  if (i.status === "delivered" && i.deliveredAt) {
    return `يوم ${when(i.deliveredAt)} — شكراً لك ${i.recipientName}`;
  }
  return i.recipientName ? `أهلاً ${i.recipientName}` : "";
});

const steps = computed(() => {
  const i = info.value;
  if (!i) return [];
  const list: { label: string; at: string | null; tone?: string }[] = [
    { label: "استلمنا الطلب", at: i.createdAt },
    { label: "خرج للتوصيل", at: i.dispatchedAt },
  ];
  if (i.status === "failed") {
    list.push({ label: "لم يتم التسليم", at: i.failedAt, tone: "danger" });
  } else if (i.status === "cancelled") {
    list.splice(1, 1, {
      label: "أُلغي الطلب",
      at: i.cancelledAt,
      tone: "danger",
    });
  } else {
    list.push({ label: "تم التسليم", at: i.deliveredAt, tone: "success" });
  }
  return list;
});

let poller: ReturnType<typeof setInterval> | null = null;
onMounted(async () => {
  await load();
  poller = setInterval(() => {
    const open =
      info.value &&
      ["new", "assigned", "out_for_delivery"].includes(info.value.status);
    if (open && document.visibilityState === "visible") void load();
  }, POLL_MS);
});
onBeforeUnmount(() => {
  if (poller) clearInterval(poller);
  auth.setDeviceLocale(null);
});
</script>

<style lang="scss">
.track {
  min-height: 100vh;
  min-height: 100dvh;
  max-width: 520px;
  margin: 0 auto;
  padding: 20px 16px 40px;
  color: var(--stb-text-primary);
  background: var(--stb-dark);
  font-family: "Cairo", sans-serif;

  h1,
  h2 {
    margin: 0;
    color: var(--stb-text-primary);
  }

  &__state {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    padding-top: 28vh;
    text-align: center;
    color: var(--stb-text-secondary);
  }

  &__spin {
    animation: track-spin 0.9s linear infinite;
  }

  &__header {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 16px;

    small {
      color: var(--stb-text-muted);
    }
    h1 {
      font-size: 1.3rem;
    }
  }

  &__logo {
    width: 48px;
    height: 48px;
    border-radius: 12px;
    object-fit: cover;
  }

  &__hero {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 18px;
    border: 1px solid var(--stb-border);
    border-radius: 16px;
    background: var(--stb-surface);

    h2 {
      font-size: 1.15rem;
    }
    p {
      margin: 4px 0 0;
      color: var(--stb-text-secondary);
      font-size: 0.9rem;
    }

    &.is-active svg {
      color: var(--stb-accent);
    }
    &.is-success svg {
      color: var(--stb-success);
    }
    &.is-danger svg {
      color: var(--stb-danger);
    }
    &.is-waiting svg {
      color: var(--stb-text-muted);
    }
  }

  &__code {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    margin-top: 12px;
    padding: 16px;
    border: 1px dashed var(--stb-accent);
    border-radius: 16px;
    text-align: center;

    span {
      color: var(--stb-text-secondary);
      font-size: 0.85rem;
    }
    strong {
      font-size: 2.2rem;
      letter-spacing: 0.4em;
      font-variant-numeric: tabular-nums;
    }
  }

  &__facts {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    margin-top: 12px;

    div {
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding: 12px;
      border: 1px solid var(--stb-border);
      border-radius: 12px;
      background: var(--stb-surface);
    }
    span {
      color: var(--stb-text-muted);
      font-size: 0.8rem;
    }
  }

  &__timeline {
    margin: 20px 0 0;
    padding: 0;
    list-style: none;

    li {
      position: relative;
      display: flex;
      gap: 12px;
      padding-bottom: 18px;
      color: var(--stb-text-muted);

      &:not(:last-child)::after {
        content: "";
        position: absolute;
        top: 16px;
        right: 6px;
        bottom: 0;
        width: 2px;
        background: var(--stb-border);
      }

      div {
        display: flex;
        flex-direction: column;
      }
      small {
        font-size: 0.8rem;
      }

      &.is-done {
        color: var(--stb-text-primary);

        .track__dot {
          background: var(--stb-accent);
          border-color: var(--stb-accent);
        }
      }
      &.is-done.is-success .track__dot {
        background: var(--stb-success);
        border-color: var(--stb-success);
      }
      &.is-done.is-danger .track__dot {
        background: var(--stb-danger);
        border-color: var(--stb-danger);
      }
    }
  }

  &__dot {
    flex-shrink: 0;
    width: 14px;
    height: 14px;
    margin-top: 4px;
    border: 2px solid var(--stb-border);
    border-radius: 50%;
    background: var(--stb-dark);
  }

  &__footer {
    display: flex;
    gap: 8px;
    margin-top: 8px;
  }

  &__call,
  &__refresh {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: 10px 14px;
    border: 1px solid var(--stb-border);
    border-radius: 12px;
    font: inherit;
    font-size: 0.9rem;
    color: var(--stb-text-primary);
    background: var(--stb-surface);
    text-decoration: none;
    cursor: pointer;
  }

  &__call {
    flex: 1;
  }
}

@keyframes track-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
