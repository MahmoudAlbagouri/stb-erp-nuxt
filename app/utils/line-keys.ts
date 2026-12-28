// utils/line-keys.ts — إدخال أسطر المستند بلوحة المفاتيح
//
// حاوية الأسطر (‎.doc-lines‎) تستمع مرة واحدة، والحقول تُعلَّم بعمودها:
//   <div ref="root" class="doc-lines" @focusin="selectCell"
//        @keydown="onLineKey($event, () => picker?.focus())">
//     <div class="doc-lines__row" :data-line="line.key">
//       <StbNumberInput data-column="quantity" … />
//       <StbNumberInput data-column="price" … />
//
// Enter من الكمية للسعر (إن كان له حقل) ثم done، والأسهم ↑ ↓ بين الأسطر في
// نفس العمود. ما ليس له ‎data-column‎ (قائمة، تاريخ، أرقام تسلسلية) لا يتأثر.

const cellOf = (target: EventTarget | null): HTMLInputElement | null =>
  target instanceof HTMLInputElement && target.dataset.column ? target : null;

const inputIn = (
  row: Element | null | undefined,
  column: string,
): HTMLInputElement | null =>
  row?.querySelector<HTMLInputElement>(
    `input[data-column="${column}"]:not(:disabled)`,
  ) ?? null;

/** الوصول لحقل يحدد محتواه: الكتابة تستبدله */
export const selectCell = (event: FocusEvent): void =>
  cellOf(event.target)?.select();

export const onLineKey = (event: KeyboardEvent, done?: () => void): void => {
  const cell = cellOf(event.target);
  if (!cell || event.ctrlKey || event.metaKey || event.isComposing) return;
  const row = cell.closest(".doc-lines__row");
  const column = cell.dataset.column!;

  if (event.key === "Enter") {
    // Enter لا يحفظ المستند من وسط أسطره
    event.preventDefault();
    const price = column === "quantity" ? inputIn(row, "price") : null;
    if (price) price.focus();
    else if (done) done();
    else inputIn(row?.nextElementSibling, column)?.focus();
    return;
  }
  if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
  event.preventDefault();
  let next = row;
  do {
    next =
      (event.key === "ArrowDown"
        ? next?.nextElementSibling
        : next?.previousElementSibling) ?? null;
    const target = inputIn(next, column);
    if (target) {
      target.focus();
      target.scrollIntoView({ block: "nearest" });
      return;
    }
  } while (next);
};

/** التركيز على حقل سطر بمفتاحه (بعد أن يُرسم) */
export const focusLine = (
  root: HTMLElement | null | undefined,
  key: string | number,
  column = "quantity",
): void => {
  const row = root?.querySelector(`[data-line="${key}"]`);
  inputIn(row, column)?.focus();
  row?.scrollIntoView({ block: "nearest" });
};
