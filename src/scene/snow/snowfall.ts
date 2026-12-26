import type { Shelf } from '../shelf'
import { Pane } from './pane'

/** From one picture to the next, before asking for it. The screen then makes that
 * 33 ms, whether it shows 60, 90 or 120 pictures in a second. */
const PAUSE = 26

type Screen = Pick<Pane, 'show' | 'hide' | 'draw'>

/**
 * Lets the snow fall and the fire flicker while the shelf rests. Then the shelf is
 * drawn once without them, and nothing else is until it moves again. Nobody has to
 * wait for this to end, as it never does.
 */
export class Snowfall {
  private shelf: Shelf
  private makePane: () => Screen
  private pane?: Screen
  /** On some devices it has to stand still. */
  private isBroken = false
  private timer?: ReturnType<typeof setTimeout>
  private frame = 0

  constructor(shelf: Shelf, makePane: () => Screen) {
    this.shelf = shelf
    this.makePane = makePane
  }

  /** The shelf has come to rest. */
  start() {
    this.stop()
    const { ball, weather } = this.shelf.things
    if (ball && !weather.isStill && !this.isBroken) this.wait()
  }

  /** The shelf is about to be drawn, with its snow in it, or is gone. */
  stop() {
    clearTimeout(this.timer)
    cancelAnimationFrame(this.frame)
    if (!this.shelf.things.isApart) return
    this.shelf.things.isApart = false
    this.pane?.hide()
  }

  private wait() {
    this.timer = setTimeout(() => {
      this.frame = requestAnimationFrame(this.next)
    }, PAUSE)
  }

  // A page that nobody can see gets no more of these, so it rests by itself.
  private next = (now: number) => {
    const { things } = this.shelf
    if (things.isApart) things.weather.step(now)
    else if (!this.begin()) return
    if (this.pane!.draw()) return this.wait()
    this.isBroken = true
    this.stop()
    this.shelf.paint(1)
  }

  private begin() {
    const { things } = this.shelf
    try {
      this.pane ??= this.makePane()
    } catch {
      this.isBroken = true
      return false
    }
    if (!things.ball || !this.pane.show(things.ball)) return false
    things.isApart = true
    this.shelf.paint(1)
    return true
  }
}
