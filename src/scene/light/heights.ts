import type { Stage } from '../stage'
import { tuning } from './shadow'

/** Something tall matters less the further to the side it stands. */
const TAPER = 0.1
/** Squares across the small map of how high things stand. */
export const CELLS = 128

/**
 * One of the jobs in `whole`: how high things stand, in two steps. First, with
 * `side` set, the highest and lowest thing in each square of the lamp's view,
 * reading every other spot, which is close enough for anything wider than a
 * hair. Then the same for the squares around it, as far as the softest shadow
 * reaches.
 */
export const survey = `
uniform ivec2 along;
uniform int side, count;
uniform float fall;

vec4 survey(){
  ivec2 here = ivec2(gl_FragCoord.xy), last = textureSize(source, 0) - 1;
  vec2 best = vec2(0, 1);
  int steps = side > 0 ? 32 : count * 2 + 1;
  for (int i = 0; i < steps; i++) {
    ivec2 spot = side > 0 ? here * side + ivec2(i & 7, (i >> 3) * 2 + (i & 1)) * side / 8 : here + along * (i - count);
    vec2 h = texelFetch(source, clamp(spot, ivec2(0), last), 0).rg;
    float far = side > 0 ? 0. : max(abs(float(i - count)) - 1., 0.);
    // Rounded outwards, so nothing is missed.
    if (side > 0) h = 1. - h.r + vec2(.49, -.49) / 1023.;
    best = vec2(max(best.x, h.x - far * far * fall), min(best.y, h.y));
  }
  return vec4(best, 0, 1);
}
`

/** A small map of how high things stand, made from the large one of the shadows. */
export class Heights {
  private stage: Stage
  private small: { map: WebGLTexture; target: WebGLFramebuffer }[]

  constructor(stage: Stage) {
    this.stage = stage
    const { gl } = stage
    this.small = [0, 1].map(() => {
      const map = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, map)
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGB10_A2, CELLS, CELLS)
      for (const [name, value] of [
        [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
        [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      ])
        gl.texParameteri(gl.TEXTURE_2D, name, value)
      const target = gl.createFramebuffer()
      gl.bindFramebuffer(gl.FRAMEBUFFER, target)
      gl.framebufferTexture2D(
        gl.FRAMEBUFFER,
        gl.COLOR_ATTACHMENT0,
        gl.TEXTURE_2D,
        map,
        0,
      )
      return { map, target }
    })
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  }

  get map() {
    return this.small[0].map
  }

  /** With nothing standing anywhere. */
  clear() {
    const { gl } = this.stage
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.small[0].target)
    gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0])
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  }

  /**
   * Notes how high things stand around each spot. Pixels with nothing near them
   * can then skip the rest, and neighbours agree on how soft a shadow is.
   */
  look(
    depths: { map: WebGLTexture; size: number; reach: number },
    axes: [cell: number, stretch: number][],
  ) {
    const { gl } = this.stage
    const { small } = this
    gl.viewport(0, 0, CELLS, CELLS)
    gl.bindVertexArray(null)
    gl.bindFramebuffer(gl.FRAMEBUFFER, small[0].target)
    const whole = this.stage.whole('survey')
    this.stage.texture(whole, 3, 'source', depths.map)
    gl.uniform1i(whole.at('side'), depths.size / CELLS)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.uniform1i(whole.at('side'), 0)
    axes.forEach(([cell, stretch], i) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, small[1 - i].target)
      this.stage.texture(whole, 3, 'source', small[i].map)
      gl.uniform2i(whole.at('along'), 1 - i, i)
      gl.uniform1i(
        whole.at('count'),
        Math.ceil((tuning.WIDEST * stretch) / cell) + 1,
      )
      gl.uniform1f(
        whole.at('fall'),
        (TAPER * (cell / stretch) ** 2) / depths.reach,
      )
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    })
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  }
}
