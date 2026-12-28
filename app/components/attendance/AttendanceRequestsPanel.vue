<!--
  طلبات الحضور: تصحيح بصمة منسية، وإذن، ومأمورية، وإضافي. المعلّق أولاً. القرار
  من هنا أو من مركز الطلبات (التفاصيل ومسار الاعتماد). الإضافي يُعتمد كله أو
  أقل منه. اعتماد التصحيح يضيف البصمة، والإذن والمأمورية يُعفيان من التأخير.
-->
<template>
  <div class="att-requests">
    <div class="filters card">
      <select v-model="filters.status" class="form-select">
        <option value="">كل الحالات</option>
        <option v-for="(s, key) in ATTENDANCE_REQUEST_STATUS" :key="key" :value="key">
          {{ s.label }}
        </option>
      </select>
      <select v-model="filters.type" class="form-select">
        <option value="">كل الأنواع</option>
        <option v-for="t in ATTENDANCE_REQUEST_TYPES" :key="t.value" :value="t.value">
          {{ t.label }}
        </option>
      </select>
      <StbDateInput v-model="filters.from" type="date" class="form-input" />
      <StbDateInput v-model="filters.to" type="date" class="form-input" />
      <HrViewSwitch v-model="view" />
    </div>

    <div v-if="loading && !rows.length" class="empty-state">
      <div class="spinner spinner--lg" />
    </div>
    <div v-else-if="!rows.length" class="card empty-card">
      <div class="empty-state">
        <Inbox :size="40" class="empty-icon" />
        <div class="empty-state__title">لا طلبات مطابقة</div>
      </div>
    </div>

    <div v-else class="card table-card" :class="{ 'is-cards': view === 'cards' }">
      <div class="table-responsive">
        <table class="data-table">
          <thead>
            <tr>
              <th>الموظف</th>
              <th>الطلب</th>
              <th>اليوم</th>
              <th>التفاصيل</th>
              <th>السبب</th>
              <th>الحالة</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in rows" :key="r.id">
              <td>
                <strong>{{ r.employeeName }}</strong>
                <small class="text-muted block">{{ r.employeeCode }}</small>
              </td>
              <td>{{ r.typeLabel }}</td>
              <td dir="ltr" class="nowrap">{{ dayOf(r) }}</td>
              <td>{{ detailOf(r) }}</td>
              <td>
                {{ r.reasonLabel }}
                <small v-if="r.note" class="text-muted block">{{ r.note }}</small>
              </td>
              <td>
                <span :class="['badge', ATTENDANCE_REQUEST_STATUS[r.status].badge]">
                  {{ ATTENDANCE_REQUEST_STATUS[r.status].label }}
                </span>
                <small v-if="r.decidedByName" class="text-muted block">
                  {{ r.decidedByName }}
                </small>
              </td>
              <td class="actions">
                <template v-if="r.status === 'pending' && canDecide">
                  <button
                    class="btn btn--sm btn--primary"
                    :disabled="!!busy"
                    @click="openDecision(r, 'approved')"
                  >
                    اعتماد
                  </button>
                  <button
                    class="btn btn--sm btn--ghost"
                    :disabled="!!busy"
                    @click="openDecision(r, 'rejected')"
                  >
                    رفض
                  </button>
                </template>
                <button
                  class="btn btn--sm btn--ghost"
                  title="التفاصيل ومسار الاعتماد"
                  @click="requests.open('attendance', r.id)"
                >
                  <Eye :size="14" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-if="totalPages > 1" class="pager">
        <button class="btn btn--sm btn--ghost" :disabled="page <= 1" @click="load(page - 1)">
          السابق
        </button>
        <span class="text-muted">{{ page }} / {{ totalPages }}</span>
        <button
          class="btn btn--sm btn--ghost"
          :disabled="page >= totalPages"
          @click="load(page + 1)"
        >
          التالي
        </button>
      </div>
    </div>

    <Teleport to="body">
      <Transition name="fade">
        <div v-if="decision" class="modal-overlay" @click.self="decision = null">
          <div class="modal modal-sm">
            <div class="modal__header">
              <h3>
                {{ decision.status === "approved" ? "اعتماد" : "رفض" }}
                {{ decision.row.typeLabel }} — {{ decision.row.employeeName }}
              </h3>
            </div>
            <form class="modal-form" @submit.prevent="decide">
              <div
                v-if="decision.status === 'approved' && decision.row.type === 'overtime'"
                class="form-group"
              >
                <label>الدقائق المعتمدة</label>
                <StbNumberInput
                  v-model.number="decision.approvedMinutes"
                  min="1"
                  :max="decision.row.minutes ?? 720"
                  class="form-input"
                  required
                />
                <small class="hint">
                  طلب {{ minutesText(decision.row.minutes) }} — اعتمد أقل إن لزم
                </small>
              </div>
              <div v-if="decision.status === 'rejected'" class="form-group">
                <label>سبب الرفض</label>
                <select v-model="decision.reasonCode" class="form-select">
                  <option value="">بلا سبب محدد</option>
                  <option v-for="(label, key) in REJECT_REASON_LABEL" :key="key" :value="key">
                    {{ label }}
                  </option>
                </select>
              </div>
              <div class="form-group">
                <label>ملاحظة للموظف</label>
                <textarea v-model="decision.notes" class="form-input" rows="2" maxlength="1000" />
              </div>
              <div class="modal__footer">
                <button type="button" class="btn btn--ghost" @click="decision = null">
                  إلغاء
                </button>
                <button class="btn btn--primary" :disabled="!!busy">
                  <span v-if="busy" class="spinner spinner--sm" />
                  <span v-else>تأكيد</span>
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
import HrViewSwitch from "@/components/hr/HrViewSwitch.vue";
import { useViewMode } from "@/composables/useViewMode";
import { computed, onMounted, reactive, ref, watch } from "vue";
import { Eye, Inbox } from "lucide-vue-next";
import { useAttendanceStore } from "@/stores/attendance";
import { useRequestsStore } from "@/stores/requests";
import { useToast } from "@/composables/useToast";
import { REJECT_REASON_LABEL } from "@/utils/requests";
import type { AttendanceRequest, AttendanceRequestStatus, AttendanceRequestType } from "@/types";

const view = useViewMode("attendance");

const store = useAttendanceStore();
const requests = useRequestsStore();
const toast = useToast();
const { can, P } = useAccess();
const canDecide = computed(() => can(P.ATTENDANCE_REQUEST_APPROVE));

const filters = reactive({
  status: "pending" as AttendanceRequestStatus | "",
  type: "" as AttendanceRequestType | "",
  from: "",
  to: "",
});
const rows = ref<AttendanceRequest[]>([]);
const page = ref(1);
const totalPages = ref(0);
const loading = ref(false);
const busy = ref(false);

const day = (value: string | null) => (value ? String(value).slice(0, 10) : "");
const time = (value: string | null) => (value ? formatTime(value) : "");

const dayOf = (r: AttendanceRequest) =>
  r.endDate && day(r.endDate) !== day(r.date)
    ? `${day(r.date)} → ${day(r.endDate)}`
    : day(r.date);

const detailOf = (r: AttendanceRequest): string => {
  switch (r.type) {
    case "correction":
      return `${r.punchType === "check_out" ? "انصراف" : r.punchType === "check_in" ? "حضور" : "بصمة"} ${time(r.punchTime)}`;
    case "permission":
      return `${time(r.fromTime)} - ${time(r.toTime)}`;
    case "mission":
      return r.fromTime ? `${time(r.fromTime)} - ${time(r.toTime)}` : "يوم كامل";
    case "overtime":
      return r.approvedMinutes != null && r.status === "approved"
        ? `${minutesText(r.minutes)} · المعتمد ${minutesText(r.approvedMinutes)}`
        : minutesText(r.minutes);
  }
};

let run = 0;
const load = async (next = 1) => {
  const current = ++run;
  loading.value = true;
  try {
    const res = await store.fetchRequests({
      status: filters.status || undefined,
      type: filters.type || undefined,
      from: filters.from || undefined,
      to: filters.to || undefined,
      page: next,
      limit: 30,
    });
    if (current !== run) return;
    rows.value = res.data;
    page.value = res.page;
    totalPages.value = res.totalPages;
  } catch (e) {
    if (current === run) toast.error(getErrorMessage(e));
  } finally {
    if (current === run) loading.value = false;
  }
};

const decision = ref<{
  row: AttendanceRequest;
  status: "approved" | "rejected";
  notes: string;
  reasonCode: string;
  approvedMinutes: number | null;
} | null>(null);

const openDecision = (row: AttendanceRequest, status: "approved" | "rejected") => {
  decision.value = { row, status, notes: "", reasonCode: "", approvedMinutes: row.minutes };
};

const decide = async () => {
  const d = decision.value;
  if (!d) return;
  busy.value = true;
  try {
    const result = await store.decideRequest(d.row.id, {
      status: d.status,
      notes: d.notes.trim() || undefined,
      reasonCode: d.status === "rejected" ? d.reasonCode || undefined : undefined,
      approvedMinutes:
        d.status === "approved" && d.row.type === "overtime" && d.approvedMinutes !== d.row.minutes
          ? Number(d.approvedMinutes)
          : undefined,
    });
    toast.success(
      d.status === "rejected"
        ? "رُفض الطلب"
        : result.status === "pending"
          ? "سُجّلت موافقتك — الطلب عند صاحب الاعتماد"
          : "اعتُمد الطلب",
    );
    decision.value = null;
    await load(page.value);
  } catch (e) {
    toast.error(getErrorMessage(e));
  } finally {
    busy.value = false;
  }
};

watch(filters, () => load(1));
// قرار من درج مركز الطلبات يحدّث القائمة
watch(() => requests.version, () => load(page.value));
onMounted(() => load(1));
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.filters {
  display: flex;
  flex-wrap: wrap;
  gap: $space-2;
  padding: $space-3;
  margin-bottom: $space-4;
  > * {
    flex: 1;
    min-width: 150px;
  }
}
.table-card {
  padding: 0;
  overflow: hidden;
}
.table-responsive {
  overflow-x: auto;
  @include scrollbar;
}
.block {
  display: block;
}
.nowrap {
  white-space: nowrap;
  text-align: right;
}
.actions {
  display: flex;
  gap: $space-1;
  justify-content: flex-end;
}
.pager {
  @include flex(row, center, center, $space-3);
  padding: $space-3;
}
.empty-card .empty-state {
  padding: $space-10 $space-4;
}
.empty-icon {
  color: $stb-text-muted;
  opacity: 0.4;
  margin-bottom: $space-3;
}
.modal-sm {
  max-width: 440px;
}
.modal-form {
  display: flex;
  flex-direction: column;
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
.hint {
  color: $stb-text-muted;
  font-size: $font-size-xs;
}
</style>
