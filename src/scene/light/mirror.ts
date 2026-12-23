import { apply, STRIDE, type Point } from '../geometry'
import type { Frame, Item, Program, Stage } from '../renderer'
import { head, LEATHER, WINDOW, WOOD } from '../shaders'

/** How strongly varnish reflects, seen straight on and at a low glance. */
const FACING = 0.3
const GLANCING = 0.8
/** How quickly a reflection softens with distance. 0 is a mirror. */
const SOFTENS = 0.24
/** How far above the shelf and the desk things still show, as a part of the
 * reader's distance from the page. */
const SHELF_REACH = 0.011
const DESK_REACH = 0.05

/** The reflection is drawn this many times smaller than the screen. */
const SMALLER = 6
/** Each level is half as sharp as the one before. */
const LEVELS = 4
/** The top of the shelf is a thin line on screen, so its picture is stretched
 * upwards. Drawn any smaller, it flickers as the shelf moves. */
const STRETCH = 8
/** How many points of a spine, counted up from its foot, the shelf shows. A
 * whole one is 10,560, for a strip a few pixels deep. */
const FOOT = 960

const vertex = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 uv;
uniform mat4 model, camera;
uniform vec4 varnish;
uniform vec2 band;
out vec3 at, facing;
out vec2 st;
out float high;
void main(){
  vec4 world = model * vec4(position, 1.);
  at = world.xyz;
  facing = mat3(model) * normal;
  st = uv;
  high = dot(varnish, world);
  // As far below the wood as it really is above.
  gl_Position = camera * vec4(at - 2. * high * varnish.xyz, 1.);
  gl_Position.y = (gl_Position.y - band.x * gl_Position.w) * band.y;
}`

const fragment = (phone: boolean) =>
  head(phone) +
  `
in vec3 at, facing;
in vec2 st;
in float high;
uniform int kind;
uniform vec3 colour, lamp, pool;
uniform vec4 varnish;
uniform float settle, fades;
uniform sampler2D art, back;
out vec4 result;

vec3 linear(vec3 c){ return pow(c, vec3(2.2)); }

void main(){
  // Whatever rests on the wood may fall a hair below it through rounding.
  if (high < -1.) discard;
  vec3 n = normalize(facing);
  // Mirroring turns every triangle over, so front and back swap.
  bool behind = gl_FrontFacing;
  vec3 base = colour;
  float gold = kind == BRASS ? 1. : 0.;
  if (kind == PAPER) {
    if (behind) n = -n;
    base = linear(behind ? texture(back, vec2(1. - st.x, st.y)).rgb : texture(art, st).rgb);
  } else if (kind == LEATHER) {
    vec4 print = texture(art, st);
    base *= .54 + .88 * print.r;
    gold = smoothstep(.25, .7, print.g);
  }
  vec2 off = (at.xy - pool.xy) / pool.z;
  float falloff = mix(mix(.13, 1., exp(-dot(off, off))), 1., settle);
  vec3 bulb = mix(vec3(1.2, .98, .7), vec3(1), settle) * falloff;
  vec3 sky = mix(vec3(.98, .8, .66), vec3(1), settle) * .3;
  // Hardly any light gets between a thing and the wood it rests on.
  float shut = max(-dot(n, varnish.xyz), 0.);
  float gap = max(high, 0.), ao = mix(1., gap / (gap + 24.), shut);
  // On the shelf, neighbours keep the lamp off the sides of a book.
  float open = mix(smoothstep(0., .5, n.z), 1., varnish.z);
  float direct = max(dot(n, lamp), 0.) * .72 / lamp.z * open;
  vec3 c = base * (sky * (.72 + .28 * n.z + .1 * n.y) * ao + bulb * direct);
  // Lifted pages glow with the light behind them.
  if (kind == PAPER) c += base * vec3(1., .8, .55) * bulb * max(-dot(n, lamp), 0.) * .4;
  vec3 leaf = vec3(1., .69, .32) * (kind == BRASS ? colour : vec3(1));
  c = mix(c, leaf * (vec3(.36) + bulb * direct * .6) * falloff * ao, gold);
  // A face slips out of sight as it comes down flat against the wood.
  float near = exp2(-gap * fades) * mix(1., gap / (gap + 14.), shut);
  result = vec4(sqrt(min(c, 1.)) * near, near);
}`

/** What polished wood shows of the things standing on it. */
export class Mirror {
  private stage: Stage
  private program: Program
  /** Drawn with smooth edges here, then copied to the texture. */
  private target: WebGLFramebuffer
  private colour: WebGLRenderbuffer
  private depth: WebGLRenderbuffer
  private copy: WebGLFramebuffer
  private twin: WebGLTexture | null = null
  private width = 0
  private height = 0
  private strength = 0
  private varnish = [0, 1, 0, 0]
  /** The part of the screen in the picture: its middle, and how much taller. */
  private band = [0, 1]
  private fades = 1
  private fit = [1, 1, 0, 1]
  private feet = new Map<Item['solid'], Item['solid']>()

  constructor(stage: Stage) {
    this.stage = stage
    const { gl } = stage
    this.program = stage.program(vertex, fragment(stage.phone))
    this.target = gl.createFramebuffer()
    this.colour = gl.createRenderbuffer()
    this.depth = gl.createRenderbuffer()
    this.copy = gl.createFramebuffer()
    this.resize()
  }

  /** Matches the picture to the canvas, which only changes size now and then. */
  private resize() {
    const { gl, canvas } = this.stage
    // Any smaller and there would be no room for every level.
    const smallest = 2 ** LEVELS
    const width = Math.max(smallest, Math.ceil(canvas.width / SMALLER))
    const height = Math.max(smallest, Math.ceil(canvas.height / SMALLER))
    if (width === this.width && height === this.height) return
    this.width = width
    this.height = height
    gl.deleteTexture(this.twin)
    this.twin = gl.createTexture()
    gl.activeTexture(gl.TEXTURE6)
    gl.bindTexture(gl.TEXTURE_2D, this.twin)
    gl.texStorage2D(gl.TEXTURE_2D, LEVELS, gl.RGBA8, width, height)
    for (const [name, value] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ])
      gl.texParameteri(gl.TEXTURE_2D, name, value)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.copy)
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      this.twin,
      0,
    )
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.target)
    for (const [buffer, format, place] of [
      [this.colour, gl.RGBA8, gl.COLOR_ATTACHMENT0],
      [this.depth, gl.DEPTH_COMPONENT16, gl.DEPTH_ATTACHMENT],
    ] as const) {
      gl.bindRenderbuffer(gl.RENDERBUFFER, buffer)
      gl.renderbufferStorageMultisample(
        gl.RENDERBUFFER,
        4,
        format,
        width,
        height,
      )
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, place, gl.RENDERBUFFER, buffer)
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  }

  /** The foot of a spine as a shape of its own, sharing the spine's points.
   * Spines are built from the top down, so it is the last of them. */
  private foot(spine: Item['solid']) {
    const made = this.feet.get(spine)
    if (made || spine.count <= FOOT) return made ?? spine
    const { gl } = this.stage
    const foot = { ...spine, vao: gl.createVertexArray(), count: FOOT }
    gl.bindVertexArray(foot.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, spine.buffer)
    let offset = (spine.count - FOOT) * STRIDE * 4
    for (const [i, length] of [3, 3, 2].entries()) {
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i, length, gl.FLOAT, false, STRIDE * 4, offset)
      offset += length * 4
    }
    gl.bindVertexArray(null)
    this.feet.set(spine, foot)
    return foot
  }

  /** Finds the first polished wood the reader can see the face of, and returns
   * what stands on it, which is everything after it in the list. */
  private aim({ items, eye, width, height }: Frame) {
    for (const [i, { varnish, model }] of items.entries()) {
      if (!varnish) continue
      const [spot, way] = varnish
      const p = apply(model, spot)
      const tip = apply(model, spot.map((n, i) => n + way[i]) as Point)
      const n = tip.map((n, i) => n - p[i])
      const w = -(n[0] * p[0] + n[1] * p[1] + n[2] * p[2])
      if (n[2] * eye + w <= 1) continue
      const desk = n[2] > 0.5
      const [middle, taller] = desk
        ? [0, 1]
        : [(2 * p[1] * eye) / (eye - p[2]) / height, STRETCH]
      this.varnish = [...n, w]
      this.fades = 1 / eye / (desk ? DESK_REACH : SHELF_REACH)
      this.band = [middle, taller]
      this.fit = [
        1 / width,
        taller / height,
        0.5 - (middle * taller) / 2,
        this.fades,
      ]
      const things = items
        .slice(i + 1)
        .filter(({ kind }) => kind !== WOOD && kind !== WINDOW)
      if (desk) return things
      return things.map((item) =>
        item.kind === LEATHER
          ? { ...item, solid: this.foot(item.solid) }
          : item,
      )
    }
    return []
  }

  /** Runs before the picture is drawn. */
  draw(frame: Frame) {
    const { stage, program } = this
    const { gl } = stage
    const { view, camera, lamp } = frame
    // Gone a little before the page settles, when hardly any wood is left.
    this.strength = Math.max(0, 1 - view.settle / 0.85)
    const things = this.strength ? this.aim(frame) : []
    if (!things.length) this.strength = 0
    if (!this.strength) return
    this.resize()
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.target)
    gl.viewport(0, 0, this.width, this.height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.useProgram(program.program)
    gl.uniformMatrix4fv(program.at('camera'), false, camera)
    gl.uniform4fv(program.at('varnish'), this.varnish)
    gl.uniform2fv(program.at('band'), this.band)
    gl.uniform3fv(program.at('lamp'), lamp)
    gl.uniform3fv(program.at('pool'), view.pool)
    gl.uniform1f(program.at('settle'), view.settle)
    gl.uniform1f(program.at('fades'), this.fades)
    stage.dressed(things, program)
    const [w, h] = [this.width, this.height]
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.copy)
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST)
    gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [
      gl.COLOR_ATTACHMENT0,
      gl.DEPTH_ATTACHMENT,
    ])
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.activeTexture(gl.TEXTURE6)
    gl.bindTexture(gl.TEXTURE_2D, this.twin)
    gl.generateMipmap(gl.TEXTURE_2D)
  }

  /** Hands the main picture what `mirrored` reads. Uses texture unit 6. */
  bind(main: Program) {
    const { gl } = this.stage
    gl.uniform1f(main.at('varnished'), this.strength)
    this.stage.texture(main, 6, 'twin', this.twin!)
    gl.uniform4fv(main.at('varnish'), this.varnish)
    gl.uniform4fv(main.at('twinFit'), this.fit)
  }
}

export const mirror = `
uniform sampler2D twin;   // The things upside down. Alpha is 1 at the wood and fades with height.
uniform vec4 varnish;     // The plane of the wood.
uniform vec4 twinFit;     // From the scene to that picture: across, up, up from, and how fast alpha fades.
uniform float varnished;  // 0 when there is nothing to show.

vec3 room(vec3 r);

// Light arriving from the things reflected in this spot, in place of what
// \`room\` gave it. \`ao\` is how much of the room it could see.
vec3 mirrored(Surface s, vec3 v, float ao){
  float on = varnished * smoothstep(.9, 1., dot(s.flat_, varnish.xyz));
  if (on == 0. || abs(dot(varnish, vec4(at, 1.))) > 2.) return vec3(0);
  float nearer = eye / (eye - at.z), across = max(dot(s.flat_, v), .04);
  vec2 p = at.xy * nearer * twinFit.xy + vec2(.5, twinFit.z);
  // Most of the wood is nowhere near anything, and stops here. This look is
  // wider than the ones below ever are, so there is no edge where it stops.
  float around = textureLod(twin, p, float(${LEVELS - 1})).a;
  if (around < .004) return vec3(0);

  // How far light has come from the thing to this spot. Grain bends it, and
  // the further it comes the more it spreads.
  float far = -log2(max(textureLod(twin, p, 1.).a, .02)) / (twinFit.w * across);
  vec2 dot_ = 1. / vec2(textureSize(twin, 0)), scale = twinFit.xy / dot_;
  vec3 lean = s.n - s.flat_;
  lean -= v * dot(v, lean);
  p += clamp(lean.xy * 2. * far * nearer * scale, -4., 4.) * dot_;
  float level = min(log2(1. + far * float(${SOFTENS}) * nearer * scale.x), float(${LEVELS - 1.7}));
  vec2 e = exp2(level) * .6 * dot_ * vec2(1., sqrt(scale.y / scale.x));
  vec4 seen = textureLod(twin, p + e * vec2(.4, 1.), level) + textureLod(twin, p + e * vec2(-1., .4), level)
    + textureLod(twin, p + e * vec2(-.4, -1.), level) + textureLod(twin, p + e * vec2(1., -.4), level);
  seen *= .25;
  vec3 light = seen.rgb / max(seen.a, .004);
  light *= light;
  // Holds back bright things, or white pages would make the wood look wet.
  light /= 1. + light;
  // Where the shelf is in shadow, so are the feet of the books beside it.
  light *= mix(ao, 1., varnish.z);
  // Colours are too coarse to trust once alpha is nearly gone.
  float there = smoothstep(.01, .4, seen.a) * min(around * 30., 1.);

  float glance = pow(1. - across, 5.);
  // Polished grain reflects more than open pores.
  float shine = mix(float(${FACING}), float(${GLANCING}), glance) * 2.2 * pow(1. - s.rough, 1.5);
  vec2 off = (at.xy - pool.xy) / pool.z;
  float falloff = mix(mix(.13, 1., exp(-dot(off, off))), 1., settle);
  vec3 hidden = room(reflect(-v, s.n)) * falloff * ao * (s.gloss * .7 + .16 * glance);
  // What varnish reflects, the wood under it does not get to show.
  hidden += s.base * .22 * ao * min(shine, .8);
  return (light * shine - hidden) * there * on;
}
`
