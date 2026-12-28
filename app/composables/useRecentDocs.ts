// composables/useRecentDocs.ts — آخر مستندات الطرف المختار (للنسخ منها)
import { ref, watch } from "vue";

export const RECENT_DOCS_LIMIT = 3;

export const useRecentDocs = (
  partyId: () => string,
  load: (partyId: string) => Promise<RecentDoc[]>,
) => {
  const recent = ref<RecentDoc[]>([]);
  watch(
    partyId,
    async (id) => {
      recent.value = [];
      if (!id || isTempId(id)) return;
      try {
        const rows = await load(id);
        if (partyId() === id) recent.value = rows.slice(0, RECENT_DOCS_LIMIT);
      } catch {
        // مكمّلة: فشلها لا يعطل الإدخال
      }
    },
    { immediate: true },
  );
  return recent;
};
