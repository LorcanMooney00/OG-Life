/** For a ref. What was pressed is gone, and the focus with it, so it carries on from here. */
export const catchFocus = (words: HTMLElement | null) => {
  if (document.activeElement === document.body) words?.focus()
}
