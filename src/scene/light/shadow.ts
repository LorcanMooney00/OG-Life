import type { Point } from '../geometry'
import type { Frame, Program, Stage } from '../renderer'

const vertex = `#version 300 es
layout(location=0) in vec3 position;
uniform mat4 model, light;
void main(){ gl_Position = light * model * vec4(position, 1.); }`

const fragment = `#version 300 es
void main(){}`

/** The scene seen from the lamp: whatever it cannot see is in shadow. */
export class Shadows {
  readonly map: WebGLTexture
  private stage: Stage
  private program: Program
  private size: number
  private target: WebGLFramebuffer
  private compare: WebGLSampler

  constructor(stage: Stage) {
    this.stage = stage
    const { gl } = stage
    this.program = stage.program(vertex, fragment)
    this.size = stage.phone ? 1024 : 2048
    this.map = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, this.map)
    gl.texStorage2D(
      gl.TEXTURE_2D,
      1,
      gl.DEPTH_COMPONENT24,
      this.size,
      this.size,
    )
    for (const [name, value] of [
      [gl.TEXTURE_MIN_FILTER, gl.NEAREST],
      [gl.TEXTURE_MAG_FILTER, gl.NEAREST],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ])
      gl.texParameteri(gl.TEXTURE_2D, name, value)
    this.target = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.target)
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.DEPTH_ATTACHMENT,
      gl.TEXTURE_2D,
      this.map,
      0,
    )
    gl.drawBuffers([gl.NONE])
    gl.readBuffer(gl.NONE)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    // The same map is read twice: raw depths, and filtered comparisons.
    this.compare = gl.createSampler()
    for (const [name, value] of [
      [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE],
      [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL],
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ])
      gl.samplerParameteri(this.compare, name, value)
  }

  /** Runs before the picture is drawn. */
  draw({ items, view, eye, width, height, lamp }: Frame) {
    const { gl } = this.stage
    const reach = 1.24 * Math.hypot(width, height) * (1 + view.depth / eye)
    const flat = Math.hypot(lamp[0], lamp[2])
    const right: Point = [lamp[2] / flat, 0, -lamp[0] / flat]
    const up: Point = [
      lamp[1] * right[2],
      lamp[2] * right[0] - lamp[0] * right[2],
      -lamp[1] * right[0],
    ]
    const s = 2 / reach
    const d = -s / 1.6
    const middle = view.depth / 2
    const matrix = new Float32Array([
      ...[right[0] * s, up[0] * s, lamp[0] * d, 0],
      ...[right[1] * s, up[1] * s, lamp[1] * d, 0],
      ...[right[2] * s, up[2] * s, lamp[2] * d, 0],
      ...[right[2] * s * middle, up[2] * s * middle, lamp[2] * d * middle, 1],
    ])
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.target)
    gl.viewport(0, 0, this.size, this.size)
    gl.clear(gl.DEPTH_BUFFER_BIT)
    gl.useProgram(this.program.program)
    gl.uniformMatrix4fv(this.program.at('light'), false, matrix)
    this.stage.shapes(
      items.filter((item) => item.casts !== false),
      this.program,
    )
    this.reach = reach
    this.matrix = matrix
  }
  private reach = 1
  private matrix = new Float32Array(16)

  /** Hands the main picture what `shade` reads. */
  bind(main: Program) {
    const { gl } = this.stage
    gl.uniformMatrix4fv(main.at('light'), false, this.matrix)
    gl.uniform1f(main.at('reach'), this.reach)
    this.stage.texture(main, 3, 'depths', this.map)
    this.stage.texture(main, 4, 'shadows', this.map)
    gl.bindSampler(4, this.compare)
  }

  release() {
    this.stage.gl.bindSampler(4, null)
  }
}

export const shadow = `
uniform sampler2D depths;
uniform sampler2DShadow shadows;

// Wide shadows far from what casts them, crisp ones where things touch.
float shade(vec3 n){
  vec3 p = (light * vec4(at + n * 2.5, 1.)).xyz * .5 + .5;
  if (any(lessThan(p, vec3(0))) || any(greaterThan(p, vec3(1)))) return 1.;
  float turn = 6.2831853 * noise(gl_FragCoord.xy), gap = 0., found = 0.;
  for (int i = 0; i < 6; i++) {
    float a = turn + float(i) * 2.3999632;
    float d = texture(depths, p.xy + vec2(cos(a), sin(a)) * sqrt((float(i) + .5) / 6.) * 46. / reach).r;
    if (d < p.z - .0006) { gap += p.z - d; found++; }
  }
  if (found == 0.) return 1.;
  float radius = clamp(gap / found * reach * .3, 1.4, 34.) / reach, lit = 0.;
  for (int i = 0; i < 16; i++) {
    float a = turn + float(i) * 2.3999632;
    lit += texture(shadows, vec3(p.xy + vec2(cos(a), sin(a)) * sqrt((float(i) + .5) / 16.) * radius, p.z - .0006));
  }
  return lit / 16.;
}
`
