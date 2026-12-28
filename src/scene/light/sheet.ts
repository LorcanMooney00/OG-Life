import { curl, type Volume } from '../book'
import { clamp, smooth } from '../easing'
import type { Matrix, Point } from '../geometry'
import type { Program } from '../program'
import type { Stage } from '../stage'

// The cover and the leaves are bound at the gutter and curl evenly from there,
// so the shadow each one throws on a page can be worked out exactly. Looking it
// up in the shadow map takes many reads, and never enough of them for the wide
// soft edge of a page held high.

/** How wide the lamp is for its distance: softness gained per step away. */
const LAMP = 0.1875
/** Half the width of the softest edge there could be, and of the crispest. */
const WIDEST = 260
const SHARPEST = 1.4
/** How much of the lamp each stops from far off. Paper lets the rest through. */
const COVER = 0.94
const LEAF = 0.42
/** And where it all but touches the page. */
const CLOSE = 0.97
/** How far off is halfway from one to the other, in widths of the page. */
const HALFWAY = 0.12
/**
 * The last leaf lets go of its shadow between these two parts of its turn, so
 * nothing changes when the picture gives way to the real page.
 */
const LETS_GO = [0.46, 0.82]
/** This far into its turn, a leaf throws all of its shadow on the desk. */
const TAKES = 0.03

/** The cover and four leaves, and how many rows of numbers each one takes. */
const MOST = 5
const ROWS = 5

/** A cover or a leaf, part way through its turn. */
export type Sheet = {
  /** Its place in the book, from the cover, which is 0. */
  order: number
  /** How far over it is, from 0 to 1. It lies flat at both ends. */
  turn: number
  /** The page's width, then the sheet's own and half its height. */
  page: number
  wide: number
  half: number
  /** How it curls, at its foot and at its top. */
  curls: { root: number; bend: number }[]
  /** How much of the lamp it stops, from far off and close to. */
  stops: [far: number, close: number]
}

export function coverSheet({ width, height, lip, open }: Volume): Sheet {
  const flat = { root: Math.PI * open, bend: 0 }
  return {
    order: 0,
    turn: open,
    page: width,
    wide: width + lip,
    half: height / 2 + lip,
    curls: [flat, flat],
    stops: [COVER, 1],
  }
}

export function leafSheet(
  { width, height }: Volume,
  order: number,
  turn: number,
  last: boolean,
): Sheet {
  const [from, to] = LETS_GO
  const gone = last ? smooth(clamp((turn - from) / (to - from))) : 0
  return {
    order,
    turn,
    page: width,
    wide: width,
    half: height / 2,
    curls: [curl(turn, 0), curl(turn, 1)],
    stops: [LEAF * (1 - gone), CLOSE * (1 - gone)],
  }
}

const dot = (a: ArrayLike<number>, b: ArrayLike<number>) =>
  a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

/**
 * Every sheet of the open book, as `past` reads them. Looking along the gutter,
 * each spot has a place across the lamp's rays and one along them. All lengths
 * are in widths of the page.
 */
export class Sheets {
  private count = 0
  private axes = new Float32Array(12)
  private rays = new Float32Array(4)
  private reach = new Float32Array(4)
  private sides = new Int32Array(4)
  private rows = new Float32Array(MOST * ROWS * 4)

  lay(items: { sheet?: Sheet; model: Matrix }[], lamp: Point) {
    type Turning = { sheet: Sheet; model: Matrix }
    // Those that have yet to turn are part of the book, as the map has it. They
    // take over their own share of its shadow on the desk as they set out.
    const sheets = items.filter(
      (item): item is Turning => !!item.sheet && item.sheet.turn > 0,
    )
    this.count = sheets.length
    if (!this.count) return
    const { page } = sheets[0].sheet
    const { model } = sheets[0]
    const [x, y, z, middle] = [0, 4, 8, 12].map((i) => model.slice(i, i + 3))
    const flat = Math.hypot(dot(x, lamp), dot(z, lamp))
    const [rx, rz] = [dot(x, lamp) / flat, dot(z, lamp) / flat]
    // The gutter is half a page to the left of the middle.
    const axis = (row: number, sx: number, sy: number, sz: number) => {
      const way = [0, 1, 2].map(
        (i) => (sx * x[i] + sy * y[i] + sz * z[i]) / page,
      )
      this.axes.set([...way, sx / 2 - dot(way, middle)], row * 4)
    }
    axis(0, -rz, 0, rx)
    axis(1, rx, 0, rz)
    axis(2, 0, 1, 0)
    const gain = LAMP / flat
    const slope = dot(y, lamp) / flat
    this.rays.set([gain, (gain * page) / WIDEST, SHARPEST / page, slope])
    const to = Math.atan2(rz, rx)
    this.reach.fill(0)
    this.sides.set([MOST, 0, MOST, 0])
    for (const { sheet } of sheets) this.write(sheet, to)
  }

  private write(
    { order, turn, page, wide, half, curls, stops }: Sheet,
    to: number,
  ) {
    const first = order * ROWS * 4
    let [left, right, top] = [0, 0, 0]
    curls.forEach(({ root, bend }, end) => {
      const way = root - to
      const length = wide / page
      // Where it has got to across and along the rays, this far out.
      const spot = (u: number) => {
        const h = (bend * u) / 2
        const chord = length * u * (h ? Math.sin(h) / h : 1)
        return [chord * Math.sin(way + h), chord * Math.cos(way + h)]
      }
      // It reaches furthest at its free edge, or where it runs along the rays.
      const spots = [spot(0), spot(1)]
      const level = -way / bend
      if (level > 0 && level < 1) spots.push(spot(level))
      spots.sort((a, b) => a[0] - b[0])
      this.rows.set([...spots[0], ...spots.at(-1)!], first + end * 4)
      this.rows.set(
        [Math.cos(way), Math.sin(way), bend / length, 0],
        first + (2 + end) * 4,
      )
      left = Math.min(left, spots[0][0])
      right = Math.max(right, spots.at(-1)![0])
      // It stands highest at an end, or where it runs across the rays.
      for (const u of [
        1,
        (Math.PI / 2 - way) / bend,
        (-Math.PI / 2 - way) / bend,
      ])
        if (u > 0 && u <= 1) top = Math.max(top, spot(u)[1] + 0.02)
    })
    // One that lets all the light through throws no shadow anywhere.
    if (!stops[1]) left = right = 0
    this.rows.set([half / page, ...stops, clamp(turn / TAKES)], first + 16)
    const { reach, sides } = this
    const over = (side: number) => {
      sides[side] = Math.min(sides[side], order)
      sides[side + 1] = order + 1
    }
    if (turn < 1 && right > 0) over(0)
    if (turn < 1 && left < 0) over(2)
    // The cover throws its shadow on the desk by way of the map.
    if (!order) return
    reach[0] = Math.min(reach[0], left)
    reach[1] = Math.max(reach[1], right)
    reach[2] = Math.max(reach[2], top)
    reach[3] = half / page
  }

  bind(main: Program, { gl }: Stage) {
    gl.uniform1i(main.at('sheetCount'), this.count)
    if (!this.count) return
    gl.uniform4fv(main.at('sheetAxes'), this.axes)
    gl.uniform4fv(main.at('sheetRays'), this.rays)
    gl.uniform4fv(main.at('sheetReach'), this.reach)
    gl.uniform4iv(main.at('sheetSides'), this.sides)
    gl.uniform4fv(main.at('sheets'), this.rows)
  }
}

export const sheet = `
uniform int sheetCount, order;
uniform vec4 sheetAxes[3], sheets[${MOST * ROWS}];
uniform vec4 sheetRays; // Softness: gained, lost again, least. Then how they lean along the gutter.
uniform vec4 sheetReach; // As far as any leaf gets: left, right, towards the lamp and up the gutter.
uniform ivec4 sheetSides; // The first sheet in the air on the right and past the last, then on the left.

// Half the width of a soft edge, this far from what throws it.
float softness(float far){
  far = max(far, 0.);
  return sheetRays.z + sheetRays.x * far / (1. + sheetRays.y * far);
}

// Never less than that, and quicker.
float softest(float far){ return sheetRays.z + sheetRays.x * max(far, 0.); }

// Whether a spot is out of reach of every leaf. Nearly all of the desk is.
bool beyond(vec3 q){
  float far = max(sheetReach.z - q.y, 0.), soft = softest(far), lean = .5 * far * sheetRays.w;
  return q.x < sheetReach.x - soft || q.x > sheetReach.y + soft || abs(q.z + lean) - abs(lean) > sheetReach.w + soft / .75;
}

// How much of the light here came through a leaf rather than past it, from 0 to 1.
float seeped = 0.;

// How far one sheet is in the way of the lamp, and how much it then stops. \`q\`
// is across the rays, along them and along the gutter.
vec2 stopped(int row, vec3 q){
  float side = q.x > 0. ? 1. : -1.;
  vec4 size = sheets[row + 4], foot = sheets[row], top = sheets[row + 1];
  if (side > 0.) { foot = foot.zwxy; top = top.zwxy; }
  // It is a little ahead at its foot, so see how far up a ray would pass it.
  float up = q.z / (2. * size.x) + .5;
  up += max(mix(foot.y, top.y, clamp(up, 0., 1.)) - q.y, 0.) * sheetRays.w / (2. * size.x);
  up = clamp(up, 0., 1.);
  vec2 edge = mix(foot.xy, top.xy, up) * vec2(side, 1);
  float place = side * q.x, soft = softness(edge.y - q.y), inside = (edge.x - place) / soft;
  // Once it lies on the other side of the gutter it has no shadow left on this.
  if (edge.x <= 0. || inside <= -1.) return vec2(0);

  // Where the ray itself meets the curl, which is part of a circle. Near the
  // edge only some rays do, so this goes by the middle one of those.
  vec3 arc = mix(sheets[row + 2], sheets[row + 3], up).xyz;
  float across = side * clamp(min(place, .5 * (place + edge.x - soft)), 0., edge.x);
  float c = arc.x - arc.z * across, s = side * sqrt(max(1. - c * c, 0.));
  float along = arc.y * side < 0. ? (s - arc.y) / arc.z : across * (arc.x + c) / (arc.y + s + side * 1e-4);
  float far = max(along - q.y, 0.);
  float ends = (size.x - abs(q.z + far * sheetRays.w)) * .75 / softness(far);
  float stops = mix(size.y, size.z, ${HALFWAY.toFixed(3)} / (${HALFWAY.toFixed(3)} + far));
  return vec2(smoothstep(-1., 1., inside) * smoothstep(-1., 1., ends) * min(edge.x / (4. * sheetRays.z), 1.), stops);
}

// How much of the lamp gets past every sheet over this spot.
float leaves(vec3 p){
  bool page = kind == PAPER || kind == WINDOW;
  ivec2 some = ivec2(page ? 0 : 1, sheetCount);
  if (some.x >= some.y) return 1.;
  vec4 spot = vec4(p, 1);
  vec3 q = vec3(dot(sheetAxes[0], spot), dot(sheetAxes[1], spot), dot(sheetAxes[2], spot));
  // On a page only those in the air count. The others lie under it, or hide it.
  if (page) some = q.x > 0. ? sheetSides.xy : sheetSides.zw;
  else if (beyond(q)) return 1.;
  // The light on a leaf comes past those before it, or on its back past those after.
  if (kind == PAPER) {
    if (dot(facing, lamp) > 0.) some.y = min(some.y, order);
    else some.x = max(some.x, order + 1);
  }
  // Two leaves over each other let through less than one.
  float light = 1.;
  // The ends are fixed so the compiler can see that it ends at all. If not,
  // every pixel is several times slower, even with no sheets in the book.
  for (int i = 0; i < ${MOST}; i++) {
    if (some.x + i >= some.y) break;
    int row = (some.x + i) * ${ROWS};
    vec2 s = stopped(row, q);
    if (!page) s.x *= sheets[row + 4].w;
    light *= 1. - s.x * s.y;
    seeped += 4. * s.x * s.y * (1. - s.y);
  }
  seeped *= light;
  // Down on the desk a shadow also starts softly, at the gutter.
  return kind == WOOD ? mix(1., light, min(abs(q.x) / softness(-q.y), 1.)) : light;
}
`
