<!--
  استعراض أي طلب (إجازة، سلفة، قرض، استقالة، مكافأة، خصم): بياناته ومرفقاته
  وبديله، ومسار اعتماده حسب الهيكل، والبتّ فيه لمن يحق له. مركّب مرة في التخطيط،
  ويفتحه أي مكان: useRequestsStore().open("leave", id)
-->
<template>
  <SideDrawer
    :model-value="!!store.target"
    :title="title"
    :icon="ClipboardList"
    width="560px"
    @update:model-value="store.close()"
  >
    <template v-if="detail" #head>
      <span :class="['badge', status.badge]">{{ status.label }}</span>
      <AuditButton
        :entity="detail.type"
        :entity-id="detail.id"
        :name="title"
        icon-only
      />
    </template>

    <div v-if="loading && !detail" class="req__state">
      <span class="spinner" />
    </div>
    <p v-else-if="error" class="req__state">{{ error }}</p>

    <div v-else-if="detail" class="req">
      <!-- صاحب الطلب -->
      <section class="req__person">
        <EmployeeAvatar
          :name="detail.employee.fullName"
          :photo="detail.employee.photo"
          :size="44"
        />
        <div class="req__person-info">
          <strong>{{ detail.employee.fullName }}</strong>
          <span>
            {{
              [
                detail.employee.jobTitle,
                detail.employee.departmentName,
                detail.employee.branchName,
              ]
                .filter(Boolean)
                .join(" · ")
            }}
          </span>
          <span v-if="detail.employee.managerName">
            مديره المباشر: {{ detail.employee.managerName }}
          </span>
        </div>
        <NuxtLink
          v-if="can(P.EMPLOYEE_VIEW)"
          :to="`/dashboard/employees/${detail.employee.id}`"
          class="btn btn--ghost btn--sm"
          @click="store.close()"
        >
          ملفه
        </NuxtLink>
      </section>

      <!-- بيانات الطلب -->
      <dl class="req__fields">
        <template v-for="field in detail.fields" :key="field.label">
          <dt>{{ field.label }}</dt>
          <dd :class="{ 'is-money': field.format === 'money' }">
            {{ requestFieldValue(field) }}
          </dd>
        </template>
        <dt>تاريخ الطلب</dt>
        <dd>{{ formatDateTime(detail.createdAt) }}</dd>
      </dl>

      <section v-if="detail.reason" class="req__block">
        <h4>السبب</h4>
        <p>{{ detail.reason }}</p>
      </section>

      <section v-if="detail.attachments.length" class="req__block">
        <h4>المرفقات</h4>
        <AttachmentsList :files="detail.attachments" :title="title" />
      </section>

      <section v-if="detail.substitute" class="req__block">
        <h4>الموظف البديل</h4>
        <p>
          <strong>{{ detail.substitute.fullName }}</strong>
          — {{ SUBSTITUTE_MODE_LABEL[detail.substitute.mode] }}
        </p>
        <ul v-if="detail.substitute.permissions.length" class="req__perms">
          <li v-for="p in detail.substitute.permissions" :key="p.name">
            {{ p.labelAr }}
          </li>
        </ul>
      </section>

      <section class="req__block">
        <h4>من وافق حسب الهيكل</h4>
        <ApprovalTimeline v-if="detail.steps.length" :steps="detail.steps" />
        <p v-else class="req__muted">
          قُدِّم هذا الطلب قبل تسجيل مسارات الاعتماد
        </p>
      </section>

      <!-- القرار -->
      <section v-if="detail.decision.allowed" class="req__decide">
        <p class="req__muted">
          تقرر بصفتك
          <strong>{{ CAPACITY_LABEL[detail.decision.capacity!] }}</strong>
          <template v-if="detail.decision.onBehalfOf">
            عن {{ detail.decision.onBehalfOf }}
          </template>
        </p>
        <SubstitutePicker
          v-if="detail.type === 'leave' && detail.period"
          v-model="substitute"
          :employee-id="detail.employee.id"
          :from="detail.period.from"
          :to="detail.period.to"
        />
        <div class="form-group">
          <label for="req-reason">
            سبب الرفض ({{ needsReason ? "مطلوب عند الرفض" : "إن رفضت" }})
          </label>
          <select
            id="req-reason"
            ref="reasonField"
            v-model="reason"
            class="form-select"
            :aria-invalid="reasonMissing"
            :aria-describedby="reasonMissing ? 'req-reason-hint' : undefined"
            @change="reasonMissing = false"
          >
            <option value="">
              {{ needsReason ? "اختر السبب" : "بلا سبب محدد" }}
            </option>
            <option
              v-for="(label, key) in REJECT_REASON_LABEL"
              :key="key"
              :value="key"
            >
              {{ label }}
            </option>
          </select>
          <small v-if="reasonMissing" id="req-reason-hint" class="req__missing">
            اختر سبب الرفض أولاً
          </small>
        </div>
        <div class="form-group">
          <label for="req-notes">ملاحظة (تظهر لصاحب الطلب)</label>
          <textarea
            id="req-notes"
            v-model="notes"
            class="form-input"
            rows="2"
            maxlength="1000"
          />
        </div>
      </section>
    </div>

    <template
      v-if="detail && (detail.decision.allowed || detail.decision.reopen)"
      #footer
    >
      <template v-if="detail.decision.allowed">
        <button
          type="button"
          class="btn btn--primary"
          :disabled="!!deciding"
          @click="decide('approved')"
        >
          <span v-if="deciding === 'approved'" class="spinner spinner--sm" />
          <Check v-else :size="16" /> اعتماد
        </button>
        <button
          type="button"
          class="btn btn--danger"
          :disabled="!!deciding"
          @click="decide('rejected')"
        >
          <span v-if="deciding === 'rejected'" class="spinner spinner--sm" />
          <X v-else :size="16" /> رفض
        </button>
      </template>
      <button
        v-else
        type="button"
        class="btn btn--ghost"
        :disabled="!!deciding"
        @click="confirmCancel = true"
      >
        إلغاء الاعتماد
      </button>
    </template>
  </SideDrawer>

  <ConfirmDialog
    v-model="confirmCancel"
    title="إلغاء الاعتماد"
    message="يعود الطلب مرفوضاً، ويُلغى تفويض البديل إن وُجد. هل تتابع؟"
    confirm-text="إلغاء الاعتماد"
    :loading="deciding === 'rejected'"
    @confirm="decide('rejected')"
  />
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { Check, ClipboardList, X } from "lucide-vue-next";
import ApprovalTimeline from "./ApprovalTimeline.vue";
import SubstitutePicker from "./SubstitutePicker.vue";
import EmployeeAvatar from "@/components/global/EmployeeAvatar.vue";
import ConfirmDialog from "@/components/global/ConfirmDialog.vue";
import { useRequestsStore } from "@/stores/requests";
import { useToast } from "@/composables/useToast";
import { useAccess } from "@/composables/useAccess";
import { REQUEST_STATE } from "@/utils/hr-money";
import {
  CAPACITY_LABEL,
  REJECT_REASON_LABEL,
  REQUEST_TYPE_LABEL,
  requestFieldValue,
  requestStatus,
  SUBSTITUTE_MODE_LABEL,
} from "@/utils/requests";
import type {
  RejectReason,
  RequestDetail,
  SubstitutePayload,
} from "@/types/hr";

const store = useRequestsStore();
const toast = useToast();
const route = useRoute();
const { can, P } = useAccess();

const detail = ref<RequestDetail | null>(null);
const loading = ref(false);
const error = ref("");
const notes = ref("");
const reason = ref<RejectReason | "">("");
const reasonField = ref<HTMLSelectElement | null>(null);
const reasonMissing = ref(false);
/** طلب بمبلغ لا يُرفض بلا سبب، كما في صفحته */
const needsReason = computed(() =>
  ["advance", "loan", "bonus", "deduction"].includes(detail.value?.type ?? ""),
);
const substitute = ref<SubstitutePayload | null>(null);
const deciding = ref<"approved" | "rejected" | null>(null);
const confirmCancel = ref(false);

const status = computed(() =>
  detail.value?.state
    ? REQUEST_STATE[detail.value.state]
    : requestStatus(detail.value?.status ?? ""),
);

const title = computed(() => {
  const type = detail.value?.type ?? store.target?.type;
  const name = detail.value?.employee.fullName;
  return `طلب ${type ? REQUEST_TYPE_LABEL[type] : ""}${name ? ` — ${name}` : ""}`;
});

watch(
  () => store.target,
  async (target) => {
    detail.value = null;
    error.value = "";
    notes.value = "";
    reason.value = "";
    reasonMissing.value = false;
    substitute.value = null;
    confirmCancel.value = false;
    if (!target) return;
    loading.value = true;
    try {
      const loaded = await store.detail(target.type, target.id);
      if (store.target?.id !== target.id) return;
      detail.value = loaded;
      if (loaded.substitute) {
        substitute.value = {
          employeeId: loaded.substitute.id,
          mode: loaded.substitute.mode,
          permissions: loaded.substitute.permissions.map((p) => p.name),
        };
      }
    } catch (e) {
      error.value = getErrorMessage(e, "تعذر تحميل الطلب");
    } finally {
      loading.value = false;
    }
  },
);

// الانتقال لصفحة أخرى يغلقه (إلا فتحه برابط الصفحة نفسها)
watch(
  () => route.path,
  () => store.close(),
);

const decide = async (status: "approved" | "rejected") => {
  if (!detail.value) return;
  if (status === "rejected" && needsReason.value && !reason.value) {
    reasonMissing.value = true;
    reasonField.value?.focus();
    return;
  }
  deciding.value = status;
  try {
    detail.value = await store.decide(detail.value.type, detail.value.id, {
      status,
      notes: notes.value.trim() || undefined,
      reasonCode:
        status === "rejected" ? reason.value || undefined : undefined,
      ...(detail.value.type === "leave" && status === "approved"
        ? { substitute: substitute.value }
        : {}),
    });
    toast.success(
      status === "rejected"
        ? "رُفض الطلب"
        : detail.value.status === "pending"
          ? "سُجّلت موافقتك — الطلب الآن عند صاحب الاعتماد"
          : "اعتُمد الطلب",
    );
    notes.value = "";
    confirmCancel.value = false;
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر تسجيل القرار"));
  } finally {
    deciding.value = null;
  }
};
</script>

<style lang="scss" scoped>
@use "~/assets/scss/mixins" as *;

.req__missing {
  color: $stb-danger;
}

.req {
  display: flex;
  flex-direction: column;
  gap: $space-5;

  &__state {
    @include flex(row, center, center);
    padding: $space-10 $space-4;
    color: $stb-text-muted;
    text-align: center;
  }

  &__person {
    @include flex(row, center, flex-start, $space-3);
  }

  &__person-info {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    font-size: $font-size-sm;

    strong {
      font-weight: 600;
    }

    span {
      color: $stb-text-muted;
      font-size: $font-size-xs;
    }
  }

  &__fields {
    display: grid;
    grid-template-columns: max-content 1fr;
    gap: $space-2 $space-5;
    margin: 0;
    padding: $space-4;
    border: 1px solid $stb-border;
    border-radius: $radius-lg;
    background: $stb-surface;
    font-size: $font-size-sm;

    dt {
      color: $stb-text-muted;
    }

    dd {
      margin: 0;
      font-weight: 500;

      &.is-money {
        font-variant-numeric: tabular-nums;
      }
    }
  }

  &__block {
    h4 {
      margin: 0 0 $space-3;
      font-size: $font-size-sm;
      font-weight: 600;
    }

    p {
      margin: 0;
      font-size: $font-size-sm;
      white-space: pre-line;
    }

    strong {
      font-weight: 600;
    }
  }

  &__muted {
    margin: 0;
    color: $stb-text-muted;
    font-size: $font-size-sm;

    strong {
      color: $stb-text-primary;
      font-weight: 600;
    }
  }

  &__perms {
    display: flex;
    flex-wrap: wrap;
    gap: $space-1;
    margin: $space-2 0 0;
    padding: 0;
    list-style: none;

    li {
      padding: 2px $space-2;
      border-radius: $radius-sm;
      background: $stb-surface-3;
      font-size: $font-size-xs;
    }
  }

  &__decide {
    display: flex;
    flex-direction: column;
    gap: $space-3;
    padding-top: $space-4;
    border-top: 1px solid $stb-border;
  }
}
</style>
