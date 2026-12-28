<!--
  أنواع إجازات الشركة: الثابتة (سنوية، بدون راتب، أخرى) وما أضافته الشركة أو
  أخذته من قوالب قانون دولتها. النوع المطلوب من قبل لا يُحذف: يُوقف.
-->
<template>
  <div class="leave-types">
    <div class="action-bar">
      <p class="hint">
        يختار الموظف من الأنواع الفعّالة عند الطلب. التعديل يسري على الطلبات
        الجديدة، وما قُدّم يبقى بأيامه وأجره.
      </p>
      <div class="action-bar__buttons">
        <HrViewSwitch v-model="view" />
        <button class="btn btn--outline" @click="openTemplates">
          <BookOpen :size="16" /> قوالب قانون الدولة
        </button>
        <button class="btn btn--primary" @click="openEditor(null)">
          <Plus :size="16" /> نوع جديد
        </button>
      </div>
    </div>

    <div v-if="loading" class="empty-state">
      <div class="spinner spinner--lg" />
    </div>

    <div v-else class="card table-card" :class="{ 'is-cards': view === 'cards' }">
      <div class="table-responsive">
        <table class="data-table">
          <thead>
            <tr>
              <th>النوع</th>
              <th>الأجر</th>
              <th>الحدود</th>
              <th>الطلب</th>
              <th>الإجراءات</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="t in store.types" :key="t.id" :class="{ stopped: !t.active }">
              <td>
                <div class="type-name">
                  <b>{{ t.name }}</b>
                  <span v-if="t.system" class="badge badge--system">ثابت</span>
                  <span v-if="!t.active" class="badge badge--inactive">موقوف</span>
                </div>
                <small class="text-muted">
                  {{ LEAVE_KIND_LABELS[t.kind] }} ·
                  {{ t.countMode === "working" ? "أيام العمل فقط" : "كل الأيام" }}
                </small>
                <small v-if="t.lawRef" class="law">{{ t.lawRef }}</small>
              </td>
              <td class="pay">{{ payOf(t) }}</td>
              <td>
                <div v-for="line in limitsOf(t)" :key="line" class="line">{{ line }}</div>
                <span v-if="!limitsOf(t).length" class="text-muted">—</span>
              </td>
              <td>
                <div class="chips">
                  <span v-if="t.selfService" class="chip">يطلبها الموظف</span>
                  <span v-else class="chip chip--muted">الإدارة فقط</span>
                  <span v-if="t.allowHalfDay" class="chip">نصف يوم</span>
                  <span v-if="t.allowHours" class="chip">بالساعات</span>
                  <span v-if="t.requiresAttachment" class="chip">مرفق</span>
                </div>
              </td>
              <td>
                <div class="actions-cell">
                  <button class="btn btn--ghost btn--sm" @click="openEditor(t)">
                    <Pencil :size="14" /> تعديل
                  </button>
                  <button
                    v-if="!t.system"
                    class="btn btn--ghost btn--sm"
                    @click="toggle(t)"
                  >
                    <component :is="t.active ? PauseCircle : PlayCircle" :size="14" />
                    {{ t.active ? "إيقاف" : "تفعيل" }}
                  </button>
                  <button
                    v-if="!t.system"
                    class="btn btn--ghost btn--sm"
                    aria-label="حذف"
                    @click="remove(t)"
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

    <LeaveTypeModal v-model="editorOpen" :type="editing" />

    <Teleport to="body">
      <Transition name="fade">
        <div v-if="templatesOpen" class="modal-overlay" @click.self="templatesOpen = false">
          <div class="modal modal-templates">
            <div class="modal__header">
              <h3>قوالب قانون الدولة</h3>
              <button class="btn btn--icon btn--ghost" aria-label="إغلاق" @click="templatesOpen = false">
                <X :size="20" />
              </button>
            </div>
            <div v-if="!templates" class="empty-state"><div class="spinner" /></div>
            <template v-else>
              <p v-if="!templates.reviewed" class="notice">
                دولة شركتك لم تُراجع قوانينها بعد: هذه قوالب عامة، راجعها وعدّلها
                قبل اعتمادها.
              </p>
              <div class="templates">
                <label
                  v-for="tpl in templates.templates"
                  :key="tpl.code"
                  :class="['template', { 'template--added': tpl.added }]"
                >
                  <input
                    v-model="chosen"
                    type="checkbox"
                    :value="tpl.code"
                    :disabled="tpl.added"
                  />
                  <div>
                    <b>{{ tpl.name }}</b>
                    <span v-if="tpl.added" class="badge badge--active">مضاف</span>
                    <span v-if="tpl.verified === false" class="badge badge--trial">
                      يحتاج مراجعة
                    </span>
                    <small v-if="tpl.law" class="text-muted">{{ tpl.law }}</small>
                    <small v-if="tpl.note" class="law">{{ tpl.note }}</small>
                  </div>
                </label>
              </div>
              <div class="modal__footer">
                <button class="btn btn--ghost" @click="templatesOpen = false">إغلاق</button>
                <button
                  class="btn btn--primary"
                  :disabled="!chosen.length || applying"
                  @click="apply"
                >
                  <span v-if="applying" class="spinner spinner--sm" />
                  <span v-else>إضافة المختار</span>
                </button>
              </div>
            </template>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import HrViewSwitch from "@/components/hr/HrViewSwitch.vue";
import { useViewMode } from "@/composables/useViewMode";
import { onMounted, ref } from "vue";
import {
  BookOpen,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  Trash2,
  X,
} from "lucide-vue-next";
import { useLeavesStore } from "@/stores/leaves";
import { useToast } from "@/composables/useToast";
import LeaveTypeModal from "@/components/leaves/LeaveTypeModal.vue";
import type { CompanyLeaveType, LeaveTypeTemplateView } from "@/types";

const view = useViewMode("leave-types");

const store = useLeavesStore();
const toast = useToast();
const loading = ref(true);
const editorOpen = ref(false);
const editing = ref<CompanyLeaveType | null>(null);
const templatesOpen = ref(false);
const templates = ref<{ reviewed: boolean; templates: LeaveTypeTemplateView[] } | null>(null);
const chosen = ref<string[]>([]);
const applying = ref(false);

const payOf = (t: CompanyLeaveType) => {
  if (t.kind === "unpaid") return "بلا أجر";
  if (ANNUAL_BALANCE_KINDS.includes(t.kind)) return "بأجر كامل، من رصيد السنوية";
  const text = payTiersText(t.payTiers);
  return t.payTiers.length > 1
    ? `${text} — ${t.tierScope === "year" ? "في سنة الخدمة" : "في كل طلب"}`
    : text;
};

const limitsOf = (t: CompanyLeaveType): string[] => {
  const lines: string[] = [];
  if (t.maxDaysPerYear) lines.push(`حتى ${daysText(t.maxDaysPerYear)} في السنة`);
  if (t.maxDaysPerRequest) lines.push(`حتى ${daysText(t.maxDaysPerRequest)} في الطلب`);
  if (t.maxTimesPerService) {
    lines.push(
      t.maxTimesPerService === 1
        ? "مرة واحدة في الخدمة"
        : `${t.maxTimesPerService} مرات في الخدمة`,
    );
  }
  if (t.minServiceMonths) lines.push(`بعد ${t.minServiceMonths} شهراً من الخدمة`);
  return lines;
};

const openEditor = (t: CompanyLeaveType | null) => {
  editing.value = t;
  editorOpen.value = true;
};

const toggle = async (t: CompanyLeaveType) => {
  try {
    await store.updateType(t.id, { active: !t.active });
    toast.success(t.active ? "أُوقف النوع" : "فُعّل النوع");
  } catch (e) {
    toast.error(getErrorMessage(e));
  }
};

const remove = async (t: CompanyLeaveType) => {
  if (!confirm(`حذف نوع "${t.name}"؟`)) return;
  try {
    await store.removeType(t.id);
    toast.success("حُذف النوع");
  } catch (e) {
    toast.error(getErrorMessage(e));
  }
};

const openTemplates = async () => {
  templates.value = null;
  chosen.value = [];
  templatesOpen.value = true;
  try {
    templates.value = await store.fetchTemplates();
  } catch (e) {
    toast.error(getErrorMessage(e));
    templatesOpen.value = false;
  }
};

const apply = async () => {
  applying.value = true;
  try {
    await store.applyTemplates(chosen.value);
    toast.success("أُضيفت الأنواع");
    templatesOpen.value = false;
  } catch (e) {
    toast.error(getErrorMessage(e));
  } finally {
    applying.value = false;
  }
};

onMounted(async () => {
  try {
    await store.fetchTypes();
  } catch (e) {
    toast.error(getErrorMessage(e));
  } finally {
    loading.value = false;
  }
});
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.action-bar {
  @include flex(row, center, space-between, $space-3);
  margin-bottom: $space-4;
  flex-wrap: wrap;
  &__buttons {
    display: flex;
    gap: $space-2;
  }
}
.hint {
  color: $stb-text-muted;
  font-size: $font-size-sm;
  margin: 0;
  max-width: 560px;
}
.table-card {
  padding: 0;
  overflow: hidden;
}
.table-responsive {
  overflow-x: auto;
  @include scrollbar;
}
tr.stopped td {
  opacity: 0.6;
}
.type-name {
  @include flex(row, center, flex-start, $space-2);
}
td small {
  display: block;
}
.law {
  color: $stb-text-muted;
  font-size: $font-size-xs;
  max-width: 280px;
}
.pay {
  max-width: 260px;
  font-size: $font-size-sm;
}
.line {
  font-size: $font-size-sm;
  white-space: nowrap;
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: $space-1;
}
.chip {
  padding: 2px $space-2;
  border-radius: $radius-md;
  background: rgba($stb-accent, 0.08);
  font-size: $font-size-xs;
  color: $stb-text-primary;
  white-space: nowrap;
  &--muted {
    background: rgba($stb-text-muted, 0.1);
    color: $stb-text-muted;
  }
}
.actions-cell {
  @include flex(row, center, flex-start, $space-1);
}
.modal-templates {
  max-width: 640px;
  max-height: 92vh;
  overflow-y: auto;
  @include scrollbar;
}
.notice {
  margin: 0 0 $space-3;
  padding: $space-3;
  border-radius: $radius-md;
  background: $stb-warning-soft;
  color: $stb-warning;
  font-size: $font-size-sm;
}
.templates {
  display: flex;
  flex-direction: column;
  gap: $space-2;
}
.template {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: $space-3;
  padding: $space-3;
  border: 1px solid $stb-border;
  border-radius: $radius-md;
  cursor: pointer;
  small {
    display: block;
    margin-top: 2px;
  }
  b {
    margin-left: $space-2;
  }
  &--added {
    cursor: default;
    opacity: 0.7;
  }
}
</style>
