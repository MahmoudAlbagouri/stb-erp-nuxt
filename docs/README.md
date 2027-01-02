# STB ERP — الواجهة (مرجع)

واجهة نظام STB ERP: Nuxt 4، Vue 3، Pinia، SCSS بمتغيرات CSS للثيمات، عربية RTL.

> **كتالوج المشروع الكامل** (الموديولات، القواعد، المسارات) في مشروع الباك إند:
> `back-end/erp-sass/docs/README.md`. هذا الملف يشرح الواجهة وحدها، ولكل موديول
> هناك قسم «صفحات الواجهة» يدلّ على صفحاته هنا.

## التشغيل

```bash
npm install
npm run dev          # يتصل بـ NUXT_PUBLIC_API_BASE
npm run typecheck    # أو: npx vue-tsc --noEmit -p .nuxt/tsconfig.json
```

| المتغير | الغرض |
|---|---|
| `NUXT_PUBLIC_API_BASE` | عنوان الباك إند (محلياً: `http://localhost:3002`) |

## البنية

```
app/                      (srcDir — والاختصار @ يشير إليه)
  pages/                  الصفحات (المسار = مسار الملف)
    auth/                 الدخول والتسجيل واستعادة كلمة المرور
    dashboard/            لوحة التحكم: صفحة لكل موديول
    pos/                  شاشة الكاشير (ترسم في المتصفح فقط، تعمل بلا إنترنت)
  layouts/                default (لوحة التحكم) · auth · pos
  components/
    global/               مكوّنات مشتركة (القائمة، النوافذ، الحقول، الطباعة)
    dashboard/            مكوّنات رسوم الصفحة الرئيسية (ECharts)
    employees/            معالج تهيئة الموظف
  stores/                 مخزن Pinia لكل موديول (يطابق موديول الباك إند)
  composables/            useApi · useAccess · useToast · useTheme · useUpload…
  plugins/access.ts       التوجيهات v-can و v-feature و v-quota
  plugins/session-refresh يجدّد الجلسة قبل انتهاء توكن الوصول بدقيقة
  plugins/scrollbars      شريط تمرير موحّد (OverlayScrollbars) لكل ما يتمرر
  middleware/             auth.global: حماية الصفحات وقواعد الوصول
  pos/                    منطق الكاشير: api · db (IndexedDB) · calc · cashiers · drawer
  types/                  أنواع البيانات (تطابق ما يعيده الباك إند)
  utils/                  navigation · access · countries · format · timezone…
  assets/scss/            المتغيرات والثيمات والأنماط العامة
public/sw.js              الـ service worker لشاشة الكاشير
```

## كيف تتصل الواجهة بالباك إند

- **`useApi()`** (`composables/useApi.ts`): كل الطلبات تمرّ منه. يضيف التوكن،
  يجدّده تلقائياً عند انتهائه، يفكّ غلاف الاستجابة (`data`)، ويحوّل الخطأ إلى
  رسالة عربية تُعرض بـ `getErrorMessage(e, 'نص بديل')`.
- **الجلسة** (`utils/session.ts`): توكن الوصول (15 دقيقة) **في ذاكرة الصفحة فقط**
  (`auth.accessToken`)، وتوكن التجديد في **كوكي HttpOnly** يضعه السيرفر على مسار
  `/auth` (SameSite=Strict) — لا يقرؤه JavaScript، فثغرة XSS لا تسرق جلسة. الصفحة
  تعرف أن لها جلسة من علامة بلا سر (`stb_session`) تقرؤها الـ middleware.
  - الدخول يرسل `X-Auth-Version: 2` و`X-Auth-Transport: cookie`، والتجديد
    `POST /auth/refresh` بالكوكي و`X-Requested-With: stb-web` (`credentials: include`).
  - بعد إعادة تحميل الصفحة لا توكن: `useApi` يجدّده قبل أول طلب، و
    `plugins/session-refresh.client.ts` قبل الانتهاء بدقيقة وعند العودة للتبويب.
    تجديد واحد للصفحة كلها (لوحة التحكم وشاشة الكاشير معاً).
  - جلسة من قبل هذا التغيير (كوكيز التوكنات القديمة) تُرقّى مع أول تجديد بلا خروج.
  - لذلك **كل ما خلف الدخول client-only** (`routeRules` في `nuxt.config.ts`):
    سيرفر الواجهة لا يرى التوكنات. الصفحات العامة تبقى SSR.
  - وضع الدعم محفوظ على جلسة المالك في السيرفر (`enterSupport` / `exitSupport`).
- **المخازن** (`stores/*.ts`): مخزن لكل موديول يحمل بياناته ودوال طلباته، وله
  `reset()` تُستدعى عند تسجيل الخروج. الأصل أن تطلب الصفحة عبر مخزنها (قليل من
  الصفحات، كالرئيسية، يستدعي `useApi` مباشرة لطلب واحد خاص بها).
- **الأنواع** (`types/`): تُحدَّث مع أي تغيير في استجابة الباك إند.
- **البث اللحظي** (`useApi().openStream`): اتصال Server-Sent Events بتوكن الجلسة
  (fetch لا EventSource، فيجدّد التوكن كباقي الطلبات). مخزن الإشعارات يفتحه من
  الجرس ويعيد الاتصال بانتظار متزايد، ويسأل العدّاد كل دقيقة ما دام منقطعاً.
  أيقونات وأسماء أنواع الإشعارات تأتي من الباك إند (`GET /notifications/types`)
  وخريطة أيقوناتها في `utils/notifications.ts`.

## الوصول: ماذا يرى المستخدم

ثلاث طبقات تطابق الباك إند (الباك إند هو الحاكم؛ الواجهة تخفي وتوضّح فقط):

| الطبقة | في القالب | المصدر |
|---|---|---|
| الصلاحية | `v-can="'create_user'"` — يخفي العنصر | لقطة الوصول `GET /auth/me` |
| ميزة الباقة | `v-feature="'reports_export'"` — يظهر مقفولاً ويقود للترقية | نفسها (`plan`) |
| حد الباقة | `v-quota="'max_employees'"` — يتعطل عند بلوغ الحد | نفسها (`plan`) |

**الصلاحيات ليست في التوكن**: السيرفر يحسبها مع كل طلب (موديول `authz` في الباك
إند)، والواجهة تأخذها من لقطة الوصول. اللقطة تُحفظ على الجهاز (ترسم الفتحة التالية
فوراً وبلا إنترنت) وتتجدد في الخلفية، وكل رد يحمل `X-Access-Version`: إن اختلف عن
نسخة اللقطة يُعاد طلبها فوراً — فتغيير المدير لدور موظف يظهر عنده بلا خروج.

- **`utils/access.ts`**: مرآة لثوابت الباك إند (`PERMS` و`FEATURES`). أي صلاحية أو
  ميزة جديدة هناك تُضاف هنا بنفس الاسم.
- **نطاق «فريقه فقط»** (`dataScope` في اللقطة، `access.teamScoped`): صلاحيات
  `COMPANY_WIDE_PERMS` (النوع «ج»، مرآة `@CompanyWide` بالباك إند: المسير،
  الأدوار، المستخدمون، التدقيق، أجهزة البصمة) تُعامل كأنها غير ممنوحة في `can`
  و`v-can`، وعنصر قائمة بـ `companyWide: true` يختفي. `TEAM_SCOPE_NOTES` تكتب في
  صفحة الأدوار نوع كل صلاحية مع هذا النطاق: «على فريقه فقط» (أ وصلاحيات
  الطلبات) أو «تسري على الشركة كلها» (ب). إجراء جديد يخص الشركة = حدّد نوعه
  وأضفه لإحداهما.
- **`utils/navigation.ts`**: المصدر الوحيد لعناصر القائمة الجانبية **ولقواعد
  الوصول لكل مسار** (تمنع الدخول بالرابط المباشر أيضاً). صفحة جديدة = عنصر هنا.
- **`stores/access.ts`**: لقطة الوصول — الهوية والصلاحيات (`permissionSet`) والفروع،
  ومميزات الباقة وحدودها واستهلاكها. `fetch(true)` بعد ما يغيّر الاستهلاك.
- **`stores/auth.ts`**: الجلسة (توكن الوصول في الذاكرة، الدخول والخروج ووضع الدعم)،
  والهوية من اللقطة: `userId` و`employeeId` و`isSuperAdmin` و`country` و`currency`
  و`timezone`. لا تفك التوكن لمعرفة صلاحية — استخدم `useAccess`.
- **الفروع**: `stores/branches.ts` يحمل فروع المستخدم. اختيار الفرع في النماذج
  والفلاتر يظهر فقط إن كان `hasMany` (أكثر من فرع).

## العملة والوقت والهاتف

- **المبالغ**: من `utils/format.ts` — `formatMoney(value)` بخانات عملة الشركة
  (2 أو 3)، و`formatCurrency(value)` مع رمزها. لا تستخدم `toFixed(2)`.
- **الوقت**: `formatDateTime` يعرض بمنطقة الشركة. حقول الإدخال تمرّ بـ
  `toZonedInput` / `fromZonedInput` من `utils/timezone.ts`.
- **ترتيب التاريخ**: سنة/شهر/يوم (`2026/12/09`) في كل مكان — العرض من
  `formatDate` / `formatDateTime` (لا تطبع `"2026-12-09"` خاماً)، والإدخال بـ
  `StbDateInput` فقط (لا `<input type="date">` مباشرة: المتصفح يعرضه بترتيب لغة
  الجهاز). `StbDateInput` خانة يُكتب فيها من الكيبورد (الفواصل تلقائية، و`2026/1/5`
  تصير `2026/01/05`) وأيقونته تفتح التقويم. الساعة بنظام 12 ساعة: `02:30` وبجانبها
  زر `AM/PM` يُبدَّل بالضغط أو بحرف `a`/`p` (`ص`/`م`)، ومن يكتب `14:30` تتحول
  `02:30 PM`. القيمة المخزنة تبقى 24 ساعة (`14:30`). الأرقام العربية (٠–٩) مقبولة.
  `min`/`max` props، والناقص أو غير الصالح يمنع الحفظ برسالة ويرجع لآخر قيمة عند الخروج.
  منطق القالب (تنسيق/تحليل/تحقق) دوال نقية في `utils/date-mask.ts`.
- **الهاتف**: المكوّن `StbPhoneInput` (كود الدولة حسب دولة الشركة).
- **الدول**: `utils/countries.ts` مرآة لقائمة الباك إند.

## المكوّنات المشتركة (`components/global`)

| المكوّن | الغرض |
|---|---|
| `AppSidebar` `AppTopbar` `MobileTabBar` | هيكل لوحة التحكم |
| `ConfirmDialog` `ToastContainer` | التأكيد والتنبيهات |
| `StbPhoneInput` `StbNumberInput` `StbDateInput` | حقول الإدخال |
| `TaxNumberField` | الرقم الضريبي بشكل دولة الشركة (`auth.tax` ← `utils/tax.ts`)؛ لا تكتب «15 رقماً» في صفحة. وما يخص هيئة الزكاة شرطه `auth.tax.eInvoicing`، وعنصر القائمة `eInvoicingOnly` |
| `StbUploader` `FileViewerModal` | رفع ملف (`v-model` = `FileRef` أو قائمة؛ يُرسل للخادم `id` فقط) ومعاينته وتحميله برابطه الموقَّع المؤقت |
| `components/attendance/*` | تبويبات صفحة الحضور: الأجهزة (`AttendanceDevicesTab` + `DeviceFormModal`)، السجلات (`AttendanceLogsTab` + `ManualPunchModal` + `EditPunchModal` — التعديل مرة واحدة خلال 24 ساعة)، الملخص اليومي، التقرير الشهري، كشف الشهر (`AttendanceSheet`)، الاستثناءات (`AttendanceExceptions`)، طلبات الحضور وقرارها (`AttendanceRequestsPanel`)، الإعدادات (طريقة حساب اليوم، شرائح التأخير، فترات رمضان، صورة البصمة) والعطلات، طريقة توصيل الجهاز (ومفتاحه مرة واحدة)، استيراد ملف بصمات، والأرقام غير المربوطة. و`MyAttendanceRequests` «طلبات حضوري» في الملف الشخصي |
| `components/letters/*` | `LettersTable` (الجدول المشترك والطباعة A4 من المحتوى المحفوظ)، `LetterIssueModal` (الإصدار والمعاينة بـ `PrintDocument`)، `LetterCancelModal`، `EmployeeLettersCard` (ملف الموظف)، `MyLettersCard` (خطاباتي وإقرار الإنذار) — `utils/hr-letters.ts` يحوّل المحتوى لـ `PrintDoc` |
| `components/custody/*` | `CustodyTable` (الجدول المشترك)، `CustodyIssueModal` (التسليم والتعديل؛ يقفل يوم التسليم وحالتها بعد الإقرار)، `CustodyCloseModal` (الاسترجاع أو الفقد والتحميل خصماً معلّقاً)، `EmployeeCustodyCard` (ملف الموظف؛ يعيد تحميل إخلاء الطرف)، `MyCustodyCard` (عهدتي والإقرار في ملفي) — الأسماء في `utils/custody.ts` |
| `components/talent/*` | `PerformanceTab` (الدورات وتقييماتها، الفتح بقسم أو للكل، الإغلاق)، `CycleModal` (المعايير بأوزانها)، `ReviewModal` (المقيّم يختار وصفاً لكل معيار ويحفظ ثم يسلّم؛ الموظف يرى التقدير ويقرّ — بلا عرض للحساب)، `TrainingTab` + `CourseModal` + `EnrollmentsModal` (التسجيل والنتيجة والساعات المحضورة)، `RecruitmentTab` + `OpeningModal` + `CandidatesModal` (لوحة المراحل، الرفض بسبب، التعيين وربطه بملف الموظف)؛ وبطاقات الملف `TeamReviewsCard`، `MyReviewsCard`، `MyTrainingCard` |
| `components/payroll/BankFileModal` | زر «ملف البنك» في تفاصيل المسير: الصيغة (حسب دولة الشركة)، فحص الجاهزية، النواقص مع خيار استبعاد أصحابها، المستثنون، سجل الملفات، والتنزيل باسم السيرفر (`useApi().download` مع `preferServerName`) |
| `components/leaves/*` | `LeaveYearsTable` (الرصيد سنةً سنة)، `LeaveTypesPanel` و`LeaveTypeModal` (تبويب «أنواع الإجازات»: الحدود، شرائح الأجر، نصف اليوم والساعات، قوالب قانون الدولة)، `LeaveTypeBalances` (أرصدة الأنواع في تفاصيل الموظف) — الأسماء والنصوص في `utils/leaves.ts` |
| `components/shifts/*` | صفحة الدوام: `ShiftFormModal` (ثابتة/مقسومة/مرنة، استراحة، موعد يوم الأسبوع ورمضان، وتاريخ السريان عند تغيير الأوقات)، `RotationsPanel` (التناوب)، `AssignmentsPanel` (تعيين جماعي وسجل كل موظف) |
| `components/contracts/ContractRenewModal` | تجديد عقد من تاريخ انتهائه (6/12/24 شهراً أو أخرى، والمقترح مدته) مع سجل تجديداته — في صفحة العقود وملف الموظف. حالة العقد ونافذة التجديد (30 يوماً) في `utils/contracts.ts` |
| `components/leaves/LeaveAllowanceHistory` (و`utils/leave-allowance`) | سجل بدل الإجازة في ملف الموظف: كم يوماً في السنة ومن أي يوم ولماذا، مع إضافة وتصحيح بتاريخ سابق أو قادم. شكله مع سجل الراتب من `assets/scss/_change-log.scss` |
| `components/settlements/SettlementStatementDrawer` (و`utils/settlement-statement`) | كشف التسوية على الشاشة وطباعته: لتسوية مؤكدة (`settlementId`) أو مبدئي لموظف (`employeeId` و`date`) — من صفحة التسويات وملف الموظف |
| `components/profile/*` | الملف الشخصي: `ProfileIdentity` (من أنا)، `ProfileMoney` (الراتب والمكافآت والسلف والقروض)، `ProfileLeaves` (الرصيد والسجل). تبويباته `v-show` فيجد `?tab=` القادم من إشعار قسمه |
| `global/AppSidebar` `global/SidebarLink` (و`useSidebarNav()`) | القائمة الجانبية: بحث في الصفحات (Ctrl+K)، تثبيت بالنجمة (لكل مستخدم على جهازه)، يُفتح قسم الصفحة الحالية وحده في القوائم الطويلة وما فتحه المستخدم يبقى، وعدّاد الإشعارات والطلبات المنتظرة. مطوية: أيقونة لكل قسم وصفحاته في نافذة بجوارها. قسم جديد في `navigation.ts` يحتاج `icon` |
| `components/hr/SettlementDatePicker` | تاريخ تسوية نهاية الخدمة أو بدل الإجازة: اليوم، أو نهاية العقد (إن انتهى)، أو تاريخ سابق — لا المستقبل |
| `FeatureGate` `AccessState` | قفل ما هو خارج الباقة أو الصلاحية |
| `StockProductPicker` | اختيار أصناف في مستندات المخزون: الأسهم وEnter، ويرسل نص البحث مع الصنف (لمعرفة الباركود ووحدته)، و‎`#empty`‎ لإضافة صنف جديد |
| `components/entry/*` | **هيكل صفحات إدخال المستندات** (شراء، بيع، أوامر، عروض): `EntryPage` (عنوان، حفظ على الجهاز، شريط سفلي ثابت، لوحة «تم»، Ctrl+Enter)، `EntryReview` و`EntryNotes` (المراجعة وما يمنع)، `EntryTotals`، `PartyCard` (رصيد الطرف وآخر مستنداته)، `PasteItemsModal` (لصق من Excel)، `KnownItemsModal` (أصناف تعامل بها). السلوك في `useEntryFlow` و`utils/entry.ts`، والتنقل بين الأسطر في `utils/line-keys.ts`، والأنماط في `_entry.scss`. مستند جديد يبدأ من هنا |
| `PartyField` | العميل أو المورد في أي نموذج: بحث بالاسم أو الهاتف (المحمّل ثم السيرفر)، و`quick-add` لإضافته دون مغادرة المستند |
| `components/purchasing/*` | صفحتا فاتورة وأمر الشراء: `PurchaseItemsCard` و`PurchaseLines` (الأسطر)، `SupplierQuickAdd` `ProductQuickAdd`، `PurchaseAttachments`، `PriceReviewList` (أسعار البيع بعد الاعتماد). الحالة في `usePurchaseInvoiceForm` و`usePurchaseOrderForm` فوق `usePurchaseLines`، والحسابات والأسعار المقترحة في `utils/purchase-entry.ts` |
| `components/sales/*` | `IssueInvoiceModal` (إصدار فاتورة المكتب بمدفوعاتها)، `SalesOrderConfirm` (تأكيد أمر البيع وقرار النقص)، `CustomerQuickAdd`. المشترك بين صفحات البيع في `useSalesDocument` |
| `components/inventory/StockItemsPicker` | أصناف التحويل والجرد والتسوية: مسح يعدّ (بوحدة الباركود)، لصق من Excel، ولوحة المفاتيح لما في الـ slot |
| `SalesLinesEditor` | أسطر مستند بيع في المكتب (فاتورة، أمر، عرض): بحث وباركود، الوحدة وسعرها، المتاح، آخر سعر للعميل وأصنافه، لصق، الخصم، ومشاكل كل سطر (`problems`)، وصف «قائمة الأسعار» (`v-model:price-list-id`، و`applyCustomer()` عند اختيار العميل). الإجماليات في الصفحة |
| `useLinePricing` (composable) | تسعير أسطر البيع بقائمة الأسعار داخل `SalesLinesEditor`: قائمة العميل، الصنف المضاف، الوحدة، شرائح الكمية؛ السعر اليدوي لا يُكتب فوقه، وبلا اتصال سعر الصنف |
| `CatalogProductPicker` | بحث صنف من الكتالوج بلا مخزن (المكوّنات، قوائم الأسعار، الملصقات) |
| `utils/barcode.ts` · `utils/labels.ts` | رسم الباركود SVG بلا مكتبة (EAN-13 وCode 128)، وقوالب ملصقات الرول وA4 وطباعتها من إطار مخفي بمقاس `@page` لكل قالب |
| `SalesInvoicePrint` | طباعة فاتورة البيع (A4 أو حراري 80/58مم) بعنوان الفرع، وتصديرها صورة وPDF (`exportAs`) |
| `PrintMenu` `PrintDocument` `PrintHost` | **محرك الطباعة**: أي مستند أو تقرير يُطبع A4 أو حرارياً 80/58مم ويُصدَّر صورة PNG وPDF ويُشارك — انظر «الطباعة والتصدير» تحت الجدول |
| `CommerceReports` | صفحة تقارير موديول (المبيعات، المشتريات، المخزون) من قائمة السيرفر: فلاتر التقرير، جدوله وإجمالياته، الطباعة وExcel |
| `SalesReturnModal` `PurchaseReturnModal` `PosReturnModal` | المرتجعات |
| `CustomerPaymentModal` `SupplierPaymentModal` | القبض والسداد |
| `DocPager` | ترقيم القوائم |
| `SupportBanner` `OwnerHome` | وضع الدعم وصفحة مالك النظام |
| `ConnectionBanner` | شريط انقطاع الاتصال في لوحة التحكم (`useConnection`) |
| `NotificationBell` `NotificationDetailDrawer` | جرس الإشعارات (عدّاد وبث لحظي وصوت) ودرج تفاصيل الإشعار المركّب في التخطيط — يفتحه `useNotificationsStore().openItem` |
| `NotificationComposeModal` `NotificationPreferencesModal` | رسالة الإدارة للموظفين (موظفون/فروع/أقسام/الجميع) وكتم أنواع الإشعارات |
| `AuditButton` (و`audit/AuditTrail` `audit/AuditEntry`) | **سجل أي سجل**: `<AuditButton entity="product" :entity-id :name icon-only />` في أي جدول أو صفحة — من فعل ماذا ومتى وما تغيّر. يظهر لمن يملك `view_audit_logs` فقط |
| `SideDrawer` | درج جانبي عام (عنوان، تذييل، Esc، إعادة التركيز) |
| `requests/RequestDrawer` | درج أي طلب (بياناته، مرفقاته، البديل، ومن وافق حسب الهيكل، والقرار). مركّب في التخطيط: `useRequestsStore().open(type, id)` من أي صفحة |
| `requests/SubstitutePicker` `requests/ApprovalTimeline` `requests/DelegationsCard` | اختيار الموظف البديل وصلاحياته، خط الاعتماد، وتفويضاتي |
| `hr/InsuranceSettings` `employees/SalaryInsuranceFields` (و`useLabor()`، متجر `labor`) | قانون عمل دولة الشركة: تأميناتها ونسبها، ونظام الموظف وأجر اشتراكه. **كل مسمى يخص الدولة** (الجنسية، الهوية، الإقامة، الحساب البنكي، اسم التأمينات) من `useLabor()` لا نصاً في الصفحة |
| `AttachmentsList` `EmployeeAvatar` `PayoutFields` | عرض مرفقات، صورة موظف أو حروفه، وطريقة الصرف (مع المسير أو مباشرة بتاريخه) |
| `attendance/AttendanceQuick` `attendance/EmployeeAttendance` | نافذة الحضور السريعة في الشريط العلوي، وحضور موظف في شهر |
| `hr/EmployeePicker` `hr/EmployeeMultiPicker` | اختيار موظف (أو أكثر) بالبحث بالاسم أو الكود. قائمتهما `useEmployeesStore().options` (`/employees/options`) وتعمل بلا صلاحية «عرض الموظفين»؛ لا تستعمل `fetchAll` لنموذج اختيار. لا `<select>` بأسماء الموظفين |
| `hr/HrListToolbar` `hr/HrNoResults` (و`useListView`) | بحث وفلاتر وصفحات لقوائم الموارد البشرية، محفوظة في الرابط |
| `hr/HrViewSwitch` (و`useViewMode(key, fallback)`) | زر «جدول / بطاقات» في كل قوائم الموارد البشرية ومركز الطلبات، يتذكره الجهاز لكل صفحة، والفون بطاقات دائماً. قائمة أصلها جدول: `is-cards` على `.table-card` تكفي (`_table-cards.scss`)، بلا نسخة ثانية ولا أزرار مكررة |
| `employees/EmployeeCard` (و`utils/employee-alerts`) | بطاقة الموظف: أحمر ما فات موعده (إقامة، عقد، شهادة)، أصفر ما قارب (60 يوماً، والتجربة 30) أو له آخر يوم عمل محدد، والسبب مكتوب. `data-tone` على `<tr>` يلوّن الصف والبطاقة بنفس القاعدة (العقود، العهد المتأخرة، «محتاج متابعة») |
| `hr/HrOwnRequests` | طلبات الموظف نفسه حين لا يملك رؤية طلبات غيره |
| `useConfirmAction` + `ConfirmDialog` بـ `tone="payout"` | تأكيد قبل أي صرف، باسم الموظف والمبلغ |
| `payroll/PayrollLines` (و`utils/payroll-lines`) | تفصيل البدلات والمستحقات والخصومات بنداً بنداً في المسير |
| `hr/money/HrMoneyPage` (و`HrRowActions` `HrActionDialog` `HrFormModal` `HrNote` `HrProgress`، و`utils/hr-money.ts`) | هيكل واحد لصفحات المكافآت والخصومات والسلف والقروض وتسويات الإجازة ونهاية الخدمة: الأرقام (تتبع الفلاتر) والفلاتر والجدول/البطاقات وترتيب الأزرار وأسماء الحالات. صفحة مال جديدة للموظفين تُبنى به. `HrNote` نبرة «للعلم» لحدود القانون: لا تمنع الحفظ |
| `hr/money/HrBulkModal` · `HrBatchBanner` · `HrTypeTotals` | المكافآت والخصومات: تسجيل جماعي (الاختيار ثم مراجعة الأسماء والمبالغ ثم الحفظ)، واعتماد الدفعة أو رفضها كلها، والمعتمد حسب النوع |
| `hr/money/HrDeferModal` (يفتحه `HrDeferButton`: باهت بسببه لما يُحصَّل مباشرة) | تأجيل قسط شهر من قرض أو سلفة أو خصم بسبب، وما أُجّل من قبل مع التراجع عنه |
| `hr/EmployeeStatement` | كشف حساب الموظف بفترة وPDF: تبويب `?tab=statement` في ملف الموظف (بـ `employeeId`) وفي الملف الشخصي (بدونه = صاحب الحساب) |
| `hr/DebtRepaymentModal` | سداد قرض أو سلفة: الطريقة، تسجيل التحصيل المباشر، وسجله وإلغاؤه |
| `payroll/PayrollReviewPanel` | مراجعة المسير قبل صرفه |
| `employees/EmployeeEditModal` | تعديل ملف الموظف من القائمة أو من ملفه |
| `FormDraftNotice` | «لديك نسخة لم تُحفظ» في النماذج الطويلة (`useFormDraft`) |
| `AccountSelect` `JournalEntryModal` `AccountingInactive` | اختيار حساب من الشجرة، عرض قيد وعكسه، ودعوة تفعيل المحاسبة |
| `ReportExport` | زرا تصدير Excel / PDF لمسار تصدير في الباك إند بفلاتر التقرير المعروض (يظهران لباقة فيها `reports_export`؛ `formats` يحدد أيهما) |

### الطباعة والتصدير

نموذج واحد لكل مطبوع: `PrintDoc` (`types/print.ts`) — عنوان ورقم وحقول رأس
وأقسام (جدول، حقول، ملخص، نص، توقيعات) وQR. الصفحة تبنيه (`utils/print-docs.ts`
للفواتير والسندات والكشوف، و`CommerceReports` للتقارير) وتعطيه لـ
`<PrintMenu kind="purchase-invoice" :doc="() => ...">`:

- **المقاس**: A4 أو حراري 80مم أو 58مم، ويُحفظ آخر اختيار لكل نوع مستند
  (`localStorage: stb.print.paper.<kind>`).
- **الرسم**: `PrintDocument` يرسم المستند بالمقاس: رأس الشركة من
  `GET /tenants/me/branding` (الاسم التجاري، الرقم الضريبي إن كانت مسجّلة،
  العنوان)، وعلى الحراري الضيق يصير الجدول العريض **بطاقات** (عمود `thermal:
  primary` عنوانها، و`hidden` لا يُطبع، والفارغ والصفر لا يُطبعان).
- **الإخراج** (`utils/doc-export.ts`، في المتصفح بلا سيرفر فيعمل بلا إنترنت):
  الطباعة بقاعدة `@page` للمقاس؛ الصورة بـ `modern-screenshot`؛ الـ PDF بـ `jspdf`:
  A4 صفحات حقيقية يتكرر فيها رأس الجدول وأرقام الصفحات، والحراري صفحة واحدة بطول
  المستند. **الـ PDF صورة**: نصه لا يُحدَّد ولا يُبحث فيه.
- قالب خاص (فاتورة البيع) يمرّر `handler` بدل `doc`: يطبع بنفسه أو يرجع الملف.

رسوم الصفحة الرئيسية في `components/dashboard` (`ChartBox` `ChartCard`
`DonutChart` `StatTile`) على Apache ECharts، وألوانها من `utils/charts.ts`.
ECharts **لا يدخل حزمة الصفحة**: `ChartBox` يحمّل `utils/echarts-setup.ts`
بـ `import()` عندما يقترب الرسم من الشاشة، ومكانه محجوز بارتفاعه. رسم جديد
بنوع آخر (scatter، gauge...) يُسجَّل هناك لا في المكوّن.

**فتح سجل من رابط** (`composables/useOpenFromRoute.ts`): صفحة تستدعيه بدالة تفتح
السجل من `?open=<id>`، ثم يُزال من الرابط. به يوصل الضغط على الإشعار لسجله نفسه؛
الوجهات في `notification-links.ts` بالباك إند، و`store.follow` في الواجهة يقرر:
سجل ← ينتقل، رسالة ← تفاصيلها. إشعارات كثيرة وصلت معاً تُعلَن بتنبيه واحد بعددها.

## التصميم

**المرجع**: Design System «STB ERP» في Claude
(https://claude.ai/artifact/KaUosqH4uSi4sNxgQ9TMVT): التوكنز والمكوّنات بمعاينات
حية وقواعد الاستخدام. الهوية **أداة عمل هادئة**: لون فعل واحد (أزرق STB)،
الفصل بخطوط 1px لا بظلال، بلا تدرجات ولا توهج ولا `backdrop-filter`، ولا
شيء يرتفع عند المرور.

- الألوان من متغيرات CSS في `_themes.scss` — **الفاتح افتراضي** والداكن اختيار
  (`useTheme`، cookie `stb_theme`). الأسماء القديمة باقية لأن الصفحات تستخدمها:
  `$stb-surface` = الغائر (رؤوس الجداول)، `$stb-surface-2` = اللوحات والحقول،
  `$stb-dark` = خلفية الصفحة. جديدة: `$stb-brand-soft` (المختار/النشط)،
  `$stb-line-strong` (حدود الحقول 3:1)، `$stb-focus-ring`، و`$stb-*-soft`
  لخلفيات الحالات. `$gradient-*` صارت ألواناً مصمتة. لا ألوان ثابتة داخل
  المكوّنات (`#hex` أو `rgba(...)` صريح).
- **الخط**: IBM Plex Sans Arabic (400/500/600) وIBM Plex Mono للأكواد (`.mono`)،
  مستضافان في `public/fonts` (`_fonts.scss`) — لا طلب لـ Google Fonts، ويعملان
  بلا إنترنت. أقصى وزن 600. الأرقام في الجداول بعرض ثابت (`tabular-nums`).
- **الخلفية المتحركة** (`StbBackdrop` + `utils/backdrop.ts`): خطوط بيانات رفيعة
  تنساب، في الرئيسية وشاشات الدخول فقط (`backdropAllowedOn` في
  `useBackdrop`). كل خط يُرسم مرة واحدة على canvas، والحركة CSS `transform`
  على الـ GPU (لا JavaScript في أي إطار). تحترم `prefers-reduced-motion`، وثابتة
  على الأجهزة الضعيفة وتوفير البيانات، وللمستخدم مفتاح في الشريط العلوي (cookie
  `stb_motion`). لا تضفها لشاشات العمل (الكاشير، الجرد، الطيار، الحقل).
- **المؤشرات**: `stat-card` داخل `.doc-stats` و`StatTile` داخل `.home-kpis` تُعرض
  لوحة واحدة مقسومة بخطوط رفيعة، العنوان فوق الرقم، والأيقونة إشارة خافتة لا
  مربع ملون. تبويبات `doc-tab` نص بخط سفلي للنشط.
- **تبديل الوضع** (`useTheme().setTheme`): View Transitions — المتصفح يمزج صورتي
  الصفحة قبل وبعد على الـ GPU في 180ms (المدة في `_themes.scss`)، وبلا دعم
  للـ API أو مع تقليل الحركة: تبديل فوري. **لا تضف `transition` على كل العناصر
  عند التبديل**: آلاف العناصر تتحرك ألوانها على المعالج = لاج (قيس قبل الإصلاح:
  تعليق 1.8 ثانية على معالج أبطأ 4x، وبعده 0.19). `ThemeToggle` زر أيقونة واحد.
- **أزرار الصفوف**: `btn--icon` مع `btn--danger|success|warning` بلا إطار ولا خلفية
  حتى المرور. `btn--outline` = شكل `secondary` المحايد. أرقام المستندات والأكواد
  `doc-code` نص mono بلا كبسولة. `doc-section` مساحة غائرة بلا إطار.
- **نص فوق تعبئة ملونة** (accent/success/warning/danger): `$stb-on-accent` لا `#fff`
  — هذه الألوان فاتحة في الداكن فيضيع الأبيض فوقها.
- **الحقول المعرّفة داخل صفحة**: حدّها `$stb-line-strong` (3:1) لا `$stb-border`،
  وتركيزها `border-color: $stb-focus-ring` + `box-shadow: 0 0 0 1px $stb-focus-ring`.
- أصناف جاهزة: `page-container`، `page-header`، `card`، `data-table`،
  `table-responsive`، `btn btn--primary`، `form-group`، `form-input`،
  `form-select`، `badge`، `modal`، وأصناف المستندات `doc-*` (`_documents.scss`).
- الجداول تتحول لبطاقات على الجوال تلقائياً (`plugins/table-labels.client.ts`).
- **شريط التمرير** (OverlayScrollbars، `plugins/scrollbars.client.ts`): الصفحة
  وكل عنصر `overflow: auto | scroll` يأخذه تلقائياً بلا تعديل في الصفحة. رفيع
  ويتّسع عند الاقتراب، وشكله في `_scrollbars.scss`. الشريط يُضاف **آخر أبناء**
  العنصر المتمرر: لعناصر قائمة تتمرر استخدم `:last-of-type` أو `& + &` بدل
  `:last-child`. شريط مخفي عمداً: `scrollbar-width: none`. عنصر يبقى بشريط
  المتصفح: `data-native-scroll`.
- الأيقونات من `lucide-vue-next`.

## شاشة الكاشير (`/pos`)

نوافذها مكوّنات `components/global/Pos*` (موافقة المشرف، المعلّقة، حركة الدرج،
العميل، الخصم، تقرير الوردية، الاختصارات، الطاولات، حالة المطبخ، بون المطبخ
المطبوع، ولوحة الأرقام العائمة `PosNumpad`)، وأنماطها المشتركة في
`assets/scss/_pos.scss`. منطقها في `app/pos/` (`promotions.ts` تسعير السلة
والعروض، `scale.ts` باركود الميزان، `display.ts` شاشة العميل،
`store/restaurant.ts` الطاولات والإرسال للمطبخ). مرجع الاستخدام:
`back-end/erp-sass/docs/pos-screen.md`.

مميزات الشاشة لكل شركة: `pos.features` (في `pos/store/state.ts`: إعداد الشركة ×
الباقة × ما تحتاجه كل ميزة) — كل زر واختصار في الشاشة يُشرط بميزته. القائمة
والقوالب يقرأها `/dashboard/pos/settings` من السيرفر (`GET /pos/screen-settings`)،
ومرآة المفاتيح والافتراضي في `pos/types.ts` و`state.ts`.

شاشة المطبخ `/kitchen` (`pages/kitchen.vue`) صفحة بجلسة مستخدم (صلاحية
`use_kitchen_display`) تسأل `/pos/kitchen/orders` كل 5 ثوانٍ — ليست جزءاً من
تطبيق الكاشير الذي يعمل بلا إنترنت.

تطبيق داخل التطبيق: يُرسم في المتصفح فقط (`ssr: false`)، هيكله يخزّنه الـ
service worker، وبياناته في IndexedDB (`app/pos/db.ts`). يعمل بهوية الجهاز لا
المستخدم. الشرح الكامل: `back-end/erp-sass/docs/pos-offline.md`.

## العمل بلا إنترنت

- **مبالغ مستند لم يُرفع**: السيرفر هو من يحسبها، فالصفحة تمرّر `preview` مع الحفظ
  (`api.post/patch`): الإجمالي والأسماء كما تظهر في القوائم حتى الرفع. تُحفظ مع
  العملية على الجهاز و**لا تُرسل**. مستند جديد يُنشأ بلا إنترنت يحتاج مثلها، وإلا
  ظهر إجماليه صفراً.
- **شاشات تعمل بلا إنترنت** (كلها `ssr: false` ويخزّن هيكلها `public/sw.js`،
  وتسجّله بـ `registerOfflineShell()`): الكاشير `/pos`، الطيار `/driver`
  (`app/driver/offline.ts` — طابور في localStorage)، والعدّ `/stocktake/[id]`
  (`app/stocktake/` — IndexedDB)، والشاشة الميدانية للمزارع `/field`
  (`app/field/db.ts` — IndexedDB `stb-field`).
- **لوحة التحكم تتحمل الانقطاع** ولا تعمل بدونه: `useApi` يحوّل فشل الشبكة إلى
  `NetworkError` برسالة واضحة ويحدّث `useConnection` (الشريط)، ولا يُخرج
  المستخدم إلا إن رفض السيرفر الجلسة صراحة. النماذج الطويلة تحفظ مسودتها على
  الجهاز بـ `useFormDraft` — لنموذج طويل جديد: `draft.start()` عند الفتح،
  `draft.saved()` بعد الحفظ، و`<FormDraftNotice :draft="draft" />` في النافذة.
- الشرح الكامل: `back-end/erp-sass/docs/offline.md`.

## خريطة الصفحات ← الموديولات

| الصفحة | الموديول (في الباك إند) | المخزن |
|---|---|---|
| `/dashboard` | dashboard | — (الصفحة تطلب مباشرة) |
| `/dashboard` (قسم الهيكل: `components/org/*`، رابط موظف `?org=<id>`) | org-chart | `orgChart` |
| `/dashboard/requests` (مركز الطلبات، رابط طلب `?open=leave:<id>`) | requests · approvals | `requests` |
| `/dashboard/audit` (سجل التدقيق) | audit | `audit` |
| `/dashboard/hr-settings` (إعدادات الموارد البشرية) | hr-settings | `hrSettings` |
| `/dashboard/users` | users | `users` |
| `/dashboard/branches` | branches | `branches` |
| `/dashboard/departments` (الأقسام ورؤساؤها وجاهزيتهم للاعتماد، والتوزيع التلقائي) | departments، org-chart | `departments` |
| `/dashboard/roles` · `/permissions` | roles · permissions | `roles` · `permissions` |
| `/dashboard/countries` (مالك النظام: فتح الدول، الرقم الضريبي، النسب بتواريخها وتحديث الشركات، المسميات والعطلة) | countries | `countries` |
| `/dashboard/companies` · `/plans` · `/admin/subscriptions` · `/subscription` | tenants · plans · subscriptions | `tenants` · `plans` · `subscription` |
| `/dashboard/notifications` · `/profile` | notifications · profile | `notifications` · `profile` |
| `/dashboard/products` (‎`?open=<id>` يفتح الصنف) · `/products/settings` (ومعها تبويب الخصائص) | catalog | `catalog` |
| `/dashboard/products/families` (متغيرات الأصناف: المصفوفة، ‎`?open=<id>`) | catalog | `catalog` |
| `/dashboard/products/price-lists` (قوائم الأسعار وشرائحها) | catalog | `priceLists` |
| `/dashboard/products/labels` (ملصقات الباركود: ‎`?invoiceId=` / ‎`?familyId=` / ‎`?productIds=`) | catalog | `catalog` · `priceLists` |
| `/dashboard/inventory` · `/movements` · `/transfers` (بالأرقام التسلسلية المرسلة والمستلمة) · `/stocktakes` · `/warehouses` · `/lots` (الدفعات والانتهاء) · `/stocktake/[id]` (شاشة العدّ، بلا إنترنت، ومسح الـ IMEI) | inventory | `inventory` |
| `/dashboard/inventory/serials` (الأرقام التسلسلية والضمان، وتسجيل أرقام بضاعة موجودة) | inventory | `inventory` (+ `components/global/SerialsInput.vue` و`utils/serials.ts` لإدخال الأرقام في الشراء والبيع والمرتجعات والتحويلات والجرد والكاشير) |
| `/dashboard/sales/reports` · `/purchasing/reports` · `/inventory/reports` · `/delivery/reports` (`CommerceReports`) | reports | — (الصفحة تطلب مباشرة) |
| `/dashboard/purchasing` · `/orders` · `/returns` · `/payments` · `/suppliers` | purchasing | `purchasing` |
| `/dashboard/purchasing/invoice` (إدخال فاتورة شراء أو تعديل مسودتها: ‎`?id=`‎ · ‎`?copy=`‎ · ‎`?supplierId=`‎) | purchasing | `purchasing` · `catalog` · `inventory` |
| `/dashboard/purchasing/order` (إدخال أمر شراء أو تعديل مسودته: ‎`?id=`‎ · ‎`?copy=`‎ · ‎`?supplierId=`‎) | purchasing | `purchasing` · `catalog` · `inventory` |
| `/dashboard/purchasing/landed-costs` (تكاليف الشحن والتخليص وتوزيعها على أصناف الفواتير) | purchasing | `purchasing` |
| `/dashboard/sales` · `/orders` · `/quotes` · `/returns` · `/payments` · `/customers` · `/settings` | sales | `sales` |
| `/dashboard/sales/zatca` (الربط مع هيئة الزكاة: البيانات الناقصة، الربط، الأجهزة، والمستندات؛ نواة التوقيع `app/zatca/core` **منسوخة من الباك إند** بـ `npm run zatca:sync-web` فلا تُعدَّل هنا) | zatca | `zatca` |
| `/dashboard/sales/invoice` · `/order` · `/quote` (إدخال فاتورة أو أمر بيع أو عرض سعر: ‎`?id=`‎ مسودة، ‎`?copy=`‎ مثل سابق) | sales | `sales` · `catalog` · `inventory` |
| `/pos` · `/pos/display` · `/kitchen` (شاشة المطبخ، بمحطة أو بالكل) · `/dashboard/pos/devices` · `/cashiers` · `/shifts` · `/promotions` · `/settings` (مميزات الشاشة) · `/restaurant` (الطاولات والمطبخ) · `/audit` | pos | `pos` · `posAdmin` |
| `/dashboard/manufacturing` · `/manufacturing/orders/[id]` · `/boms` · `/work-centers` · `/planning` | manufacturing | `manufacturing` |
| `/dashboard/restaurant/recipes` · `/menu` (الإضافات) · `/stations` · `/reservations` · `/reports` | pos · manufacturing (الوصفات) | `restaurant` · `manufacturing` |
| `/dashboard/farms` · `/farms/[id]` (الخريطة والتقسيم والمياه والطقس) · `/plantings` · `/plants` (سجل النخيل) · `/operations` · `/harvests` · `/inspections` · `/crops` · `/reports` · `/field` (الشاشة الميدانية، بلا إنترنت) | farms | `farms` (+ `useFarmScope`، `components/farms/FarmMap.vue` — Leaflet، `QrScanner.vue` — مسح بالكاميرا، `FarmLabelsPrint.vue` — لوحات QR، `utils/farm-codes.ts` — عقد الرموز) |
| `/dashboard/delivery` · `/agents` · `/settlements` · `/driver` (شاشة الطيار على جواله، برابطه بلا تسجيل دخول) | delivery | `delivery` |
| `/dashboard/delivery/statements` (استيراد كشف شركة الشحن ومطابقته) · `/settings` (كود التسليم وربط واتساب) · `/track/[token]` (صفحة تتبع العميل العامة، بلا تسجيل دخول) | delivery | `delivery` |
| `/dashboard/accounting` · `/chart` · `/journals` · `/expenses` · `/ledger` · `/trial-balance` · `/statements` · `/vat-return` | accounting | `accounting` |
| `/dashboard/quotations` | quotation | `quotations` |
| `/dashboard/hr-followup` (محتاج متابعة) | dashboard | `useApi` مباشرة |
| `/dashboard/employees` · `/employees/[id]` (تبويبات: `?tab=`) | employees | `employees` |
| `/dashboard/contracts` · `/salaries` · `/payroll` · `/payroll/tax` (كشف ضريبة الرواتب، لدولة يحسبها النظام: `incomeTaxOnly` في القائمة) | contracts · salaries · payroll | بنفس الاسم (والضريبة `payroll` و`labor`) |
| `/dashboard/advances` · `/loans` · `/bonuses` · `/deductions` | advances · loans · bonuses · deduction | `advances` · `loans` · `bonuses` · `deductions` |
| `/dashboard/leaves` · `/settlements` · `/resignations` · `/eos` | leaves · settlements · resignations · eos | بنفس الاسم |
| `/dashboard/custody` (عهد الموظفين) | custody | `custody` |
| `/dashboard/hr-letters` (الخطابات) | hr-letters | `hrLetters` |
| `/dashboard/talent` (المواهب: الأداء، التدريب، التوظيف — ميزة `talent_module`) | talent | `talent` |
| `/dashboard/attendance` · `/shifts` | attendance · shifts | `attendance` · `shifts` |

## إضافة صفحة لموديول جديد

1. الأنواع في `types/`، ثم مخزن في `stores/` (مع `reset()`).
2. الصفحة في `pages/dashboard/` — انسخ هيكل صفحة قريبة (مثل `branches.vue`
   لصفحة إدارة بسيطة).
3. عنصر في `utils/navigation.ts` بصلاحيته وميزته.
4. الصلاحيات والمميزات الجديدة في `utils/access.ts`.
5. أخفِ أزرار التعديل بـ `v-can`، وأزرار الإضافة المحدودة بـ `v-quota`.
6. سجّل الصفحة في الجدول أعلاه، وفي قسم «صفحات الواجهة» بملف الموديول في
   كتالوج الباك إند.
