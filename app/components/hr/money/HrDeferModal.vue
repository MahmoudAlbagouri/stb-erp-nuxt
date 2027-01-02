<!--
  تأجيل قسط شهر من قرض أو سلفة أو خصم: الشهر والسبب، وما أُجّل من قبل مع التراجع
  عنه قبل صرف مسير شهره.
-->
<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="source" class="modal-overlay" @click.self="emit('close')">
        <div
          class="modal"
          role="dialog"
          aria-modal="true"
          :aria-label="`تأجيل ${NAME[source.kind]}`"
        >
          <div class="modal__header">
            <h3>تأجيل {{ NAME[source.kind] }} {{ source.employee }}</h3>
            <button
              type="button"
              class="btn btn--icon btn--ghost"
              aria-label="إغلاق"
              @click="emit('close')"
            >
              <X :size="18" />
            </button>
          </div>

          <form class="defer" @submit.prevent="submit">
            <HrNote>
              لا يُخصم <strong>{{ formatCurrency(source.installment) }}</strong>
              من راتب الشهر المختار، ويُخصم في الشهور التالية. ما عليه لا يتغير.
            </HrNote>
            <div class="grid-2">
              <div class="form-group">
                <label :for="`${uid}-month`">قسط شهر *</label>
                <select
                  :id="`${uid}-month`"
                  v-model="form.month"
                  class="form-select"
                  required
                >
                  <option v-for="m in openMonths" :key="m" :value="m">
                    {{ monthOfDay(m) }}
                  </option>
                </select>
              </div>
              <div class="form-group">
                <label :for="`${uid}-reason`">السبب *</label>
                <select
                  :id="`${uid}-reason`"
                  v-model="form.reason"
                  class="form-select"
                  required
                >
                  <option value="" disabled>اختر السبب</option>
                  <option
                    v-for="(label, key) in DEFERRAL_REASON_LABEL"
                    :key="key"
                    :value="key"
                  >
                    {{ label }}
                  </option>
                </select>
              </div>
            </div>
            <div class="form-group">
              <label :for="`${uid}-note`">ملاحظة</label>
              <input
                :id="`${uid}-note`"
                v-model="form.note"
                class="form-input"
                maxlength="500"
              />
            </div>
            <button
              type="submit"
              class="btn btn--primary"
              :disabled="busy || !form.reason || !form.month"
            >
              <span v-if="busy" class="spinner spinner--sm" />
              <CalendarClock v-else :size="15" /> تأجيل القسط
            </button>

            <section v-if="rows.length" class="defer__history">
              <h4>ما أُجّل من قبل</h4>
              <ul>
                <li
                  v-for="row in rows"
                  :key="row.id"
                  :class="{ 'is-cancelled': row.cancelledAt }"
                >
                  <div>
                    <strong>{{ monthOfDay(row.month) }}</strong>
                    <small>
                      {{ DEFERRAL_REASON_LABEL[row.reason] }}
                      <template v-if="row.note"> · {{ row.note }}</template>
                      <template v-if="row.recordedByName">
                        · {{ row.recordedByName }}</template
                      >
                      · {{ formatDate(row.createdAt) }}
                    </small>
                    <small v-if="row.cancelledAt">أُلغي التأجيل</small>
                  </div>
                  <button
                    v-if="!row.cancelledAt && row.month >= (months[0] ?? '')"
                    type="button"
                    class="btn btn--ghost btn--sm"
                    :disabled="busy"
                    @click="undo(row.id)"
                  >
                    إلغاء التأجيل
                  </button>
                </li>
              </ul>
            </section>
          </form>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, reactive, ref, useId, watch } from "vue";
import { CalendarClock, X } from "lucide-vue-next";
import HrNote from "@/components/hr/money/HrNote.vue";
import { useApi } from "@/composables/useApi";
import { useToast } from "@/composables/useToast";
import { addMonthsToDay } from "@/utils/contracts";
import { DEFERRAL_REASON_LABEL } from "@/utils/hr-money";
import type { DeferrableSource, InstallmentDeferral } from "@/types/hr";

const props = defineProps<{ source: DeferrableSource | null }>();
const emit = defineEmits<{ close: []; changed: [] }>();

const NAME = { loan: "قسط قرض", advance: "سداد سلفة", deduction: "قسط خصم" };
const PATH = { loan: "loans", advance: "advances", deduction: "deductions" };
const MONTHS_SHOWN = 6;

const uid = useId();
const api = useApi();
const toast = useToast();
const rows = ref<InstallmentDeferral[]>([]);
const busy = ref(false);
const form = reactive({ month: "", reason: "", note: "" });

const base = computed(
  () => `/${PATH[props.source?.kind ?? "loan"]}/${props.source?.id}/deferrals`,
);
/** من الشهر الماضي (قد لا يكون مسيره صُرف بعد)، وليس قبل أول خصم */
const months = computed(() => {
  const current = `${companyToday().slice(0, 7)}-01`;
  const first = (props.source?.firstMonth ?? "").slice(0, 7);
  const from = addMonthsToDay(current, -1).slice(0, 7);
  const start = first > from ? first : from;
  return Array.from({ length: MONTHS_SHOWN }, (_, i) =>
    addMonthsToDay(`${start}-01`, i).slice(0, 7),
  );
});
/** المؤجَّل من قبل لا يُعرض للاختيار */
const openMonths = computed(() => {
  const deferred = new Set(
    rows.value.filter((r) => !r.cancelledAt).map((r) => r.month),
  );
  return months.value.filter((m) => !deferred.has(m));
});
/** الشهر الحالي إن بقي متاحاً، وإلا أول متاح بعده */
const pickMonth = () => {
  if (openMonths.value.includes(form.month)) return;
  const current = companyToday().slice(0, 7);
  form.month =
    openMonths.value.find((m) => m >= current) ?? openMonths.value[0] ?? "";
};

const load = async () => {
  rows.value = (await api.get<InstallmentDeferral[]>(base.value)).data;
  pickMonth();
};
watch(
  () => props.source?.id,
  async (id) => {
    rows.value = [];
    if (!id) return;
    Object.assign(form, { month: "", reason: "", note: "" });
    pickMonth();
    try {
      await load();
    } catch (e) {
      toast.error(getErrorMessage(e, "تعذر تحميل ما أُجّل"));
    }
  },
  { immediate: true },
);

const run = async (action: () => Promise<string>) => {
  if (busy.value) return;
  busy.value = true;
  try {
    toast.success(await action());
    emit("changed");
    await load();
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر الحفظ"));
    await load().catch(() => {});
  } finally {
    busy.value = false;
  }
};

const submit = () =>
  run(async () => {
    const { data } = await api.post<InstallmentDeferral & { inDraft: boolean }>(
      base.value,
      {
        month: form.month,
        reason: form.reason,
        ...(form.note.trim() && { note: form.note.trim() }),
      },
    );
    Object.assign(form, { reason: "", note: "" });
    return data.inDraft
      ? "أُجّل القسط، ومسودة مسير الشهر تتصحح عند تأكيد صرفها"
      : "أُجّل القسط";
  });
const undo = (id: string) =>
  run(async () => {
    await api.patch(`${base.value}/${id}/cancel`, {});
    return "أُلغي التأجيل، ويُخصم القسط في شهره";
  });
</script>

<style lang="scss" scoped>
@use "~/assets/scss/mixins" as *;

.defer {
  display: flex;
  flex-direction: column;
  gap: $space-4;
  padding-top: $space-4;

  &__history {
    h4 {
      margin: 0 0 $space-2;
      font-size: $font-size-sm;
      font-weight: 600;
    }
    ul {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li {
      @include flex(row, center, space-between, $space-3);
      padding: $space-3 0;
      border-top: 1px solid $stb-border;
    }
    small {
      display: block;
      color: $stb-text-muted;
      font-size: $font-size-xs;
    }
    .is-cancelled strong {
      color: $stb-text-muted;
      text-decoration: line-through;
    }
  }
}
</style>
