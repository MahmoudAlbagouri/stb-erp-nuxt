// utils/support.ts — وضع الدعم: مالك النظام يعمل داخل شركة محددة.
//
// الشركة محفوظة على جلسة المالك في السيرفر (POST /auth/support/:id ثم
// DELETE /auth/support): كل تجديد يصدر توكن دعم لها، وإعادة تحميل الصفحة تبقيه
// داخلها، وإلغاء الجلسة ينهيه. الواجهة تعرف الشركة من لقطة الوصول (/auth/me).

/** الشركة التي يعمل مالك النظام داخلها الآن */
export interface SupportTarget {
  tenantId: string;
  companyName: string;
}
