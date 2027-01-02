// stores/auth.ts
//
// الجلسة والهوية في الواجهة:
// - توكن الوصول في ذاكرة الصفحة فقط (لا كوكي ولا تخزين): ثغرة XSS لا تجد ما
//   تسرقه بعد إغلاق الصفحة، وتوكن التجديد في كوكي HttpOnly (utils/session).
// - الهوية والصلاحيات من لقطة الوصول (stores/access ← GET /auth/me)، لا من
//   التوكن: التوكن هوية خفيفة، والسيرفر يحسب الصلاحيات مع كل طلب.
import { defineStore, getActivePinia } from "pinia";
import { useRouter, useRuntimeConfig } from "nuxt/app";
import { computed, ref } from "vue";
import { useApi } from "../composables/useApi";
import {
  DASHBOARD_PATH,
  DISCLAIMER_PATH,
  LOGIN_PATH,
  decodeJwt,
} from "../utils/auth";
import {
  WEB_AUTH_HEADERS,
  canRefresh,
  clearSessionMarker,
  revokeWebSession,
  setSessionMarker,
} from "../utils/session";
import { getErrorMessage } from "../utils/errors";
import { getCountry } from "../utils/countries";
import { clearFormDrafts } from "../utils/form-drafts";
import { fallbackTax, type TaxView } from "../utils/tax";
import { useAccessStore } from "./access";
import type {
  AuthTokens,
  ChangePasswordPayload,
  ChangePasswordResult,
  LoginPayload,
  RegisterPayload,
  DecodedToken,
} from "@/types";

/** دولة الشركة وعملتها وتوقيتها كما تحفظها شاشة الكاشير على الجهاز */
export interface DeviceLocale {
  country: string;
  currency: string;
  timezone: string;
  /** غائب في بيانات محفوظة قبل هذه النسخة، أو من سيرفر أقدم */
  tax?: TaxView;
}

export const useAuthStore = defineStore("auth", () => {
  const api = useApi();
  const router = useRouter();
  const access = useAccessStore();

  // --- State ---
  /** توكن الوصول (ربع ساعة) — في الذاكرة فقط */
  const accessToken = ref<string | null>(null);
  const loading = ref(false);
  const error = ref<string | null>(null);

  /** حمولة التوكن الحالي: انتهاؤه (exp/iat) وهوية احتياطية قبل وصول اللقطة */
  const decodedToken = computed(() =>
    accessToken.value ? decodeJwt<DecodedToken>(accessToken.value) : null,
  );

  // --- Computed ---
  /**
   * للصفحة جلسة: توكن في الذاكرة، أو لقطة وصول محفوظة (بعد إعادة تحميل الصفحة
   * لا توكن حتى يجدّده أول طلب بالكوكي HttpOnly — والصلاحيات من اللقطة).
   */
  const isAuthenticated = computed(() => !!accessToken.value || access.ready);

  /** هل يمكن تجديد الجلسة (علامة جلسة أو جلسة قديمة تنتظر الترقية)؟ */
  const hasSession = (): boolean =>
    !!accessToken.value || (import.meta.client && canRefresh());

  const me = computed(() => access.user);
  const userId = computed(
    () => me.value?.id ?? decodedToken.value?.sub ?? null,
  );
  const tenantId = computed(
    () => me.value?.tenantId ?? decodedToken.value?.tenantId ?? null,
  );
  const isSuperAdmin = computed(
    () => me.value?.isSuperAdmin ?? decodedToken.value?.isSuperAdmin ?? false,
  );
  const isSystemAdmin = computed(
    () =>
      me.value?.isSystemAdmin ?? decodedToken.value?.isSystemAdmin ?? false,
  );
  // ✅ حالة الإقرار (غياب المعلومة = لم يوافق)
  const isDisclaimerAccepted = computed(
    () =>
      (me.value?.isDisclaimerAccepted ??
        decodedToken.value?.isDisclaimerAccepted) === true,
  );
  const employeeId = computed(
    () =>
      me.value?.employeeId ?? decodedToken.value?.employeeId ?? undefined,
  );
  const role = computed(() => me.value?.role ?? null);
  /** أسماء الصلاحيات كما يحسبها السيرفر الآن (stores/access) */
  const permissions = computed(() => access.snapshot?.permissions ?? []);

  /** الشركة المفتوحة في وضع الدعم، أو null خارج وضع الدعم */
  const supportTenant = computed(() => access.snapshot?.support ?? null);

  // ✅ دولة الشركة وعملتها ومنطقتها الزمنية.
  //
  // شاشة الكاشير تعمل بلا جلسة (التوكن ينتهي بعد 15 دقيقة بلا إنترنت): تضع
  // هنا دولة الشركة المحفوظة على الجهاز، ولها الأولوية ما دامت الشاشة مفتوحة
  const deviceLocale = ref<DeviceLocale | null>(null);
  const setDeviceLocale = (locale: DeviceLocale | null) => {
    deviceLocale.value = locale;
  };
  const locale = computed(
    (): Partial<DeviceLocale> =>
      deviceLocale.value ??
      access.snapshot?.locale ?? {
        country: decodedToken.value?.country,
        currency: decodedToken.value?.currency,
        timezone: decodedToken.value?.timezone,
      },
  );

  const country = computed(() => getCountry(locale.value.country).code);
  const currency = computed(
    () => locale.value.currency ?? getCountry(country.value).currency,
  );
  const timezone = computed(
    () => locale.value.timezone ?? getCountry(country.value).timezone,
  );

  /** الرقم الضريبي ومسميات الفاتورة والربط الحكومي في دولة الشركة */
  const tax = computed(() => locale.value.tax ?? fallbackTax(country.value));

  // --- Session ---
  /** توكن جديد (دخول، تجديد، إقرار، وضع الدعم) */
  const setAccessToken = (token: string | null) => {
    accessToken.value = token;
    if (token) setSessionMarker();
  };

  const clearAuth = () => {
    accessToken.value = null;
    clearSessionMarker();
  };

  // ✅ التوجيه بعد الدخول/التسجيل حسب حالة الإقرار
  const goAfterAuth = () => {
    router.push(isDisclaimerAccepted.value ? DASHBOARD_PATH : DISCLAIMER_PATH);
  };

  /** ينفّذ طلب مصادقة مع إدارة موحّدة لحالتي loading / error */
  const runAuthAction = async <T>(
    action: () => Promise<T>,
    fallbackMessage: string,
  ): Promise<T> => {
    loading.value = true;
    error.value = null;
    try {
      return await action();
    } catch (e) {
      error.value = getErrorMessage(e, fallbackMessage);
      throw e;
    } finally {
      loading.value = false;
    }
  };

  /**
   * بعد دخول أو تسجيل: التوكن ثم لقطة الوصول قبل أي انتقال — فالصفحة الأولى
   * تُرسم بصلاحياتها الصحيحة بلا وميض.
   */
  const startSession = async (tokens: AuthTokens) => {
    if (!tokens?.accessToken) {
      throw new Error("لم يصل توكن الدخول من السيرفر — حاول مرة أخرى");
    }
    resetAllStores();
    setAccessToken(tokens.accessToken);
    await access.fetch(true);
    if (!access.ready) {
      clearAuth();
      throw new Error("تعذر تحميل صلاحياتك — تحقق من الاتصال وحاول مرة أخرى");
    }
  };

  // --- Actions ---
  const login = (payload: LoginPayload) =>
    runAuthAction(async () => {
      const res = await api.post<AuthTokens>(
        "/auth/login",
        payload,
        false,
        WEB_AUTH_HEADERS,
      );
      await startSession(res.data);
      goAfterAuth();
    }, "خطأ في تسجيل الدخول");

  /** رُفض رفع الشعار عند التسجيل (الحساب أُنشئ): الملف الشخصي يعرض تنبيهاً */
  const logoFailed = ref(false);

  // ✅ التسجيل يعيد توكن الوصول: نبدأ الجلسة ونوجّه المستخدم لمرحلة الإقرار.
  // الشعار (اختياري) يُرفع بعدها بتوكن المدير الجديد — فشله لا يُلغي التسجيل
  const register = (payload: RegisterPayload, logo: string | null = null) =>
    runAuthAction(async () => {
      const res = await api.post<AuthTokens>(
        "/auth/register",
        payload,
        false,
        WEB_AUTH_HEADERS,
      );
      await startSession(res.data);
      if (logo) {
        await api.patch("/tenants/me/logo", { logo }).catch(() => {
          logoFailed.value = true;
        });
      }
      goAfterAuth();
    }, "خطأ في إنشاء الحساب");

  // ✅ قبول الإقرار: توكن جديد ولقطة جديدة (isDisclaimerAccepted = true) ثم الداشبورد
  const acceptDisclaimer = () =>
    runAuthAction(async () => {
      const res = await api.post<AuthTokens>("/auth/accept-disclaimer", {});
      setAccessToken(res.data.accessToken);
      await access.fetch(true);
      await router.push(DASHBOARD_PATH);
    }, "تعذر تسجيل الإقرار، حاول مرة أخرى");

  const forgotPassword = (email: string) =>
    runAuthAction(async () => {
      await api.post("/auth/forgot-password", { email }, false);
    }, "حدث خطأ أثناء إرسال الرمز");

  const resetPassword = (email: string, code: string, newPassword: string) =>
    runAuthAction(async () => {
      await api.post(
        "/auth/reset-password",
        { email, code, newPassword },
        false,
      );
      router.push(`${LOGIN_PATH}?reset=success`);
    }, "فشل تغيير كلمة المرور");

  /**
   * تغيير كلمة المرور من الملف الشخصي بالحالية: هذه الصفحة تبقى داخلة وباقي
   * الأجهزة تخرج. خارج runAuthAction: لا يمسّ loading/error صفحات الدخول.
   */
  const changePassword = async (payload: ChangePasswordPayload) =>
    (await api.post<ChangePasswordResult>("/auth/change-password", payload))
      .data;

  /**
   * ✅ تفريغ كل المتاجر المُفعّلة تلقائياً (أي store يعرّف reset) بدل قائمة
   * يدوية كانت تنسى المتاجر الجديدة — حتى لا تبقى بيانات شركة سابقة في
   * الذاكرة بعد تسجيل الخروج.
   */
  const resetAllStores = () => {
    const pinia = getActivePinia() as
      | { _s?: Map<string, { $id: string; reset?: () => void }> }
      | undefined;
    pinia?._s?.forEach((store) => {
      if (store.$id !== "auth" && typeof store.reset === "function") {
        store.reset();
      }
    });
  };

  /**
   * وضع الدعم: يدخل مالك النظام شركة ويعمل داخلها بصلاحيات مديرها. الشركة
   * تُحفظ على جلسته في السيرفر: التجديد وإعادة التحميل يبقيانه داخلها.
   */
  const enterSupport = async (targetTenantId: string) => {
    const res = await api.post<{ accessToken: string }>(
      `/auth/support/${targetTenantId}`,
      {},
    );
    setAccessToken(res.data.accessToken);
    // تحميل كامل: لا يبقى في الذاكرة شيء من حساب المالك أو شركة سابقة
    access.reset();
    window.location.assign(DASHBOARD_PATH);
  };

  /** الخروج من وضع الدعم والعودة لحساب مالك النظام */
  const exitSupport = async () => {
    await api.del("/auth/support").catch(() => {
      // بلا إنترنت: يبقى داخلها حتى يعود الاتصال ويضغط من جديد
    });
    access.reset();
    window.location.assign("/dashboard/companies");
  };

  /**
   * `expired`: السيرفر أنهى الجلسة (لا المستخدم) — مسودات النماذج تبقى ليجدها
   * حين يدخل من جديد. الخروج بإرادته يمسحها: لا تبقى لمن يستخدم الجهاز بعده.
   */
  const logout = (options: { expired?: boolean } = {}) => {
    if (!options.expired) {
      if (import.meta.client) {
        revokeWebSession(useRuntimeConfig().public.apiBase);
      }
      clearFormDrafts();
    }
    resetAllStores();
    clearAuth();
    if (import.meta.client && !options.expired) {
      // تحميل كامل: لا يبقى في الذاكرة توكن ولا مؤقّت تجديد ولا بيانات الشركة
      window.location.replace(LOGIN_PATH);
      return;
    }
    router.push(LOGIN_PATH);
  };

  return {
    accessToken,
    decodedToken,
    userId,
    tenantId,
    role,
    permissions,
    employeeId,
    country,
    currency,
    timezone,
    tax,
    setDeviceLocale,
    loading,
    error,
    isAuthenticated,
    hasSession,
    isSuperAdmin,
    isSystemAdmin,
    isDisclaimerAccepted,
    setAccessToken,
    supportTenant,
    enterSupport,
    exitSupport,
    login,
    register,
    logoFailed,
    acceptDisclaimer,
    logout,
    forgotPassword,
    resetPassword,
    changePassword,
  };
});
