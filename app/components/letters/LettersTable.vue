<!--
  جدول الخطابات (الصفحة وبطاقة ملف الموظف): النوع والرقم واليوم، والإنذار
  ودرجته وإقرار الموظف، والملغى بسببه. الطباعة تجلب محتواه المحفوظ.
-->
<template>
  <div class="table-responsive">
    <table class="data-table">
      <thead>
        <tr>
          <th>الخطاب</th>
          <th v-if="showEmployee">الموظف</th>
          <th>التاريخ</th>
          <th>الحالة</th>
          <th>الإجراءات</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="l in items" :key="l.id" :class="{ cancelled: l.cancelledAt }">
          <td>
            <b>{{ l.title }}</b>
            <small class="text-muted" dir="ltr">{{ l.number }}</small>
            <small v-if="l.warningReason" class="text-muted">
              {{ WARNING_REASON_LABELS[l.warningReason] }}
            </small>
            <small v-else-if="l.addressee" class="text-muted">إلى: {{ l.addressee }}</small>
          </td>
          <td v-if="showEmployee">
            <NuxtLink v-if="l.employee" :to="`/dashboard/employees/${l.employee.id}`">
              {{ l.employee.fullName }}
            </NuxtLink>
          </td>
          <td>{{ formatDate(`${l.issuedOn}T00:00:00`) }}</td>
          <td>
            <span v-if="l.cancelledAt" class="badge badge--terminated">
              ملغى{{ l.cancelReason ? `: ${LETTER_CANCEL_LABELS[l.cancelReason]}` : "" }}
            </span>
            <template v-else-if="l.type === 'warning'">
              <span v-if="l.acknowledgedAt" class="badge badge--active">أقرّ باستلامه</span>
              <span v-else class="badge badge--pending">لم يُقرّ بعد</span>
            </template>
            <span v-else class="badge badge--inactive">صادر</span>
          </td>
          <td>
            <div class="actions-cell">
              <PrintMenu
                kind="hr-letter"
                :doc="() => load(l.id)"
                :papers="['a4']"
                default-paper="a4"
                compact
              />
              <button
                v-if="canCancel && !l.cancelledAt"
                class="btn btn--ghost btn--sm"
                @click="emit('cancel', l)"
              >
                <Ban :size="14" /> إلغاء
              </button>
            </div>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup lang="ts">
import { Ban } from "lucide-vue-next";
import PrintMenu from "@/components/global/PrintMenu.vue";
import { useHrLettersStore } from "@/stores/hrLetters";
import type { HrLetterRow } from "@/types/hr-letters";
import type { PrintDoc } from "@/types/print";

const props = defineProps<{
  items: HrLetterRow[];
  showEmployee?: boolean;
  canCancel?: boolean;
  /** خطاباتي: المحتوى من مسار الموظف لنفسه */
  self?: boolean;
}>();
const emit = defineEmits<{ cancel: [letter: HrLetterRow] }>();

const store = useHrLettersStore();
const load = async (id: string): Promise<PrintDoc> =>
  letterDoc((props.self ? await store.mineOne(id) : await store.get(id)).content);
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;

td {
  vertical-align: top;
  small {
    display: block;
    font-size: $font-size-xs;
  }
}
tr.cancelled td {
  opacity: 0.65;
}
.actions-cell {
  display: flex;
  align-items: center;
  gap: $space-1;
}
</style>
