// utils/qr.ts — رمز QR للمستند المطبوع
import QRCode from "qrcode";

/**
 * رمز هيئة الزكاة في المرحلة الثانية يحمل التوقيع والشهادة، فهو أكثف بكثير من
 * الخمسة حقول: يُرسم بنقاط كاملة الحجم وبأقل تصحيح خطأ ليبقى مقروءاً بعد
 * الطباعة الحرارية، ويأخذ مساحة أكبر على الورق.
 */
const DENSE_FROM = 200;
const DENSE_SCALE = 6;

export const isDenseQr = (code?: string | null): boolean =>
  (code?.length ?? 0) >= DENSE_FROM;

export const qrDataUrl = (code: string): Promise<string> =>
  QRCode.toDataURL(
    code,
    isDenseQr(code)
      ? { margin: 1, scale: DENSE_SCALE, errorCorrectionLevel: "L" }
      : { margin: 1, width: 180 },
  );
