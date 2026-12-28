<!--
  سجلات البصمة (تبويب صفحة الحضور): الفلترة والتصدير والاستيراد، والأرقام غير
  المربوطة، والبصمة اليدوية، والتعديل مرة واحدة خلال 24 ساعة.
-->
<template>
  <div class="tab-content">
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
            <EmployeePicker
              v-model="filters.employeeId"
              include-former
              allow-empty
              empty-label="كل الموظفين"
            />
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
          <HrViewSwitch v-model="view" />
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

      <div v-else class="card table-card" :class="{ 'is-cards': view === 'cards' }">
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

    <ManualPunchModal v-model="showManualLogModal" @saved="loadLogs()" />
    <EditPunchModal v-model="showEditLogModal" :log="editingLog" @saved="reloadLogs" />

    <ImportPunchesModal
      v-model="showImportModal"
      :devices="store.devices"
      @imported="onImported"
    />
  </div>
</template>

<script setup lang="ts">
import HrViewSwitch from "@/components/hr/HrViewSwitch.vue";
import { useViewMode } from "@/composables/useViewMode";
import EmployeePicker from "@/components/hr/EmployeePicker.vue";
import { computed, onMounted, reactive, ref } from "vue";
import {
  ClipboardX,
  FileSpreadsheet,
  FileText,
  FileUp,
  Pencil,
  Plus,
  RefreshCw,
  Search,
} from "lucide-vue-next";
import {
  ATTENDANCE_PAGE_SIZE,
  useAttendanceStore,
  type AttendanceLog,
  type PunchType,
} from "@/stores/attendance";
import { useEmployeesStore } from "@/stores/employees";
import { useToast } from "@/composables/useToast";
import { useAccess } from "@/composables/useAccess";
import ImportPunchesModal from "./ImportPunchesModal.vue";
import UnlinkedPins from "./UnlinkedPins.vue";
import ManualPunchModal from "./ManualPunchModal.vue";
import EditPunchModal from "./EditPunchModal.vue";

const view = useViewMode("attendance");

const store = useAttendanceStore();
const employeesStore = useEmployeesStore();
const toast = useToast();

const exporting = ref<"excel" | "pdf" | null>(null);
const showImportModal = ref(false);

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

// نافذتا البصمة اليدوية والتعديل
const showManualLogModal = ref(false);
const showEditLogModal = ref(false);
const editingLog = ref<AttendanceLog | null>(null);

const logsTotalPages = computed(() =>
  Math.max(1, Math.ceil(store.logsTotal / ATTENDANCE_PAGE_SIZE)),
);

// ─── Logs: فلترة وتحميل ──────────────────────────────────────────────────
const { teamScoped } = useAccess();
const loadLogs = (page = 1) => {
  store.fetchLogs({ ...activeFilters.value, page });
  // الأرقام غير المربوطة للشركة كلها: لا تخص نطاق «فريقه فقط»
  if (!teamScoped.value) store.fetchUnlinkedPins();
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
  showManualLogModal.value = true;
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

const openEditLogModal = (log: AttendanceLog) => {
  editingLog.value = log;
  showEditLogModal.value = true;
};

// ─── Helpers ───────────────────────────────────────────────────────────────

const punchTypeLabel = (type: PunchType) => PUNCH_TYPE_LABELS[type] || type;

const punchBadgeClass = (type: PunchType) => {
  if (type === "check_in") return "badge--active";
  if (type === "leave") return "badge--inactive";
  return "badge--terminated";
};

onMounted(loadLogs);
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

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

.inline-icon {
  flex-shrink: 0;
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
