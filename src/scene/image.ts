/** A picture that is here and ready to be drawn. */
export async function image(src: string) {
  const el = new Image()
  el.src = src
  await el.decode()
  return el
}
