// utils/session.ts — جلسة الويب: تجديد توكن الوصول بكوكي HttpOnly.
//
// توكن الوصول (ربع ساعة) في ذاكرة الصفحة فقط (stores/auth)، وتوكن التجديد في
// كوكي HttpOnly يضعه السيرفر على مسار /auth — لا يقرؤه JavaScript، فثغرة XSS
// لا تسرق جلسة. الصفحة تعرف أن لها جلسة من "علامة" بلا سر (stb_session) تقرؤها
// الـ middleware، وتحصل على توكن وصول بطلب /auth/refresh يحمل الكوكي.
//
// كل التبويبات تتشارك الكوكي، ولكل تبويب توكنه في ذاكرته.

export const SESSION_MARKER = "stb_session";
/** عمر العلامة = أطول عمر لجلسة الويب على السيرفر (7 أيام تمتد مع كل تجديد) */
const MARKER_MAX_AGE = 60 * 60 * 24 * 7;

/** الكوكيز القديمة (التوكنات كانت تُقرأ من JavaScript) — تُمسح بعد الترقية */
const LEGACY_ACCESS_COOKIE = "stb_access_token";
const LEGACY_REFRESH_COOKIE = "stb_refresh_token";
const LEGACY_SUPPORT_COOKIE = "stb_support";

/** ترويسات الدخول: توكن هوية خفيف، وتوكن التجديد في كوكي HttpOnly */
export const WEB_AUTH_HEADERS = {
  "X-Auth-Version": "2",
  "X-Auth-Transport": "cookie",
} as const;

/** مسارات الكوكي على السيرفر تشترطها (لا يجدّد موقع آخر جلسة أحد) */
export const WEB_REQUEST_HEADERS = { "X-Requested-With": "stb-web" } as const;

/**
 * rejected وحدها تُخرج المستخدم: السيرفر قال صراحة إن الجلسة انتهت.
 * unavailable (النت انقطع، أو السيرفر يُعاد تشغيله) تُبقيه حيث هو بما كتبه.
 */
export type RefreshOutcome =
  | { status: "refreshed"; accessToken: string }
  | { status: "rejected" }
  | { status: "unavailable" };

export function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const entry = document.cookie
    .split("; ")
    .find((part) => part.startsWith(`${name}=`));
  if (!entry) return null;
  try {
    return decodeURIComponent(entry.slice(name.length + 1)) || null;
  } catch {
    return null;
  }
}

function writeCookie(name: string, value: string, maxAge: number): void {
  if (typeof document === "undefined") return;
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${name}=${value}; Max-Age=${maxAge}; path=/; SameSite=Lax${secure}`;
}

export const hasSessionMarker = (): boolean => !!readCookie(SESSION_MARKER);
export const setSessionMarker = (): void =>
  writeCookie(SESSION_MARKER, "1", MARKER_MAX_AGE);
export const clearSessionMarker = (): void => {
  writeCookie(SESSION_MARKER, "", 0);
  clearLegacyCookies();
};

/** توكن تجديد قديم (قبل الكوكي HttpOnly): يُرقّى مرة واحدة بلا خروج */
const legacyRefreshToken = (): string | null =>
  readCookie(LEGACY_REFRESH_COOKIE);

function clearLegacyCookies(): void {
  for (const name of [
    LEGACY_ACCESS_COOKIE,
    LEGACY_REFRESH_COOKIE,
    LEGACY_SUPPORT_COOKIE,
  ]) {
    if (readCookie(name)) writeCookie(name, "", 0);
  }
}

/** هل للمتصفح جلسة يمكن تجديدها (علامة، أو جلسة قديمة تنتظر الترقية)؟ */
export const canRefresh = (): boolean =>
  hasSessionMarker() || !!legacyRefreshToken();

/**
 * تجديد واحد في اللحظة الواحدة لكل الصفحة: عشرة طلبات انتهى توكنها معاً، أو
 * طبقة الكاشير وطبقة المكتب، تنتظر نفس التجديد.
 */
let refreshing: Promise<RefreshOutcome> | null = null;

export function refreshAccessToken(baseUrl: string): Promise<RefreshOutcome> {
  refreshing ??= requestRefresh(baseUrl).finally(() => {
    refreshing = null;
  });
  return refreshing;
}

async function requestRefresh(baseUrl: string): Promise<RefreshOutcome> {
  const legacy = hasSessionMarker() ? null : legacyRefreshToken();
  if (!hasSessionMarker() && !legacy) return { status: "rejected" };

  let res: Response;
  try {
    res = await fetch(`${baseUrl}/auth/refresh`, {
      method: "POST",
      credentials: "include",
      headers: {
        ...WEB_REQUEST_HEADERS,
        // جلسة قديمة: توكنها في الترويسة، ونطلب ترقيتها للكوكي والتوكن الخفيف
        ...(legacy
          ? { ...WEB_AUTH_HEADERS, Authorization: `Bearer ${legacy}` }
          : {}),
      },
    });
  } catch {
    return { status: "unavailable" };
  }
  // 401 جلسة منتهية أو ملغاة، 403 الحساب أُوقف (أو طلب من خارج الصفحة)
  if (res.status === 401 || res.status === 403) {
    clearSessionMarker();
    return { status: "rejected" };
  }
  if (!res.ok) return { status: "unavailable" };

  const body = (await res.json().catch(() => null)) as {
    data?: { accessToken?: string };
    accessToken?: string;
  } | null;
  const accessToken = body?.data?.accessToken ?? body?.accessToken;
  if (!accessToken) return { status: "unavailable" };

  setSessionMarker();
  if (legacy) clearLegacyCookies();
  return { status: "refreshed", accessToken };
}

/** يلغي الجلسة على السيرفر ويمسح كوكي التجديد. keepalive: يكتمل والصفحة تنتقل */
export function revokeWebSession(baseUrl: string): void {
  const legacy = legacyRefreshToken();
  fetch(`${baseUrl}/auth/logout`, {
    method: "POST",
    credentials: "include",
    keepalive: true,
    headers: {
      ...WEB_REQUEST_HEADERS,
      ...(legacy ? { Authorization: `Bearer ${legacy}` } : {}),
    },
  }).catch(() => {
    // بلا إنترنت: الجلسة تنتهي وحدها بانتهاء عمرها
  });
}
