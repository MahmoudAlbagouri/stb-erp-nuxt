// types/catalog.ts — أنواع موديول الأصناف (مطابقة لكيانات الباك إند)
import type { FileRef } from "./index";

export interface Paginated<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ProductCategory {
  id: string;
  name: string;
  nameEn?: string | null;
  parentId?: string | null;
  color?: string | null;
  sortOrder: number;
  isActive: boolean;
}

export interface Unit {
  id: string;
  name: string;
  symbol?: string | null;
  /** تقبل كسوراً (كيلو/لتر) — القطعة لا تُباع 1.5 */
  allowsFractions: boolean;
  isActive: boolean;
}

/** تصنيف الضريبة حسب هيئة الزكاة والضريبة */
export type TaxCategory = "S" | "Z" | "E" | "O";

export interface TaxRate {
  id: string;
  name: string;
  /** نسبة مئوية: 15 تعني 15% */
  rate: number;
  category: TaxCategory;
  /** سبب عدم خضوعه للنسبة الأساسية (قائمة هيئة الزكاة) */
  exemptionCode?: string | null;
  isDefault: boolean;
  isActive: boolean;
}

/** stocked = مخزني، service = خدمة، composite = مركّب (طبق تُخصم مكوّنات وصفته عند البيع) */
export type ProductType = "stocked" | "service" | "composite";

export interface ProductBarcode {
  id?: string;
  barcode: string;
  /** null = وحدة الأساس */
  unitId?: string | null;
}

export interface ProductUnit {
  id?: string;
  unitId: string;
  /** كم وحدة أساس تساوي هذه الوحدة */
  factor: number;
  /** null = سعر الأساس × المعامل */
  salePrice?: number | null;
  unit?: Unit;
}

export interface Product {
  id: string;
  name: string;
  nameEn?: string | null;
  sku: string;
  type: ProductType;
  categoryId?: string | null;
  category?: ProductCategory | null;
  baseUnitId: string;
  baseUnit?: Unit;
  taxRateId: string;
  taxRate?: TaxRate;
  salePrice: number;
  priceIncludesTax: boolean;
  minSalePrice?: number | null;
  allowDiscount: boolean;
  isWeighted: boolean;
  /** سعر مفتوح: يُكتب على شاشة الكاشير عند البيع */
  openPrice?: boolean;
  /** تتبع الدفعات وتواريخ الانتهاء */
  trackLots?: boolean;
  /** مدة الصلاحية بالأيام */
  shelfLifeDays?: number | null;
  /** يتتبع الأرقام التسلسلية (IMEI / سيريال) لكل وحدة */
  tracksSerials?: boolean;
  /** مدة الضمان بالشهور من يوم البيع */
  warrantyMonths?: number | null;
  /** يُشترى أم يُصنَّع حين ينقص */
  procurement?: "buy" | "make";
  description?: string | null;
  imageFileId?: string | null;
  image?: FileRef | null;
  isActive: boolean;
  barcodes?: ProductBarcode[];
  units?: ProductUnit[];
  /** عائلة المتغيرات (مقاس/لون) — null = صنف مستقل */
  familyId?: string | null;
  family?: { id: string; name: string } | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProductPayload {
  name: string;
  nameEn?: string;
  sku?: string;
  type?: ProductType;
  categoryId?: string | null;
  baseUnitId: string;
  taxRateId?: string;
  salePrice: number;
  priceIncludesTax?: boolean;
  minSalePrice?: number | null;
  allowDiscount?: boolean;
  isWeighted?: boolean;
  openPrice?: boolean;
  trackLots?: boolean;
  shelfLifeDays?: number | null;
  tracksSerials?: boolean;
  warrantyMonths?: number | null;
  procurement?: "buy" | "make";
  description?: string;
  isActive?: boolean;
  barcodes?: ProductBarcode[];
  units?: Pick<ProductUnit, "unitId" | "factor" | "salePrice">[];
}

export interface ProductFilters {
  search?: string;
  categoryId?: string;
  familyId?: string;
  type?: ProductType | "";
  isActive?: "true" | "false" | "";
  page?: number;
  limit?: number;
}

export type CategoryPayload = Partial<
  Pick<ProductCategory, "name" | "nameEn" | "parentId" | "color" | "isActive">
>;
export type UnitPayload = Partial<
  Pick<Unit, "name" | "symbol" | "allowsFractions" | "isActive">
>;
export type TaxRatePayload = Partial<
  Pick<TaxRate, "name" | "rate" | "category" | "exemptionCode" | "isDefault" | "isActive">
>;

// ─── متغيرات الأصناف ─────────────────────────────────────────────────────────

export interface AttributeValue {
  id: string;
  value: string;
  /** رمز قصير يدخل كود المتغير (S، RED) */
  code: string | null;
  sortOrder?: number;
}

/** خاصية على مستوى الشركة (المقاس، اللون) بقيمها مرتبة */
export interface ProductAttribute {
  id: string;
  name: string;
  sortOrder: number;
  values: AttributeValue[];
}

export interface AttributePayload {
  name?: string;
  sortOrder?: number;
  /** تستبدل القائمة: بـ id تُعدَّل، وبلا id تُضاف، والغائبة تُحذف */
  values?: { id?: string; value: string; code?: string }[];
}

export interface ProductFamily {
  id: string;
  name: string;
  skuBase: string;
  attributeIds: string[];
  variantsCount: number;
  createdAt: string;
}

export interface FamilyVariant {
  id: string;
  name: string;
  sku: string;
  salePrice: number;
  isActive: boolean;
  barcode: string | null;
  /** valueId لكل attributeId */
  values: Record<string, string>;
  /** الرصيد بوحدة الأساس في كل المخازن */
  stock: number;
}

export interface FamilyView {
  id: string;
  name: string;
  skuBase: string;
  attributes: { id: string; name: string; values: AttributeValue[] }[];
  variants: FamilyVariant[];
}

export interface FamilyAttributeChoice {
  attributeId: string;
  valueIds: string[];
}

export interface CreateFamilyPayload {
  name: string;
  skuBase?: string;
  template: Omit<ProductPayload, "name" | "nameEn" | "sku" | "barcodes">;
  attributes: FamilyAttributeChoice[];
}

// ─── قوائم الأسعار ───────────────────────────────────────────────────────────

export interface PriceList {
  id: string;
  name: string;
  /** لما لا تذكره القائمة: سعر الصنف معدّلاً بالنسبة (−10 = أقل 10%) */
  adjustmentPercent: number | null;
  validFrom: string | null;
  validTo: string | null;
  isActive: boolean;
  note: string | null;
  itemsCount?: number;
  customersCount?: number;
}

export interface PriceListItem {
  id?: string;
  productId: string;
  productName: string;
  sku: string;
  unitId: string;
  unitName: string;
  factor: number;
  minQuantity: number;
  price: number;
  /** سعر الصنف لنفس الوحدة (للمقارنة) */
  productPrice: number;
}

export interface PriceListDetail extends PriceList {
  items: PriceListItem[];
}

export interface PriceListPayload {
  name?: string;
  adjustmentPercent?: number | null;
  validFrom?: string | null;
  validTo?: string | null;
  isActive?: boolean;
  note?: string | null;
  items?: { productId: string; unitId?: string; minQuantity?: number; price: number }[];
}

export type PriceSource = "list" | "adjustment" | "product";

export interface ResolvedPrices {
  priceList: { id: string; name: string } | null;
  applied: boolean;
  skipReason: "inactive" | "not_started" | "expired" | null;
  lines: {
    productId: string;
    unitId: string;
    quantity: number;
    /** بأساس سعر الصنف (شامل الضريبة إن كان سعره شاملاً) */
    price: number;
    source: PriceSource;
    minQuantity: number | null;
    raisedToMinimum: boolean;
  }[];
}

export interface ResolvePriceLine {
  productId: string;
  unitId?: string;
  quantity?: number;
}
