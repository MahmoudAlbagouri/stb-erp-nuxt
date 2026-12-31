// composables/useConfirmAction.ts — تأكيد قبل إجراء لا رجعة فيه (صرف، اعتماد، حذف)
//
//   const ask = useConfirmAction();
//   ask.request({ title, message, confirmText: "صرف", tone: "payout",
//                 action: () => store.disburse(id), success: "صُرفت" });
//   <ConfirmDialog v-model="ask.open" v-bind="ask.dialog" @confirm="ask.run" />
//
// وبحقول (سبب الرفض، من الصندوق أو البنك): أضف fields واعرض
//   <HrActionDialog :ask="ask" />   بدل ConfirmDialog، وتصل القيم للإجراء
import { reactive } from "vue";
import { useToast } from "./useToast";
import type { PayoutPaymentMethod, RejectReason } from "@/types/hr";

/** ما اختاره المستخدم في نافذة التأكيد */
export interface ConfirmValues {
  reasonCode: RejectReason | "";
  notes: string;
  paymentMethod: PayoutPaymentMethod;
}
export interface ConfirmFields {
  /** يُطلب سبب من القائمة وملاحظة اختيارية */
  reason?: string;
  /** عنوان اختيار الصندوق أو البنك */
  payment?: string;
}

export interface ConfirmRequest {
  title: string;
  message: string;
  confirmText: string;
  tone?: "danger" | "primary" | "payout";
  action: (values: ConfirmValues) => Promise<unknown>;
  fields?: ConfirmFields;
  /** الاختيار المبدئي للصندوق أو البنك */
  paymentMethod?: PayoutPaymentMethod | null;
  /** رسالة النجاح */
  success?: string;
  /** حين لا يرسل السيرفر سبباً */
  failure?: string;
}

export const useConfirmAction = () => {
  const toast = useToast();
  let current: ConfirmRequest | null = null;

  const state = reactive({
    open: false,
    fields: {} as ConfirmFields,
    values: {
      reasonCode: "",
      notes: "",
      paymentMethod: "cash",
    } as ConfirmValues,
    dialog: {
      title: "",
      message: "",
      confirmText: "",
      tone: "danger" as NonNullable<ConfirmRequest["tone"]>,
      loading: false,
    },
    request: (request: ConfirmRequest) => {
      current = request;
      state.fields = request.fields ?? {};
      Object.assign(state.values, {
        reasonCode: "",
        notes: "",
        paymentMethod: request.paymentMethod ?? "cash",
      });
      Object.assign(state.dialog, {
        title: request.title,
        message: request.message,
        confirmText: request.confirmText,
        tone: request.tone ?? "danger",
        loading: false,
      });
      state.open = true;
    },
    run: async () => {
      if (!current || state.dialog.loading) return;
      if (state.fields.reason && !state.values.reasonCode) {
        toast.error(`اختر ${state.fields.reason}`);
        return;
      }
      const { action, success, failure } = current;
      state.dialog.loading = true;
      try {
        await action({
          ...state.values,
          notes: state.values.notes.trim(),
        });
        state.open = false;
        if (success) toast.success(success);
      } catch (e) {
        toast.error(getErrorMessage(e, failure));
      } finally {
        state.dialog.loading = false;
      }
    },
  });
  return state;
};

/** سبب القرار كما يستقبله السيرفر (بلا حقول فارغة) */
export const decisionOf = ({ reasonCode, notes }: ConfirmValues) => ({
  ...(reasonCode && { reasonCode }),
  ...(notes && { notes }),
});
