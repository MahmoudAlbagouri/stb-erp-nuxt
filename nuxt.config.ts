import { defineNuxtConfig } from "nuxt/config";

export default defineNuxtConfig({
  compatibilityDate: "2025-07-15",
  devtools: { enabled: true },

  // هذا المجلد هو الجذر الجديد لكل شيء
  srcDir: "app/",

  modules: [
    // المسار هنا يجب أن يكون نسبياً من داخل app/
    ["@pinia/nuxt", { storesDirs: ["./stores/**"] }],
  ],

  // استخدام @ يشير تلقائياً إلى داخل مجلد app/
  // شريط التمرير (plugins/scrollbars.client.ts) قبل أنماطنا: _scrollbars.scss يعدّله
  css: ["overlayscrollbars/overlayscrollbars.css", "@/assets/scss/main.scss"],

  vite: {
    css: {
      preprocessorOptions: {
        scss: {
          additionalData: `@use "@/assets/scss/_variables.scss" as *;`,
        },
      },
    },
    optimizeDeps: {
      include: [
        "@vue/devtools-core",
        "@vue/devtools-kit",
        "@vueuse/core",
        "pinia",
        // محرك التصدير صورة/PDF (utils/doc-export.ts): يُحمَّل عند أول تصدير
        "jspdf",
        "modern-screenshot",
      ],
    },
  },

  // شاشة الكاشير تُرسم في المتصفح فقط: هيكلها ثابت فيخزّنه الـ service worker
  // (public/sw.js) ويفتحها بلا إنترنت، وبياناتها كلها من IndexedDB لا من السيرفر
  routeRules: {
    "/pos/**": { ssr: false },
    "/pos": { ssr: false },
    // شاشة الطيار: رابطه وأوردراته وطابوره محفوظة في متصفح جواله، وتفتح
    // بلا إنترنت مثل الكاشير
    "/driver": { ssr: false },
    // تتبع العميل: صفحة عامة برابط الأوردر، بياناتها من السيرفر وقت الفتح
    "/track/**": { ssr: false },
    // شاشة العدّ: جرد بالباركود داخل المخزن، يعمل بلا إنترنت (IndexedDB)
    "/stocktake/**": { ssr: false },
    // الشاشة الميدانية للمزارع: المزرعة وطابور ما سُجّل في IndexedDB (stb-field)
    "/field": { ssr: false },
    // المكتب أونلاين وأوفلاين (stores/office): هيكل واحد يخزّنه الـ service
    // worker لكل صفحاته، وبياناته من آخر نسخة محفوظة وطابور الحفظ
    "/dashboard/sales": { ssr: false },
    "/dashboard/sales/**": { ssr: false },
    "/dashboard/purchasing": { ssr: false },
    "/dashboard/purchasing/**": { ssr: false },
    "/dashboard/inventory": { ssr: false },
    "/dashboard/inventory/**": { ssr: false },
    "/dashboard/products": { ssr: false },
    "/dashboard/products/**": { ssr: false },
    // كل ما خلف الدخول يُرسم في المتصفح: توكن الوصول في ذاكرة الصفحة وتوكن
    // التجديد في كوكي HttpOnly على مسار /auth للـ API — سيرفر الواجهة لا يرى
    // أياً منهما (ولا بيانات تُجلب عليه أصلاً). الصفحات العامة تبقى SSR.
    "/dashboard": { ssr: false },
    "/dashboard/**": { ssr: false },
    "/disclaimer": { ssr: false },
    "/kitchen": { ssr: false },
  },

  // بقية الإعدادات (head, runtimeConfig) صحيحة ولا تحتاج تعديل
  app: {
    head: {
      charset: "utf-8",
      viewport: "width=device-width, initial-scale=1",
      title: "STB ERP - نظام إدارة المؤسسات",
      // data-overlayscrollbars-initialize: شريط الصفحة الأصلي مخفي من أول رسم
      // حتى يحل محله شريط plugins/scrollbars (بدل أن يظهر ثم يُستبدل)
      htmlAttrs: {
        lang: "ar",
        dir: "rtl",
        "data-overlayscrollbars-initialize": "",
      },
      bodyAttrs: { "data-overlayscrollbars-initialize": "" },
      link: [
        // الخط مستضاف محلياً (assets/scss/_fonts.scss): لا طلب لخادم خارجي يؤخر
        // أول رسم، ويعمل بلا إنترنت. نحمّل مسبقاً الوزن الأكثر استخداماً فقط
        {
          rel: "preload",
          href: "/fonts/plex-arabic-arabic-400.woff2",
          as: "font",
          type: "font/woff2",
          crossorigin: "",
        },
        { rel: "icon", type: "image/x-icon", href: "/favicon.ico" },
      ],
    },
  },

  runtimeConfig: {
    public: {
      apiBase:
        process.env.NUXT_PUBLIC_API_BASE || "https://erp.api.stblink.com",
    },
  },
});
