// middleware/auth.global.ts
//
// الإقرار: من لم يوافق لا يدخل أي صفحة غير /disclaimer، ومن وافق لا يحتاجها.
// الحالة من لقطة الوصول (stores/access ← GET /auth/me). قبل معرفتها لا نحجب:
// الـ API يرفض أي طلب بـ DISCLAIMER_NOT_ACCEPTED، وهو خط الدفاع.
import { defineNuxtRouteMiddleware, navigateTo, useCookie } from "nuxt/app";
import { useAccessStore } from "@/stores/access";
import { DASHBOARD_PATH, DISCLAIMER_PATH, LOGIN_PATH } from "@/utils/auth";
import { SESSION_MARKER } from "@/utils/session";

export default defineNuxtRouteMiddleware((to) => {
  const hasSession =
    !!useCookie<string | null>(SESSION_MARKER).value ||
    !!useCookie<string | null>("stb_refresh_token").value;

  // بدون جلسة: صفحة الإقرار تحتاج تسجيل دخول، وباقي الصفحات يتولاها middleware/auth.ts
  if (!hasSession) {
    if (to.path === DISCLAIMER_PATH) return navigateTo(LOGIN_PATH);
    return;
  }

  // لقطة الوصول في المتصفح فقط (لوحة التحكم تُرسم فيه)
  if (import.meta.server) return;
  const user = useAccessStore().user;
  if (!user) return;

  // لم يوافق → لا يدخل أي صفحة غير /disclaimer
  if (!user.isDisclaimerAccepted && to.path !== DISCLAIMER_PATH) {
    return navigateTo(DISCLAIMER_PATH);
  }

  // وافق مسبقاً → لا حاجة لصفحة الإقرار
  if (user.isDisclaimerAccepted && to.path === DISCLAIMER_PATH) {
    return navigateTo(DASHBOARD_PATH);
  }
});
