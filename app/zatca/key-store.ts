// zatca/key-store.ts — حفظ مفتاح توقيع الشاشة مشفّراً
//
// المفتاح يُشفَّر بمفتاح AES غير قابل للاستخراج يعيش في قاعدة المتصفح: نسخ
// بيانات الشاشة لجهاز آخر لا يكفي لقراءته. في سياق غير آمن (http على الشبكة
// المحلية) لا يتيح المتصفح التشفير، فيُحفظ كما هو في قاعدة الشاشة.
import { posDb } from "@/pos/db";
import { fromBase64, toBase64 } from "./core";

export type SealedKey = { iv: string; data: string } | { plain: string };

const WRAP_KEY = "zatcaWrapKey";

const subtle = (): SubtleCrypto | null =>
  typeof crypto !== "undefined" ? (crypto.subtle ?? null) : null;

const wrapKey = async (create: boolean): Promise<CryptoKey | null> => {
  const api = subtle();
  if (!api) return null;
  const saved = await posDb.getMeta<CryptoKey>(WRAP_KEY);
  if (saved || !create) return saved;
  const key = await api.generateKey({ name: "AES-GCM", length: 256 }, false, [
    "encrypt",
    "decrypt",
  ]);
  await posDb.setRawMeta(WRAP_KEY, key);
  return key;
};

export const sealKey = async (text: string): Promise<SealedKey> => {
  try {
    const key = await wrapKey(true);
    if (!key) return { plain: text };
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = await subtle()!.encrypt(
      { name: "AES-GCM", iv },
      key,
      new TextEncoder().encode(text),
    );
    return { iv: toBase64(iv), data: toBase64(new Uint8Array(data)) };
  } catch {
    // متصفح لا يحفظ CryptoKey في قاعدته
    return { plain: text };
  }
};

/** null = لا يمكن قراءته (بيانات المتصفح تغيّرت): الشاشة تُربط من جديد */
export const openKey = async (sealed: SealedKey): Promise<string | null> => {
  if ("plain" in sealed) return sealed.plain;
  try {
    const key = await wrapKey(false);
    if (!key) return null;
    const data = await subtle()!.decrypt(
      { name: "AES-GCM", iv: fromBase64(sealed.iv) as BufferSource },
      key,
      fromBase64(sealed.data) as BufferSource,
    );
    return new TextDecoder().decode(data);
  } catch {
    return null;
  }
};
