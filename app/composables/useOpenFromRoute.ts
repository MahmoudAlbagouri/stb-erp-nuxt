// composables/useOpenFromRoute.ts — صفحة تفتح سجلاً بعينه من رابطها (‎?open=<id>):
// به يوصل الضغط على الإشعار للسجل نفسه. يُزال من الرابط بعد فتحه، فإعادة الضغط
// على الإشعار نفسه تفتحه ثانية.
import { onMounted, watch } from "vue";
import { useRoute, useRouter } from "vue-router";

export const useOpenFromRoute = (
  handler: (value: string) => void | Promise<void>,
  key = "open",
) => {
  const route = useRoute();
  const router = useRouter();

  const run = async () => {
    const value = route.query[key];
    if (typeof value !== "string" || !value) return;
    const { [key]: _opened, ...query } = route.query;
    await router.replace({ path: route.path, query, hash: route.hash });
    try {
      await handler(value);
    } catch (e) {
      useToast().error(getErrorMessage(e, "تعذر فتح السجل المطلوب"));
    }
  };

  onMounted(run);
  // الصفحة مفتوحة أصلاً وضُغط إشعار يخصها
  watch(() => route.query[key], run);
};
