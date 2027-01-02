// pos/types.ts — أنواع شاشة الكاشير (النسخة المحلية على الجهاز + طابور الرفع)
import type { ZatcaEnvironment, ZatcaParty } from "@/zatca/core";
import type {
  QuoteDocument,
  SalesPaymentMethod,
  SalesSettings,
} from "@/types/sales";
import type { TaxView } from "@/utils/tax";

// ─── ما ينزّله الجهاز من السيرفر ─────────────────────────────────────────────
export interface PosProduct {
  id: string;
  name: string;
  sku: string;
  isStocked: boolean;
  categoryId: string | null;
  baseUnitId: string;
  baseUnitName: string;
  allowsFractions: boolean;
  taxRate: number;
  /** S أساسية · Z صفرية · E معفاة · O خارج النطاق (غائب من سيرفر أقدم = S) */
  taxCategory?: string;
  exemptionCode?: string | null;
  salePrice: number;
  priceIncludesTax: boolean;
  minSalePrice: number | null;
  allowDiscount: boolean;
  isWeighted: boolean;
  /**
   * سعر مفتوح: الشاشة تطلب السعر عند إضافته (salePrice اقتراح فقط). غائب في
   * بيانات نزلت قبل هذه النسخة = false
   */
  openPrice?: boolean;
  /** يتتبع الأرقام التسلسلية (IMEI) — غائب في بيانات قديمة = false */
  tracksSerials?: boolean;
  /** مدة الضمان بالشهور من يوم البيع */
  warrantyMonths?: number | null;
  /** false = يُزال من الجهاز (حُذف أو أُوقف) */
  available: boolean;
  barcodes: { barcode: string; unitId: string | null }[];
  units: { unitId: string; name: string; factor: number; salePrice: number }[];
}

export interface PosCustomer {
  id: string;
  name: string;
  phone: string | null;
  taxNumber: string | null;
  /** منشأة (B2B) — غائب = من وجود الرقم الضريبي */
  isBusiness?: boolean;
  /** أقصى مديونية للبيع الآجل (null أو غائب = بلا حد) */
  creditLimit?: number | null;
  paymentTermsDays?: number;
  available: boolean;
  /** أُضيف على هذه الشاشة ولم يؤكد السيرفر استلامه بعد */
  local?: boolean;
}

/** مورد يمكن سداده من الدرج (ينزل حين تُفعَّل ميزة «سداد لمورد») */
export interface PosSupplier {
  id: string;
  code: string;
  name: string;
  phone: string | null;
  /** المستحق له كما في آخر سحب (سالب = مدين لنا) */
  balance: number;
}

export interface PosCategory {
  id: string;
  name: string;
  parentId?: string | null;
  color?: string | null;
}

export interface PosDevice {
  id: string;
  /** الشركة صاحبة الجهاز: شاشة تحمل جهاز شركة غير شركة المستخدم تُحجب */
  tenantId?: string;
  name: string;
  code: string;
  warehouseId: string;
  warehouse?: {
    id: string;
    name: string;
    /** false = البيع بأكثر من الرصيد يرفضه السيرفر، فتمنعه الشاشة */
    allowNegativeStock?: boolean;
    branch?: { id: string; name: string } | null;
  } | null;
  lastCounter: number;
  /** آخر عدّاد عرض سعر وصل السيرفر (غائب من سيرفر أقدم) */
  lastQuoteCounter?: number;
  lastSeenAt?: string | null;
  isActive: boolean;
  hasOpenShift?: boolean;
  /** الشاشة (المتصفح) المربوطة بالجهاز — واحدة فقط */
  installationId?: string | null;
  boundAt?: string | null;
}

/** رد ربط الشاشة: الجهاز + مفتاحه (يصل هذه المرة فقط، ويُحفظ على الشاشة) */
export type BoundPosDevice = PosDevice & { deviceKey: string };

export interface PosDevicePayload {
  name: string;
  code?: string;
  warehouseId: string;
  isActive?: boolean;
}

export interface PosShiftRecord {
  id: string;
  deviceId: string;
  device?: Pick<PosDevice, "id" | "name" | "code"> | null;
  cashierName?: string | null;
  cashierId?: string | null;
  status: "open" | "closed";
  openedAt: string;
  openingCash: number;
  closedAt?: string | null;
  invoicesCount: number;
  salesTotal: number;
  cashTotal: number;
  cardTotal: number;
  returnsCount: number;
  returnsTotal: number;
  /** ما رُدّ نقداً من الدرج */
  cashRefunds: number;
  /** ما بيع على الحساب (آجل) */
  creditTotal: number;
  /** نقد أُودع في الدرج / سُحب منه بلا بيع */
  cashIn: number;
  cashOut: number;
  /** قبض من عملاء على حسابهم على هذا الدرج (لا بيع) — غائب من سيرفر أقدم */
  customerReceiptsCash?: number;
  customerReceiptsCard?: number;
  /** سداد لموردين من الدرج */
  supplierPaidCash?: number;
  /** مرات فتح الدرج يدوياً بلا بيع */
  drawerOpens: number;
  expectedCash: number;
  closingCash?: number | null;
  cashDifference: number;
  note?: string | null;
  /** عمليات وصلت بعد التقفيل فأُعيد حساب الوردية (0 = الأرقام كما قُفّلت) */
  lateOperations?: number;
  recalculatedAt?: string | null;
}

export interface PosBootstrap {
  serverTime: string;
  /** true = يستبدل نسخة الجهاز كلها، false = تغييرات فقط */
  full: boolean;
  device: PosDevice;
  settings: SalesSettings;
  categories: PosCategory[];
  products: PosProduct[];
  customers: PosCustomer[];
  openShift: PosShiftRecord | null;
  tenant: PosTenantProfile;
  /** الكاشيرات الفعّالون (كاملة دائماً). فارغة = الورديات بلا رقم سري */
  cashiers: PosCashier[];
  /** صلاحية المرتجع لوردية بلا كاشير محدد */
  returnsAllowed: boolean;
  offlinePolicy: PosOfflinePolicy;
  /** أرصدة مخزن الجهاز: كلها (full) أو ما تغيّر. غائبة من سيرفر أقدم */
  stock?: { productId: string; quantity: number }[];
  /** ما على كل عميل الآن (القائمة كاملة دائماً) */
  customerBalances?: { id: string; balance: number }[];
  promotions?: PosPromotion[];
  posOptions?: PosOptions;
  /** البيع "توصيل": null = الباقة بلا توصيل. غائب من سيرفر أقدم */
  delivery?: PosDeliveryOptions | null;
  /** المطاعم (الطاولات والمطبخ): null = الباقة بلا مطاعم. غائب من سيرفر أقدم */
  restaurant?: PosRestaurantOptions | null;
  /** الموردون للسداد من الدرج (القائمة كاملة؛ فارغة حين الميزة مقفلة) */
  suppliers?: PosSupplier[];
  /** الربط مع هيئة الزكاة والضريبة (غائب من سيرفر أقدم) */
  zatca?: PosZatcaState;
}

// ─── هيئة الزكاة والضريبة: المرحلة الثانية ───────────────────────────────────
/** ما يعرفه السيرفر عن ربط الشركة وهذه الشاشة */
export interface PosZatcaState {
  connected: boolean;
  environment: ZatcaEnvironment | null;
  seller: ZatcaParty | null;
  /** حقول طلب شهادة الشاشة (المفتاح يُولَّد عليها) */
  request: {
    commonName: string;
    serialNumber: string;
    taxNumber: string;
    organizationUnit: string;
    organizationName: string;
    location: string;
    industry: string;
  } | null;
  unit: {
    id: string;
    certificate: string;
    lastCounter: number;
    lastHash: string;
    expiresAt: string | null;
  } | null;
}

/** ما توقّع به الشاشة، وآخر ما في سلسلتها */
export interface ZatcaSigner {
  unitId: string;
  certificate: string;
  /** Base64 — في الذاكرة فقط (يُحفظ مشفّراً، انظر zatca/key-store) */
  privateKey: string;
  counter: number;
  hash: string;
}

export interface SignedDocument {
  qr: string;
  /** يُرفع مع العملية */
  payload: { unitId: string; xml: string };
  /** يُحفظ مع الفاتورة في معاملتها */
  meta: Record<string, unknown>;
  undo: () => void;
}

/**
 * signed: مبسطة وقّعتها الشاشة · pending: ضريبية تنتظر اعتماد الهيئة ·
 * cleared: اعتُمدت · attention: رُفضت أو ينقصها بيان (تُعالج من لوحة التحكم)
 */
export type ZatcaSaleState = "signed" | "pending" | "cleared" | "attention";

// ─── المطاعم: الطاولات والمطبخ ───────────────────────────────────────────────
export interface DiningTableInfo {
  id: string;
  name: string;
  /** القسم: صالة، تراس، عائلات… */
  area: string | null;
  seats: number;
}

/** ما ينزل للشاشة: طاولات فرعها وإعدادات المطبخ */
export interface PosRestaurantOptions {
  tables: DiningTableInfo[];
  /** تصنيفات تُحضَّر في المطبخ. فارغة = كل الأصناف */
  kitchenCategoryIds: string[];
  /** طباعة بون المطبخ مع كل إرسال (بلا إنترنت يُطبع دائماً) */
  printKitchenTicket: boolean;
  /** ما لم يُرسل للمطبخ يُرسل تلقائياً عند الدفع */
  sendOnPayment: boolean;
  /** الإضافات والوجبات (أجهزة قديمة السيرفر: غائبة) */
  modifierGroups?: PosModifierGroup[];
  /** أي مجموعات تظهر مع أي صنف */
  productModifierGroups?: Record<string, string[]>;
}

/** مجموعة إضافات كما تنزل للشاشة */
export interface PosModifierGroup {
  id: string;
  name: string;
  /** أقل عدد يُختار (1+ = إلزامية) */
  minSelect: number;
  /** أقصى عدد (0 = بلا حد) */
  maxSelect: number;
  options: {
    id: string;
    name: string;
    priceDelta: number;
    isDefault: boolean;
  }[];
}

/** إضافة مختارة على سطر: سعرها داخل سعر الوحدة */
export interface LineModifier {
  optionId: string;
  name: string;
  priceDelta: number;
  quantity: number;
}

export type OrderType = "takeaway" | "dine_in";

/** سطر في بون المطبخ. الكمية السالبة = إلغاء ما أُرسل من قبل */
export interface KitchenLine {
  productId: string;
  unitId: string | null;
  name: string;
  unitName: string;
  quantity: number;
  note: string;
  /** أسماء الإضافات (جزء من هوية السطر: برجر بجبنة غير برجر عادي) */
  modifiers?: string[];
}

/**
 * الطلب الجاري على الشاشة: سفري أو طاولة. `sent` ما وصل المطبخ منه — منه
 * تُحسب الإضافات والإلغاءات في الإرسال التالي.
 */
export interface OrderContext {
  /** يجمع بونات نفس الطلب في المطبخ */
  ref: string;
  type: OrderType;
  tableId: string | null;
  tableName: string | null;
  openedAt: string;
  /** عدد ضيوف الطاولة (اختياري) */
  guestCount?: number | null;
  sent: KitchenLine[];
  /** كم مرة أُرسل للمطبخ */
  rounds: number;
}

/** طلب طاولة مفتوح لم يُدفع (محفوظ على هذا الجهاز) */
export interface TableOrder extends StoredCart {
  order: OrderContext;
  total: number;
  items: number;
  updatedAt: string;
}

/** بون مطبخ أُرسل من هذه الشاشة (للطباعة وإعادتها) */
export interface LocalKitchenTicket {
  id: string;
  ticketNo: number;
  orderRef: string;
  round: number;
  orderType: OrderType | "delivery";
  tableName: string | null;
  label: string | null;
  cashierName: string | null;
  sentAt: string;
  lines: KitchenLine[];
}

/** حالة بون كما يعرفها السيرفر (من شاشة المطبخ) */
export interface DeviceKitchenOrder {
  id: string;
  ticketNo: number;
  orderRef: string;
  tableName: string | null;
  label: string | null;
  status: "new" | "preparing" | "ready";
  readyAt: string | null;
}

/** ما ينزل للشاشة لتبيع توصيل بلا إنترنت */
export interface PosDeliveryOptions {
  /** صنف "رسوم التوصيل": سطر في الفاتورة */
  feeProductId: string;
  agents: {
    id: string;
    type: "driver" | "carrier";
    name: string;
    defaultFee: number;
    codFeePercent: number;
  }[];
  zones: {
    id: string;
    name: string;
    fee: number;
    estimatedMinutes: number | null;
  }[];
}

/** بيانات التوصيل على فاتورة الكاشير (الأسماء للإيصال فقط، لا تُرفع) */
export interface SaleDelivery {
  recipientName: string;
  phone: string;
  address: string;
  /** موقع المستلم (اختياري) — لتخطيط مسارات التوصيل لاحقاً */
  latitude?: number | null;
  longitude?: number | null;
  zoneId: string | null;
  zoneName?: string | null;
  deliveryFee: number;
  agentId: string | null;
  agentName?: string | null;
  /** خرج مع الطيار فور البيع */
  dispatchNow: boolean;
  note?: string | null;
}

/** عرض أو سعر خاص يطبّقه الجهاز (انظر pos/promotions.ts) */
export interface PosPromotion {
  id: string;
  name: string;
  type: "special_price" | "percent_off" | "buy_x_get_y";
  productId: string | null;
  categoryId: string | null;
  customerId: string | null;
  /** السعر الخاص لوحدة الأساس، بنفس أساس سعر الصنف */
  price: number | null;
  percent: number | null;
  buyQuantity: number | null;
  getQuantity: number | null;
  startsAt: string | null;
  endsAt: string | null;
}

/** عرض كما تديره لوحة التحكم */
export interface PosPromotionRecord extends PosPromotion {
  isActive: boolean;
  createdAt: string;
}

export type PosPromotionPayload = Partial<Omit<PosPromotion, "id">> & {
  name: string;
  type: PosPromotion["type"];
  isActive?: boolean;
};

/** باركود الميزان (انظر pos/scale.ts) */
export interface ScaleBarcodeOptions {
  enabled: boolean;
  prefixes: string[];
  itemDigits: number;
  valueType: "weight" | "price";
  valueDecimals: number;
}

/**
 * مميزات الشاشة التي تُشغَّل وتُقفل لكل شركة (مرآة
 * src/common/constants/pos-features في الباك إند)
 */
export const POS_FEATURE_KEYS = [
  "customers",
  "addCustomer",
  "creditSales",
  "lineDiscount",
  "invoiceDiscount",
  "priceChange",
  "units",
  "holdSales",
  "quotes",
  "cardPayments",
  "quickPay",
  "autoPrint",
  "cashMoves",
  "customerPayments",
  "supplierPayments",
  "manualDrawer",
  "returns",
  "scaleBarcode",
  "showStock",
  "numpad",
  "customerDisplay",
  "delivery",
  "tables",
  "kitchen",
] as const;

export type PosFeatureKey = (typeof POS_FEATURE_KEYS)[number];
export type PosFeatures = Record<PosFeatureKey, boolean>;

/** إعدادات الكاشير على مستوى الشركة */
export interface PosOptions {
  scale: ScaleBarcodeOptions;
  /** ما يحتاج رقم مشرف السري */
  approvals: {
    void: boolean;
    cashOut: boolean;
    manualDrawer: boolean;
    /** تغيير سعر صنف في الفاتورة (غائب في بيانات قديمة = false) */
    priceChange?: boolean;
  };
  /** المميزات الظاهرة (غائبة من سيرفر أقدم = كلها مفعّلة) */
  features?: Partial<PosFeatures>;
  template?: string;
  /** مدة صلاحية عرض السعر الافتراضية بالأيام (غائبة من سيرفر أقدم = 7) */
  quoteValidityDays?: number;
}

/** صفحة "إعدادات شاشة الكاشير" في لوحة التحكم */
export interface PosScreenSettings {
  template: string;
  features: PosFeatures;
  quoteValidityDays: number;
  /** ما تسمح به الباقة (false = "ليست في باقتك") */
  available: Partial<Record<PosFeatureKey, boolean>>;
  groups: {
    title: string;
    features: { key: PosFeatureKey; label: string; description: string }[];
  }[];
  templates: {
    key: string;
    label: string;
    description: string;
    features: PosFeatures;
  }[];
  /** ميزة لا تعمل بدون أخرى (البيع الآجل يحتاج اختيار عميل) */
  requires: Partial<Record<PosFeatureKey, PosFeatureKey>>;
}

/** الشركة كما تحفظها الشاشة: بها تعرض العملة والوقت بلا إنترنت ولا جلسة */
export interface PosTenantProfile {
  companyName: string;
  country: string;
  currency: string;
  currencyDecimals: number;
  /**
   * شعار الشركة (Data URL) يُطبع على الإيصال. null = بلا شعار. في السحب: غائب
   * = لم يتغيّر (تبقى النسخة المحفوظة على الشاشة)
   */
  logo?: string | null;
  timezone: string;
  /** شكل الرقم الضريبي ورمز QR في دولة الشركة (غائب من سيرفر أقدم) */
  tax?: TaxView;
  /** فرع الجهاز: يُطبع على الإيصال (غائب في بيانات محفوظة قبل هذه النسخة) */
  branch?: {
    id: string;
    name: string;
    address: string | null;
    phone: string | null;
    isMain: boolean;
  } | null;
}

/** كاشير على الجهاز: رقمه السري مشتق لا نص (انظر pos/cashiers.ts) */
export interface PosCashier {
  id: string;
  name: string;
  canReturn: boolean;
  /** يوافق برقمه السري على ما يتجاوز صلاحية الكاشير */
  isSupervisor?: boolean;
  /** يغيّر سعر صنف في الفاتورة بلا مشرف (غائب = نعم، كالسيرفر) */
  canChangePrice?: boolean;
  /** أقصى خصم يدوي % على الفاتورة (null أو غائب = بلا حد) */
  maxDiscountPercent?: number | null;
  pinSalt: string;
  pinHash: string;
  pinIterations: number;
}

/** كاشير كما تعرضه لوحة التحكم (بلا أي أثر للرقم السري) */
export interface PosCashierRecord {
  id: string;
  name: string;
  canReturn: boolean;
  isSupervisor: boolean;
  canChangePrice: boolean;
  maxDiscountPercent: number | null;
  isActive: boolean;
  createdAt: string;
}

export interface PosCashierPayload {
  name: string;
  /** يُرسل عند الإنشاء، وعند التعديل فقط لتغيير الرقم */
  pin?: string;
  canReturn?: boolean;
  isSupervisor?: boolean;
  canChangePrice?: boolean;
  maxDiscountPercent?: number | null;
  isActive?: boolean;
}

/** حد العمل بلا اتصال (ساعات) — يحدده السيرفر */
export interface PosOfflinePolicy {
  warnAfterHours: number;
  blockAfterHours: number;
}

// ─── ما يُنشئه الجهاز محلياً ─────────────────────────────────────────────────
/** وردية الكاشير الحالية كما هي على الجهاز */
export interface LocalShift {
  id: string;
  openedAt: string;
  openingCash: number;
  cashierName: string;
  /** الكاشير الذي فتحها برقمه السري (غائب = وردية بلا كاشير محدد) */
  cashierId?: string | null;
  /** مرات فتح الدرج يدوياً بلا بيع (تُرفع مع التقفيل) */
  drawerOpens?: number;
}

export interface CartLine {
  key: number;
  product: PosProduct;
  /** null = وحدة الأساس */
  unitId: string | null;
  unitName: string;
  factor: number;
  quantity: number;
  /**
   * سعر الوحدة: سعر القائمة، أو ما كتبه الكاشير (السعر الخاص يُحسب عند
   * التسعير، ولا يُطبَّق على سطر غُيّر سعره)
   */
  unitPrice: number;
  /** خصم الكاشير على السطر */
  discount: number;
  /** سعر القائمة الأصلي حين غيّر الكاشير السعر (null = لم يُغيَّر) */
  listPrice?: number | null;
  /** سبب تغيير السعر */
  priceReason?: string | null;
  /** المشرف الذي وافق على تغيير السعر */
  priceApprovedBy?: string | null;
  /** صنف بسعر مفتوح لم يُكتب سعره بعد: لا يُدفع قبل كتابته */
  pricePending?: boolean;
  /** ملاحظة للمطبخ ("بدون بصل") — لا تظهر في الفاتورة */
  note?: string;
  /** سطر من عرض سعر ساري: سعره وخصمه مثبّتان كما طُبعا (انظر quotedTerms) */
  quoted?: QuotedTerms | null;
  /** الإضافات المختارة: سعرها داخل unitPrice، وأثرها المخزني يحسبه السيرفر */
  modifiers?: LineModifier[];
  /** الأرقام التسلسلية المبيعة (اختيارية — لا يُرفض بها البيع) */
  serials?: string[];
}

/** ما وُعد به العميل على سطر في عرض السعر */
export interface QuotedTerms {
  number: string;
  /** الكمية المعروضة: ما زاد عليها يخرج عن العرض */
  quantity: number;
  /** الخصم كله على السطر (عروض + كاشير + نصيبه من خصم الفاتورة) */
  discount: number;
}

/** أسباب تغيير السعر الجاهزة (التخفيض يحتاج سبباً) */
export const PRICE_REASONS = ["تالف", "تفاوض", "سعر غير محدّث"] as const;

/** خصم على الفاتورة كلها: نسبة أو مبلغ */
export interface InvoiceDiscount {
  type: "percent" | "amount";
  value: number;
}

/** سطر سلة كما يُحفظ على الجهاز (الصنف بمعرّفه: بياناته تتجدد عند الاسترجاع) */
export interface StoredCartLine {
  productId: string;
  unitId: string | null;
  quantity: number;
  discount: number;
  /** ما كتبه الكاشير للسعر المفتوح أو المعدّل (غائب = سعر القائمة) */
  unitPrice?: number;
  listPrice?: number | null;
  priceReason?: string | null;
  priceApprovedBy?: string | null;
  pricePending?: boolean;
  note?: string;
  quoted?: QuotedTerms | null;
  serials?: string[];
  /** إضافات الصنف (جبنة زيادة): سعرها يُحسب فوق سعر الصنف عند الاسترجاع */
  modifiers?: LineModifier[];
}

/** سلة محفوظة: الجارية (تبقى بعد إغلاق المتصفح) أو معلّقة */
export interface StoredCart {
  lines: StoredCartLine[];
  customerId: string;
  invoiceDiscount: InvoiceDiscount | null;
  /** السلة تُبنى عرض سعر */
  quoteMode?: boolean;
  /** السلة جاءت من عرض سعر */
  quoteRef?: QuoteRef | null;
}

/** عرض السعر الذي تتحول السلة منه لفاتورة */
export interface QuoteRef {
  uuid: string;
  number: string;
  validUntil: string;
  /** من وافق عليه: يُرفع مع الفاتورة فلا يُبلَّغ عن سعرها كمخالفة */
  approvedBy: string | null;
}

/** فاتورة معلّقة: عميل ذهب ليحضر شيئاً، والكاشير يكمل مع غيره */
export interface HeldCart extends StoredCart {
  id: string;
  heldAt: string;
  label: string;
  total: number;
  items: number;
  /** ما أُرسل منها للمطبخ قبل تعليقها (غائب في معلّقة أقدم) */
  order?: OrderContext | null;
}

/** إيداع أو سحب نقدي من الدرج خلال الوردية */
export interface CashMove {
  id: string;
  shiftId: string;
  type: "in" | "out";
  amount: number;
  reason: string;
  occurredAt: string;
  approvedBy: string | null;
}

/**
 * قبض من عميل أو سداد لمورد من درج الوردية — يُحفظ على الجهاز (لحساب الدرج
 * وإيصاله) ويُرفع للسيرفر عملية `customer.payment` / `supplier.payment`.
 */
export interface DrawerPayment {
  id: string;
  kind: "customer" | "supplier";
  shiftId: string;
  partyId: string;
  partyName: string;
  /** رقم الجهاز: POS1-R000001 للقبض، POS1-P000001 للسداد */
  number: string;
  amount: number;
  /** السداد لمورد نقدي دائماً */
  method: "cash" | "card";
  reference: string | null;
  note: string | null;
  occurredAt: string;
  approvedBy: string | null;
  /** ما على العميل / المستحق للمورد بعد العملية كما عرفته الشاشة (للإيصال) */
  balanceAfter: number | null;
}

export type AuditAction =
  | "line_removed"
  | "cart_cleared"
  | "sale_held"
  | "held_deleted"
  | "drawer_opened"
  | "cash_in"
  | "cash_out"
  | "discount"
  | "price_below_min"
  | "price_changed"
  | "credit_over_limit"
  | "approval_denied";

/**
 * ما يسجّله السيرفر بنفسه عند رفع عمليات الجهاز (لا ترسله الشاشة):
 *   stock_overdrawn   بيع نزل بالرصيد تحت الصفر في مخزن لا يسمح بذلك
 *   sale_anomaly      ضريبة تخالف نسبة الصنف، أو سعر تحت الحد بلا موافقة
 *   late_after_close  عملية وصلت بعد تقفيل ورديتها فأُعيد حسابها
 *   payment_changed   سند على درج وردية مقفلة أُلغي أو صُحّح فأُعيد حسابها
 */
export type ServerAuditAction =
  | "stock_overdrawn"
  | "sale_anomaly"
  | "late_after_close"
  | "payment_changed";

/** حدث تدقيق كما تعرضه لوحة التحكم */
export interface PosAuditRecord {
  id: string;
  deviceId: string;
  deviceName: string | null;
  shiftId: string | null;
  action: AuditAction | ServerAuditAction;
  cashierName: string | null;
  approvedBy: string | null;
  amount: number | null;
  details: string | null;
  occurredAt: string;
}

/** حركة درج كما تعرضها لوحة التحكم */
export interface PosCashMovementRecord {
  id: string;
  shiftId: string;
  type: "in" | "out";
  amount: number;
  reason: string;
  cashierName: string | null;
  approvedBy: string | null;
  occurredAt: string;
}

export interface SaleLine {
  productId: string;
  productName: string;
  unitId?: string;
  unitName: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  taxRate: number;
  subtotal: number;
  taxAmount: number;
  total: number;
  /** تصنيف الضريبة وسبب الإعفاء: لتوقيع الفاتورة ومرتجعها (لا يُرفعان) */
  taxCategory?: string;
  exemptionCode?: string | null;
  /** الكمية بوحدة الأساس: لتحديث رصيد الشاشة (لا تُرفع) */
  baseQuantity?: number;
  /** العرض المطبَّق (للإيصال، لا يُرفع) */
  promoName?: string | null;
  /** عرض الإدارة المطبَّق وما وفّره — يُرفعان لقياس أثر العروض */
  promotionId?: string;
  promotionSaving?: number;
  /** الإضافات المختارة (تُطبع على الإيصال وتُرفع) */
  modifiers?: LineModifier[];
  /** السعر الأصلي حين غيّر الكاشير السعر في هذه الفاتورة */
  listPrice?: number;
  priceReason?: string;
  /** الأرقام التسلسلية (فاتورة البيع وحدها — لا تُرسل مع عرض السعر) */
  serials?: string[];
}

export interface SalePayment {
  method: SalesPaymentMethod;
  amount: number;
  reference?: string;
}

/** فاتورة بيعت على الجهاز — تُحفظ محلياً (لإعادة الطباعة) وتُرفع للسيرفر */
export interface LocalSale {
  uuid: string;
  number: string;
  issuedAt: string;
  shiftId: string;
  customerId: string | null;
  customerName: string | null;
  customerTaxNumber: string | null;
  /** جوال العميل وما عليه بعد هذه الفاتورة — يُطبعان على الإيصال (غائبان في فواتير أقدم) */
  customerPhone?: string | null;
  customerBalance?: number | null;
  pricesIncludeTax: boolean;
  lines: SaleLine[];
  payments: SalePayment[];
  subtotal: number;
  taxTotal: number;
  total: number;
  /** ما دفعه العميل نقداً والباقي له (للإيصال فقط، لا يُرفع) */
  cashReceived: number;
  change: number;
  /** ما بقي على حساب العميل (بيع آجل) */
  creditAmount?: number;
  /** مجموع الخصوم: عروض + خصم الكاشير (للتقرير) */
  discountTotal?: number;
  qrCode: string | null;
  /** حالها لدى الهيئة (غائب = شركة غير مربوطة، أو يوقّعها السيرفر) */
  zatca?: ZatcaSaleState | null;
  /** فاتورة "توصيل": يُنشأ لها أوردر عند رفعها */
  delivery?: SaleDelivery | null;
  /** طاولة الطلب (للإيصال فقط، لا يُرفع) */
  tableName?: string | null;
}

// ─── عرض السعر ───────────────────────────────────────────────────────────────
/** عرض سعر على الجهاز، أو كما يعيده السيرفر برقمه */
export interface LocalQuote extends QuoteDocument {
  uuid: string;
  customerId?: string | null;
  pricesIncludeTax: boolean;
  lines: (Omit<SaleLine, "unitId" | "listPrice" | "priceReason"> & {
    unitId?: string | null;
    listPrice?: number | null;
    priceReason?: string | null;
  })[];
  approvedBy?: string | null;
  convertedInvoiceNumber?: string | null;
}

// ─── المرتجع ─────────────────────────────────────────────────────────────────
export interface ReturnableLine {
  /** ترتيب السطر في الفاتورة: به يشير المرتجع إليه */
  lineIndex: number;
  productName: string;
  unitName: string;
  quantity: number;
  returnedQuantity: number;
  subtotal: number;
  taxAmount: number;
  total: number;
  /** لتوقيع الإشعار الدائن (غائبة من سيرفر أقدم) */
  taxRate?: number;
  taxCategory?: string;
  exemptionCode?: string | null;
  /** الصنف يتتبع أرقامه التسلسلية: تُطلب أرقام ما يرجع (غائب في سيرفر أقدم) */
  tracksSerials?: boolean;
  /** ما زال عند العميل من أرقام السطر — يُختار منه ما رجع */
  returnableSerials?: string[];
}

/** فاتورة معروضة لاختيار ما يُرجَع منها (من السيرفر، أو من نسخة الجهاز) */
export interface ReturnableInvoice {
  number: string;
  issuedAt: string | null;
  customerName: string | null;
  total: number;
  paidAmount: number;
  returnedAmount: number;
  /** ضريبية (B2B): إشعارها يعتمده السيرفر من الهيئة */
  standard?: boolean;
  lines: ReturnableLine[];
  /** true = من نسخة الجهاز لأن السيرفر غير متاح */
  local: boolean;
}

/** مرتجع سُجّل على الجهاز — يُحفظ محلياً (لحساب الدرج) ويُرفع للسيرفر */
export interface LocalReturn {
  uuid: string;
  /** رقم الإشعار الدائن على الجهاز ورمزه (شاشة مربوطة بالهيئة) */
  number?: string | null;
  qrCode?: string | null;
  subtotal?: number;
  taxTotal?: number;
  invoiceNumber: string;
  issuedAt: string;
  shiftId: string;
  lines: {
    lineIndex: number;
    productName: string;
    unitName: string;
    quantity: number;
    total: number;
    /** أرقام القطع التي رجعت (لصنف يتتبعها) */
    serials?: string[];
  }[];
  total: number;
  refundMethod: SalesPaymentMethod;
  refundAmount: number;
  reason: string | null;
}

export type OutboxType =
  | "shift.open"
  | "customer.create"
  | "sale"
  | "quote.create"
  | "return"
  | "cash.move"
  | "customer.payment"
  | "supplier.payment"
  | "audit"
  | "shift.close"
  | "kitchen.send"
  | "kitchen.close";

/** عملية في طابور الرفع: تبقى حتى يؤكد السيرفر استلامها */
export interface OutboxEntry {
  /** ترتيب الإدخال = ترتيب الرفع */
  seq?: number;
  id: string;
  type: OutboxType;
  payload: Record<string, unknown>;
  createdAt: string;
  /** سبب رفض السيرفر لها (تبقى في الطابور للمراجعة) */
  error?: string;
}

export interface SyncResult {
  id: string;
  status: "ok" | "duplicate" | "error";
  message?: string;
}

// ─── المطاعم في لوحة التحكم ──────────────────────────────────────────────────
/** طاولة كما تديرها لوحة التحكم */
export interface DiningTableRecord {
  id: string;
  name: string;
  area: string | null;
  seats: number;
  /** null = تظهر في كل الفروع */
  branchId: string | null;
  sortOrder: number;
  isActive: boolean;
}

export interface DiningTablePayload {
  name?: string;
  area?: string | null;
  seats?: number;
  branchId?: string | null;
  sortOrder?: number;
  isActive?: boolean;
}

export interface BulkTablesPayload {
  prefix?: string;
  from: number;
  to: number;
  area?: string | null;
  seats?: number;
  branchId?: string | null;
}

export interface RestaurantSettingsRecord {
  kitchenCategoryIds: string[];
  printKitchenTicket: boolean;
  sendOnPayment: boolean;
}

export type KitchenOrderStatus =
  | "new"
  | "preparing"
  | "ready"
  | "served"
  | "cancelled";

/** بون كما تعرضه شاشة المطبخ */
export interface KitchenOrderRecord {
  id: string;
  deviceId: string;
  branchId: string | null;
  ticketNo: number;
  orderType: "dine_in" | "takeaway" | "delivery";
  tableName: string | null;
  label: string | null;
  orderRef: string;
  round: number;
  cashierName: string | null;
  note: string | null;
  lines: {
    productId: string | null;
    name: string;
    unitName: string | null;
    quantity: number;
    note: string | null;
    /** أسماء الإضافات المختارة */
    modifiers?: string[];
    /** محطة المطبخ (null = العامة) */
    stationId?: string | null;
  }[];
  status: KitchenOrderStatus;
  sentAt: string;
  startedAt: string | null;
  readyAt: string | null;
}
