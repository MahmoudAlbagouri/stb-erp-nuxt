// types/print.ts — نموذج المستند المطبوع: وصف واحد لأي فاتورة أو سند أو كشف أو
// تقرير، يرسمه PrintDocument بثلاثة مقاسات (A4 وحراري 80مم و58مم)، ويُطبع أو
// يُصدَّر صورة أو PDF من نفس الرسم (utils/doc-export.ts).

/** مقاس الورق: A4، أو بكرة حرارية بعرض 80مم أو 58مم وطول المستند */
export type PrintPaper = "a4" | "80mm" | "58mm";

/** ما يفعله زر الطباعة بالمستند */
export type PrintAction = "print" | "image" | "pdf" | "share";

/** نوع القيمة: يحدد تنسيقها واتجاهها (الأرقام والمبالغ والتواريخ من اليسار) */
export type PrintValueType =
  | "text"
  | "money"
  | "number"
  | "percent"
  | "date"
  | "datetime"
  | "code";

export type PrintValue = string | number | null | undefined;

export interface PrintField {
  label: string;
  value: PrintValue;
  type?: PrintValueType;
  /** سطر بارز (الإجمالي، المستحق) */
  strong?: boolean;
}

export interface PrintColumn {
  key: string;
  label: string;
  type?: PrintValueType;
  /**
   * على الورق الحراري الضيق يتحول الجدول العريض إلى بطاقات: العمود primary
   * عنوان البطاقة، وhidden لا يُطبع حرارياً، والباقي سطور «اسم: قيمة»
   */
  thermal?: "primary" | "hidden";
  /** عرض العمود على A4 (مثل "35%") */
  width?: string;
}

export interface PrintTableSection {
  kind: "table";
  title?: string;
  columns: PrintColumn[];
  rows: Record<string, PrintValue>[];
  /** سطر الإجماليات أسفل الجدول (مفاتيحه مفاتيح الأعمدة) */
  totals?: Record<string, PrintValue> | null;
  /** نص الجدول الفارغ */
  empty?: string;
}

export interface PrintFieldsSection {
  kind: "fields";
  title?: string;
  items: PrintField[];
}

/** صندوق الإجماليات: سطور «اسم ... قيمة»، والبارز منها بخط أكبر */
export interface PrintSummarySection {
  kind: "summary";
  items: PrintField[];
}

export interface PrintTextSection {
  kind: "text";
  text: string;
  /** warning: إطار بارز (مسودة، ملغى، تنبيه) */
  tone?: "normal" | "warning";
}

export interface PrintSignaturesSection {
  kind: "signatures";
  labels: string[];
}

export type PrintSection =
  | PrintTableSection
  | PrintFieldsSection
  | PrintSummarySection
  | PrintTextSection
  | PrintSignaturesSection;

/** الفرع المطبوع منه: عنوانه وهاتفه بدل عنوان الشركة إن أُدخلا */
export interface PrintBranchInfo {
  name?: string | null;
  address?: string | null;
  phone?: string | null;
  isMain?: boolean;
}

export interface PrintDoc {
  /** نوع المستند ("purchase-invoice"، "report:sales-by-product"): به يُحفظ آخر مقاس */
  kind: string;
  /** عنوانه المطبوع: فاتورة شراء، كشف حساب عميل، تقرير المبيعات حسب الصنف */
  title: string;
  /** رقم المستند */
  number?: string | null;
  /** سطر تحت العنوان (فترة التقرير، اسم العميل) */
  subtitle?: string | null;
  /** ختم بارز أعلى المستند: «مسودة — ليست فاتورة»، «ملغى» */
  stamp?: string | null;
  /** حقول الرأس: التاريخ، الطرف، المخزن... */
  meta?: PrintField[];
  sections: PrintSection[];
  /** نص رمز QR (فاتورة ضريبية) */
  qr?: string | null;
  /** تذييل حر (شروط، شكر) */
  footer?: string | null;
  branch?: PrintBranchInfo | null;
  /** اسم الملف عند التصدير بلا امتداد؛ الافتراضي العنوان والرقم */
  filename?: string;
}
