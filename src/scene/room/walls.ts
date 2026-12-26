import { Mesh, type Point } from '../geometry'
import type { Frame, Program, Renderer } from '../renderer'
import { endsOf } from './ends'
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
uniform sampler2D plaster;
in vec4 lamp_, soft_;

void main(){
  vec2 st = at.xy * vec2(1, -1) * metre;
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
  result = shown(colour * (1. + .05 * cloud) * light + vec3(.017, .0145, .012) * room);
}`

/** It goes on a little way behind the bookcase, or one could see past the edges of that.
 * There it is dark, which must not spread to what is right beside it. */
const BEHIND = 4
const EDGE = 0.1

/** Its net, with a hole for the bookcase, or that would shine through between its boards.
 * The lines are close together where the light changes fast. */
export function wallNet(plan: Plan) {
  const { k, wall, rail, bookcase } = plan
  const { left, right, top, foot } = bookcase
  const [from, to] = endsOf(plan)
  const wide = 170 * k
  type Lines = Parameters<typeof lines>
  const before: Lines = [
    [from, wide],
    [left - 600 * k, 60 * k],
  ]
  // The shadow falls to the right and down, and has its soft edges there.
  const shadow: Lines = [
    [right + EDGE, 10 * k],
    [right + 264 * k, 40 * k],
    [right + 700 * k, wide],
    [to, 0],
  ]
  const corner: Lines = [
    [left, 10 * k],
    [left + 264 * k, wide],
  ]
  const beside: Lines = [
    [foot - EDGE, 100 * k],
    [top - 700 * k, 50 * k],
    [top - 340 * k, 14.7 * k],
    [top + EDGE, 0],
  ]
  const over: Lines = [
    [top + EDGE, wide],
    [top + 2000 * k, 1000 * k],
    [top + HIGH, 0],
  ]
  const [l, r] = [left + BEHIND, right - BEHIND]
  const sheets: [Lines, Lines][] = [
    [[...before, [left - EDGE, wide], [l, 0]], beside],
    [[[r, wide], ...shadow], beside],
    [
      [...before, ...corner, ...shadow],
      [
        [rail, 14.7 * k],
        [foot - EDGE, 0],
      ],
    ],
    [
      [
        [from, wide],
        [to, 0],
      ],
      over,
    ],
  ]
  for (const [low, high] of [
    [foot - EDGE, foot + BEHIND],
    [top - BEHIND, top + EDGE],
  ])
    sheets.push([
      [
        [l, wide],
        [r, 0],
      ],
      [
        [low, wide],
        [high, 0],
      ],
    ])
  const mesh = new Mesh()
  for (const [across, up] of sheets)
    net(mesh, lines(...across), lines(...up), wall)
  return mesh
}

/** The plaster over the rail. */
export class Walls implements Painter {
  programs: Program[]
  private renderer: Renderer
  private plan?: Plan

  constructor(renderer: Renderer) {
    this.renderer = renderer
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
    const { gl, at, draw, made } = paintWith(renderer, program, {
      ...{ frame, shift, plan },
    })
    made('plaster')
    gl.uniform3fv(at('colour'), PAINT(plan.isDark))
    gl.uniform1f(at('metre'), 1 / (METRE * plan.k))
    draw('plaster')
  }
}
