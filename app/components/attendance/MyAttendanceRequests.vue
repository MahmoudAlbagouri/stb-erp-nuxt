<!--
  طلبات حضوري: تصحيح بصمة نسيتها (خلال 24 ساعة منها)، إذن بالساعات، مأمورية
  بالساعات أو الأيام، وإضافي. يعتمدها مديري في الهيكل أو صاحب الصلاحية. ما مضى
  يُطلب خلال 24 ساعة من نهايته، والقادم حتى 60 يوماً.
-->
<template>
  <div class="my-req">
    <div class="my-req__bar">
      <p class="hint">
        نسيت البصمة أو خرجت بإذن أو في مأمورية؟ اطلبها هنا ليعتمدها مديرك.
      </p>
      <button class="btn btn--primary btn--sm" @click="openForm">
        <Plus :size="14" /> طلب جديد
      </button>
    </div>

    <div v-if="loading && !rows.length" class="empty-state">
      <div class="spinner" />
    </div>
    <p v-else-if="!rows.length" class="hint">لا طلبات حضور بعد.</p>
    <ul v-else class="my-req__list">
      <li v-for="r in rows" :key="r.id">
        <div>
          <strong>{{ r.typeLabel }}</strong>
          <span class="text-muted"> — {{ r.reasonLabel }}</span>
          <div class="text-muted small">{{ detailOf(r) }}</div>
          <div v-if="r.decisionNote" class="small">{{ r.decisionNote }}</div>
        </div>
        <div class="my-req__side">
          <span :class="['badge', ATTENDANCE_REQUEST_STATUS[r.status].badge]">
            {{ ATTENDANCE_REQUEST_STATUS[r.status].label }}
          </span>
          <button
            v-if="r.status === 'pending'"
            class="btn btn--sm btn--ghost"
            :disabled="busy"
            @click="cancel(r)"
          >
            إلغاء
          </button>
        </div>
      </li>
    </ul>

    <Teleport to="body">
      <Transition name="fade">
        <div v-if="formOpen" class="modal-overlay" @click.self="formOpen = false">
          <div class="modal modal-req">
            <div class="modal__header">
              <h3>طلب حضور</h3>
              <button
                class="btn btn--icon btn--ghost"
                aria-label="إغلاق"
                @click="formOpen = false"
              >
                <X :size="20" />
              </button>
            </div>
            <form class="modal-form" @submit.prevent="submit">
              <div class="types">
                <label
                  v-for="t in ATTENDANCE_REQUEST_TYPES"
                  :key="t.value"
                  :class="['type', { active: form.type === t.value }]"
                >
                  <input v-model="form.type" type="radio" :value="t.value" />
                  {{ t.label }}
                </label>
              </div>

              <div class="form-group">
                <label>السبب *</label>
                <select v-model="form.reasonCode" class="form-select" required>
                  <option value="" disabled>اختر</option>
                  <option
                    v-for="(label, key) in reasons?.[form.type] ?? {}"
                    :key="key"
                    :value="key"
                  >
                    {{ label }}
                  </option>
                </select>
              </div>

              <template v-if="form.type === 'correction'">
                <div class="grid-2">
                  <div class="form-group">
                    <label>وقت البصمة المنسية *</label>
                    <input
                      v-model="form.punchTime"
                      type="datetime-local"
                      class="form-input"
                      required
                    />
                  </div>
                  <div class="form-group">
                    <label>كانت</label>
                    <select v-model="form.punchType" class="form-select">
                      <option value="check_in">حضور</option>
                      <option value="check_out">انصراف</option>
                    </select>
                  </div>
                </div>
                <small class="hint">خلال 24 ساعة من البصمة فقط.</small>
              </template>

              <template v-if="form.type === 'mission'">
                <div class="form-group">
                  <label>المأمورية</label>
                  <select v-model="missionMode" class="form-select">
                    <option value="hours">بالساعات</option>
                    <option value="days">يوم أو أكثر</option>
                  </select>
                </div>
              </template>

              <div
                v-if="form.type === 'permission' || (form.type === 'mission' && missionMode === 'hours')"
                class="grid-2"
              >
                <div class="form-group">
                  <label>من *</label>
                  <input
                    v-model="form.fromTime"
                    type="datetime-local"
                    class="form-input"
                    required
                  />
                </div>
                <div class="form-group">
                  <label>إلى *</label>
                  <input
                    v-model="form.toTime"
                    type="datetime-local"
                    class="form-input"
                    required
                  />
                </div>
              </div>

              <div
                v-if="(form.type === 'mission' && missionMode === 'days') || form.type === 'overtime'"
                class="grid-2"
              >
                <div class="form-group">
                  <label>{{ form.type === "overtime" ? "اليوم *" : "أول يوم *" }}</label>
                  <StbDateInput v-model="form.date" type="date" class="form-input" required />
                </div>
                <div v-if="form.type === 'mission'" class="form-group">
                  <label>آخر يوم</label>
                  <StbDateInput
                    v-model="form.endDate"
                    type="date"
                    class="form-input"
                    :min="form.date"
                  />
                </div>
                <div v-else class="form-group">
                  <label>دقائق الإضافي *</label>
                  <StbNumberInput
                    v-model.number="form.minutes"
                    min="15"
                    max="720"
                    class="form-input"
                    required
                  />
                </div>
              </div>

              <div class="form-group">
                <label>ملاحظة</label>
                <textarea v-model="form.note" class="form-input" rows="2" maxlength="500" />
              </div>
              <div class="modal__footer">
                <button type="button" class="btn btn--ghost" @click="formOpen = false">
                  إلغاء
                </button>
                <button class="btn btn--primary" :disabled="busy">
                  <span v-if="busy" class="spinner spinner--sm" />
                  <span v-else>إرسال</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref, watch } from "vue";
import { Plus, X } from "lucide-vue-next";
import {
  useAttendanceStore,
  type AttendanceRequestPayload,
} from "@/stores/attendance";
import { useToast } from "@/composables/useToast";
import { useAuthStore } from "@/stores/auth";
import type {
  AttendanceRequest,
  AttendanceRequestReasons,
  AttendanceRequestType,
} from "@/types";

const store = useAttendanceStore();
const toast = useToast();

const rows = ref<AttendanceRequest[]>([]);
const reasons = ref<AttendanceRequestReasons | null>(null);
const loading = ref(false);
const busy = ref(false);
const formOpen = ref(false);
const missionMode = ref<"hours" | "days">("hours");

const blank = () => ({
  type: "correction" as AttendanceRequestType,
  reasonCode: "",
  punchTime: "",
  punchType: "check_in" as "check_in" | "check_out",
  fromTime: "",
  toTime: "",
  date: companyToday(),
  endDate: "",
  minutes: 60 as number | string,
  note: "",
});
const form = reactive(blank());
watch(
  () => form.type,
  () => {
    form.reasonCode = "";
  },
);

const day = (value: string | null) => (value ? String(value).slice(0, 10) : "");
const detailOf = (r: AttendanceRequest): string => {
  switch (r.type) {
    case "correction":
      return `${day(r.date)} · ${r.punchTime ? formatTime(r.punchTime) : ""}`;
    case "permission":
      return `${day(r.date)} · ${formatTime(r.fromTime!)} - ${formatTime(r.toTime!)}`;
    case "mission":
      return r.fromTime
        ? `${day(r.date)} · ${formatTime(r.fromTime)} - ${formatTime(r.toTime!)}`
        : r.endDate
          ? `${day(r.date)} → ${day(r.endDate)}`
          : day(r.date);
    case "overtime":
      return `${day(r.date)} · ${minutesText(r.approvedMinutes ?? r.minutes)}`;
  }
};

/** حقل datetime-local بتوقيت الشركة إلى ISO */
const auth = useAuthStore();
const iso = (local: string) => fromZonedInput(local, auth.timezone);

const load = async () => {
  loading.value = true;
  try {
    rows.value = (await store.fetchMyRequests({ limit: 20 })).data;
  } catch (e) {
    toast.error(getErrorMessage(e));
  } finally {
    loading.value = false;
  }
};

const openForm = async () => {
  Object.assign(form, blank());
  missionMode.value = "hours";
  formOpen.value = true;
  if (!reasons.value) {
    try {
      reasons.value = await store.fetchRequestReasons();
    } catch (e) {
      toast.error(getErrorMessage(e));
    }
  }
};

const payloadOf = (): AttendanceRequestPayload => {
  const base = {
    type: form.type,
    reasonCode: form.reasonCode,
    note: form.note.trim() || undefined,
  };
  if (form.type === "correction") {
    return { ...base, punchTime: iso(form.punchTime), punchType: form.punchType };
  }
  if (
    form.type === "permission" ||
    (form.type === "mission" && missionMode.value === "hours")
  ) {
    return { ...base, fromTime: iso(form.fromTime), toTime: iso(form.toTime) };
  }
  if (form.type === "mission") {
    return { ...base, date: form.date, endDate: form.endDate || undefined };
  }
  return { ...base, date: form.date, minutes: Number(form.minutes) };
};

const submit = async () => {
  busy.value = true;
  try {
    await store.createMyRequest(payloadOf());
    toast.success("أُرسل الطلب لمديرك");
    formOpen.value = false;
    await load();
  } catch (e) {
    toast.error(getErrorMessage(e));
  } finally {
    busy.value = false;
  }
};

const cancel = async (r: AttendanceRequest) => {
  if (!confirm("إلغاء هذا الطلب؟")) return;
  busy.value = true;
  try {
    await store.cancelMyRequest(r.id);
    await load();
  } catch (e) {
    toast.error(getErrorMessage(e));
  } finally {
    busy.value = false;
  }
};

onMounted(load);
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.my-req {
  padding: $space-4;
  &__bar {
    @include flex(row, center, space-between, $space-3);
    margin-bottom: $space-3;
  }
  &__list {
    list-style: none;
    margin: 0;
    padding: 0;
    li {
      @include flex(row, flex-start, space-between, $space-3);
      padding: $space-2 0;
      border-bottom: 1px solid $stb-border;
    }
  }
  &__side {
    @include flex(row, center, flex-end, $space-2);
  }
}
.hint {
  color: $stb-text-muted;
  font-size: $font-size-sm;
  margin: 0;
}
.small {
  font-size: $font-size-xs;
}
.modal-req {
  max-width: 520px;
}
.modal-form {
  display: flex;
  flex-direction: column;
  gap: $space-3;
}
.types {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: $space-2;
}
.type {
  text-align: center;
  padding: $space-2;
  border: 1px solid $stb-border;
  border-radius: $radius-md;
  cursor: pointer;
  font-size: $font-size-sm;
  input {
    display: none;
  }
  &.active {
    border-color: $stb-accent;
    color: $stb-accent;
    background: rgba($stb-accent, 0.06);
  }
}
.grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: $space-3;
}
.form-group {
  display: flex;
  flex-direction: column;
  gap: $space-1;
  label {
    font-size: $font-size-sm;
    font-weight: 600;
    color: $stb-text-secondary;
  }
}
</style>
