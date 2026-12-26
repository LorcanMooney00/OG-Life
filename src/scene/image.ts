/** A picture that is here and ready to be drawn. On a bad line it is asked for twice. */
export async function image(
  src: string,
  isAgain = false,
): Promise<HTMLImageElement> {
  const el = new Image()
  el.src = src
  try {
    await el.decode()
  } catch (error) {
    if (isAgain) throw error
    return image(src, true)
  }
  return el
}

/** One dot of that colour, for a picture that doesn't come. */
export function plain(colour: string) {
  const dot = document.createElement('canvas')
  dot.width = dot.height = 1
  const pen = dot.getContext('2d')!
  pen.fillStyle = colour
  pen.fillRect(0, 0, 1, 1)
  return dot
}
