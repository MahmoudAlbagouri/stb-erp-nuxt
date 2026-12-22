<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
  <ToastContainer />
  <!-- مستند تُطبعه أو تُصدّره أي صفحة (usePrinter) -->
  <PrintHost />

  <!-- ✦ خلفية متحركة واحدة على canvas (الرئيسية وشاشات الدخول فقط) -->
  <StbBackdrop />
</template>

<script setup lang="ts">
import { useTheme } from "@/composables/useTheme";

// الجلسة تُستعاد بلا خطوة هنا: لقطة الوصول المحفوظة تُقرأ عند إنشاء متجرها،
// وتوكن الوصول يجدّده plugins/session-refresh (أو أول طلب) بكوكي التجديد

// ✅ الوضع الداكن/الفاتح على <html> (من الـ cookie — يعمل على السيرفر أيضاً)
useTheme().applyTheme();
</script>

<style>
/* المحتوى فوق الخلفية المتحركة (z-index 0 في StbBackdrop) */
#__nuxt > .layout,
#__nuxt > [data-v-app] {
  position: relative;
  z-index: 1;
}
</style>
