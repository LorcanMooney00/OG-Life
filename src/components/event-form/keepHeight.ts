/** The slip stays as high as it is, so the switch stays under the finger. */
export function keepHeight({ form }: HTMLInputElement) {
  form!.style.minHeight = form!.offsetHeight + 'px'
}
