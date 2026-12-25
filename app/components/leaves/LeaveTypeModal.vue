<!--
  نوع إجازة: اسمه وصنفه، وطريقة عدّ أيامه، وحدوده (في السنة، في الطلب، مرات
  الخدمة، أقل مدة خدمة)، وشرائح أجره، ومن يطلبه. التعديل يسري على الطلبات
  الجديدة فقط. الأنواع الثابتة لا يتغير صنفها ولا تُوقف، والسنوية والعارضة
  وبدون راتب أجرها ثابت (لا شرائح).
-->
<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="open" class="modal-overlay" @click.self="close">
        <div class="modal modal-type">
          <div class="modal__header">
            <h3>{{ type ? `تعديل: ${type.name}` : "نوع إجازة جديد" }}</h3>
            <button class="btn btn--icon btn--ghost" aria-label="إغلاق" @click="close">
              <X :size="20" />
            </button>
          </div>

          <form class="modal-form" @submit.prevent="save">
            <div class="grid-2">
              <div class="form-group">
                <label>الاسم *</label>
                <input
                  v-model="form.name"
                  class="form-input"
                  required
                  maxlength="60"
                  placeholder="مثال: إجازة امتحانات"
                />
              </div>
              <div class="form-group">
                <label>الصنف *</label>
                <select v-model="form.kind" class="form-select" :disabled="type?.system">
                  <option v-for="k in kindOptions" :key="k" :value="k">
                    {{ LEAVE_KIND_LABELS[k] }}
                  </option>
                </select>
              </div>
              <div v-if="!type" class="form-group">
                <label>المفتاح *</label>
                <input
                  v-model="form.code"
                  class="form-input"
                  dir="ltr"
                  required
                  pattern="[a-z][a-z0-9_]{1,29}"
                  placeholder="exam_leave"
                />
                <small class="text-muted">حروف إنجليزية صغيرة وأرقام و _ — لا يتغير بعد الحفظ</small>
              </div>
              <div class="form-group">
                <label>عدّ الأيام</label>
                <select v-model="form.countMode" class="form-select">
                  <option value="calendar">كل الأيام (تقويمية)</option>
                  <option value="working">أيام العمل فقط (بلا الراحة والعطلات)</option>
                </select>
              </div>
            </div>

            <fieldset class="group">
              <legend>الحدود</legend>
              <div class="grid-2">
                <div class="form-group">
                  <label>أقصى أيام في السنة</label>
                  <StbNumberInput v-model="form.maxDaysPerYear" class="form-input" placeholder="بلا حد" />
                </div>
                <div class="form-group">
                  <label>أقصى أيام في الطلب</label>
                  <StbNumberInput v-model="form.maxDaysPerRequest" class="form-input" placeholder="بلا حد" />
                </div>
                <div class="form-group">
                  <label>مرات في مدة الخدمة</label>
                  <StbNumberInput v-model="form.maxTimesPerService" class="form-input" placeholder="بلا حد" />
                </div>
                <div class="form-group">
                  <label>بعد خدمة (شهراً)</label>
                  <StbNumberInput v-model="form.minServiceMonths" class="form-input" placeholder="من أول يوم" />
                </div>
              </div>
              <small class="text-muted">السنة هنا سنة خدمة الموظف: من ذكرى بداية عقده.</small>
            </fieldset>

            <fieldset v-if="!fixedPay" class="group">
              <legend>الأجر أثناء الإجازة</legend>
              <p v-if="!form.payTiers.length" class="text-muted tiers-empty">
                بأجر كامل. أضف شرائح إن كان الأجر يقل بطول الإجازة (كالمرضية).
              </p>
              <div v-for="(tier, i) in form.payTiers" :key="i" class="tier-row">
                <span class="tier-row__no">{{ i === 0 ? "أول" : "ثم" }}</span>
                <StbNumberInput
                  v-model="tier.days"
                  class="form-input"
                  :placeholder="i === form.payTiers.length - 1 ? 'الباقي' : 'أيام'"
                />
                <span class="text-muted">يوماً بنسبة</span>
                <StbNumberInput v-model="tier.percent" class="form-input" placeholder="100" />
                <span class="text-muted">% من الأجر</span>
                <button
                  type="button"
                  class="btn btn--icon btn--ghost"
                  aria-label="حذف الشريحة"
                  @click="form.payTiers.splice(i, 1)"
                >
                  <X :size="14" />
                </button>
              </div>
              <div class="tiers-foot">
                <button
                  v-if="form.payTiers.length < 6"
                  type="button"
                  class="btn btn--sm btn--ghost"
                  @click="form.payTiers.push({ days: null, percent: 100 })"
                >
                  <Plus :size="14" /> شريحة
                </button>
                <select v-if="form.payTiers.length" v-model="form.tierScope" class="form-select scope">
                  <option value="year">تُعدّ في سنة الخدمة كلها</option>
                  <option value="request">تبدأ من جديد في كل طلب</option>
                </select>
              </div>
              <small v-if="form.payTiers.length" class="text-muted">
                الشريحة الأخيرة بلا أيام تعني «حتى نهاية الإجازة». الأيام بلا أجر تُخصم في مسير شهرها.
              </small>
            </fieldset>
            <p v-else class="text-muted">
              {{ form.kind === "unpaid" ? "بلا أجر: تُخصم أيامها في مسير شهرها." : "بأجر كامل، وتُخصم من رصيد السنوية." }}
            </p>

            <fieldset class="group">
              <legend>الطلب</legend>
              <div class="checks">
                <label class="checkbox-label">
                  <input v-model="form.selfService" type="checkbox" /> يطلبها الموظف بنفسه
                </label>
                <label class="checkbox-label">
                  <input v-model="form.requiresAttachment" type="checkbox" /> يرفق الموظف ما يثبتها
                </label>
                <label class="checkbox-label">
                  <input v-model="form.allowHalfDay" type="checkbox" /> تُطلب نصف يوم
                </label>
                <label class="checkbox-label">
                  <input v-model="form.allowHours" type="checkbox" /> تُطلب بالساعات
                </label>
                <label v-if="!type?.system" class="checkbox-label">
                  <input v-model="form.active" type="checkbox" /> فعّال
                </label>
              </div>
            </fieldset>

            <div class="form-group">
              <label>المرجع القانوني</label>
              <input v-model="form.lawRef" class="form-input" maxlength="300" placeholder="مثال: نظام العمل م117" />
            </div>

            <div class="modal__footer">
              <button type="button" class="btn btn--ghost" @click="close">إلغاء</button>
              <button class="btn btn--primary" :disabled="saving">
                <span v-if="saving" class="spinner spinner--sm" />
                <span v-else>حفظ</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import { Plus, X } from "lucide-vue-next";
import { useLeavesStore } from "@/stores/leaves";
import { useToast } from "@/composables/useToast";
import type {
  CompanyLeaveType,
  LeaveKind,
  LeavePayTier,
  LeaveTypePayload,
} from "@/types";

const props = defineProps<{ type: CompanyLeaveType | null }>();
const open = defineModel<boolean>({ required: true });

const store = useLeavesStore();
const toast = useToast();
const saving = ref(false);

/** السنوية للنوع الثابت وحده */
const kindOptions = computed(() =>
  (Object.keys(LEAVE_KIND_LABELS) as LeaveKind[]).filter(
    (k) => k !== "annual" || props.type?.kind === "annual",
  ),
);

/** حقول الأرقام نص كما يكتبه المستخدم */
type NumberField = number | string | null;
interface TierRow {
  days: NumberField;
  percent: NumberField;
}
const blank = () => ({
  code: "",
  name: "",
  kind: "other" as LeaveKind,
  countMode: "calendar" as CompanyLeaveType["countMode"],
  maxDaysPerYear: null as NumberField,
  maxDaysPerRequest: null as NumberField,
  maxTimesPerService: null as NumberField,
  minServiceMonths: null as NumberField,
  payTiers: [] as TierRow[],
  tierScope: "year" as CompanyLeaveType["tierScope"],
  selfService: true,
  requiresAttachment: false,
  allowHalfDay: false,
  allowHours: false,
  active: true,
  lawRef: "",
});
const form = reactive(blank());

const fixedPay = computed(() =>
  ["annual", "casual", "unpaid"].includes(form.kind),
);

watch(open, (isOpen) => {
  if (!isOpen) return;
  const t = props.type;
  Object.assign(
    form,
    blank(),
    t
      ? {
          code: t.code,
          name: t.name,
          kind: t.kind,
          countMode: t.countMode,
          maxDaysPerYear: t.maxDaysPerYear,
          maxDaysPerRequest: t.maxDaysPerRequest,
          maxTimesPerService: t.maxTimesPerService,
          minServiceMonths: t.minServiceMonths || null,
          payTiers: t.payTiers.map((tier) => ({ ...tier })),
          tierScope: t.tierScope,
          selfService: t.selfService,
          requiresAttachment: t.requiresAttachment,
          allowHalfDay: t.allowHalfDay,
          allowHours: t.allowHours,
          active: t.active,
          lawRef: t.lawRef ?? "",
        }
      : {},
  );
});

const close = () => (open.value = false);
const numberOrNull = (value: NumberField) =>
  value === null || value === "" || !(Number(value) > 0) ? null : Number(value);
/** النسبة الفارغة أجر كامل */
const percentOf = (value: NumberField) =>
  value === null || value === "" || Number.isNaN(Number(value))
    ? 100
    : Number(value);

const save = async () => {
  const tiers: LeavePayTier[] = fixedPay.value
    ? []
    : form.payTiers.map((tier) => ({
        days: numberOrNull(tier.days),
        percent: percentOf(tier.percent),
      }));
  const payload: LeaveTypePayload = {
    name: form.name.trim(),
    countMode: form.countMode,
    maxDaysPerYear: numberOrNull(form.maxDaysPerYear),
    maxDaysPerRequest: numberOrNull(form.maxDaysPerRequest),
    maxTimesPerService: numberOrNull(form.maxTimesPerService),
    minServiceMonths: numberOrNull(form.minServiceMonths) ?? 0,
    tierScope: form.tierScope,
    selfService: form.selfService,
    requiresAttachment: form.requiresAttachment,
    allowHalfDay: form.allowHalfDay,
    allowHours: form.allowHours,
    lawRef: form.lawRef.trim() || null,
    ...(fixedPay.value ? {} : { payTiers: tiers }),
    ...(props.type?.system ? {} : { kind: form.kind, active: form.active }),
  };
  saving.value = true;
  try {
    if (props.type) await store.updateType(props.type.id, payload);
    else await store.createType({ ...payload, code: form.code.trim() });
    toast.success("حُفظ نوع الإجازة");
    close();
  } catch (e) {
    toast.error(getErrorMessage(e));
  } finally {
    saving.value = false;
  }
};
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.modal-type {
  max-width: 720px;
  max-height: 92vh;
  overflow-y: auto;
  @include scrollbar;
}
.modal-form {
  display: flex;
  flex-direction: column;
  gap: $space-4;
}
.grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: $space-3;
  @include respond-to("md") {
    grid-template-columns: 1fr;
  }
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
.group {
  border: 1px solid $stb-border;
  border-radius: $radius-md;
  padding: $space-3 $space-4 $space-4;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: $space-3;
  legend {
    padding: 0 $space-2;
    font-size: $font-size-sm;
    font-weight: 700;
    color: $stb-text-primary;
  }
}
.tiers-empty {
  margin: 0;
  font-size: $font-size-sm;
}
.tier-row {
  display: grid;
  grid-template-columns: 32px 90px auto 80px auto auto;
  gap: $space-2;
  align-items: center;
  font-size: $font-size-sm;
  &__no {
    color: $stb-text-muted;
    font-size: $font-size-xs;
  }
}
.tiers-foot {
  @include flex(row, center, space-between, $space-2);
  .scope {
    max-width: 240px;
  }
}
.checks {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: $space-2;
}
</style>
