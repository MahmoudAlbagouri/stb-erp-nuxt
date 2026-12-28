<!--
  أجهزة البصمة (تبويب صفحة الحضور): البطاقات بحالتها واتصالها وقفل العنوان،
  والإضافة والتعديل، وإرسال الموظفين لأجهزة ZKTeco وأوامرها، وطريقة التوصيل.
-->
<template>
  <div class="tab-content">
      <div class="action-bar">
        <HrViewSwitch v-model="view" />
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

      <div v-else-if="view === 'table'" class="card table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>الجهاز</th>
                <th>المكان</th>
                <th>آخر اتصال</th>
                <th>قفل العنوان</th>
                <th>الحالة</th>
                <th class="actions-col"><span class="sr-only">إجراءات</span></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="dev in store.devices"
                :key="dev.id"
                :data-tone="dev.blockedIp ? 'warning' : undefined"
              >
                <td>
                  <strong>{{ dev.alias || dev.serialNumber }}</strong>
                  <small class="cell-sub">
                    {{ DEVICE_PROTOCOLS[dev.protocol]?.label ?? dev.protocol }}
                    · <span dir="ltr">{{ dev.serialNumber }}</span>
                    <template v-if="dev.model"> · {{ dev.model }}</template>
                  </small>
                </td>
                <td>
                  {{
                    [branches.hasMany ? dev.branch?.name : "", dev.location]
                      .filter(Boolean)
                      .join(" — ") || "غير محدد الموقع"
                  }}
                </td>
                <td>
                  {{ dev.lastSeenAt ? formatDateTime(dev.lastSeenAt) : "لم يتصل بعد" }}
                </td>
                <td>
                  <span v-if="dev.allowedIps" dir="ltr">{{ dev.allowedIps }}</span>
                  <template v-else>{{
                    dev.protocol === "zk_adms" && dev.ipLock === "pinned"
                      ? "مثبّت على عنوانه"
                      : "غير مقفول"
                  }}</template>
                  <small v-if="dev.blockedIp" class="cell-sub text-warning">
                    اتصال من عنوان جديد <b dir="ltr">{{ dev.blockedIp }}</b> موقوف
                    <button
                      v-can="'update_biometric_device'"
                      class="btn btn--sm btn--primary"
                      :disabled="trustingId === dev.id"
                      @click="trustIp(dev)"
                    >
                      توثيق العنوان
                    </button>
                  </small>
                </td>
                <td>
                  <span :class="['badge', DEVICE_STATUS[dev.status].badge]">
                    {{ DEVICE_STATUS[dev.status].label }}
                  </span>
                </td>
                <td class="actions-col">
                  <div class="row-actions">
                    <button
                      class="btn btn--ghost btn--sm"
                      title="طريقة التوصيل"
                      aria-label="طريقة التوصيل"
                      @click="openSetup(dev)"
                    >
                      <PlugZap :size="14" />
                    </button>
                    <button
                      v-if="dev.protocol === 'zk_adms'"
                      v-can="'sync_biometric_device'"
                      class="btn btn--ghost btn--sm"
                      title="إرسال موظف"
                      aria-label="إرسال موظف"
                      @click="openPushUserModal(dev)"
                    >
                      <UserPlus :size="14" />
                    </button>
                    <button
                      v-if="dev.protocol === 'zk_adms'"
                      v-can="'sync_biometric_device'"
                      :disabled="syncingId === dev.id"
                      class="btn btn--ghost btn--sm"
                      title="إرسال كل الموظفين"
                      aria-label="إرسال كل الموظفين"
                      @click="syncAllUsers(dev)"
                    >
                      <Users :size="14" />
                    </button>
                    <button
                      v-if="dev.protocol === 'zk_adms'"
                      v-can="'view_biometric_devices'"
                      class="btn btn--ghost btn--sm"
                      title="الأوامر"
                      aria-label="الأوامر"
                      @click="openCommands(dev)"
                    >
                      <ListChecks :size="14" />
                      <span v-if="dev.pendingCommands" class="count-pill">{{
                        dev.pendingCommands
                      }}</span>
                    </button>
                    <button
                      v-can="'update_biometric_device'"
                      class="btn btn--ghost btn--sm"
                      title="تعديل"
                      aria-label="تعديل"
                      @click="openEditDevice(dev)"
                    >
                      <Pencil :size="14" />
                    </button>
                    <button
                      v-can="'update_biometric_device'"
                      :disabled="togglingId === dev.id"
                      class="btn btn--ghost btn--sm"
                      :title="dev.status === 'disabled' ? 'تفعيل' : 'إيقاف'"
                      aria-label="تفعيل أو إيقاف"
                      @click="toggleDevice(dev)"
                    >
                      <Power :size="14" />
                    </button>
                    <button
                      v-can="'delete_biometric_device'"
                      class="btn btn--ghost btn--sm"
                      title="حذف"
                      aria-label="حذف"
                      @click="confirmDeleteDevice(dev.id)"
                    >
                      <Trash2 :size="14" />
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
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

    <DeviceFormModal
      v-model="showDeviceModal"
      :device="editingDevice ?? null"
      @created="(dev) => openSetup(dev, dev.pushKey)"
    />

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
                <EmployeePicker
                  v-model="selectedEmployeeId"
                  required
                />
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


    <DeviceSetupModal
      v-model="showSetupModal"
      :device="setupDevice"
      :push-key="setupKey"
    />
    <DeviceCommandsModal v-model="showCommandsModal" :device="commandsDevice" />
  </div>
</template>

<script setup lang="ts">
import HrViewSwitch from "@/components/hr/HrViewSwitch.vue";
import { useViewMode } from "@/composables/useViewMode";
import EmployeePicker from "@/components/hr/EmployeePicker.vue";
import { computed, onMounted, ref, watch } from "vue";
import {
  Clock,
  Cpu,
  Fingerprint,
  Globe,
  ListChecks,
  MapPin,
  Pencil,
  PlugZap,
  Plus,
  Power,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  WifiOff,
  X,
} from "lucide-vue-next";
import { useAttendanceStore } from "@/stores/attendance";
import { useBranchesStore } from "@/stores/branches";
import { useToast } from "@/composables/useToast";
import type {
  BiometricDevice,
  CreateDevicePayload,
  DeviceStatus,
} from "@/types";
import DeviceSetupModal from "./DeviceSetupModal.vue";
import DeviceCommandsModal from "./DeviceCommandsModal.vue";
import DeviceFormModal from "./DeviceFormModal.vue";

const view = useViewMode("attendance-devices", "cards");

const store = useAttendanceStore();
const branches = useBranchesStore();
const toast = useToast();

const DEVICE_STATUS: Record<DeviceStatus, { label: string; badge: string }> = {
  online: { label: "متصل", badge: "badge--active" },
  offline: { label: "غير متصل", badge: "badge--inactive" },
  disabled: { label: "موقوف", badge: "badge--terminated" },
};

const submitting = ref(false);

// نافذة الجهاز (إضافة وتعديل)
const showDeviceModal = ref(false);
const editingDeviceId = ref<string | null>(null);
const editingDevice = computed(() =>
  store.devices.find((d) => d.id === editingDeviceId.value),
);
const togglingId = ref<string | null>(null);
const syncingId = ref<string | null>(null);

// طريقة التوصيل، ومفتاح الجهاز الجديد (يُعرض مرة واحدة)
const showSetupModal = ref(false);
const setupDevice = ref<BiometricDevice | null>(null);
const setupKey = ref<string | undefined>();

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

const targetDevice = computed(() =>
  store.devices.find((d) => d.id === targetDeviceId.value),
);

// ─── Devices Actions ────────────────────────────────────────────────────────
const openDeviceModal = () => {
  editingDeviceId.value = null;
  showDeviceModal.value = true;
};

const openEditDevice = (dev: BiometricDevice) => {
  editingDeviceId.value = dev.id;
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

onMounted(() => {
  store.fetchDevices();
  branches.fetchOptions();
});
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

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
