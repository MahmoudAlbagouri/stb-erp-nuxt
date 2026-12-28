// composables/useApi.ts
import { useRuntimeConfig, useRouter } from "nuxt/app";
import type { ApiResponse } from "../types";
import { useAuthStore } from "../stores/auth";
import { useAccessStore } from "../stores/access";
import { LOGIN_PATH } from "../utils/auth";
import {
  canRefresh,
  refreshAccessToken,
  type RefreshOutcome,
} from "../utils/session";
import { saveBlob } from "../utils/download";
import { isCachedRead, isQueuedWrite } from "../offline/office-rules";
import { useToast } from "./useToast";
import { useOfficeStore } from "../stores/office";
import {
  HttpError,
  NetworkError,
  OFFLINE_MESSAGE,
  SERVER_BUSY_MESSAGE,
  useConnection,
} from "./useConnection";

type ResponseType = "json" | "blob";

/** بصمة صلاحيات صاحب الطلب كما يراها السيرفر (انظر stores/access) */
const ACCESS_VERSION_HEADER = "X-Access-Version";

/** ردود البروكسي حين يكون السيرفر خلفه متوقفاً (أثناء رفع نسخة جديدة مثلاً) */
const GATEWAY_STATUSES = [502, 503, 504];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

/** رسالة الخطأ من جسم الاستجابة (الباك إند يعيد { message }) */
const extractMessage = (body: unknown, fallback: string): string => {
  if (isRecord(body)) {
    // أخطاء التحقق تأتي قائمة (errors أو message كمصفوفة): نعرض أولها بدل
    // رسالة عامة لا تقول ما الخطأ
    for (const list of [body.errors, body.message]) {
      if (Array.isArray(list) && typeof list[0] === "string" && list[0]) {
        return list[0];
      }
    }
    // عطل غير متوقع في الخادم يصل بنص إنجليزي لا يفيد المستخدم
    if (body.message === "Internal server error") {
      return "حدث خطأ في الخادم — حاول مرة أخرى";
    }
    if (typeof body.message === "string" && body.message) return body.message;
  }
  if (typeof body === "string" && body) return body;
  return fallback;
};

export const useApi = () => {
  const config = useRuntimeConfig();
  const router = useRouter();
  const BASE_URL = config.public.apiBase;

  const connection = useConnection();

  /** توكن الوصول من ذاكرة الصفحة (stores/auth) */
  const currentToken = (): string | null => useAuthStore().accessToken;

  /** `token`: توكن جُدّد للتو */
  const getHeaders = (
    withAuth = true,
    isFormData = false,
    token: string | null = currentToken(),
  ): Record<string, string> => {
    const headers: Record<string, string> = {};
    if (!isFormData) headers["Content-Type"] = "application/json";
    if (withAuth && token) headers["Authorization"] = `Bearer ${token}`;
    return headers;
  };

  /**
   * fetch يميّز "لم نصل للسيرفر" عن "السيرفر رفض": الأول NetworkError برسالة
   * واضحة بدل "Failed to fetch"، ويُعلم شريط الاتصال. أي رد يعني أننا متصلون.
   */
  const reach = async (
    url: string,
    options: RequestInit,
  ): Promise<Response> => {
    let res: Response;
    try {
      // كوكي التجديد (HttpOnly على مسار /auth) يرافق طلبات المصادقة ويُحفظ منها
      res = await fetch(url, { credentials: "include", ...options });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        throw error;
      }
      connection.markOffline();
      throw new NetworkError(OFFLINE_MESSAGE);
    }
    connection.markOnline();
    // تغيّرت صلاحياتنا على السيرفر (دور، تفويض): نعيد تحميل لقطة الوصول
    if (import.meta.client) {
      useAccessStore().noteVersion(res.headers.get(ACCESS_VERSION_HEADER));
    }
    return res;
  };

  const readBody = async (response: Response): Promise<unknown> => {
    const contentType = response.headers.get("content-type");
    return contentType?.includes("application/json")
      ? response.json()
      : response.text();
  };

  const handleResponse = async <T>(
    response: Response,
  ): Promise<ApiResponse<T>> => {
    const data = await readBody(response);

    if (!response.ok) {
      // صفحة خطأ البروكسي (HTML) لا تُعرض للمستخدم كرسالة
      if (GATEWAY_STATUSES.includes(response.status)) {
        throw new NetworkError(SERVER_BUSY_MESSAGE);
      }
      throw new HttpError(
        extractMessage(data, `HTTP ${response.status}`),
        response.status,
      );
    }

    if (isRecord(data) && "success" in data) {
      return data as unknown as ApiResponse<T>;
    }

    return {
      success: true,
      message: "Success",
      statusCode: response.status,
      data: data as T,
    };
  };

  /**
   * تجديد توكن الوصول بكوكي التجديد (utils/session). واحد في اللحظة الواحدة لكل
   * الصفحة. على السيرفر (صفحات عامة) لا جلسة.
   */
  const refreshTokens = async (): Promise<RefreshOutcome> => {
    if (!import.meta.client) return { status: "rejected" };
    const outcome = await refreshAccessToken(BASE_URL);
    if (outcome.status === "refreshed") {
      useAuthStore().setAccessToken(outcome.accessToken);
    }
    return outcome;
  };

  /** السيرفر أنهى الجلسة: نخرج (مسودات النماذج تبقى ليجدها بعد الدخول) */
  const expireSession = (): never => {
    useAuthStore().logout({ expired: true });
    if (import.meta.client) router.push(LOGIN_PATH);
    throw new Error("انتهت الجلسة — سجّل الدخول من جديد");
  };

  const unavailable = (): never => {
    // الجلسة لم تنتهِ: تعذّر تجديدها الآن. المستخدم يبقى حيث هو بما كتبه
    throw new NetworkError(
      connection.state.value.offline ? OFFLINE_MESSAGE : SERVER_BUSY_MESSAGE,
    );
  };

  /**
   * بعد إعادة تحميل الصفحة لا توكن في الذاكرة: نجدّده قبل أول طلب بدل طلب
   * نعرف أنه سيُرفض بـ 401.
   */
  const withFreshToken = async (
    options: RequestInit,
    auth: boolean,
  ): Promise<RequestInit> => {
    if (!auth || !import.meta.client || currentToken() || !canRefresh()) {
      return options;
    }
    const outcome = await refreshTokens();
    if (outcome.status === "rejected") return expireSession();
    if (outcome.status === "unavailable") return unavailable();
    return {
      ...options,
      headers: {
        ...(options.headers as Record<string, string>),
        Authorization: `Bearer ${outcome.accessToken}`,
      },
    };
  };

  // ✅ التنفيذ الداخلي: يعيد الـ Response الخام بعد معالجة 401 (تجديد التوكن مرة واحدة)
  const send = async (
    path: string,
    options: RequestInit,
    auth: boolean,
    isRetry = false,
  ): Promise<Response> => {
    const prepared = isRetry ? options : await withFreshToken(options, auth);
    const res = await reach(`${BASE_URL}${path}`, prepared);

    if (res.status !== 401 || !auth || isRetry) return res;

    const outcome = await refreshTokens();
    if (outcome.status === "refreshed") {
      return send(
        path,
        {
          ...prepared,
          headers: {
            ...(prepared.headers as Record<string, string>),
            Authorization: `Bearer ${outcome.accessToken}`,
          },
        },
        auth,
        true,
      );
    }
    if (outcome.status === "unavailable") return unavailable();
    return expireSession();
  };

  const requestJson = async <T>(
    path: string,
    options: RequestInit,
    auth: boolean,
  ): Promise<ApiResponse<T>> =>
    handleResponse<T>(await send(path, options, auth));

  const requestFile = async (
    path: string,
    auth = true,
  ): Promise<{ blob: Blob; serverName: string | null }> => {
    const res = await send(
      path,
      { method: "GET", headers: getHeaders(auth) },
      auth,
    );
    if (!res.ok) {
      if (GATEWAY_STATUSES.includes(res.status)) {
        throw new NetworkError(SERVER_BUSY_MESSAGE);
      }
      const body = await readBody(res).catch(() => null);
      throw new Error(extractMessage(body, `HTTP ${res.status}`));
    }
    const disposition = res.headers.get("Content-Disposition") ?? "";
    const encoded = /filename\*=UTF-8''([^;]+)/i.exec(disposition)?.[1];
    const plain = /filename="?([^";]+)"?/i.exec(disposition)?.[1];
    const serverName = encoded ? decodeURIComponent(encoded) : (plain ?? null);
    return { blob: await res.blob(), serverName };
  };

  const requestBlob = async (path: string, auth = true): Promise<Blob> =>
    (await requestFile(path, auth)).blob;

  const jsonBody = (body: unknown): string | undefined =>
    body ? JSON.stringify(body) : undefined;

  // ============================================================
  // واجهة الاستخدام العامة (Public API)
  // ============================================================

  function get<T>(
    path: string,
    auth?: boolean,
    responseType?: "json",
  ): Promise<ApiResponse<T>>;
  function get(
    path: string,
    auth: boolean,
    responseType: "blob",
  ): Promise<Blob>;
  function get<T>(
    path: string,
    auth = true,
    responseType: ResponseType = "json",
  ): Promise<ApiResponse<T> | Blob> {
    return responseType === "blob"
      ? requestBlob(path, auth)
      : readJson<T>(path, auth);
  }

  /**
   * قراءة المكتب (المبيعات، المشتريات، المخزون، الأصناف): تُحفظ على الجهاز،
   * وبلا اتصال تُعاد آخر نسخة — وفوقها ما في طابور الحفظ (stores/office).
   */
  const readJson = async <T>(path: string, auth: boolean) => {
    const office =
      import.meta.client && auth && isCachedRead(path)
        ? useOfficeStore()
        : null;
    if (!office) {
      return requestJson<T>(
        path,
        { method: "GET", headers: getHeaders(auth) },
        auth,
      );
    }
    try {
      const res = await requestJson<T>(
        office.resolve(path),
        { method: "GET", headers: getHeaders(auth) },
        auth,
      );
      void office.remember(path, res.data);
      return { ...res, data: office.view(path, res.data) as T };
    } catch (error) {
      if (!(error instanceof NetworkError)) throw error;
      const hit = await office.recall(path);
      if (!hit) throw error;
      return {
        success: true,
        message: "offline",
        statusCode: 200,
        data: office.view(path, hit.body) as T,
      } satisfies ApiResponse<T>;
    }
  };

  /**
   * حفظ في المكتب: يُرسل بمفتاح عملية (لا يتكرر لو أُعيد)، وبلا اتصال أو خلف
   * عملية تنتظر يُحفظ في الطابور ويعود للصفحة بنسخة "بانتظار الرفع".
   */
  const writeJson = async <T>(
    method: "POST" | "PATCH" | "DELETE",
    path: string,
    body: unknown,
    auth: boolean,
    extraHeaders: Record<string, string> = {},
    /** ما يُعرض حتى يرد السيرفر لو حُفظت بلا اتصال (لا يُرسل) */
    preview?: Record<string, unknown>,
  ): Promise<ApiResponse<T>> => {
    const office =
      import.meta.client &&
      auth &&
      isQueuedWrite(path) &&
      !(body instanceof FormData)
        ? useOfficeStore()
        : null;
    const plain = (headers: Record<string, string> = {}) =>
      requestJson<T>(
        path,
        {
          method,
          headers: {
            ...getHeaders(auth, body instanceof FormData),
            ...headers,
          },
          body:
            method === "DELETE"
              ? undefined
              : body instanceof FormData
                ? body
                : jsonBody(body),
        },
        auth,
      );
    if (!office) return plain(extraHeaders);

    const op = office.prepare(method, path, body, preview);
    if (!office.hasWaiting()) {
      try {
        return await requestJson<T>(
          office.resolve(path),
          {
            method,
            headers: { ...getHeaders(auth), "Idempotency-Key": op.id },
            body:
              method === "DELETE" ? undefined : jsonBody(office.resolve(body)),
          },
          auth,
        );
      } catch (error) {
        if (!(error instanceof NetworkError)) throw error;
      }
    }
    const data = (await office.enqueue(op)) as T;
    // الصفحة تقول "تم الحفظ"؛ هذا يوضح أنه على الجهاز حتى يعود الاتصال
    useToast().info("حُفظ على هذا الجهاز — يُرفع للسيرفر حين يعود الاتصال");
    return { success: true, message: "queued", statusCode: 202, data };
  };

  /** للطابور: يرسل عملية محفوظة كما هي بمفتاحها ويعيد ما في data */
  const sendQueued = async (request: {
    method: "POST" | "PATCH" | "DELETE";
    path: string;
    body: unknown;
    key: string;
  }) =>
    (
      await requestJson<unknown>(
        request.path,
        {
          method: request.method,
          headers: { ...getHeaders(true), "Idempotency-Key": request.key },
          body:
            request.method === "DELETE" ? undefined : jsonBody(request.body),
        },
        true,
      )
    ).data;

  /** `headers`: ترويسات إضافية (الدخول: شكل التوكن وطريقة تسليم التجديد) */
  const post = <T>(
    path: string,
    body?: unknown,
    auth = true,
    headers?: Record<string, string>,
    preview?: Record<string, unknown>,
  ) => writeJson<T>("POST", path, body, auth, headers, preview);

  const patch = <T>(
    path: string,
    body?: unknown,
    auth = true,
    preview?: Record<string, unknown>,
  ) => writeJson<T>("PATCH", path, body, auth, undefined, preview);

  const del = <T>(path: string, auth = true) =>
    writeJson<T>("DELETE", path, undefined, auth);

  /**
   * ✅ المسار الموحّد لتنزيل الملفات (تقارير Excel/PDF): جلب + تحقق + حفظ.
   * `fileName` بالامتداد.
   */
  /**
   * تنزيل ملف باسم [fileName]، أو باسمه من السيرفر مع `preferServerName` (ملفات
   * البنوك: اسمها جزء من الصيغة ويفحصه البنك)
   */
  const download = async (
    path: string,
    fileName: string,
    options: { preferServerName?: boolean } = {},
  ): Promise<void> => {
    const { blob, serverName } = await requestFile(path);
    if (blob.size === 0) throw new Error("الملف المستلم فارغ أو تالف");
    saveBlob(blob, (options.preferServerName && serverName) || fileName);
  };

  /**
   * اتصال بث (Server-Sent Events) بجلسة المستخدم: fetch بدل EventSource لأنه
   * يحمل ترويسة Authorization ويجدّد التوكن عند 401 كباقي الطلبات. يعيد
   * الاستجابة مفتوحة؛ قراءتها وإغلاقها (signal) على المستدعي.
   */
  const openStream = async (
    path: string,
    signal: AbortSignal,
  ): Promise<Response> => {
    const res = await send(
      path,
      {
        method: "GET",
        headers: { ...getHeaders(true), Accept: "text/event-stream" },
        signal,
      },
      true,
    );
    if (!res.ok || !res.body) {
      if (GATEWAY_STATUSES.includes(res.status)) {
        throw new NetworkError(SERVER_BUSY_MESSAGE);
      }
      throw new Error(`HTTP ${res.status}`);
    }
    return res;
  };

  // refreshSession: تجديد الجلسة قبل أن يُرفض طلب (plugins/session-refresh)
  return {
    get,
    post,
    patch,
    del,
    download,
    openStream,
    sendQueued,
    refreshSession: refreshTokens,
  };
};
