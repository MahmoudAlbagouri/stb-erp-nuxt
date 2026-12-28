// composables/useEntryFlow.ts — من آخر سطر إلى الاعتماد في صفحة إدخال مستند
//
// ما ينقص المستند يوقف الحفظ ويذهب إلى مكانه، والمراجعة قبل الاعتماد، وتنفيذ
// واحد في كل مرة برسالة خطأ واضحة.
import { computed, ref } from "vue";
import { useToast } from "@/composables/useToast";

export const useEntryFlow = (options: {
  problems: () => EntryProblem[];
  lineCount: () => number;
  /** رأس المستند مكتمل؟ (يقول للمستخدم ما ينقصه ويضع المؤشر فيه) */
  header: () => boolean;
  focusLine: (key: number) => void;
}) => {
  const toast = useToast();
  const submitting = ref(false);
  /** بعد أول محاولة حفظ: الناقص يظهر بالأحمر (قبلها السطر ما زال يُكتب) */
  const showErrors = ref(false);
  const showReview = ref(false);

  const blockers = computed(() =>
    options.problems().filter((item) => item.level !== "warn"),
  );
  const warnings = computed(() =>
    options.problems().filter((item) => item.level === "warn"),
  );

  /** ما يمنع الحفظ نفسه: الرأس، والكمية والسعر في كل سطر */
  const isComplete = (): boolean => {
    showErrors.value = true;
    if (!options.header()) return false;
    const missing = options.problems().find((item) => item.level === "save");
    if (missing) {
      toast.error(missing.text);
      if (missing.line != null) options.focusLine(missing.line);
      return false;
    }
    if (!options.lineCount()) {
      toast.error("أضف صنفاً واحداً على الأقل");
      return false;
    }
    return true;
  };

  const review = () => {
    if (!submitting.value && isComplete()) showReview.value = true;
  };

  const run = async (
    action: () => Promise<unknown>,
    failure: string,
  ): Promise<void> => {
    if (submitting.value) return;
    submitting.value = true;
    try {
      await action();
    } catch (e) {
      toast.error(getErrorMessage(e, failure));
    } finally {
      submitting.value = false;
    }
  };

  /** مستند جديد في نفس الصفحة */
  const clear = () => {
    showErrors.value = false;
    showReview.value = false;
  };

  return {
    submitting,
    showErrors,
    showReview,
    blockers,
    warnings,
    isComplete,
    review,
    run,
    clear,
  };
};
