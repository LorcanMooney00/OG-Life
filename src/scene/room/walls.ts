import { Mesh, type Point } from '../geometry'
import type { Frame, Program, Renderer } from '../renderer'
import { endsOf } from './ends'
import { Further } from './further'
import { lines, net } from './net'
import { paintFor, paintWith, tone } from './paint'
import type { Painter, Plan } from './plan'

/** How far it goes on over the bookcase, out of everyone's sight. */
const HIGH = 9000
const PAINT = tone('#d6c7ac', '#443f3c')
/** How much of the wall a metre is. */
const METRE = 700

/** Nothing in the room moves but the reader. So how much of each light there is gets
 * worked out where the lines of its net meet, and spreads evenly in between. Only the
 * shade of the board is too fine for that. */
const spread = `
out vec4 lamp_;  // The way to the lamp, and how much of its light there is.
out vec4 soft_;  // Of the light from above, of that from the floor, and of the fairy lights.
void spread(){
  vec3 way = toLamp(at);
  lamp_ = vec4(way, lampThere(at) * shaded(at, way));
  soft_ = vec4(softThere(at) * roomy(at), glowThere(at));
}`

const main = `
uniform vec3 colour;
uniform float metre;
uniform vec2 hung;  // The lower left corner of the board.
uniform sampler2D plaster;
in vec4 lamp_, soft_;

void main(){
  // It goes by that corner, which stays where it is when the board grows. So it is the same
  // around the board on every screen, and in the pictures that StillRoom has of it.
  vec2 st = (at.xy - hung) * vec2(1, -1) * metre;
  // The traces of the trowel, which are only seen up close, tilt the wall a little.
  vec2 slope = (texture(plaster, st / .75).rg * 255. - 128.) / 127. * vec2(-.25, .25);
  // From further away there are soft clouds in it, which one hardly sees: the same
  // picture, turned and larger.
  float cloud = texture(plaster, vec2(dot(st, vec2(.94, -.34)), dot(st, vec2(.34, .94))) / 2.6).b - .502;
  vec3 n = normalize(vec3(slope, 1));
  vec2 seen = vec2(1);
  if (byBoard(at)) seen = vec2(pastBoard(at, toLamp(at)), boardLeaves(at));
  vec3 room = softOn(n, soft_.xy * vec2(seen.y, 1));
  vec3 light = lampOn(n, lamp_.xyz, lamp_.w * seen.x) + room + glowOn(n, soft_.zw) + sunny(at, n);
  // It is dull, but not quite: even in the shade it shows a little of the warm room.
  result = shown(colour * (1. + .12 * cloud) * light + vec3(.017, .0145, .012) * room);
}`

/** It goes on a little way behind the bookcase, or one could see past the edges of that.
 * There it is dark, which must not spread to what is right beside it. */
const BEHIND = 4
const EDGE = 0.1

type Lines = Parameters<typeof lines>

/** Where the lines of its net go up: under the bookcase, beside it, and over it. */
function risesOf({ k, size, rail, bookcase }: Plan): [Lines, Lines, Lines] {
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
    [[top + EDGE, 12], [top + 2000 * k, 7], [top + HIGH]],
  ]
}

/** Its net, with a hole for the bookcase, or that would shine through between its boards.
 * The lines are close together where the light changes fast, which is as far from the
 * bookcase as that is large. */
export function wallNet(plan: Plan) {
  const { k, size, wall, bookcase } = plan
  const { left, right, top, foot } = bookcase
  const [from, to] = endsOf(plan)
  const own = k * size
  // The shadow falls to the right and down, and has its soft edges there. On a wide screen
  // the lamp is over the left end of the bookcase, and some of it falls to the left.
  const before: Lines = [
    [from, 15],
    [left - 600 * own, 8],
    [left - 160 * own, 16],
  ]
  const corner: Lines = [
    [left, 26],
    [left + 264 * own, 16],
  ]
  const after: Lines = [
    [right + EDGE, 26],
    [right + 264 * own, 11],
    [right + 700 * own, 30],
    [to],
  ]
  const [under, beside, over] = risesOf(plan)
  const [l, r] = [left + BEHIND, right - BEHIND]
  const sheets: [Lines, Lines][] = [
    [[...before, [left - EDGE], [l]], beside],
    [[[r], ...after], beside],
    [[...before, ...corner, ...after], under],
    [[[from, 64], [to]], over],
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

/** More of it past an end of the room. Its lines go on from those there, or one could see
 * through between the two. */
export function wallBetween(plan: Plan, from: number, to: number) {
  const mesh = new Mesh()
  for (const up of risesOf(plan))
    net(mesh, lines([from, 24], [to]), lines(...up), plan.wall)
  return mesh
}

/** The plaster over the rail. */
export class Walls implements Painter {
  programs: Program[]
  private renderer: Renderer
  private further: Further
  private plan?: Plan

  constructor(renderer: Renderer) {
    this.renderer = renderer
    this.further = new Further(renderer, 'plaster', wallBetween)
    this.programs = [paintFor(renderer, main, spread)]
  }

  arrange(plan: Plan) {
    this.plan = plan
    this.renderer.solid('plaster', wallNet(plan))
  }

  draw(frame: Frame, shift: Point) {
    const { plan, renderer, programs } = this
    if (!plan) return
    const [program] = programs
    const picture = { frame, shift, plan }
    const { draw, made } = paintWith(renderer, program, picture, (gl, at) => {
      gl.uniform3fv(at('colour'), PAINT(plan.isDark))
      gl.uniform1f(at('metre'), 1 / (METRE * plan.k))
      gl.uniform2f(at('hung'), plan.board.left, plan.board.foot)
    })
    made('plaster')
    draw('plaster', ...this.further.inSight(plan, frame, shift))
  }
}
