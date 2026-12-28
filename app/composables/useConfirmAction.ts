// composables/useConfirmAction.ts — تأكيد قبل إجراء لا رجعة فيه (صرف، اعتماد، حذف)
//
//   const ask = useConfirmAction();
//   ask.request({ title, message, confirmText: "صرف", tone: "payout",
//                 action: () => store.disburse(id), success: "صُرفت" });
//   <ConfirmDialog v-model="ask.open" v-bind="ask.dialog" @confirm="ask.run" />
import { reactive } from "vue";
import { useToast } from "./useToast";

export interface ConfirmRequest {
  title: string;
  message: string;
  confirmText: string;
  tone?: "danger" | "primary" | "payout";
  action: () => Promise<unknown>;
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
    dialog: {
      title: "",
      message: "",
      confirmText: "",
      tone: "danger" as NonNullable<ConfirmRequest["tone"]>,
      loading: false,
    },
    request: (request: ConfirmRequest) => {
      current = request;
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
      const { action, success, failure } = current;
      state.dialog.loading = true;
      try {
        await action();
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
