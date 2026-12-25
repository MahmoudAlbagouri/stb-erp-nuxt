// utils/access.ts
// ⚠️ مرآة لثوابت الباك إند (src/common/constants/permissions.ts و features.ts).
// أي صلاحية/ميزة جديدة تُضاف هناك يجب إضافتها هنا بنفس الاسم.

/** أسماء الصلاحيات كما تُخزَّن في التوكن */
export const PERMS = {
  USER_CREATE: "create_user",
  USER_VIEW: "view_users",
  USER_UPDATE: "update_user",
  USER_DELETE: "delete_user",
  BRANCH_VIEW: "view_branches",
  BRANCH_MANAGE: "manage_branches",
  DEPARTMENT_CREATE: "create_department",
  DEPARTMENT_VIEW: "view_departments",
  DEPARTMENT_UPDATE: "update_department",
  DEPARTMENT_DELETE: "delete_department",
  QUOTATION_CREATE: "system:create_quotation",
  QUOTATION_VIEW: "system:view_quotations",
  QUOTATION_UPDATE: "system:update_quotation",
  QUOTATION_DELETE: "system:delete_quotation",
  QUOTATION_EXPORT_PDF: "system:export_quotation_pdf",
  QUOTATION_APPROVE: "system:approve_quotation",
  SALARY_CREATE: "create_salary",
  SALARY_VIEW: "view_salaries",
  SALARY_MANAGE: "manage_salary",
  PAYROLL_GENERATE: "generate_payroll",
  PAYROLL_VIEW: "view_payroll",
  PAYROLL_EXPORT: "export_payroll",
  PAYROLL_DELETE: "delete_payroll",
  ADVANCE_REQUEST_SELF: "request_advance_self",
  ADVANCE_CREATE_ADMIN: "create_advance_admin",
  ADVANCE_VIEW: "view_advances",
  ADVANCE_APPROVE: "approve_advance",
  BIOMETRIC_DEVICE_CREATE: "create_biometric_device",
  BIOMETRIC_DEVICE_VIEW: "view_biometric_devices",
  BIOMETRIC_DEVICE_UPDATE: "update_biometric_device",
  BIOMETRIC_DEVICE_DELETE: "delete_biometric_device",
  BIOMETRIC_DEVICE_SYNC: "sync_biometric_device",
  ATTENDANCE_LOGS_VIEW: "view_attendance_logs",
  ATTENDANCE_LOGS_CREATE: "create_attendance_log",
  ATTENDANCE_LOGS_UPDATE: "update_attendance_log",
  ATTENDANCE_SUMMARY_VIEW: "view_attendance_summary",
  ATTENDANCE_REPORTS_VIEW: "view_attendance_reports",
  ATTENDANCE_LOGS_IMPORT: "import_attendance_logs",
  ATTENDANCE_SETTINGS_MANAGE: "manage_attendance_settings",
  ATTENDANCE_REQUEST_VIEW: "view_attendance_requests",
  ATTENDANCE_REQUEST_APPROVE: "approve_attendance_requests",
  CONTRACT_CREATE: "create_contract",
  CONTRACT_VIEW: "view_contracts",
  CONTRACT_UPDATE: "update_contract",
  CONTRACT_DELETE: "delete_contract",
  CONTRACT_EXPORT: "export_contracts",
  EMPLOYEE_CREATE: "create_employee",
  EMPLOYEE_VIEW: "view_employees",
  EMPLOYEE_UPDATE: "update_employee",
  EMPLOYEE_DELETE: "delete_employee",
  EMPLOYEE_ONBOARD: "onboard_employee",
  EMPLOYEE_EXPORT: "export_employees",
  EMPLOYEE_TERMINATE: "terminate_employee",
  CUSTODY_VIEW: "view_custody",
  HR_LETTER_VIEW: "view_hr_letters",
  HR_LETTER_ISSUE: "issue_hr_letters",
  CUSTODY_MANAGE: "manage_custody",
  PERFORMANCE_VIEW: "view_performance",
  PERFORMANCE_MANAGE: "manage_performance",
  TRAINING_VIEW: "view_training",
  TRAINING_MANAGE: "manage_training",
  RECRUITMENT_VIEW: "view_recruitment",
  RECRUITMENT_MANAGE: "manage_recruitment",
  ORG_CHART_VIEW: "view_org_chart",
  ORG_CHART_MANAGE: "manage_org_chart",
  HR_SETTINGS_MANAGE: "manage_hr_settings",
  AUDIT_VIEW: "view_audit_log",
  LOAN_EXCEED_EOS: "exceed_loan_eos_limit",
  LEAVE_REQUEST_SELF: "request_leave_self",
  LEAVE_CREATE_ADMIN: "create_leave_admin",
  LEAVE_VIEW: "view_leaves",
  LEAVE_APPROVE: "approve_leave",
  LEAVE_BALANCE_MANAGE: "manage_leave_balance",
  LEAVE_TYPES_MANAGE: "manage_leave_types",
  PAYROLL_BANK_FILE: "export_payroll_bank_file",
  LOAN_REQUEST_SELF: "request_loan_self",
  LOAN_VIEW: "view_loans",
  LOAN_APPROVE: "approve_loan",
  LOAN_CREATE_ADMIN: "create_loan_admin",
  PERMISSION_CREATE: "create_permission",
  PERMISSION_VIEW: "view_permissions",
  PERMISSION_UPDATE: "update_permission",
  PERMISSION_DELETE: "delete_permission",
  ROLE_CREATE: "create_role",
  ROLE_VIEW: "view_roles",
  ROLE_UPDATE: "update_role",
  ROLE_DELETE: "delete_role",
  SHIFT_CREATE: "create_shift",
  SHIFT_VIEW: "view_shifts",
  SHIFT_UPDATE: "update_shift",
  SHIFT_ASSIGN: "assign_shifts",
  EOS_CREATE: "create_eos",
  EOS_VIEW: "view_eos",
  EOS_UPDATE: "update_eos",
  EOS_DELETE: "delete_eos",
  BONUS_CREATE: "create_bonus",
  BONUS_VIEW: "view_bonuses",
  BONUS_UPDATE: "update_bonus",
  BONUS_DELETE: "delete_bonus",
  DEDUCTION_CREATE: "create_deduction",
  DEDUCTION_VIEW: "view_deductions",
  DEDUCTION_UPDATE: "update_deduction",
  DEDUCTION_DELETE: "delete_deduction",
  SETTLEMENT_VIEW: "view_settlements",
  SETTLEMENT_CREATE: "create_settlements",
  SETTLEMENT_EXPORT: "export_settlements",
  RESIGNATION_REQUEST_SELF: "request_resignation_self",
  RESIGNATION_APPROVE: "approve_resignation",
  RESIGNATION_VIEW_ALL: "view_all_resignations",
  PLAN_CREATE: "system:plans:create",
  PLAN_VIEW: "system:plans:view",
  PLAN_UPDATE: "system:plans:update",
  PLAN_DELETE: "system:plans:delete",
  NOTIFICATION_VIEW: "view_notifications",
  NOTIFICATION_VIEW_ALL: "view_all_notifications",
  NOTIFICATION_UPDATE: "update_notification_status",
  NOTIFICATION_CREATE: "create_notification",
  NOTIFICATION_DELETE: "delete_notification",
  NOTIFICATION_BROADCAST: "broadcast_notification",
  SUBSCRIPTION_VIEW_OWN: "subscriptions:view-own",
  SUBSCRIPTION_VIEW_ANY: "system:subscriptions:view-any",
  SUBSCRIPTION_MANAGE: "system:subscriptions:manage",
  PRODUCT_VIEW: "view_products",
  PRODUCT_CREATE: "create_product",
  PRODUCT_UPDATE: "update_product",
  PRODUCT_DELETE: "delete_product",
  CATALOG_SETTINGS_MANAGE: "manage_catalog_settings",
  INVENTORY_VIEW: "view_inventory",
  WAREHOUSE_MANAGE: "manage_warehouses",
  POS_PROMOTION_MANAGE: "manage_pos_promotions",
  POS_AUDIT_VIEW: "view_pos_audit",
  STOCK_ADJUST: "adjust_stock",
  STOCK_TRANSFER_MANAGE: "manage_stock_transfers",
  STOCK_TRANSFER_RECEIVE: "receive_stock_transfers",
  STOCKTAKE_MANAGE: "manage_stocktakes",
  INVENTORY_REPORTS_VIEW: "view_inventory_reports",
  SUPPLIER_VIEW: "view_suppliers",
  SUPPLIER_MANAGE: "manage_suppliers",
  PURCHASE_VIEW: "view_purchases",
  PURCHASE_MANAGE: "manage_purchases",
  PURCHASE_POST: "post_purchases",
  PURCHASE_RETURN_MANAGE: "manage_purchase_returns",
  SUPPLIER_PAYMENT_MANAGE: "manage_supplier_payments",
  PURCHASE_REPORTS_VIEW: "view_purchase_reports",
  CUSTOMER_VIEW: "view_customers",
  CUSTOMER_MANAGE: "manage_customers",
  SALES_VIEW: "view_sales",
  SALES_MANAGE: "manage_sales",
  SALES_ISSUE: "issue_sales",
  SALES_RETURN_MANAGE: "manage_sales_returns",
  CUSTOMER_PAYMENT_MANAGE: "manage_customer_payments",
  SALES_PROFIT_VIEW: "view_sales_profit",
  SALES_REPORTS_VIEW: "view_sales_reports",
  SALES_SETTINGS_MANAGE: "manage_sales_settings",
  POS_VIEW: "view_pos",
  POS_USE: "use_pos",
  POS_RETURN: "process_pos_returns",
  POS_DEVICE_MANAGE: "manage_pos_devices",
  POS_SETTINGS_MANAGE: "manage_pos_settings",
  RESTAURANT_MANAGE: "manage_restaurant",
  KITCHEN_DISPLAY: "use_kitchen_display",
  RESERVATION_MANAGE: "manage_reservations",
  RESTAURANT_REPORTS_VIEW: "view_restaurant_reports",
  BOM_VIEW: "view_boms",
  BOM_MANAGE: "manage_boms",
  MANUFACTURING_VIEW: "view_manufacturing",
  WORK_CENTER_MANAGE: "manage_work_centers",
  PRODUCTION_PLAN: "plan_production",
  PRODUCTION_EXECUTE: "execute_production",
  PRODUCTION_CLOSE: "close_production",
  LOT_VIEW: "view_lots",
  LOT_MANAGE: "manage_lots",
  FARM_VIEW: "view_farms",
  FARM_MANAGE: "manage_farms",
  FARM_WORK: "record_farm_work",
  FARM_REPORTS_VIEW: "view_farm_reports",
  DELIVERY_VIEW: "view_delivery",
  DELIVERY_MANAGE: "manage_delivery",
  DELIVERY_AGENTS_MANAGE: "manage_delivery_agents",
  DELIVERY_SETTLE: "settle_delivery",
  ACCOUNTING_VIEW: "view_accounting",
  ACCOUNTS_MANAGE: "manage_chart_of_accounts",
  JOURNAL_CREATE: "create_journal_entries",
  EXPENSE_VOUCHER_MANAGE: "manage_expense_vouchers",
  ACCOUNTING_SETTINGS_MANAGE: "manage_accounting_settings",
  SYSTEM_STATS: "system:view_platform_stats",
} as const;

export type PermissionName = (typeof PERMS)[keyof typeof PERMS];

/** نطاق رؤية الموظفين على الدور (مرآة common/constants/data-scope.ts) */
export const DATA_SCOPE_LABELS = {
  all: "كل الموظفين",
  team: "فريقه فقط",
} as const;
export type DataScope = keyof typeof DATA_SCOPE_LABELS;

/**
 * مرآة @CompanyWide على السيرفر (النوع «ج»): تكشف بيانات الشركة كلها (رواتب،
 * بصمات، سجل التدقيق) أو تتحكم في الحسابات والأدوار — وإلا خرج صاحبها من نطاقه.
 * دور «فريقه فقط» يُرفض بها (403) ولو أُسندت له، فتعاملها الواجهة كأنها غير ممنوحة.
 */
export const COMPANY_WIDE_PERMS: ReadonlySet<string> = new Set<PermissionName>([
  PERMS.USER_CREATE,
  PERMS.USER_VIEW,
  PERMS.USER_UPDATE,
  PERMS.USER_DELETE,
  PERMS.ROLE_CREATE,
  PERMS.ROLE_VIEW,
  PERMS.ROLE_UPDATE,
  PERMS.ROLE_DELETE,
  PERMS.AUDIT_VIEW,
  PERMS.PAYROLL_GENERATE,
  PERMS.PAYROLL_VIEW,
  PERMS.PAYROLL_EXPORT,
  PERMS.PAYROLL_DELETE,
  PERMS.PAYROLL_BANK_FILE,
  PERMS.BIOMETRIC_DEVICE_CREATE,
  PERMS.BIOMETRIC_DEVICE_VIEW,
  PERMS.BIOMETRIC_DEVICE_UPDATE,
  PERMS.BIOMETRIC_DEVICE_DELETE,
  PERMS.BIOMETRIC_DEVICE_SYNC,
  PERMS.ATTENDANCE_LOGS_IMPORT,
]);

/**
 * كيف تعمل الصلاحية مع «فريقه فقط» (ملحوظتها في صفحة الأدوار). غير المذكورة
 * تعمل على فريقه كباقي صلاحيات البيانات.
 * - company (النوع «ب»): تعريف أو إعداد لا يكشف بيانات أحد، يسري على الشركة
 *   كلها كما هو لمن أُسند له
 * - team (النوع «أ» وصلاحيات الطلبات): إجراء يبقى داخل فريقه
 */
export type TeamScopeKind = "company" | "team";
export interface TeamScopeNote {
  kind: TeamScopeKind;
  hint: string;
}

const requestNotes = (
  noun: string,
  view: PermissionName,
  approve: PermissionName,
): Record<string, TeamScopeNote> => ({
  [view]: {
    kind: "team",
    hint: `يرى ${noun} فريقه كلها في صفحتها. بدونها يراها في مركز الطلبات فقط`,
  },
  [approve]: {
    kind: "team",
    hint: `بدونها يعتمد المدير ${noun} فريقه من مركز الطلبات حين يصله الدور. معها يعتمدها في أي وقت، وفي الدورة المتتابعة يعتمد الخطوة النهائية بنفسه بدل صاحب الصلاحية`,
  },
});

const company = (hint: string): TeamScopeNote => ({ kind: "company", hint });
const team = (hint: string): TeamScopeNote => ({ kind: "team", hint });

export const TEAM_SCOPE_NOTES: Readonly<Record<string, TeamScopeNote>> = {
  // «ب»: تسري على الشركة كلها
  [PERMS.BRANCH_MANAGE]: company("الفروع للشركة كلها"),
  [PERMS.DEPARTMENT_CREATE]: company("الأقسام للشركة كلها"),
  [PERMS.DEPARTMENT_UPDATE]: company("الأقسام للشركة كلها"),
  [PERMS.DEPARTMENT_DELETE]: company("الأقسام للشركة كلها"),
  [PERMS.HR_SETTINGS_MANAGE]: company("الإعدادات تسري على كل الموظفين"),
  [PERMS.LEAVE_TYPES_MANAGE]: company("أنواع الإجازات تسري على كل الموظفين"),
  [PERMS.ATTENDANCE_SETTINGS_MANAGE]: company(
    "إعدادات الحضور والعطلات والقفل تسري على كل الموظفين",
  ),
  [PERMS.SHIFT_CREATE]: company("الوردية والتناوب يسريان على كل من يعمل بهما"),
  [PERMS.SHIFT_UPDATE]: company("الوردية والتناوب يسريان على كل من يعمل بهما"),
  [PERMS.PERFORMANCE_MANAGE]: company(
    "دورات التقييم للشركة كلها، وفتح دورة يشمل فريقه فقط",
  ),
  [PERMS.TRAINING_MANAGE]: company(
    "الدورات التدريبية للشركة كلها، والتسجيل فيها لأفراد فريقه فقط",
  ),
  [PERMS.NOTIFICATION_BROADCAST]: company(
    "الرسالة الجماعية تصل للجميع أو للفروع والأقسام المختارة",
  ),
  // «أ»: داخل فريقه
  [PERMS.EMPLOYEE_CREATE]: team("الموظف الجديد تحت إدارته أو أحد فريقه"),
  [PERMS.EMPLOYEE_ONBOARD]: team(
    "الموظف الجديد تحت إدارته أو أحد فريقه، وحساب دخوله يُنشئه من نطاقه كل الموظفين",
  ),
  [PERMS.EMPLOYEE_DELETE]: team("يحذف من فريقه فقط"),
  [PERMS.ORG_CHART_MANAGE]: team(
    "ينقل ويرتّب داخل فريقه فقط؛ رؤساء الأقسام والتوزيع التلقائي على مستوى الشركة",
  ),
  // الطلبات: على فريقه، وبدونها يعتمد المدير من مركز الطلبات
  ...requestNotes("إجازات", PERMS.LEAVE_VIEW, PERMS.LEAVE_APPROVE),
  ...requestNotes("سلف", PERMS.ADVANCE_VIEW, PERMS.ADVANCE_APPROVE),
  ...requestNotes("قروض", PERMS.LOAN_VIEW, PERMS.LOAN_APPROVE),
  ...requestNotes(
    "استقالات",
    PERMS.RESIGNATION_VIEW_ALL,
    PERMS.RESIGNATION_APPROVE,
  ),
};

/** مفاتيح مميزات الخطط */
export const FEATURES = {
  EMPLOYEES_MODULE: "employees_module",
  PAYROLL_MODULE: "payroll_module",
  ATTENDANCE_MODULE: "attendance_module",
  LEAVES_MODULE: "leaves_module",
  SETTLEMENTS_MODULE: "settlements_module",
  ADVANCES_MODULE: "advances_module",
  LOANS_MODULE: "loans_module",
  CONTRACTS_MODULE: "contracts_module",
  BONUSES_MODULE: "bonuses_module",
  DEDUCTIONS_MODULE: "deductions_module",
  QUOTATIONS_MODULE: "quotations_module",
  RESIGNATIONS_MODULE: "resignations_module",
  TALENT_MODULE: "talent_module",
  PRODUCTS_MODULE: "products_module",
  INVENTORY_MODULE: "inventory_module",
  PURCHASING_MODULE: "purchasing_module",
  SALES_MODULE: "sales_module",
  POS_MODULE: "pos_module",
  DELIVERY_MODULE: "delivery_module",
  RESTAURANT_MODULE: "restaurant_module",
  MANUFACTURING_MODULE: "manufacturing_module",
  LOT_TRACKING: "lot_tracking",
  FARMS_MODULE: "farms_module",
  ACCOUNTING_MODULE: "accounting_module",
  REPORTS_EXPORT: "reports_export",
  BIOMETRIC_INTEGRATION: "biometric_integration",
  MOBILE_ATTENDANCE: "mobile_attendance",
  MULTI_BRANCH: "multi_branch",
  API_ACCESS: "api_access",
} as const;

export type FeatureKey = (typeof FEATURES)[keyof typeof FEATURES];

/** الاسم المعروض لكل ميزة (لرسائل القفل والترقية) */
export const FEATURE_LABELS: Record<FeatureKey, string> = {
  employees_module: "الموظفين",
  payroll_module: "مسير الرواتب",
  attendance_module: "الحضور والانصراف",
  leaves_module: "الإجازات",
  settlements_module: "تسوية مستحقات الموظفين",
  advances_module: "السلف",
  loans_module: "القروض",
  contracts_module: "العقود",
  bonuses_module: "المكافآت والحوافز",
  deductions_module: "الخصومات",
  quotations_module: "عروض الأسعار",
  resignations_module: "الاستقالات",
  talent_module: "إدارة المواهب (تقييم الأداء والتدريب والتوظيف)",
  products_module: "الأصناف",
  inventory_module: "المخزون",
  purchasing_module: "المشتريات والموردون",
  sales_module: "المبيعات والعملاء",
  pos_module: "نقاط البيع (الكاشير)",
  delivery_module: "التوصيل والشحن",
  restaurant_module: "المطاعم (الطاولات والمطبخ والوصفات والإضافات)",
  manufacturing_module: "إدارة المصانع",
  lot_tracking: "تتبع الدفعات وتواريخ الانتهاء",
  farms_module: "إدارة المزارع",
  accounting_module: "المحاسبة",
  reports_export: "تصدير التقارير (Excel / PDF)",
  biometric_integration: "ربط أجهزة البصمة (ZKTeco)",
  mobile_attendance: "البصمة من الجوال (تطبيق الموظف)",
  multi_branch: "دعم الفروع المتعددة",
  api_access: "الوصول عبر API خارجي",
};

/** مفاتيح حدود الاستخدام (Quotas) */
export const QUOTAS = {
  USERS: "max_users",
  EMPLOYEES: "max_employees",
  PRODUCTS: "max_products",
  WAREHOUSES: "max_warehouses",
  INVOICES: "max_invoices",
  POS_DEVICES: "max_pos_devices",
  BIOMETRIC_DEVICES: "max_biometric_devices",
} as const;

export type QuotaKey = (typeof QUOTAS)[keyof typeof QUOTAS];

/** أسماء حدود الخطة للعرض (صفحة الخطط واشتراكي) */
export const QUOTA_LABELS: Record<string, string> = {
  max_users: "المستخدمين",
  max_employees: "الموظفين",
  max_contracts: "العقود",
  max_biometric_devices: "أجهزة البصمة",
  max_products: "الأصناف",
  max_warehouses: "المخازن",
  max_invoices: "فواتير البيع شهرياً",
  max_pos_devices: "أجهزة الكاشير",
  max_storage_mb: "مساحة التخزين (MB)",
};

export const SYSTEM_PERMISSION_PREFIX = "system:";
