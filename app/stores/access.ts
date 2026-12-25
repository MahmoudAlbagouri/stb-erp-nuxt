// stores/access.ts
// لقطة الوصول (GET /auth/me): هوية المستخدم وصلاحياته وفروعه، ومميزات خطة الشركة
// وحدودها — كما يراها السيرفر الآن. منها كل قرارات الإظهار والإخفاء (useAccess،
// v-can، القائمة، حماية الصفحات). السيرفر يبقى خط الحماية الفعلي في كل طلب.
//
// تُحفظ على الجهاز: الفتحة التالية ترسم فوراً بلا انتظار (وبلا إنترنت)، ثم
// تتجدد في الخلفية. كل رد من الـ API يحمل X-Access-Version؛ إن اختلفت عن
// نسختنا (غيّر المدير الدور، بدأ تفويض) أعدنا الطلب فوراً.
import { defineStore } from "pinia";
import { computed, ref } from "vue";
import { useApi } from "../composables/useApi";
import type { AccessSnapshot, QuotaUsage } from "@/types";

/** قيود الخطة وحدها (شاشة الكاشير القديمة كانت تجلبها هكذا) */
export interface AccessResponse {
  /** مالك النظام: بلا قيود خطة */
  unrestricted: boolean;
  status: string;
  features: string[];
  quotas: Record<string, QuotaUsage>;
}

const STORAGE_KEY = "stb_access_snapshot";

const readStored = (): AccessSnapshot | null => {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as AccessSnapshot) : null;
  } catch {
    return null;
  }
};

const store = (snapshot: AccessSnapshot | null) => {
  if (typeof localStorage === "undefined") return;
  try {
    if (snapshot) localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // التخزين ممتلئ أو مقفول: تبقى في الذاكرة
  }
};

export const useAccessStore = defineStore("access", () => {
  const api = useApi();

  const snapshot = ref<AccessSnapshot | null>(readStored());
  /** true بعد أول رد من السيرفر في هذه الصفحة (المحفوظة وحدها لا تكفي) */
  const loaded = ref(false);
  const loading = ref(false);
  let inFlight: Promise<void> | null = null;

  // ─── قيود الخطة (كما كانت) ───────────────────────────────────────────────
  const unrestricted = computed(() => snapshot.value?.plan.unrestricted ?? false);
  const status = computed(() => snapshot.value?.plan.status ?? null);
  const features = computed(() => snapshot.value?.plan.features ?? []);
  const quotas = computed<Record<string, QuotaUsage>>(
    () => snapshot.value?.plan.quotas ?? {},
  );

  // ─── الهوية والصلاحيات ───────────────────────────────────────────────────
  /** هل نعرف من المستخدم وما صلاحياته (محفوظة أو من السيرفر)؟ */
  const ready = computed(() => !!snapshot.value);
  const user = computed(() => snapshot.value?.user ?? null);
  const permissionSet = computed(
    () => new Set(snapshot.value?.permissions ?? []),
  );
  const version = computed(() => snapshot.value?.version ?? null);
  /** دوره «فريقه فقط»: إجراءات الشركة كلها تختفي (السيرفر يرفضها 403) */
  const teamScoped = computed(() => snapshot.value?.dataScope === "team");

  const applySnapshot = (data: AccessSnapshot) => {
    snapshot.value = data;
    loaded.value = true;
    store(data);
  };

  /** يطبّق قيود خطة جُلبت وحدها (يبقي الهوية والصلاحيات كما هي) */
  const apply = (data: AccessResponse | AccessSnapshot) => {
    if ("plan" in data) return applySnapshot(data);
    if (!snapshot.value) return;
    applySnapshot({ ...snapshot.value, plan: { ...data } });
  };

  const fetch = (force = false): Promise<void> => {
    if (loaded.value && !force) return Promise.resolve();
    if (inFlight) return inFlight;
    loading.value = true;
    inFlight = api
      .get<AccessSnapshot>("/auth/me")
      .then((res) => applySnapshot(res.data))
      .catch((error) => {
        // بلا إنترنت: تبقى النسخة المحفوظة
        console.error("Failed to load access data:", error);
      })
      .finally(() => {
        loading.value = false;
        inFlight = null;
      });
    return inFlight;
  };

  /**
   * بصمة الصلاحيات من ترويسة رد (X-Access-Version): اختلافها يعني أن السيرفر
   * يرى صلاحيات غير التي عندنا — نعيد الطلب.
   */
  const noteVersion = (serverVersion: string | null) => {
    if (!serverVersion || !snapshot.value || inFlight) return;
    if (serverVersion !== snapshot.value.version) void fetch(true);
  };

  const reset = () => {
    snapshot.value = null;
    loaded.value = false;
    loading.value = false;
    store(null);
  };

  return {
    snapshot,
    ready,
    user,
    permissionSet,
    version,
    teamScoped,
    unrestricted,
    status,
    features,
    quotas,
    loaded,
    loading,
    fetch,
    apply,
    noteVersion,
    reset,
  };
});
