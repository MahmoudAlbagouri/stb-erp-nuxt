// utils/org-layout.ts — رسم الهيكل التنظيمي: من قائمة موظفين إلى مواضع بطاقات
// وخطوط. حساب خالص بلا DOM، فيُرسم على الشاشة وعلى صورة PNG بنفس الأرقام.
import type { OrgNode } from "../types/hr";

export const CARD_W = 236;
export const CARD_H = 104;
const GAP_X = 24;
const GAP_Y = 56;
/** المسافة بين بطاقات متراصة رأسياً (فريق كله أفراد) */
const STACK_GAP = 14;
/** إزاحة الفريق المتراص عن خط مديره */
const STACK_INDENT = 28;

export interface TreeNode {
  data: OrgNode;
  children: TreeNode[];
  depth: number;
  /** كل من تحته (مباشر وغير مباشر) */
  total: number;
}

export interface PlacedNode {
  node: TreeNode;
  /** أعلى اليسار */
  x: number;
  y: number;
}

export interface OrgLayout {
  placed: PlacedNode[];
  byId: Map<string, PlacedNode>;
  /** خطوط الربط: مسار SVG لكل ابن */
  links: { id: string; d: string }[];
  width: number;
  height: number;
}

export type OrgDensity = "compact" | "wide";

/**
 * غابة الهيكل: من لا مدير له (أو مديره خارج ما يراه المستخدم) جذر. الحلقات في
 * بيانات قديمة تُكسر: لا يظهر موظف مرتين.
 */
export function buildForest(nodes: OrgNode[]): TreeNode[] {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const children = new Map<string | null, OrgNode[]>();
  for (const node of nodes) {
    const parent =
      node.managerId && node.managerId !== node.id && byId.has(node.managerId)
        ? node.managerId
        : null;
    children.set(parent, [...(children.get(parent) ?? []), node]);
  }
  const seen = new Set<string>();
  const make = (data: OrgNode, depth: number): TreeNode => {
    seen.add(data.id);
    const kids = (children.get(data.id) ?? [])
      .filter((child) => !seen.has(child.id))
      .map((child) => make(child, depth + 1));
    return {
      data,
      depth,
      children: kids,
      total: kids.reduce((sum, kid) => sum + 1 + kid.total, 0),
    };
  };
  const roots = (children.get(null) ?? []).map((node) => make(node, 0));
  // حلقة بلا جذر: أول من فيها يصير جذراً فلا يختفي أحد
  for (const node of nodes) {
    if (!seen.has(node.id)) roots.push(make(node, 0));
  }
  return roots;
}

interface Box {
  width: number;
  height: number;
  /** مركز بطاقة الجذر من يسار الصندوق */
  center: number;
  place: (x: number, y: number, out: Draft) => void;
}

interface Draft {
  placed: PlacedNode[];
  links: { id: string; from: [number, number]; to: [number, number]; side?: boolean }[];
}

/** فريق كله أفراد بلا فرق ظاهرة: يُرص رأسياً بدل أن يمتد عرضاً */
const shouldStack = (kids: TreeNode[], isOpen: (n: TreeNode) => boolean) =>
  kids.length > 2 && kids.every((kid) => !isOpen(kid));

function measure(
  node: TreeNode,
  isOpen: (node: TreeNode) => boolean,
  density: OrgDensity,
): Box {
  const kids = isOpen(node) ? node.children : [];
  if (!kids.length) {
    return {
      width: CARD_W,
      height: CARD_H,
      center: CARD_W / 2,
      place: (x, y, out) => out.placed.push({ node, x, y }),
    };
  }

  if (density === "compact" && shouldStack(kids, isOpen)) {
    const height =
      CARD_H + GAP_Y / 2 + kids.length * (CARD_H + STACK_GAP) - STACK_GAP;
    return {
      width: CARD_W + STACK_INDENT,
      height,
      center: CARD_W / 2,
      place: (x, y, out) => {
        out.placed.push({ node, x, y });
        const spine = x + STACK_INDENT / 2;
        kids.forEach((kid, i) => {
          const top = y + CARD_H + GAP_Y / 2 + i * (CARD_H + STACK_GAP);
          out.placed.push({ node: kid, x: x + STACK_INDENT, y: top });
          out.links.push({
            id: kid.data.id,
            from: [spine, y + CARD_H],
            to: [x + STACK_INDENT, top + CARD_H / 2],
            side: true,
          });
        });
      },
    };
  }

  const boxes = kids.map((kid) => measure(kid, isOpen, density));
  const kidsWidth =
    boxes.reduce((sum, box) => sum + box.width, 0) + GAP_X * (boxes.length - 1);
  let cursor = 0;
  const offsets = boxes.map((box) => {
    const left = cursor;
    cursor += box.width + GAP_X;
    return left;
  });
  // المدير فوق منتصف ما بين أول فريقه وآخره
  const first = offsets[0]! + boxes[0]!.center;
  const last = offsets.at(-1)! + boxes.at(-1)!.center;
  const middle = (first + last) / 2;
  const shift = Math.max(0, CARD_W / 2 - middle);
  const center = middle + shift;
  const width = Math.max(kidsWidth + shift, center + CARD_W / 2);
  const height =
    CARD_H + GAP_Y + Math.max(...boxes.map((box) => box.height));

  return {
    width,
    height,
    center,
    place: (x, y, out) => {
      out.placed.push({ node, x: x + center - CARD_W / 2, y });
      boxes.forEach((box, i) => {
        const left = x + shift + offsets[i]!;
        const top = y + CARD_H + GAP_Y;
        box.place(left, top, out);
        out.links.push({
          id: kids[i]!.data.id,
          from: [x + center, y + CARD_H],
          to: [left + box.center, top],
        });
      });
    },
  };
}

/** مواضع كل البطاقات والخطوط، معكوسة من اليمين لليسار (العربية) */
export function layoutForest(
  roots: TreeNode[],
  isOpen: (node: TreeNode) => boolean,
  density: OrgDensity,
): OrgLayout {
  const boxes = roots.map((root) => measure(root, isOpen, density));
  const width =
    boxes.reduce((sum, box) => sum + box.width, 0) +
    GAP_X * 2 * Math.max(boxes.length - 1, 0);
  const height = boxes.length
    ? Math.max(...boxes.map((box) => box.height))
    : 0;
  const draft: Draft = { placed: [], links: [] };
  let x = 0;
  for (const box of boxes) {
    box.place(x, 0, draft);
    x += box.width + GAP_X * 2;
  }

  const mirror = (value: number) => width - value;
  const placed = draft.placed.map((p) => ({
    ...p,
    x: mirror(p.x + CARD_W),
  }));
  const links = draft.links.map((link) => {
    const [fx, fy] = [mirror(link.from[0]), link.from[1]];
    const [tx, ty] = [mirror(link.to[0]), link.to[1]];
    const d = link.side
      ? `M${fx} ${fy}V${ty}H${tx}`
      : `M${fx} ${fy}V${fy + GAP_Y / 2}H${tx}V${ty}`;
    return { id: link.id, d };
  });
  return {
    placed,
    byId: new Map(placed.map((p) => [p.node.data.id, p])),
    links,
    width,
    height,
  };
}

/** كل العقد تحت جذور (للبحث والعدّ) */
export function flatten(roots: TreeNode[]): TreeNode[] {
  return roots.flatMap((root) => [root, ...flatten(root.children)]);
}
