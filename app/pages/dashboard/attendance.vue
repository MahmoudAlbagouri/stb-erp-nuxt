<!-- pages/dashboard/attendance/index.vue -->
<template>
  <div class="page-container">
    <!-- ══ Page Header ══════════════════════════════════════════════════════ -->
    <div class="page-header">
      <div class="page-header__title">
        <h1>نظام البصمة والحضور</h1>
        <p>إدارة أجهزة البصمة ومتابعة سجلات الدخول والخروج والإجازات</p>
      </div>
    </div>

    <!-- ══ Tabs Navigation ══════════════════════════════════════════════════ -->
    <div class="tabs-nav">
      <button
        :class="['tab-btn', { active: activeTab === 'devices' }]"
        @click="activeTab = 'devices'"
      >
        <Fingerprint :size="18" />
        الأجهزة المسجلة
      </button>
      <button
        :class="['tab-btn', { active: activeTab === 'logs' }]"
        @click="activeTab = 'logs'"
      >
        <ClipboardList :size="18" />
        سجل الحضور والانصراف
      </button>
      <button
        v-can="'view_attendance_summary'"
        :class="['tab-btn', { active: activeTab === 'summary' }]"
        @click="activeTab = 'summary'"
      >
        <CalendarCheck :size="18" />
        الملخص اليومي
      </button>
      <button
        v-can="'view_attendance_reports'"
        :class="['tab-btn', { active: activeTab === 'monthly' }]"
        @click="activeTab = 'monthly'"
      >
        <CalendarRange :size="18" />
        التقرير الشهري
      </button>
      <button
        v-can="'view_attendance_reports'"
        :class="['tab-btn', { active: activeTab === 'sheet' }]"
        @click="activeTab = 'sheet'"
      >
        <Table2 :size="18" />
        كشف الشهر
      </button>
      <button
        v-can="'view_attendance_summary'"
        :class="['tab-btn', { active: activeTab === 'exceptions' }]"
        @click="activeTab = 'exceptions'"
      >
        <TriangleAlert :size="18" />
        الاستثناءات
      </button>
      <button
        v-can="'view_attendance_requests'"
        :class="['tab-btn', { active: activeTab === 'requests' }]"
        @click="activeTab = 'requests'"
      >
        <Inbox :size="18" />
        طلبات الحضور
      </button>
      <button
        v-can="'view_attendance_summary'"
        :class="['tab-btn', { active: activeTab === 'settings' }]"
        @click="activeTab = 'settings'"
      >
        <Settings2 :size="18" />
        الإعدادات والعطلات
      </button>
    </div>

    <DailySummary v-if="activeTab === 'summary'" />
    <MonthlyReport
      v-if="activeTab === 'monthly'"
      :employees="employeesStore.employees"
    />
    <AttendanceSheet v-if="activeTab === 'sheet'" />
    <AttendanceExceptions v-if="activeTab === 'exceptions'" />
    <AttendanceRequestsPanel v-if="activeTab === 'requests'" />
    <AttendanceSettingsPanel v-if="activeTab === 'settings'" />

    <!-- ══ Tab Content: Devices ═════════════════════════════════════════════ -->
    <div v-if="activeTab === 'devices'" class="tab-content">
      <div class="action-bar">
        <button
          v-can="'create_biometric_device'"
          v-feature="'biometric_integration'"
          v-quota="'max_biometric_devices'"
          class="btn btn--primary"
          @click="openDeviceModal"
        >
          <Plus :size="18" />
          إضافة جهاز جديد
        </button>
      </div>

      <div v-if="store.loading" class="empty-state">
        <div class="spinner spinner--lg" />
      </div>

      <div v-else-if="!store.devices.length" class="card empty-card">
        <div class="empty-state">
          <WifiOff :size="40" class="empty-icon" />
          <div class="empty-state__title">لا توجد أجهزة مسجلة</div>
          <button
            v-can="'create_biometric_device'"
            v-feature="'biometric_integration'"
            v-quota="'max_biometric_devices'"
            class="btn btn--primary mt-4"
            @click="openDeviceModal"
          >
            <Plus :size="16" />
            إضافة جهاز
          </button>
        </div>
      </div>

      <div v-else class="grid-3">
        <div v-for="dev in store.devices" :key="dev.id" class="device-card">
          <div class="device-card__header">
            <div class="device-card__icon">
              <Fingerprint :size="28" />
            </div>
            <div class="device-card__tags">
              <span class="badge badge--system">
                {{ DEVICE_PROTOCOLS[dev.protocol]?.label ?? dev.protocol }}
              </span>
              <span :class="['badge', DEVICE_STATUS[dev.status].badge]">
                {{ DEVICE_STATUS[dev.status].label }}
              </span>
            </div>
          </div>
          <div class="device-card__body">
            <h3>{{ dev.alias || dev.serialNumber }}</h3>
            <p class="text-sm text-muted">
              <MapPin :size="12" class="inline-icon" />
              {{
                [branches.hasMany ? dev.branch?.name : "", dev.location]
                  .filter(Boolean)
                  .join(" — ") || "غير محدد الموقع"
              }}
            </p>
            <div class="divider"></div>
            <div class="device-details">
              <span
                >SN: <b>{{ dev.serialNumber }}</b></span
              >
              <span
                >Model: <b>{{ dev.model || "-" }}</b></span
              >
            </div>
            <p class="device-meta">
              <Clock :size="12" class="inline-icon" />
              آخر اتصال:
              {{
                dev.lastSeenAt ? formatDateTime(dev.lastSeenAt) : "لم يتصل بعد"
              }}
            </p>
            <p v-if="dev.protocol === 'zk_adms'" class="device-meta">
              <Cpu :size="12" class="inline-icon" />
              <template v-if="dev.handshakeAt">
                البروتوكول:
                <span dir="ltr">Push {{ dev.pushVersion || "1.x" }}</span>
              </template>
              <span
                v-else
                class="text-warning"
                title="يُطلب منه تلقائياً عند أول أمر؛ أو أعد تشغيل الجهاز"
              >
                لم يعرّف نفسه بعد منذ أُضيف
              </span>
            </p>
            <p v-if="dev.timezone" class="device-meta">
              <Globe :size="12" class="inline-icon" />
              توقيت الجهاز: <span dir="ltr">{{ dev.timezone }}</span>
            </p>
            <p class="device-meta">
              <ShieldCheck
                v-if="dev.allowedIps"
                :size="12"
                class="inline-icon text-success"
              />
              <ShieldAlert v-else :size="12" class="inline-icon" />
              <template v-if="dev.allowedIps">
                مقفول على: <span dir="ltr">{{ dev.allowedIps }}</span>
              </template>
              <template
                v-else-if="dev.protocol === 'zk_adms' && dev.ipLock === 'pinned'"
              >
                مثبّت على عنوانه
                <span v-if="dev.ipAddress" dir="ltr">({{ dev.ipAddress }})</span>
              </template>
              <template v-else>
                غير مقفول على عنوان
                <span v-if="dev.ipAddress" dir="ltr"
                  >(آخر: {{ dev.ipAddress }})</span
                >
              </template>
            </p>
            <!-- عنوان جديد أُوقف: الجهاز يحتفظ ببصماته حتى التوثيق -->
            <div v-if="dev.blockedIp" class="device-blocked">
              <ShieldAlert :size="14" />
              <span>
                اتصال من عنوان جديد
                <b dir="ltr">{{ dev.blockedIp }}</b> موقوف. إن كان الجهاز نفسه
                (تغيّر إنترنت الفرع) فوثّقه وتصل بصماته المحفوظة عليه.
              </span>
              <button
                v-can="'update_biometric_device'"
                class="btn btn--sm btn--primary"
                :disabled="trustingId === dev.id"
                @click="trustIp(dev)"
              >
                توثيق العنوان
              </button>
            </div>
          </div>
          <div class="device-card__footer">
            <button class="btn btn--sm btn--ghost" @click="openSetup(dev)">
              <PlugZap :size="14" />
              طريقة التوصيل
            </button>
            <button
              v-if="dev.protocol === 'zk_adms'"
              v-can="'sync_biometric_device'"
              class="btn btn--sm btn--ghost"
              @click="openPushUserModal(dev)"
            >
              <UserPlus :size="14" />
              إرسال موظف
            </button>
            <button
              v-if="dev.protocol === 'zk_adms'"
              v-can="'sync_biometric_device'"
              class="btn btn--sm btn--ghost"
              :disabled="syncingId === dev.id"
              @click="syncAllUsers(dev)"
            >
              <Users :size="14" />
              كل الموظفين
            </button>
            <button
              v-if="dev.protocol === 'zk_adms'"
              v-can="'view_biometric_devices'"
              class="btn btn--sm btn--ghost"
              @click="openCommands(dev)"
            >
              <ListChecks :size="14" />
              الأوامر
              <span
                v-if="dev.pendingCommands"
                class="count-pill"
                :title="`${dev.pendingCommands} أمر بانتظار الجهاز`"
                >{{ dev.pendingCommands }}</span
              >
            </button>
            <button
              v-can="'update_biometric_device'"
              class="btn btn--sm btn--ghost"
              @click="openEditDevice(dev)"
            >
              <Pencil :size="14" />
              تعديل
            </button>
            <button
              v-can="'update_biometric_device'"
              class="btn btn--sm btn--ghost"
              :disabled="togglingId === dev.id"
              @click="toggleDevice(dev)"
            >
              <Power :size="14" />
              {{ dev.status === "disabled" ? "تفعيل" : "إيقاف" }}
            </button>
            <button
              v-can="'delete_biometric_device'"
              class="btn btn--sm btn--danger"
              @click="confirmDeleteDevice(dev.id)"
            >
              <Trash2 :size="14" />
              حذف
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- ══ Tab Content: Logs ════════════════════════════════════════════════ -->
    <div v-if="activeTab === 'logs'" class="tab-content">
      <!-- ✅ شريط الفلاتر -->
      <div class="card filters-card">
        <div class="filters-grid">
          <div class="form-group">
            <label>من تاريخ</label>
            <StbDateInput
              v-model="filters.from"
              type="date"
              class="form-input"
            />
          </div>
          <div class="form-group">
            <label>إلى تاريخ</label>
            <StbDateInput v-model="filters.to" type="date" class="form-input" />
          </div>
          <div class="form-group">
            <!-- الحضور والانصراف دور البصمة في يومها (أولها وآخرها)، لا نوعها
                 من الجهاز: فلا يُفلتر بهما -->
            <label>النوع</label>
            <select v-model="filters.punchType" class="form-select">
              <option value="">كل السجلات</option>
              <option value="leave">الإجازات فقط</option>
            </select>
          </div>
          <div class="form-group">
            <label>الموظف</label>
            <select v-model="filters.employeeId" class="form-select">
              <option value="">كل الموظفين</option>
              <option
                v-for="emp in employeesStore.employees"
                :key="emp.id"
                :value="emp.id"
              >
                {{ emp.fullName }}
              </option>
            </select>
          </div>
        </div>
        <div class="filters-actions">
          <button class="btn btn--ghost" @click="applyFilters">
            <Search :size="16" />
            بحث
          </button>
          <button class="btn btn--ghost" @click="resetFilters">
            <RefreshCw :size="16" />
            إعادة تعيين
          </button>
          <div class="filters-actions__spacer" />
          <button
            v-can="'view_attendance_logs'"
            class="btn btn--outline"
            :disabled="exporting === 'excel'"
            @click="handleExport('excel')"
          >
            <span v-if="exporting === 'excel'" class="spinner spinner--sm" />
            <FileSpreadsheet v-else :size="16" />
            Excel
          </button>
          <button
            v-can="'view_attendance_logs'"
            class="btn btn--outline"
            :disabled="exporting === 'pdf'"
            @click="handleExport('pdf')"
          >
            <span v-if="exporting === 'pdf'" class="spinner spinner--sm" />
            <FileText v-else :size="16" />
            PDF
          </button>
          <button
            v-can="'import_attendance_logs'"
            class="btn btn--outline"
            @click="showImportModal = true"
          >
            <FileUp :size="16" />
            استيراد من ملف
          </button>
          <button
            v-can="'create_attendance_log'"
            class="btn btn--primary"
            @click="openManualLogModal"
          >
            <Plus :size="16" />
            تسجيل بصمة يدوية
          </button>
        </div>
      </div>

      <UnlinkedPins
        :employees="employeesStore.employees"
        @linked="reloadLogs"
      />

      <div v-if="store.loading" class="empty-state">
        <div class="spinner spinner--lg" />
      </div>

      <div v-else-if="!store.logs.length" class="card empty-card">
        <div class="empty-state">
          <ClipboardX :size="40" class="empty-icon" />
          <div class="empty-state__title">لا توجد سجلات في الفترة المحددة</div>
        </div>
      </div>

      <div v-else class="card table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>الموظف</th>
                <th>وقت البصمة</th>
                <th>النوع</th>
                <th>ساعات العمل</th>
                <th>إضافي</th>
                <th>الحالة</th>
                <th>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="log in store.logs" :key="log.id">
                <td>
                  <div class="employee-cell">
                    <span class="employee-name">
                      {{ log.employee?.fullName || "غير معروف" }}
                    </span>
                    <span class="employee-pin"
                      >PIN: {{ log.deviceUserId }}</span
                    >
                  </div>
                </td>
                <td>{{ formatDateTime(log.punchTime) }}</td>
                <td>
                  <!-- دورها في يومها: أولها حضور وآخرها انصراف، أياً كان
                       نوعها من الجهاز -->
                  <span
                    v-if="log.dayRole"
                    :class="['badge', PUNCH_ROLES[log.dayRole].badge]"
                  >
                    {{ PUNCH_ROLES[log.dayRole].label }}
                  </span>
                  <span
                    v-else
                    :class="`badge ${punchBadgeClass(log.punchType)}`"
                  >
                    {{ punchTypeLabel(log.punchType) }}
                  </span>
                  <div
                    v-if="log.punchType === 'leave' && log.leaveReason"
                    class="leave-reason"
                  >
                    {{ log.leaveReason }}
                  </div>
                </td>
                <td
                  :title="
                    log.workHours != null
                      ? 'ساعات اليوم: من أول بصمة لآخرها'
                      : ''
                  "
                >
                  {{ log.workHours != null ? `${log.workHours} س` : "—" }}
                </td>
                <td>
                  <span
                    v-if="log.overtimeHours && log.overtimeHours > 0"
                    class="overtime-value"
                  >
                    {{ log.overtimeHours }} س
                  </span>
                  <span v-else>—</span>
                </td>
                <td>
                  <div class="status-badges">
                    <span
                      v-if="log.requestId"
                      class="mini-tag mini-tag--manual"
                      title="أُضيفت باعتماد طلب تصحيح من الموظف"
                      >بطلب معتمد</span
                    >
                    <span
                      v-else-if="log.isManualEntry"
                      class="mini-tag mini-tag--manual"
                      >يدوي</span
                    >
                    <span
                      v-else-if="log.verifyMode === 'mobile'"
                      class="mini-tag"
                      :title="`على بعد ${log.distanceMeters ?? '-'} متر من الفرع`"
                      >من الجوال</span
                    >
                    <a
                      v-if="log.selfie"
                      :href="log.selfie.url"
                      target="_blank"
                      rel="noopener"
                      class="mini-tag"
                      title="صورة الموظف لحظة البصمة"
                      >الصورة</a
                    >
                    <span
                      v-if="log.isEdited"
                      class="mini-tag mini-tag--edited"
                      :title="`عدّلها: ${log.editedByName || '-'}`"
                    >
                      معدّلة
                    </span>
                  </div>
                </td>
                <td>
                  <button
                    v-can="'update_attendance_log'"
                    v-if="canEditLog(log)"
                    class="btn btn--sm btn--ghost"
                    @click="openEditLogModal(log)"
                  >
                    <Pencil :size="14" />
                    تعديل
                  </button>
                  <span v-else class="text-muted-sm">
                    {{ log.isEdited ? "تم التعديل" : "انتهت مهلة التعديل" }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <DocPager
          :total="store.logsTotal"
          :page="store.logsPage"
          :total-pages="logsTotalPages"
          label="بصمة"
          @change="loadLogs"
        />
      </div>
    </div>

    <!-- ══ Add Device Modal ═════════════════════════════════════════════════ -->
    <Teleport to="body">
      <Transition name="fade">
        <div
          v-if="showDeviceModal"
          class="modal-overlay"
          @click.self="showDeviceModal = false"
        >
          <div class="modal modal-md">
            <div class="modal__header">
              <h3>
                <Fingerprint :size="20" class="modal-icon" />
                {{ editingDeviceId ? "تعديل جهاز بصمة" : "إضافة جهاز بصمة" }}
              </h3>
              <button
                class="btn btn--icon btn--ghost"
                @click="showDeviceModal = false"
                aria-label="إغلاق"
              >
                <X :size="20" />
              </button>
            </div>
            <form @submit.prevent="handleSaveDevice" class="modal-form">
              <div class="form-group">
                <label>نوع الجهاز *</label>
                <select
                  v-model="deviceForm.protocol"
                  class="form-select"
                  :disabled="!!editingDeviceId"
                >
                  <option
                    v-for="(p, key) in DEVICE_PROTOCOLS"
                    :key="key"
                    :value="key"
                  >
                    {{ p.label }}
                  </option>
                </select>
                <small class="form-hint">
                  {{ DEVICE_PROTOCOLS[deviceForm.protocol ?? "zk_adms"].hint }}.
                  جهاز لا يتصل بالإنترنت؟ صدّر بصماته Excel واستوردها من السجل.
                </small>
              </div>
              <div class="form-group">
                <label>الرقم التسلسلي (Serial Number) *</label>
                <input
                  v-model="deviceForm.serialNumber"
                  class="form-input"
                  required
                  dir="ltr"
                  placeholder="مثال: JHG3255001088"
                />
                <small
                  v-if="deviceForm.protocol === 'zk_adms'"
                  class="form-hint"
                >
                  من قائمة الجهاز: System Info — به يتعرف السيرفر على الجهاز.
                </small>
              </div>
              <div class="grid-2">
                <div class="form-group">
                  <label>اسم الجهاز (Alias)</label>
                  <input
                    v-model="deviceForm.alias"
                    class="form-input"
                    placeholder="بوابة المدخل"
                  />
                </div>
                <div class="form-group">
                  <label>الموديل</label>
                  <input
                    v-model="deviceForm.model"
                    class="form-input"
                    placeholder="MB10"
                  />
                </div>
              </div>
              <div v-if="branches.hasMany" class="form-group">
                <label>الفرع</label>
                <select v-model="deviceForm.branchId" class="form-select">
                  <option value="">الفرع الرئيسي</option>
                  <option
                    v-for="b in branches.activeOptions.filter((o) => !o.isMain)"
                    :key="b.id"
                    :value="b.id"
                  >
                    {{ b.name }}
                  </option>
                </select>
              </div>
              <div class="form-group">
                <label>الموقع</label>
                <input
                  v-model="deviceForm.location"
                  class="form-input"
                  placeholder="مبنى أ - الدور الأرضي"
                />
              </div>
              <div class="form-group">
                <label>توقيت الجهاز</label>
                <select v-model="deviceForm.timezone" class="form-select">
                  <option value="">
                    نفس توقيت الشركة ({{ companyZoneLabel }})
                  </option>
                  <option
                    v-for="c in COUNTRIES"
                    :key="c.code"
                    :value="c.timezone"
                  >
                    {{ c.nameAr }}
                  </option>
                </select>
                <small class="form-hint">
                  يُغيَّر فقط لجهاز في فرع بدولة أخرى. به تُضبط ساعة الجهاز
                  وتُقرأ أوقات بصماته.
                </small>
              </div>
              <div class="form-group">
                <label>قفل الجهاز على عنوان IP (اختياري)</label>
                <input
                  v-model="deviceForm.allowedIps"
                  class="form-input"
                  dir="ltr"
                  placeholder="41.33.10.25 أو 41.33.10.0/24"
                />
                <small class="form-hint">
                  عنوان إنترنت مكان الجهاز (أو أكثر مفصولة بفواصل): لا يُقبل
                  اتصال باسم الجهاز من غيره. فارغ = حسب «التثبيت» أدناه.
                  <template v-if="editingDevice?.ipAddress">
                    آخر عنوان اتصل منه:
                    <b dir="ltr">{{ editingDevice.ipAddress }}</b>
                  </template>
                </small>
              </div>
              <div
                v-if="deviceForm.protocol === 'zk_adms' && !deviceForm.allowedIps"
                class="form-group"
              >
                <label>تثبيت على العنوان</label>
                <select v-model="deviceForm.ipLock" class="form-select">
                  <option value="pinned">
                    مثبّت: عنوانه الأول فقط، والجديد ينتظر توثيقك
                  </option>
                  <option value="off">غير مثبّت: أي عنوان مع تنبيه</option>
                </select>
                <small class="form-hint">
                  جهاز ZKTeco يعرّف نفسه برقمه التسلسلي فقط؛ التثبيت يمنع من يعرف
                  الرقم من إرسال بصمات باسمه. الجهاز الموقوف يحتفظ ببصماته
                  ويرسلها بعد التوثيق.
                </small>
              </div>
              <div class="modal__footer">
                <button
                  type="button"
                  class="btn btn--ghost"
                  @click="showDeviceModal = false"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  class="btn btn--primary"
                  :disabled="submitting"
                >
                  <span v-if="submitting" class="spinner spinner--sm" />
                  <span v-else>حفظ</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- ══ Push User Modal ══════════════════════════════════════════════════ -->
    <Teleport to="body">
      <Transition name="fade">
        <div
          v-if="showPushModal"
          class="modal-overlay"
          @click.self="showPushModal = false"
        >
          <div class="modal modal-md">
            <div class="modal__header">
              <h3>
                <UserPlus :size="20" class="modal-icon" />
                إرسال موظف للجهاز
              </h3>
              <button
                class="btn btn--icon btn--ghost"
                @click="showPushModal = false"
                aria-label="إغلاق"
              >
                <X :size="20" />
              </button>
            </div>

            <div v-if="targetDevice" class="device-info-banner">
              <Fingerprint :size="16" />
              <span>
                جاري الربط مع الجهاز:
                <b>{{ targetDevice.alias || targetDevice.serialNumber }}</b>
              </span>
            </div>

            <form @submit.prevent="handlePushUser" class="modal-form">
              <div class="form-group">
                <label>اختر الموظف *</label>
                <select
                  v-model="selectedEmployeeId"
                  class="form-select"
                  required
                >
                  <option value="" disabled>اختر الموظف...</option>
                  <option
                    v-for="emp in employeesStore.employees"
                    :key="emp.id"
                    :value="emp.id"
                  >
                    {{ emp.fullName }} ({{
                      emp.attendancePin || emp.employeeCode
                    }})
                  </option>
                </select>
                <small class="form-hint">
                  يُسجَّل على الجهاز باسمه ورقم البصمة في ملفه (أو كوده)، ثم
                  يسجّل بصمته على الجهاز. مع تفعيل نسخ البصمات تصل بصمته المسجلة
                  على جهاز آخر تلقائياً.
                </small>
              </div>

              <div class="modal__footer">
                <button
                  type="button"
                  class="btn btn--ghost"
                  @click="showPushModal = false"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  class="btn btn--accent"
                  :disabled="submitting || !selectedEmployeeId"
                >
                  <span v-if="submitting" class="spinner spinner--sm" />
                  <span v-else>إرسال البيانات للجهاز</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- ══ Manual Log Modal (إضافة بصمة/إجازة يدوية) ═══════════════════════ -->
    <Teleport to="body">
      <Transition name="fade">
        <div
          v-if="showManualLogModal"
          class="modal-overlay"
          @click.self="showManualLogModal = false"
        >
          <div class="modal modal-md">
            <div class="modal__header">
              <h3>
                <Plus :size="20" class="modal-icon" />
                تسجيل بصمة يدوية
              </h3>
              <button
                class="btn btn--icon btn--ghost"
                @click="showManualLogModal = false"
                aria-label="إغلاق"
              >
                <X :size="20" />
              </button>
            </div>
            <form @submit.prevent="handleCreateManualLog" class="modal-form">
              <div class="form-group">
                <label>الموظف *</label>
                <select
                  v-model="manualLogForm.employeeId"
                  class="form-select"
                  required
                >
                  <option value="" disabled>اختر الموظف...</option>
                  <option
                    v-for="emp in employeesStore.employees"
                    :key="emp.id"
                    :value="emp.id"
                  >
                    {{ emp.fullName }} ({{ emp.employeeCode }})
                  </option>
                </select>
              </div>

              <div class="form-group">
                <label>نوع البصمة *</label>
                <select
                  v-model="manualLogForm.punchType"
                  class="form-select"
                  required
                >
                  <option value="check_in">حضور</option>
                  <option value="check_out">انصراف</option>
                </select>
                <small class="form-hint">
                  الإجازة تُسجَّل من صفحة الإجازات (برصيدها واعتمادها)، لا كبصمة.
                </small>
              </div>

              <div class="form-group">
                <label>التاريخ والوقت *</label>
                <StbDateInput
                  v-model="manualLogForm.punchTime"
                  type="datetime-local"
                  class="form-input"
                  :max="nowLocalDatetime"
                  required
                />
                <small class="form-hint">
                  بتوقيت الشركة ({{ companyZoneLabel }}). لا يمكن اختيار تاريخ
                  يتجاوز 24 ساعة من الآن.
                </small>
              </div>

              <div class="modal__footer">
                <button
                  type="button"
                  class="btn btn--ghost"
                  @click="showManualLogModal = false"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  class="btn btn--primary"
                  :disabled="submitting"
                >
                  <span v-if="submitting" class="spinner spinner--sm" />
                  <span v-else>حفظ</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- ══ Edit Log Modal (تعديل بصمة — مرة واحدة خلال 24 ساعة) ══════════════ -->
    <Teleport to="body">
      <Transition name="fade">
        <div
          v-if="showEditLogModal"
          class="modal-overlay"
          @click.self="showEditLogModal = false"
        >
          <div class="modal modal-md">
            <div class="modal__header">
              <h3>
                <Pencil :size="20" class="modal-icon" />
                تعديل بصمة
              </h3>
              <button
                class="btn btn--icon btn--ghost"
                @click="showEditLogModal = false"
                aria-label="إغلاق"
              >
                <X :size="20" />
              </button>
            </div>

            <div class="info-note">
              <Info :size="15" />
              <span>
                يمكن تعديل هذه البصمة مرة واحدة فقط، ولن تتمكن من تعديلها مرة
                أخرى بعد الحفظ.
              </span>
            </div>

            <form @submit.prevent="handleUpdateLog" class="modal-form">
              <div class="form-group">
                <label>نوع البصمة</label>
                <select v-model="editLogForm.punchType" class="form-select">
                  <option value="check_in">حضور</option>
                  <option value="check_out">انصراف</option>
                  <!-- إجازة قديمة سُجّلت كبصمة تبقى كما هي؛ لا تحويل بصمة لإجازة -->
                  <option v-if="editingWasLeave" value="leave">إجازة</option>
                </select>
              </div>

              <div class="form-group">
                <label>التاريخ والوقت *</label>
                <StbDateInput
                  v-model="editLogForm.punchTime"
                  type="datetime-local"
                  class="form-input"
                  required
                />
              </div>

              <div v-if="editLogForm.punchType === 'leave'" class="form-group">
                <label>سبب الإجازة *</label>
                <textarea
                  v-model="editLogForm.leaveReason"
                  class="form-textarea"
                  rows="3"
                  required
                ></textarea>
              </div>

              <div class="modal__footer">
                <button
                  type="button"
                  class="btn btn--ghost"
                  @click="showEditLogModal = false"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  class="btn btn--primary"
                  :disabled="submitting"
                >
                  <span v-if="submitting" class="spinner spinner--sm" />
                  <span v-else>حفظ التعديل</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <DeviceSetupModal
      v-model="showSetupModal"
      :device="setupDevice"
      :push-key="setupKey"
    />
    <DeviceCommandsModal v-model="showCommandsModal" :device="commandsDevice" />
    <ImportPunchesModal
      v-model="showImportModal"
      :devices="store.devices"
      @imported="onImported"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted, watch } from "vue";
import {
  ATTENDANCE_PAGE_SIZE,
  useAttendanceStore,
  type AttendanceLog,
  type PunchType,
} from "@/stores/attendance";
import { useAuthStore } from "@/stores/auth";
import { useBranchesStore } from "@/stores/branches";
import { useEmployeesStore } from "@/stores/employees";
import { useToast } from "../../composables/useToast";
import type {
  CreateDevicePayload,
  BiometricDevice,
  DeviceStatus,
} from "@/types";
import DeviceSetupModal from "@/components/attendance/DeviceSetupModal.vue";
import DeviceCommandsModal from "@/components/attendance/DeviceCommandsModal.vue";
import ImportPunchesModal from "@/components/attendance/ImportPunchesModal.vue";
import UnlinkedPins from "@/components/attendance/UnlinkedPins.vue";
import DailySummary from "@/components/attendance/DailySummary.vue";
import MonthlyReport from "@/components/attendance/MonthlyReport.vue";
import AttendanceSettingsPanel from "@/components/attendance/AttendanceSettingsPanel.vue";
import AttendanceSheet from "@/components/attendance/AttendanceSheet.vue";
import AttendanceExceptions from "@/components/attendance/AttendanceExceptions.vue";
import AttendanceRequestsPanel from "@/components/attendance/AttendanceRequestsPanel.vue";

import {
  Fingerprint,
  ClipboardList,
  Inbox,
  Table2,
  TriangleAlert,
  Plus,
  WifiOff,
  MapPin,
  UserPlus,
  Trash2,
  Search,
  RefreshCw,
  ClipboardX,
  X,
  Pencil,
  FileSpreadsheet,
  FileText,
  FileUp,
  Info,
  Clock,
  Globe,
  Power,
  PlugZap,
  ShieldAlert,
  ShieldCheck,
  Users,
  CalendarCheck,
  CalendarRange,
  Settings2,
  Cpu,
  ListChecks,
} from "lucide-vue-next";

definePageMeta({ middleware: "auth" });

const store = useAttendanceStore();
const employeesStore = useEmployeesStore();
const auth = useAuthStore();
const toast = useToast();

const DEVICE_STATUS: Record<DeviceStatus, { label: string; badge: string }> = {
  online: { label: "متصل", badge: "badge--active" },
  offline: { label: "غير متصل", badge: "badge--inactive" },
  disabled: { label: "موقوف", badge: "badge--terminated" },
};

/** اسم دولة منطقة الشركة الزمنية، للتوضيح بجانب حقول الوقت */
const companyZoneLabel = computed(
  () =>
    COUNTRIES.find((c) => c.timezone === auth.timezone)?.nameAr ??
    auth.timezone,
);

// ─── State ──────────────────────────────────────────────────────────────────
type AttendanceTab =
  | "devices"
  | "logs"
  | "summary"
  | "monthly"
  | "sheet"
  | "exceptions"
  | "requests"
  | "settings";
const ATTENDANCE_TABS: AttendanceTab[] = [
  "devices",
  "logs",
  "summary",
  "monthly",
  "sheet",
  "exceptions",
  "requests",
  "settings",
];
const tabOfRoute = (): AttendanceTab =>
  ATTENDANCE_TABS.find((tab) => tab === useRoute().query.tab) ?? "devices";
/** قادماً من إشعار أو من النافذة السريعة: ‎?tab=summary */
const activeTab = ref<AttendanceTab>(tabOfRoute());
const submitting = ref(false);
const exporting = ref<"excel" | "pdf" | null>(null);

const branches = useBranchesStore();

// Device Form (إضافة وتعديل)
const showDeviceModal = ref(false);
const editingDeviceId = ref<string | null>(null);
const emptyDeviceForm = (): CreateDevicePayload => ({
  serialNumber: "",
  alias: "",
  model: "",
  location: "",
  timezone: "",
  branchId: "",
  protocol: "zk_adms",
  allowedIps: "",
  ipLock: "pinned",
});
const deviceForm = reactive<CreateDevicePayload>(emptyDeviceForm());
const editingDevice = computed(() =>
  store.devices.find((d) => d.id === editingDeviceId.value),
);
const togglingId = ref<string | null>(null);
const syncingId = ref<string | null>(null);

// طريقة التوصيل، ومفتاح الجهاز الجديد (يُعرض مرة واحدة)
const showSetupModal = ref(false);
const setupDevice = ref<BiometricDevice | null>(null);
const setupKey = ref<string | undefined>();

const showImportModal = ref(false);

// أوامر جهاز ZKTeco وحالاتها؛ عند الإغلاق يتحدّث عدد المنتظر منها على البطاقة
const showCommandsModal = ref(false);
const commandsDevice = ref<BiometricDevice | null>(null);
const openCommands = (dev: BiometricDevice) => {
  commandsDevice.value = dev;
  showCommandsModal.value = true;
};
watch(showCommandsModal, (open) => {
  if (!open) store.fetchDevices({ silent: true });
});

// Push User Form
const showPushModal = ref(false);
const targetDeviceId = ref<string>("");
const selectedEmployeeId = ref<string>("");

// ✅ فلاتر السجلات
const filters = reactive({
  from: "",
  to: "",
  punchType: "" as PunchType | "",
  employeeId: "",
});

const activeFilters = computed(() => ({
  from: filters.from || undefined,
  to: filters.to || undefined,
  punchType: (filters.punchType || undefined) as PunchType | undefined,
  employeeId: filters.employeeId || undefined,
}));

// ✅ إضافة بصمة يدوية
const showManualLogModal = ref(false);
const manualLogForm = reactive({
  employeeId: "",
  punchType: "check_in" as PunchType,
  punchTime: "",
  leaveReason: "",
});

// ✅ تعديل بصمة
const showEditLogModal = ref(false);
const editingLogId = ref<string>("");
const editLogForm = reactive({
  punchType: "check_in" as PunchType,
  punchTime: "",
  leaveReason: "",
});

// الآن بتوقيت الشركة بصيغة datetime-local، لضبط الحد الأقصى في input.
// حقول الوقت كلها بتوقيت الشركة لا بتوقيت المتصفح (انظر utils/timezone)
const nowLocalDatetime = computed(() => nowZonedInput(auth.timezone));

const logsTotalPages = computed(() =>
  Math.max(1, Math.ceil(store.logsTotal / ATTENDANCE_PAGE_SIZE)),
);

const targetDevice = computed(() =>
  store.devices.find((d) => d.id === targetDeviceId.value),
);

// ─── Devices Actions ────────────────────────────────────────────────────────
const openDeviceModal = () => {
  editingDeviceId.value = null;
  Object.assign(deviceForm, emptyDeviceForm());
  showDeviceModal.value = true;
};

const openEditDevice = (dev: BiometricDevice) => {
  editingDeviceId.value = dev.id;
  Object.assign(deviceForm, {
    serialNumber: dev.serialNumber,
    alias: dev.alias ?? "",
    model: dev.model ?? "",
    location: dev.location ?? "",
    timezone: dev.timezone ?? "",
    branchId: dev.branchId ?? "",
    protocol: dev.protocol,
    allowedIps: dev.allowedIps ?? "",
    ipLock: dev.ipLock ?? "off",
  });
  showDeviceModal.value = true;
};

const trustingId = ref<string | null>(null);
const trustIp = async (dev: BiometricDevice) => {
  trustingId.value = dev.id;
  try {
    await store.trustDeviceIp(dev.id);
    toast.success("وُثّق العنوان: يصل الجهاز في اتصاله التالي");
  } catch (e) {
    toast.error(getErrorMessage(e));
  } finally {
    trustingId.value = null;
  }
};

const openSetup = (dev: BiometricDevice, pushKey?: string) => {
  setupDevice.value = dev;
  setupKey.value = pushKey;
  showSetupModal.value = true;
};

const handleSaveDevice = async () => {
  submitting.value = true;
  try {
    const payload = {
      ...deviceForm,
      timezone: deviceForm.timezone || undefined,
      branchId: deviceForm.branchId || undefined,
      allowedIps: deviceForm.allowedIps?.trim() || null,
    };
    if (editingDeviceId.value) {
      const { protocol: _fixed, ...changes } = payload;
      await store.updateDevice(editingDeviceId.value, changes);
      toast.success("تم حفظ الجهاز");
      showDeviceModal.value = false;
    } else {
      const created = await store.createDevice(payload);
      toast.success("تم إضافة الجهاز بنجاح");
      showDeviceModal.value = false;
      // التعليمات فوراً، ومعها المفتاح الذي لن يظهر ثانية
      openSetup(created, created.pushKey);
    }
  } catch (e) {
    toast.error(getErrorMessage(e));
  } finally {
    submitting.value = false;
  }
};

/** يسجّل كل الموظفين النشطين على الجهاز (جهاز جديد أو أعيدت تهيئته) */
const syncAllUsers = async (dev: BiometricDevice) => {
  const branchOnly =
    branches.hasMany && !!dev.branchId
      ? confirm(
          "إرسال موظفي فرع الجهاز فقط؟ (موافق = فرعه فقط، إلغاء = كل الموظفين)",
        )
      : false;
  if (
    !branchOnly &&
    !confirm("سيُسجَّل كل الموظفين النشطين على هذا الجهاز. متابعة؟")
  ) {
    return;
  }
  syncingId.value = dev.id;
  try {
    const { employees } = await store.syncAllUsers(dev.id, branchOnly);
    toast.success(
      `سيُرسَل ${employees} موظفاً للجهاز تباعاً خلال دقائق وهو متصل — تابعهم من «الأوامر»`,
    );
    store.fetchDevices({ silent: true });
  } catch (e) {
    toast.error(getErrorMessage(e));
  } finally {
    syncingId.value = null;
  }
};

const confirmDeleteDevice = async (id: string) => {
  if (!confirm("هل أنت متأكد من حذف هذا الجهاز؟")) return;
  try {
    await store.deleteDevice(id);
    toast.success("تم حذف الجهاز");
  } catch (e) {
    toast.error(getErrorMessage(e));
  }
};

/** إيقاف الجهاز يرفض اتصاله حتى يُفعَّل: يحتفظ ببصماته ويرفعها بعد التفعيل */
const toggleDevice = async (dev: BiometricDevice) => {
  const disable = dev.status !== "disabled";
  if (
    disable &&
    !confirm("إيقاف الجهاز يمنعه من رفع البصمات حتى تفعّله. هل تريد المتابعة؟")
  ) {
    return;
  }
  togglingId.value = dev.id;
  try {
    await store.updateDeviceStatus(dev.id, disable ? "disabled" : "offline");
    toast.success(disable ? "تم إيقاف الجهاز" : "تم تفعيل الجهاز");
  } catch (e) {
    toast.error(getErrorMessage(e));
  } finally {
    togglingId.value = null;
  }
};

const openPushUserModal = (dev: BiometricDevice) => {
  targetDeviceId.value = dev.id;
  selectedEmployeeId.value = "";
  showPushModal.value = true;
};

const handlePushUser = async () => {
  if (!selectedEmployeeId.value) return;
  submitting.value = true;
  try {
    await store.pushUserToDevice(
      targetDeviceId.value,
      selectedEmployeeId.value,
    );
    toast.success(
      targetDevice.value?.handshakeAt
        ? "سيُسجَّل الموظف على الجهاز خلال ثوانٍ — تابع حالته من «الأوامر»"
        : "سيُطلب من الجهاز تعريف نفسه أولاً ثم يُسجَّل الموظف — تابع حالته من «الأوامر»",
    );
    showPushModal.value = false;
    store.fetchDevices({ silent: true });
  } catch (e) {
    toast.error(getErrorMessage(e, "فشل في إرسال البيانات"));
  } finally {
    submitting.value = false;
  }
};

// ─── Logs: فلترة وتحميل ──────────────────────────────────────────────────
const loadLogs = (page = 1) => {
  store.fetchLogs({ ...activeFilters.value, page });
  store.fetchUnlinkedPins();
};

const onImported = () => loadLogs();

const applyFilters = () => loadLogs();
const reloadLogs = () => loadLogs(store.logsPage);

const resetFilters = () => {
  filters.from = "";
  filters.to = "";
  filters.punchType = "";
  filters.employeeId = "";
  loadLogs();
};

// ─── Logs: التصدير ──────────────────────────────────────────────────────
const handleExport = async (type: "excel" | "pdf") => {
  exporting.value = type;
  try {
    await store.exportLogs(activeFilters.value, type);
    toast.success(`تم تصدير ${type === "excel" ? "Excel" : "PDF"} بنجاح`);
  } catch (e) {
    toast.error(getErrorMessage(e, "فشل في التصدير"));
  } finally {
    exporting.value = null;
  }
};

// ─── Logs: إضافة بصمة يدوية ─────────────────────────────────────────────
const openManualLogModal = () => {
  manualLogForm.employeeId = "";
  manualLogForm.punchType = "check_in";
  manualLogForm.punchTime = nowLocalDatetime.value;
  manualLogForm.leaveReason = "";
  showManualLogModal.value = true;
};

const handleCreateManualLog = async () => {
  submitting.value = true;
  try {
    await store.createManualLog({
      employeeId: manualLogForm.employeeId,
      punchType: manualLogForm.punchType,
      punchTime: fromZonedInput(manualLogForm.punchTime, auth.timezone),
    });
    toast.success("تم تسجيل البصمة بنجاح");
    showManualLogModal.value = false;
    loadLogs();
  } catch (e) {
    toast.error(getErrorMessage(e, "فشل في تسجيل البصمة"));
  } finally {
    submitting.value = false;
  }
};

// ─── Logs: تعديل بصمة (مرة واحدة خلال 24 ساعة) ─────────────────────────
const canEditLog = (log: AttendanceLog): boolean => {
  if (log.isEdited) return false;
  const referenceTime = new Date(
    log.originalPunchTime || log.punchTime,
  ).getTime();
  const hoursSince = (Date.now() - referenceTime) / (1000 * 60 * 60);
  return hoursSince <= 24;
};

const editingWasLeave = ref(false);
const openEditLogModal = (log: AttendanceLog) => {
  editingLogId.value = log.id;
  editingWasLeave.value = log.punchType === "leave";
  editLogForm.punchType = log.punchType;
  editLogForm.punchTime = toZonedInput(log.punchTime, auth.timezone);
  editLogForm.leaveReason = log.leaveReason || "";
  showEditLogModal.value = true;
};

const handleUpdateLog = async () => {
  if (editLogForm.punchType === "leave" && !editLogForm.leaveReason.trim()) {
    toast.error("سبب الإجازة مطلوب");
    return;
  }
  submitting.value = true;
  try {
    await store.updateLog(editingLogId.value, {
      punchTime: fromZonedInput(editLogForm.punchTime, auth.timezone),
      punchType: editLogForm.punchType,
      leaveReason:
        editLogForm.punchType === "leave" ? editLogForm.leaveReason : undefined,
    });
    toast.success("تم تعديل البصمة بنجاح");
    showEditLogModal.value = false;
    // تعديل بصمة قد يغيّر ساعات عمل بصمة أخرى (الانصراف المقابل)
    reloadLogs();
  } catch (e) {
    toast.error(getErrorMessage(e, "فشل في تعديل البصمة"));
  } finally {
    submitting.value = false;
  }
};

// ─── Helpers ───────────────────────────────────────────────────────────────

const punchTypeLabel = (type: PunchType) => PUNCH_TYPE_LABELS[type] || type;

const punchBadgeClass = (type: PunchType) => {
  if (type === "check_in") return "badge--active";
  if (type === "leave") return "badge--inactive";
  return "badge--terminated";
};

// ─── Init ──────────────────────────────────────────────────────────────────
onMounted(() => {
  store.fetchDevices();
  branches.fetchOptions();
  loadLogs();
  if (employeesStore.employees.length === 0) {
    employeesStore.fetchAll();
  }
});
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.tabs-nav {
  display: flex;
  gap: $space-4;
  margin-bottom: $space-6;
  border-bottom: 1px solid $stb-border;
}

.tab-btn {
  @include flex(row, center, center, $space-2);
  padding: $space-3 $space-6;
  background: transparent;
  border: none;
  color: $stb-text-secondary;
  font-family: $font-family;
  font-size: $font-size-base;
  font-weight: 600;
  cursor: pointer;
  position: relative;
  transition: all $transition-fast;

  &.active {
    color: $stb-accent;
    &::after {
      content: "";
      position: absolute;
      bottom: -1px;
      left: 0;
      width: 100%;
      height: 2px;
      background: $stb-accent;
    }
  }

  &:hover:not(.active) {
    color: $stb-text-primary;
  }
}

.action-bar {
  @include flex(row, center, space-between);
  margin-bottom: $space-4;
  flex-wrap: wrap;
  gap: $space-3;
}

.empty-card {
  .empty-state {
    padding: $space-10 $space-4;
  }
  .empty-icon {
    color: $stb-text-muted;
    opacity: 0.4;
    margin-bottom: $space-3;
  }
}

.device-card {
  @include glass-card;
  padding: $space-5;
  display: flex;
  flex-direction: column;
  gap: $space-4;
  transition: all $transition-base;

  &:hover {
    @include glow-border;
  }

  &__header {
    @include flex(row, center, space-between);
  }

  &__tags {
    @include flex(row, center, flex-end, $space-2);
    flex-wrap: wrap;
  }

  &__icon {
    width: auto;
    height: auto;
    border-radius: $radius-lg;
    color: $stb-accent;
    @include flex(row, center, center);
    flex-shrink: 0;
  }

  &__body {
    h3 {
      font-size: $font-size-lg;
      margin-bottom: $space-1;
      @include truncate;
    }
    p {
      @include flex(row, center, flex-start, $space-1);
    }
  }

  &__footer {
    @include flex(row, center, flex-end, $space-2);
    flex-wrap: wrap;
    margin-top: auto;
  }
}

.tabs-nav {
  flex-wrap: wrap;
}
.tab-btn {
  white-space: nowrap;
}

.inline-icon {
  flex-shrink: 0;
}

.device-blocked {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: $space-2;
  margin-top: $space-2;
  padding: $space-2 $space-3;
  border-radius: $radius-md;
  font-size: $font-size-xs;
  background: rgba($stb-warning, 0.08);
  border: 1px solid rgba($stb-warning, 0.3);

  svg {
    color: $stb-warning;
    flex-shrink: 0;
  }
  span {
    flex: 1;
    min-width: 12rem;
  }
}
.device-meta {
  margin-top: $space-2;
  font-size: $font-size-xs;
  color: $stb-text-muted;
}

.device-details {
  display: flex;
  flex-direction: column;
  gap: $space-1;
  font-size: $font-size-xs;
  color: $stb-text-secondary;
}

// عدد الأوامر بانتظار الجهاز على زر "الأوامر"
.count-pill {
  min-width: 18px;
  padding: 0 $space-1;
  border-radius: 999px;
  background: $stb-warning;
  color: $stb-on-accent;
  font-size: 11px;
  font-weight: 600;
  line-height: 18px;
  text-align: center;
}

// ══ Filters ══════════════════════════════════════════════════════════════
.filters-card {
  padding: $space-4 $space-5;
  margin-bottom: $space-4;
  display: flex;
  flex-direction: column;
  gap: $space-4;
}

.filters-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: $space-3;

  @include respond-to("md") {
    grid-template-columns: 1fr 1fr;
  }
}

.filters-actions {
  @include flex(row, center, flex-start, $space-2);
  flex-wrap: wrap;

  &__spacer {
    flex: 1;
  }
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: $space-1;
  label {
    font-size: $font-size-xs;
    font-weight: 600;
    color: $stb-text-secondary;
  }
}

// ══ Table ════════════════════════════════════════════════════════════════
.table-card {
  padding: 0;
  overflow: hidden;
}
.table-responsive {
  overflow-x: auto;
  @include scrollbar;
}

.employee-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.employee-name {
  font-weight: 600;
  color: $stb-text-primary;
  font-size: $font-size-sm;
}
.employee-pin {
  font-size: $font-size-xs;
  color: $stb-text-muted;
}

.leave-reason {
  margin-top: 2px;
  font-size: $font-size-xs;
  color: $stb-text-muted;
  max-width: 180px;
  white-space: normal;
}

.overtime-value {
  color: $stb-warning;
  font-weight: 600;
}

.status-badges {
  display: flex;
  gap: $space-1;
  flex-wrap: wrap;
}

.mini-tag {
  font-size: 10px;
  padding: 2px 7px;
  border-radius: $radius-sm;
  font-weight: 600;
  white-space: nowrap;

  &--manual {
    background: rgba($stb-info, 0.12);
    color: $stb-info;
  }
  &--edited {
    background: rgba($stb-warning, 0.12);
    color: $stb-warning;
    cursor: help;
  }
}

.text-muted-sm {
  font-size: $font-size-xs;
  color: $stb-text-muted;
}

// ══ Modals (شارك مع الأنماط العامة) ══════════════════════════════════════
.modal-md {
  max-width: 560px;
}
.modal-form {
  display: flex;
  flex-direction: column;
  gap: $space-4;
}
.modal-icon {
  color: $stb-accent;
  margin-left: $space-2;
}
.grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: $space-4;
}
.device-info-banner {
  @include flex(row, center, flex-start, $space-2);
  background: rgba($stb-accent, 0.05);
  border: 1px solid rgba($stb-accent, 0.2);
  border-radius: $radius-md;
  padding: $space-3 $space-4;
  margin-bottom: $space-4;
  font-size: $font-size-sm;
  color: $stb-text-secondary;
  b {
    color: $stb-text-primary;
  }
}
.form-hint {
  color: $stb-text-muted;
  font-size: $font-size-xs;
  margin-top: 4px;
  display: block;
}
.form-textarea {
  width: 100%;
  background: $stb-surface-3;
  border: 1px solid $stb-line-strong;
  border-radius: $radius-md;
  padding: $space-3;
  color: $stb-text-primary;
  font-size: $font-size-sm;
  resize: vertical;
  font-family: inherit;
}
.info-note {
  @include flex(row, flex-start, flex-start, $space-2);
  padding: $space-3 $space-4;
  margin: 0 $space-5;
  margin-top: $space-2;
  background: rgba($stb-accent, 0.06);
  border: 1px solid rgba($stb-accent, 0.2);
  border-radius: $radius-md;
  font-size: $font-size-sm;
  color: $stb-text-secondary;

  svg {
    flex-shrink: 0;
    color: $stb-accent;
    margin-top: 1px;
  }
}

.mt-4 {
  margin-top: $space-4 !important;
}
</style>
