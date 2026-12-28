<!--
  جدول العهد (الصفحة وبطاقة ملف الموظف): الوصف والصنف، التسليم وحالتها وإقرار
  الموظف، موعد الإرجاع والمتأخر، والإغلاق وما حُمّل. الإجراءات لمن يدير العهد.
-->
<template>
  <div class="table-responsive">
    <table class="data-table">
      <thead>
        <tr>
          <th>العهدة</th>
          <th v-if="showEmployee">الموظف</th>
          <th>التسليم</th>
          <th>الإرجاع</th>
          <th>الحالة</th>
          <th v-if="canManage">الإجراءات</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="c in items"
          :key="c.id"
          :class="{ closed: c.status !== 'issued' }"
          :data-tone="c.overdue ? 'danger' : undefined"
        >
          <td>
            <b>{{ c.name }}</b>
            <small class="text-muted">
              {{ CUSTODY_CATEGORY_LABELS[c.category] }}
              <template v-if="c.quantity > 1"> · {{ c.quantity }} قطع</template>
              <template v-if="c.value !== null"> · {{ formatCurrency(c.value) }}</template>
            </small>
            <small v-if="c.serialNumber" class="serial" dir="ltr">{{ c.serialNumber }}</small>
          </td>
          <td v-if="showEmployee">
            <NuxtLink v-if="c.employee" :to="`/dashboard/employees/${c.employee.id}`">
              {{ c.employee.fullName }}
            </NuxtLink>
            <small v-if="c.employee" class="text-muted">{{ c.employee.employeeCode }}</small>
          </td>
          <td>
            {{ formatDate(`${c.issuedOn}T00:00:00`) }}
            <small class="text-muted">{{ ISSUE_CONDITION_LABELS[c.issueCondition] }}</small>
            <span v-if="c.acknowledgedAt" class="badge badge--active">أقرّ باستلامها</span>
            <span v-else-if="c.status === 'issued'" class="badge badge--inactive">لم يُقرّ بعد</span>
          </td>
          <td>
            <template v-if="c.status !== 'issued' && c.closedOn">
              {{ formatDate(`${c.closedOn}T00:00:00`) }}
            </template>
            <template v-else-if="c.expectedReturnOn">
              {{ formatDate(`${c.expectedReturnOn}T00:00:00`) }}
              <span v-if="c.overdue" class="badge badge--terminated">متأخرة</span>
            </template>
            <span v-else class="text-muted">حتى نهاية الخدمة</span>
          </td>
          <td>
            <span :class="['badge', statusClass(c)]">{{ custodyClosedText(c) }}</span>
            <small v-if="c.chargeAmount !== null" class="text-muted">
              حُمّل {{ formatCurrency(c.chargeAmount) }}
            </small>
            <small v-if="c.closeNote || c.issueNote" class="note">{{ c.closeNote || c.issueNote }}</small>
          </td>
          <td v-if="canManage">
            <div v-if="c.status === 'issued'" class="actions-cell">
              <button class="btn btn--ghost btn--sm" @click="emit('return', c)">
                <Undo2 :size="14" /> استرجاع
              </button>
              <button class="btn btn--ghost btn--sm" @click="emit('lost', c)">
                <CircleAlert :size="14" /> فقد
              </button>
              <button class="btn btn--ghost btn--sm" aria-label="تعديل" @click="emit('edit', c)">
                <Pencil :size="14" />
              </button>
              <button
                v-if="!c.acknowledgedAt"
                class="btn btn--ghost btn--sm"
                aria-label="حذف"
                @click="emit('remove', c)"
              >
                <Trash2 :size="14" />
              </button>
            </div>
            <span v-else class="text-muted">—</span>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup lang="ts">
import { CircleAlert, Pencil, Trash2, Undo2 } from "lucide-vue-next";
import type { Custody } from "@/types/custody";

defineProps<{
  items: Custody[];
  showEmployee?: boolean;
  canManage?: boolean;
}>();
const emit = defineEmits<{
  edit: [custody: Custody];
  return: [custody: Custody];
  lost: [custody: Custody];
  remove: [custody: Custody];
}>();

const statusClass = (c: Custody) =>
  c.status === "lost"
    ? "badge--terminated"
    : c.status === "returned"
      ? c.returnCondition === "damaged"
        ? "badge--pending"
        : "badge--inactive"
      : "badge--trial";
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;

td {
  vertical-align: top;
  small {
    display: block;
    font-size: $font-size-xs;
  }
  .badge {
    margin-top: 4px;
  }
}
.serial {
  color: $stb-text-muted;
  font-family: monospace;
}
.note {
  max-width: 260px;
  color: $stb-text-muted;
  white-space: pre-wrap;
}
tr.closed td {
  opacity: 0.75;
}
.actions-cell {
  display: flex;
  flex-wrap: wrap;
  gap: $space-1;
}
</style>
