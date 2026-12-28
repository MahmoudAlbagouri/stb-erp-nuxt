// utils/entry.ts — ما تشترك فيه صفحات إدخال المستندات (شراء، بيع، أوامر)

/** ملاحظة قبل الاعتماد؛ `line` مفتاح السطر الذي تخصه */
export interface EntryNote {
  key: string;
  text: string;
  line?: number | null;
}

/** سطر في ملخص المراجعة */
export interface EntryRow {
  label: string;
  value: string | undefined;
  grand?: boolean;
}

/** صنف يُضاف دفعة واحدة مع غيره (لصق، أصناف سابقة، نسخ) */
export interface EntryItem {
  productId: string;
  /** null = الوحدة المعتادة */
  unitId?: string | null;
  quantity: number | "";
  /** بدونه: السعر المقترح */
  unitPrice?: number | "";
  discount?: number | "";
}

/** صنف تعامل به الطرف من قبل: آخر سعر وكمية */
export interface KnownItem {
  productId: string;
  name: string;
  sku: string;
  unitId: string;
  unitName: string | null;
  unitPrice: number;
  pricesIncludeTax: boolean;
  quantity: number;
  invoiceDate: string;
}

/** أُنشئ بلا اتصال ولم يصل السيرفر بعد: لا يُسأل السيرفر عنه */
export const isTempId = (id: string | null | undefined): boolean =>
  !!id?.startsWith("tmp-");

export const addDays = (date: string, days: number): string => {
  const result = new Date(`${date}T00:00:00Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
};

/**
 * الماسح أسرع من الشبكة: كل إضافة تنتظر ما قبلها، فلا يتكرر سطر ولا ينقلب
 * ترتيب.
 */
export const createQueue = () => {
  let tail: Promise<unknown> = Promise.resolve();
  return <T>(job: () => Promise<T>): Promise<T> => {
    const run = tail.then(job);
    tail = run.catch(() => {});
    return run;
  };
};

/** مشكلة في سطر: save تمنع الحفظ، post تمنع الاعتماد، warn للمراجعة فقط */
export interface EntryProblem {
  key: string;
  text: string;
  line: number | null;
  level: "save" | "post" | "warn";
}

/** مستند سابق لنفس الطرف (في العمود الجانبي، لنسخ أصنافه) */
export interface RecentDoc {
  id: string;
  date: string;
  total: number;
}

/** قيمة نصية من رابط الصفحة ("" إن غابت أو تكررت) */
export const queryText = (value: unknown): string =>
  typeof value === "string" ? value : "";
