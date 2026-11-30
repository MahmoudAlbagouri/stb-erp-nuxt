// utils/org-export.ts — صورة PNG للهيكل كما هو معروض (بما طُوي وفُتح)، تُرسم على
// canvas من مواضع البطاقات نفسها: لا لقطة شاشة ولا مكتبة.
import { CARD_H, CARD_W, type OrgLayout } from "./org-layout";
import type { ChartPalette } from "./charts";

const PAD = 48;
const HEADER = 56;
/** أكبر ضلع يقبله المتصفح للـ canvas */
const MAX_SIDE = 12_000;

const FONT = '"IBM Plex Sans Arabic", "Segoe UI", Tahoma, sans-serif';

/** نص لا يتجاوز العرض: يُقص بثلاث نقاط */
const clip = (
  ctx: CanvasRenderingContext2D,
  text: string,
  width: number,
): string => {
  if (ctx.measureText(text).width <= width) return text;
  let cut = text;
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > width) {
    cut = cut.slice(0, -1);
  }
  return `${cut}…`;
};

export async function renderOrgPng(
  layout: OrgLayout,
  options: {
    colorOf: (departmentId: string | null) => string;
    palette: ChartPalette;
    title: string;
  },
): Promise<void> {
  const width = layout.width + PAD * 2;
  const height = layout.height + PAD * 2 + HEADER;
  const scale = Math.min(2, MAX_SIDE / width, MAX_SIDE / height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("المتصفح لا يدعم تجهيز الصورة");
  // الخط المستضاف قد لا يكون حُمّل بعد بكل أوزانه
  await document.fonts?.ready;

  const { palette } = options;
  ctx.scale(scale, scale);
  ctx.direction = "rtl";
  ctx.textAlign = "right";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = palette.surface;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = palette.text;
  ctx.font = `600 24px ${FONT}`;
  ctx.fillText(options.title, width - PAD, PAD + 8);
  ctx.fillStyle = palette.textMuted;
  ctx.font = `400 13px ${FONT}`;
  ctx.fillText(
    `${layout.placed.length} موظف · ${new Date().toLocaleDateString("en-GB")}`,
    width - PAD,
    PAD + 32,
  );

  ctx.translate(PAD, PAD + HEADER);
  ctx.strokeStyle = palette.axis;
  ctx.lineWidth = 1.5;
  for (const link of layout.links) ctx.stroke(new Path2D(link.d));

  for (const { node, x, y } of layout.placed) {
    const card = new Path2D();
    card.roundRect(x, y, CARD_W, CARD_H, 8);
    ctx.fillStyle = palette.surface;
    ctx.fill(card);
    ctx.strokeStyle = palette.axis;
    ctx.stroke(card);
    ctx.fillStyle = options.colorOf(node.data.departmentId);
    ctx.fillRect(x + 8, y - 1, CARD_W - 16, 3);

    const right = x + CARD_W - 16;
    const room = CARD_W - 32;
    ctx.fillStyle = palette.text;
    ctx.font = `600 15px ${FONT}`;
    ctx.fillText(clip(ctx, node.data.fullName, room), right, y + 34);
    ctx.fillStyle = palette.textSecondary;
    ctx.font = `400 13px ${FONT}`;
    ctx.fillText(
      clip(ctx, node.data.jobTitle || "بلا مسمى وظيفي", room),
      right,
      y + 56,
    );
    ctx.fillStyle = palette.textMuted;
    ctx.font = `400 12px ${FONT}`;
    ctx.fillText(
      clip(
        ctx,
        `${node.data.departmentName || "بلا قسم"}${node.total ? ` · فريقه ${node.total}` : ""}`,
        room,
      ),
      right,
      y + 78,
    );
  }

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png"),
  );
  if (!blob) throw new Error("الهيكل أكبر من أن يُجهَّز صورة — ركّز على فريق");
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${options.title}.png`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
