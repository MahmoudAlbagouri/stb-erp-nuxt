// pos/search.ts — بحث الأصناف في شاشة الكاشير (على الجهاز، بلا إنترنت)
//
// يتسامح مع الكتابة العربية (utils/search)، والكلمات بأي ترتيب («كجم أرز»)،
// ويبحث في الاسم والكود وجزء من الباركود. الأقرب للمكتوب أولاً.
import { normalizeArabic } from "@/utils/search";
import type { LocalSale, PosProduct } from "./types";

export interface ProductIndexEntry {
  product: PosProduct;
  name: string;
  /** الكود والباركودات في نص واحد */
  codes: string;
}

/** يُبنى مرة مع كل تحديث للأصناف: البحث مع كل حرف لا يعيد توحيد النصوص */
export const buildProductIndex = (products: PosProduct[]): ProductIndexEntry[] =>
  products.map((product) => ({
    product,
    name: normalizeArabic(product.name),
    codes: normalizeArabic(
      [product.sku, ...product.barcodes.map((b) => b.barcode)].join(" "),
    ),
  }));

const rankOf = (entry: ProductIndexEntry, query: string, first: string) => {
  if (entry.name.startsWith(query)) return 0;
  if (entry.name.split(" ").some((word) => word.startsWith(first))) return 1;
  return entry.name.includes(first) ? 2 : 3;
};

export const searchProducts = (
  index: ProductIndexEntry[],
  search: string,
): PosProduct[] => {
  const query = normalizeArabic(search);
  if (!query) return index.map((entry) => entry.product);
  const words = query.split(" ");
  return index
    .filter((entry) =>
      words.every(
        (word) => entry.name.includes(word) || entry.codes.includes(word),
      ),
    )
    .map((entry) => ({ entry, rank: rankOf(entry, query, words[0]!) }))
    .sort((a, b) => a.rank - b.rank)
    .map(({ entry }) => entry.product);
};

/** أرقام طويلة = باركود ممسوح: يُطابَق كاملاً، لا أقرب صنف له */
export const looksLikeBarcode = (term: string) => /^\d{8,}$/.test(term);

/** أكثر ما يظهر في فواتير هذه الشاشة (بعدد الفواتير لا القطع)، الأكثر أولاً */
export const topProductIds = (sales: LocalSale[], limit: number): string[] => {
  const counts = new Map<string, number>();
  for (const sale of sales) {
    for (const id of new Set(sale.lines.map((line) => line.productId))) {
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }
  return [...counts]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([id]) => id);
};
