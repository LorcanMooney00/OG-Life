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

/** The same as a texture, which stays as sharp as `sharpest` where it is seen at a slant. */
export function textureOf(
  gl: WebGL2RenderingContext,
  source: HTMLCanvasElement | HTMLImageElement,
  sharpest: number,
) {
  const texture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_MIN_FILTER,
    gl.LINEAR_MIPMAP_LINEAR,
  )
  const sharp = gl.getExtension('EXT_texture_filter_anisotropic')
  if (sharp)
    gl.texParameteri(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, sharpest)
  return texture
}
