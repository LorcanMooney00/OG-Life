import type { Subject } from '../../lib/bricks/album'
import { place } from '../geometry'
import { EVENING } from '../light/lamp'
import type { Light } from '../stage'
import type { Picture } from '../item'
import type { Renderer } from '../renderer'
import { Build } from './build'
import * as designs from './designs'
import { BORDER, LEAN, UPRIGHT, WIDE } from './frame'

/** The longest side of what is drawn for one, and how many pixels go in each. */
const SIZE = 420
const SHARP = 2.2
/** How much of the frame is cut off all around, in studs. */
export const CUT = 1.1
/** A little is left around it while it is taken. */
const ROOM = 0.96

/**
 * Takes photos of finished pictures, for the album. They are taken on the canvas
 * that everything is drawn on, so whatever is on show must be drawn again after.
 */
export class Photos {
  private renderer: Renderer
  private tones: Picture
  private grain: Picture
  private frame: Build
  private parts: Build[]

  constructor(renderer: Renderer, tones: Picture, grain: Picture) {
    this.renderer = renderer
    this.tones = tones
    this.grain = grain
    this.frame = new Build(renderer, 'photo frame')
    this.parts = [0, 1].map((i) => new Build(renderer, 'photo ' + i))
    // Straight on, though it leans back on the shelf.
    for (const build of [this.frame, ...this.parts])
      build.tilt = (LEAN * 180) / Math.PI
  }

  take(subject: Subject) {
    const isWeek = 'week' in subject
    const size = isWeek ? WIDE : UPRIGHT
    const [w, h] = size.map((n) => n + 2 * BORDER)
    const unit = (SIZE / Math.max(w, h)) * ROOM
    const what = isWeek
      ? designs.week(subject.week)
      : [designs.own(subject.stone)]
    const shares = isWeek
      ? [subject.week.lake.earned, subject.week.lanterns.earned]
      : [subject.own.earned]
    this.frame.change(designs.board(size))
    this.parts.forEach((part, i) => {
      if (what[i]) part.change(what[i])
      part.stand(shares[i] ?? 0)
    })
    const builds = [this.frame, ...this.parts.slice(0, what.length)]
    const model = place([0, (-h * unit) / 2, 0])
    const { renderer } = this
    const [width, height] = [w, h].map((n) => (n * unit) / ROOM)
    return renderer.apart(width, height, SHARP, () => {
      renderer.draw(
        builds.flatMap((build) => build.items(model, unit, this.tones)),
        this.grain,
        this.light(w * unit),
      )
      const [across, up] = [w, h].map((n) => (n - 2 * CUT) * unit * SHARP)
      const photo = document.createElement('canvas')
      photo.width = Math.round(across)
      photo.height = Math.round(up)
      const { canvas } = renderer
      const left = (canvas.width - across) / 2
      const top = (canvas.height - up) / 2
      const c = photo.getContext('2d')!
      c.drawImage(
        canvas,
        left,
        top,
        across,
        up,
        0,
        0,
        photo.width,
        photo.height,
      )
      return photo
    })
  }

  /** Even all over, and from the upper left, so that every stud shows. */
  private light(wide: number): Light {
    return {
      depth: 0,
      pool: [-0.12 * wide, 0.16 * wide, 1.7 * wide],
      evening: EVENING,
      settle: 0,
      dim: 1.35,
    }
  }
}
