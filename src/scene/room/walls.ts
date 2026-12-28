import { Mesh, type Point } from '../geometry'
import type { Frame } from '../stage'
import type { Program } from '../program'
import type { Renderer } from '../renderer'
import { endsOf } from './ends'
import { wallsSeen, type Side } from './fold'
import { Further } from './further'
import { lines, net } from './net'
import { WALL } from './colours'
import { damask } from './damask'
import { paintFor, paintWith } from './paint'
import type { Painter, Plan } from './plan'
import { bindWallLight, gathered, hugged } from './wallLight'

/** How much of the wall a metre is. */
const METRE = 700

/** Nothing in the room moves but the reader. So how much of each light there is gets
 * worked out where the lines of its net meet, and spreads evenly in between. Only the
 * shade of the board is too fine for that. */
const spread = `${gathered}
out vec4 lamp_;  // The way to the lamp, and how much of its light there is.
out vec4 soft_;  // Of the light from above, of that from the floor, and of the fairy lights.
void spread(){
  vec3 way = toLamp(at);
  float seen = shaded(at, way);
  vec2 there = gathers(at);
  lamp_ = vec4(way, lampThere(at) * seen * there.x);
  // Where the bookcase hides the lamp, it hides some of the room around that too.
  soft_ = vec4(softThere(at) * roomy(at) * there.y * (1. - least.z * (1. - seen)), glowThere(at));
}`

const main = `${damask}${hugged}
uniform vec3 colour;
uniform float metre;
uniform vec2 hung;  // The lower left corner of the board.
uniform sampler2D plaster;
in vec4 lamp_, soft_;

void main(){
  // It goes by that corner, which stays where it is when the board grows. So it is the same
  // around the board on every screen, and in the pictures that StillRoom has of it.
  vec2 st = (at.xy - hung) * vec2(1, -1) * metre;
  vec4 paper = damasked(st, dotOn(at) * metre);
  // The traces of the trowel under the paper, which are only seen up close, tilt it a little,
  // and the edges of its pattern do.
  vec2 slope = ((texture(plaster, st / .75).rg * 255. - 128.) / 127. * .12 + paper.xy) * vec2(-1, 1);
  // From further away there are soft clouds in it, which one hardly sees: the same
  // picture, turned and larger.
  float cloud = texture(plaster, vec2(dot(st, vec2(.94, -.34)), dot(st, vec2(.34, .94))) / 2.6).b - .502;
  vec3 n = normalize(vec3(slope, 1));
  vec2 seen = vec2(1);
  if (byBoard(at)) seen = vec2(pastBoard(at, toLamp(at)), boardLeaves(at));
  float off = abs(at.x - meets.x);
  vec3 room = tint * softOn(n, soft_.xy * vec2(seen.y, 1)) * (1. - least.z * (1. - seen.x));
  // Close to the corner some of it comes from the other wall, and has the colour of that.
  room *= mix(vec3(1), vec3(1.04, .97, .97), takes(vec3(off), 8. * corner.z).x);
  vec3 lamp = lampOn(n, lamp_.xyz, lamp_.w * seen.x), candle = candles * max(dot(n.xz, soft_.zw), 0.);
  // The sun has to stand out on dark paint.
  vec3 light = (lamp * (1. + railBack(at)) + room + glowOn(n, soft_.zw) + candle + 2. * panes(at, n)) * hugging(at) + stray;
  // It is dull, but not quite: even in the shade it shows a little of the room. More of that
  // would make a dark colour look dusty.
  float silk = silken(paper, n, lamp_.xyz, lamp_.w * seen.x);
  vec3 c = colour * (1. + .12 * cloud + silk) * light + vec3(.006, .005, .0048) * room;
  // The two walls meet in a fine dark line.
  result = shown(c * (1. - .3 * crease(off, 1.2, fwidth(at.x))));
}`

/** It goes on a little way behind the bookcase, or one could see past the edges of that.
 * There it is dark, which must not spread to what is right beside it. */
const BEHIND = 4
const EDGE = 0.1

type Lines = Parameters<typeof lines>

/** Where the lines of its net go up: under the bookcase, beside it, and over it. */
function risesOf(plan: Plan): [Lines, Lines, Lines] {
  const { k, size, rail, ceiling, bookcase } = plan
  const { top, foot } = bookcase
  const own = k * size
  return [
    [[rail, 10], [foot - EDGE]],
    [
      [foot - EDGE, 15],
      [top - 700 * own, 14],
      [top - 340 * own, 24],
      [top + EDGE],
    ],
    [
      [top + EDGE, 14],
      [ceiling - Math.min(NOOK * k, (ceiling - top) / 2), 12],
      [ceiling],
    ],
  ]
}

/** So close to the corner of the room the light changes fast, and as far down from the
 * ceiling. */
const NOOK = 260

/** Lines from the bookcase to the corner. The shade of a large one goes on up to there. */
function toCorner({ k, size, corner, bookcase: { right } }: Plan): Lines {
  const gap = corner - right
  const own = k * size
  return [
    [right + EDGE, 26],
    [right + Math.min(264 * own, 0.4 * gap), 10],
    [corner - Math.min(NOOK * k, 0.4 * gap), 14],
    [corner],
  ]
}

/** Its net, with a hole for the bookcase, or that would shine through between its boards.
 * The lines are close together where the light changes fast, which is as far from the
 * bookcase as that is large. */
export function wallNet(plan: Plan) {
  const { k, size, wall, bookcase } = plan
  const { left, right, top, foot } = bookcase
  const [from] = endsOf(plan)
  const own = k * size
  // The shadow falls to the right and down, and has its soft edges there. On a wide screen
  // the lamp is over the left end of the bookcase, and some of it falls to the left.
  const before: Lines = [
    [from, 15],
    [left - 600 * own, 8],
    [left - 160 * own, 16],
  ]
  const across: Lines = [
    [left, 26],
    [left + 264 * own, 16],
  ]
  const after = toCorner(plan)
  const [under, beside, over] = risesOf(plan)
  const [l, r] = [left + BEHIND, right - BEHIND]
  const sheets: [Lines, Lines][] = [
    [[...before, [left - EDGE], [l]], beside],
    [[[r], ...after], beside],
    [[...before, ...across, ...after], under],
    [[[from, 40], ...after], over],
    // Behind its lower and its upper edge.
    [
      [[l, 16], [r]],
      [[foot - EDGE], [foot + BEHIND]],
    ],
    [
      [[l, 16], [r]],
      [[top - BEHIND], [top + EDGE]],
    ],
  ]
  const mesh = new Mesh()
  for (const [across, up] of sheets)
    net(mesh, lines(...across), lines(...up), wall)
  return mesh
}

/** The same for the wall with the board, which has no hole, as nothing shines through that. */
export function boardNet(plan: Plan) {
  const { k, corner, wall } = plan
  const [, to] = endsOf(plan)
  const across = lines([corner, 16], [corner + NOOK * k, 40], [to])
  const mesh = new Mesh()
  for (const up of risesOf(plan)) net(mesh, across, lines(...up), wall)
  return mesh
}

/** More of it past an end of the room. Its lines go on from those there, or one could see
 * through between the two. */
export function wallBetween(plan: Plan, from: number, to: number) {
  const mesh = new Mesh()
  for (const up of risesOf(plan))
    net(mesh, lines([from, 24], [to]), lines(...up), plan.wall)
  return mesh
}

/** The papered wall over the rail. */
export class Walls implements Painter {
  programs: Program[]
  private renderer: Renderer
  private further: Record<Side, Further>
  private plan?: Plan

  constructor(renderer: Renderer) {
    this.renderer = renderer
    this.further = {
      books: new Further(renderer, 'plaster', 'books', wallBetween),
      board: new Further(renderer, 'plaster', 'board', wallBetween),
    }
    this.programs = [paintFor(renderer, main, spread)]
  }

  arrange(plan: Plan) {
    this.plan = plan
    this.renderer.solid('plaster books', wallNet(plan))
    this.renderer.solid('plaster board', boardNet(plan))
  }

  draw(frame: Frame, shift: Point) {
    const { plan, renderer, programs } = this
    if (!plan) return
    const [program] = programs
    for (const side of wallsSeen(plan, frame, shift)) {
      const picture = { frame, shift, plan, side }
      const { draw, made } = paintWith(renderer, program, picture, (gl, at) => {
        gl.uniform3fv(at('colour'), WALL(plan.isDark))
        gl.uniform1f(at('metre'), 1 / (METRE * plan.k))
        gl.uniform2f(at('hung'), plan.board.left, plan.board.foot)
        bindWallLight(gl, at, plan, side)
      })
      made('plaster', 'damask')
      draw('plaster ' + side, ...this.further[side].inSight(plan, frame, shift))
    }
  }
}
