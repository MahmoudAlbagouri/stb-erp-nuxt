// composables/useListView.ts — بحث وفلاتر وصفحات لقائمة محمّلة كلها
//
// قوائم الموارد البشرية تصل كاملة (حجمها بعدد الموظفين لا بعدد الفواتير)،
// فالبحث والفلترة على الجهاز فوراً. الحالة في الرابط: الرجوع للصفحة أو إرسال
// رابطها يعيدها كما كانت.
//
//   const list = useListView(() => store.loans, {
//     search: (loan) => employeeSearch(loan.employee),
//     filters: { status: (loan, value) => loan.status === value },
//   });
//   <HrListToolbar :list="list"> … </HrListToolbar>
//   <tr v-for="loan in list.rows"> … <DocPager … @change="list.page = $event" />
import {
  computed,
  onScopeDispose,
  reactive,
  ref,
  toValue,
  watch,
  type MaybeRefOrGetter,
} from "vue";
import { matchesSearch } from "../utils/search";

type SearchFields = Parameters<typeof matchesSearch>[1];

export interface ListView<T, K extends string = string> {
  query: string;
  filters: Record<K, string>;
  page: number;
  readonly pageSize: number;
  /** صفوف الصفحة الحالية */
  readonly rows: T[];
  /** كل ما طابق البحث والفلاتر */
  readonly filtered: T[];
  readonly total: number;
  readonly totalPages: number;
  readonly isFiltered: boolean;
  clear: () => void;
}

const PAGE_SIZE = 20;
const URL_DELAY_MS = 300;

export const useListView = <T, K extends string = never>(
  source: MaybeRefOrGetter<readonly T[]>,
  options: {
    search: (row: T) => SearchFields;
    filters?: Record<K, (row: T, value: string) => boolean>;
    pageSize?: number;
  },
): ListView<T, K> => {
  const route = useRoute();
  const router = useRouter();
  const path = route.path;
  const keys = Object.keys(options.filters ?? {}) as K[];
  const fromUrl = (key: string) => {
    const value = route.query[key];
    return typeof value === "string" ? value : "";
  };

  const query = ref(fromUrl("q"));
  const filters = reactive(
    Object.fromEntries(keys.map((key) => [key, fromUrl(key)])),
  ) as Record<K, string>;
  const page = ref(1);
  const pageSize = options.pageSize ?? PAGE_SIZE;

  const filtered = computed(() =>
    toValue(source).filter(
      (row) =>
        keys.every(
          (key) =>
            !filters[key] || options.filters![key](row, String(filters[key])),
        ) && matchesSearch(query.value, options.search(row)),
    ),
  );
  const totalPages = computed(() =>
    Math.max(1, Math.ceil(filtered.value.length / pageSize)),
  );
  // حذف آخر صف في الصفحة الأخيرة: نرجع لما قبلها
  const current = computed({
    get: () => Math.min(page.value, totalPages.value),
    set: (value: number) => {
      page.value = value;
    },
  });
  const rows = computed(() =>
    filtered.value.slice(
      (current.value - 1) * pageSize,
      current.value * pageSize,
    ),
  );
  const isFiltered = computed(
    () => !!query.value.trim() || keys.some((key) => !!filters[key]),
  );
  const clear = () => {
    query.value = "";
    for (const key of keys) (filters as Record<string, string>)[key] = "";
  };

  let timer: ReturnType<typeof setTimeout> | null = null;
  watch([query, filters], () => {
    page.value = 1;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      // غادر الصفحة قبل المهلة: لا يُكتب على رابط غيرها
      if (router.currentRoute.value.path !== path) return;
      const next = { ...router.currentRoute.value.query };
      const put = (key: string, value: string) => {
        if (value) next[key] = value;
        else delete next[key];
      };
      put("q", query.value.trim());
      for (const key of keys) put(key, String(filters[key]));
      void router.replace({ query: next });
    }, URL_DELAY_MS);
  });
  onScopeDispose(() => {
    if (timer) clearTimeout(timer);
  });

  return reactive({
    query,
    filters,
    page: current,
    pageSize,
    rows,
    filtered,
    total: computed(() => filtered.value.length),
    totalPages,
    isFiltered,
    clear,
  }) as unknown as ListView<T, K>;
};
