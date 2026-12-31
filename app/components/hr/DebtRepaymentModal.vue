<!--
  سداد قرض أو سلفة: طريقته (من المسير أو مباشرة)، وتسجيل ما دفعه الموظف بنفسه،
  وما سُجّل من قبل مع إلغاء الخطأ. مشترك بين القروض والسلف.
-->
<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="debt" class="modal-overlay" @click.self="emit('close')">
        <div class="modal modal--md" role="dialog" aria-modal="true">
          <div class="modal__header">
            <h3>{{ title }}</h3>
            <button
              type="button"
              class="btn btn--icon btn--ghost"
              aria-label="إغلاق"
              @click="emit('close')"
            >
              <X :size="18" />
            </button>
          </div>

          <div class="repay">
            <dl class="repay__figures">
              <div>
                <dt>المبلغ</dt>
                <dd>{{ formatCurrency(debt.total) }}</dd>
              </div>
              <div>
                <dt>سُدد</dt>
                <dd>{{ formatCurrency(debt.paid) }}</dd>
              </div>
              <div>
                <dt>المتبقي</dt>
                <dd>
                  <strong>{{ formatCurrency(debt.left) }}</strong>
                </dd>
              </div>
            </dl>

            <PayoutFields
              v-if="open && canManage"
              :method="debt.method"
              payment-method="cash"
              :disabled="busy"
              collect
              manual
              @update:method="changeMethod"
            />
            <p v-else-if="open" class="repay__hint">
              {{ REPAYMENT_METHOD_LABEL[debt.method] }}
            </p>

            <form
              v-if="open && canManage && debt.handedOver"
              class="repay__form"
              @submit.prevent="collect"
            >
              <h4>تسجيل مبلغ دفعه الموظف</h4>
              <div class="grid-2">
                <div class="form-group">
                  <label>المبلغ *</label>
                  <StbNumberInput
                    v-model.number="form.amount"
                    class="form-input"
                    required
                    :min="moneyStep()"
                    :max="debt.left"
                    :step="moneyStep()"
                  />
                </div>
                <div class="form-group">
                  <label>تاريخ الدفع *</label>
                  <StbDateInput
                    v-model="form.paidOn"
                    type="date"
                    class="form-input"
                    required
                  />
                </div>
                <div class="form-group">
                  <label>دُفع إلى</label>
                  <select v-model="form.paymentMethod" class="form-select">
                    <option value="cash">الصندوق (نقداً)</option>
                    <option value="bank_transfer">البنك (تحويل)</option>
                  </select>
                </div>
                <div class="form-group">
                  <label>ملاحظة</label>
                  <input v-model="form.note" class="form-input" maxlength="500" />
                </div>
              </div>
              <button
                type="submit"
                class="btn btn--primary"
                :disabled="busy || !form.amount"
              >
                <span v-if="busy" class="spinner spinner--sm" />
                <HandCoins v-else :size="15" /> تسجيل التحصيل
              </button>
            </form>
            <p v-else-if="open && !debt.handedOver" class="repay__hint">
              لم تُسلَّم السلفة للموظف بعد: سجّل صرفها أولاً ثم حصّلها.
            </p>

            <section v-if="payments.length" class="repay__history">
              <h4>ما حُصّل مباشرة</h4>
              <ul>
                <li
                  v-for="payment in payments"
                  :key="payment.id"
                  :class="{ 'is-cancelled': payment.cancelledAt }"
                >
                  <div>
                    <strong>{{ formatCurrency(payment.amount) }}</strong>
                    <small>
                      {{ formatDate(payment.paidOn) }} ·
                      {{
                        payment.paymentMethod === "bank_transfer"
                          ? "تحويل بنكي"
                          : "نقداً"
                      }}
                      <template v-if="payment.recordedByName">
                        · {{ payment.recordedByName }}</template
                      >
                      <template v-if="payment.note">
                        · {{ payment.note }}</template
                      >
                    </small>
                    <small v-if="payment.cancelledAt">
                      أُلغي:
                      {{ CANCEL_REASONS[payment.cancelReason ?? "other"] }}
                    </small>
                  </div>
                  <button
                    v-if="!payment.cancelledAt && canManage"
                    type="button"
                    class="btn btn--ghost btn--sm"
                    :disabled="busy"
                    @click="cancelling = payment.id"
                  >
                    إلغاء
                  </button>
                  <form
                    v-if="cancelling === payment.id"
                    class="repay__cancel"
                    @submit.prevent="cancel(payment.id)"
                  >
                    <select
                      v-model="cancelReason"
                      class="form-select"
                      aria-label="سبب الإلغاء"
                    >
                      <option
                        v-for="(label, key) in CANCEL_REASONS"
                        :key="key"
                        :value="key"
                      >
                        {{ label }}
                      </option>
                    </select>
                    <button
                      type="submit"
                      class="btn btn--danger-outline btn--sm"
                      :disabled="busy"
                    >
                      تأكيد الإلغاء
                    </button>
                    <button
                      type="button"
                      class="btn btn--ghost btn--sm"
                      @click="cancelling = null"
                    >
                      رجوع
                    </button>
                  </form>
                </li>
              </ul>
            </section>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import { HandCoins, X } from "lucide-vue-next";
import PayoutFields from "@/components/global/PayoutFields.vue";
import { useApi } from "@/composables/useApi";
import { useToast } from "@/composables/useToast";
import type { DebtPayment, PayoutMethod, RepayableDebt } from "@/types/hr";

const props = defineProps<{
  debt: RepayableDebt | null;
  canManage: boolean;
}>();
const emit = defineEmits<{ close: []; changed: [] }>();

const CANCEL_REASONS: Record<string, string> = {
  wrong_amount: "المبلغ خطأ",
  not_received: "لم يُستلم",
  duplicate: "مكرر",
  other: "سبب آخر",
};

const api = useApi();
const toast = useToast();
const payments = ref<DebtPayment[]>([]);
const busy = ref(false);
const cancelling = ref<string | null>(null);
const cancelReason = ref("wrong_amount");
const form = reactive({
  amount: 0,
  paidOn: "",
  paymentMethod: "cash",
  note: "",
});

const base = computed(
  () =>
    `/${props.debt?.kind === "loan" ? "loans" : "advances"}/${props.debt?.id}`,
);
const title = computed(() =>
  props.debt
    ? `${props.debt.kind === "loan" ? "سداد قرض" : "سداد سلفة"} ${props.debt.employee}`
    : "",
);
const open = computed(
  () => props.debt?.status === "approved" && props.debt.left > 0,
);

const load = async () => {
  payments.value = (
    await api.get<DebtPayment[]>(`${base.value}/collections`)
  ).data;
};

const today = () => {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 10);
};

watch(
  () => props.debt?.id,
  async (id) => {
    payments.value = [];
    cancelling.value = null;
    if (!id) return;
    try {
      await load();
    } catch (e) {
      toast.error(getErrorMessage(e, "تعذر تحميل ما حُصّل"));
    }
  },
  { immediate: true },
);
// المبلغ المقترح: القسط، أو كل ما بقي من السلفة
watch(
  () => [props.debt?.id, props.debt?.left] as const,
  () => {
    Object.assign(form, {
      amount: props.debt?.suggested ?? 0,
      paidOn: today(),
      paymentMethod: "cash",
      note: "",
    });
  },
  { immediate: true },
);

const run = async (action: () => Promise<unknown>, success: string) => {
  if (busy.value) return;
  busy.value = true;
  try {
    await action();
    toast.success(success);
    cancelling.value = null;
    emit("changed");
    await load();
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر الحفظ"));
  } finally {
    busy.value = false;
  }
};

const changeMethod = (repaymentMethod: PayoutMethod) =>
  run(
    () => api.patch(`${base.value}/repayment-method`, { repaymentMethod }),
    "تغيّرت طريقة السداد",
  );
const collect = () =>
  run(
    () =>
      api.post(`${base.value}/collections`, {
        amount: form.amount,
        paidOn: form.paidOn,
        paymentMethod: form.paymentMethod,
        ...(form.note.trim() ? { note: form.note.trim() } : {}),
      }),
    "سُجّل التحصيل",
  );
const cancel = (paymentId: string) =>
  run(
    () =>
      api.patch(`${base.value}/collections/${paymentId}/cancel`, {
        reason: cancelReason.value,
      }),
    "أُلغي التحصيل وعاد المبلغ على الموظف",
  );
</script>

<style lang="scss" scoped>
@use "~/assets/scss/mixins" as *;

.repay {
  display: flex;
  flex-direction: column;
  gap: $space-5;
  padding: $space-5;
  overflow-y: auto;

  h4 {
    margin: 0 0 $space-3;
    font-size: $font-size-sm;
    font-weight: 600;
  }

  &__figures {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: $space-3;
    margin: 0;

    dt {
      color: $stb-text-muted;
      font-size: $font-size-xs;
    }
    dd {
      margin: 0;
      font-variant-numeric: tabular-nums;
    }
  }

  &__hint {
    margin: 0;
    color: $stb-text-muted;
    font-size: $font-size-sm;
  }

  &__form .btn {
    margin-top: $space-3;
  }

  &__history {
    ul {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li {
      @include flex(row, center, space-between, $space-3);
      flex-wrap: wrap;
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

  &__cancel {
    @include flex(row, center, flex-start, $space-2);
    flex-basis: 100%;
  }
}
</style>
