// middleware/auth.ts
import { defineNuxtRouteMiddleware, navigateTo, useCookie } from "nuxt/app";
import { DASHBOARD_PATH, LOGIN_PATH, PUBLIC_ROUTES } from "@/utils/auth";
import { SESSION_MARKER } from "@/utils/session";

// ✅ يُسجَّل مرة واحدة فقط (كان يُضاف listener جديد مع كل تنقّل بين الصفحات)
let pageShowListenerRegistered = false;

export default defineNuxtRouteMiddleware((to) => {
  if (import.meta.client && !pageShowListenerRegistered) {
    pageShowListenerRegistered = true;
    window.addEventListener("pageshow", (event) => {
      if (event.persisted) {
        window.location.reload();
      }
    });
  }

  const isPublicRoute = PUBLIC_ROUTES.includes(to.path);

  // علامة الجلسة (بلا سر): توكن التجديد في كوكي HttpOnly لا تراه الصفحة، وأول
  // طلب يجدّد توكن الوصول به. علامة قديمة لجلسة انتهت: التجديد يُرفض فيُخرجه.
  // stb_refresh_token: جلسة قبل الكوكي HttpOnly تُرقّى مع أول تجديد
  const hasSession =
    !!useCookie<string | null>(SESSION_MARKER).value ||
    !!useCookie<string | null>("stb_refresh_token").value;

  // الطرد فقط إذا لم تكن هناك جلسة وكان المسار محمياً
  if (!hasSession && !isPublicRoute) {
    return navigateTo(LOGIN_PATH);
  }

  // إذا كان مسجلاً ويحاول دخول صفحة عامة -> حوّله للداشبورد
  if (hasSession && to.path.startsWith("/auth")) {
    return navigateTo(DASHBOARD_PATH);
  }
});
