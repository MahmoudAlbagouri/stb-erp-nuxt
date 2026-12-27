// types/reports.ts — التقارير التجارية (المبيعات، المشتريات والموردون، المخزون):
// شكل واحد لكل تقرير يحدده السيرفر (أعمدته بعناوينها ونوع كل قيمة وأسطره
// وإجمالياته)، فتعرضه صفحة واحدة وتطبعه وتصدّره بلا قالب خاص لكل تقرير.

export type ReportArea = "sales" | "purchasing" | "inventory" | "delivery";

/** نوع القيمة: به تُنسَّق في الجدول والطباعة */
export type ReportColumnType =
  | "text"
  | "money"
  | "number"
  | "percent"
  | "date"
  | "code";

export interface ReportColumn {
  key: string;
  label: string;
  type: ReportColumnType;
  /** على الورق الحراري: primary عنوان البطاقة، hidden لا يُطبع */
  thermal?: "primary" | "hidden";
}

export type ReportCell = string | number | null;

/** الفلاتر التي يقبلها التقرير (منها يُبنى شريط الفلترة) */
export type ReportFilter =
  | "period"
  | "branch"
  | "warehouse"
  | "category"
  | "customer"
  | "supplier"
  | "groupBy"
  | "days";

export interface ReportCatalogItem {
  key: string;
  title: string;
  description: string;
  filters: ReportFilter[];
  /** period: لفترة من/إلى؛ snapshot: لحظي حتى اليوم */
  kind: "period" | "snapshot";
  /** معنى فلتر الأيام في هذا التقرير وقيمته الافتراضية */
  days?: { label: string; default: number };
}

export interface ReportResult {
  /** "sales.by-product" */
  key: string;
  title: string;
  /** الفترة كما طُبّقت — null لتقرير لحظي */
  period: { from: string; to: string } | null;
  /** يوم حساب التقرير اللحظي — null لتقارير الفترة */
  asOf: string | null;
  columns: ReportColumn[];
  rows: Record<string, ReportCell>[];
  /** إجماليات الأعمدة القابلة للجمع */
  totals: Record<string, number> | null;
}

export interface ReportQuery {
  from?: string;
  to?: string;
  branchId?: string;
  warehouseId?: string;
  categoryId?: string;
  customerId?: string;
  supplierId?: string;
  groupBy?: "day" | "month";
  days?: number;
}
