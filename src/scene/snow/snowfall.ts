import type { Shelf } from '../shelf'
import { Pane } from './pane'

/** From one picture to the next, in ms: while the snow whirls, and as it sinks. */
const LIVELY = 33.3
const CALM = 50
/** A screen shows pictures at moments of its own, which are not off by more. */
const NEARLY = 6
/** From so far away that the globe is any smaller on the screen, in pixels, nobody can
 * make out that it snows. */
const SMALL = 30
/** How long the pane is kept once the shelf is closed, as many come back soon. */
const KEPT = 4000

/** What says that somebody is there. */
const signs = ['pointerdown', 'pointermove', 'keydown', 'wheel'] as const

type Screen = Pick<Pane, 'show' | 'hide' | 'draw' | 'close'>

/**
 * Lets the snow fall and the fire flicker while the shelf rests. Then the shelf is
 * drawn once without them, and nothing but them until it moves again. This never
 * ends by itself, so nothing may wait for it.
 */
export class Snowfall {
  private shelf: Shelf
  private makePane: (lost: () => void) => Screen
  private pane?: Screen
  /** On some devices it has to stand still. */
  private isBroken = false
  private isListening = false
  /** The next picture of it. */
  private timer?: ReturnType<typeof setTimeout>
  private frame = 0
  private drawn = 0
  private closing?: ReturnType<typeof setTimeout>

  constructor(shelf: Shelf, makePane: (lost: () => void) => Screen) {
    this.shelf = shelf
    this.makePane = makePane
  }

  /** The shelf has come to rest. Says whether one sees it snow from there. */
  start() {
    this.stop()
    const { ball, weather } = this.shelf.things
    if (!ball || ball.large < SMALL || weather.isStill || this.isBroken)
      return false
    clearTimeout(this.closing)
    this.listen(true)
    this.wait()
    return true
  }

  /** The shelf is about to be drawn, with its snow in it. */
  stop() {
    clearTimeout(this.timer)
    cancelAnimationFrame(this.frame)
    if (!this.shelf.things.isApart) return
    this.shelf.things.isApart = false
    this.pane?.hide()
  }

  /** The shelf is gone. A device has only so many canvases like this one. */
  close() {
    this.stop()
    this.listen(false)
    clearTimeout(this.closing)
    if (!this.pane) return
    this.closing = setTimeout(() => {
      this.pane?.close()
      this.pane = undefined
    }, KEPT)
  }

  private listen(isOn: boolean) {
    if (isOn === this.isListening) return
    this.isListening = isOn
    const how = { capture: true, passive: true }
    const change = isOn ? 'addEventListener' : 'removeEventListener'
    for (const sign of signs) window[change](sign, this.wake, how)
    document[change]('visibilitychange', this.wake)
  }

  /** Whoever is there again gets to see snow, if it had settled. */
  private wake = () => {
    const { isApart, weather } = this.shelf.things
    const hadSettled = weather.isSettled
    weather.touch(performance.now())
    if (hadSettled && isApart) this.wait()
  }

  private every() {
    return this.shelf.things.weather.isLively ? LIVELY : CALM
  }

  private wait() {
    clearTimeout(this.timer)
    this.timer = setTimeout(
      () => (this.frame = requestAnimationFrame(this.next)),
      this.every() - NEARLY - 1,
    )
  }

  // A page that nobody can see gets no more of these, so it rests by itself.
  private next = (now: number) => {
    const { things } = this.shelf
    if (things.isApart && now - this.drawn < this.every() - NEARLY) {
      // Some browsers catch up on the moment before, and then it would stutter.
      this.frame = requestAnimationFrame(this.next)
      return
    }
    this.drawn = now
    if (things.isApart) things.weather.step(now)
    else if (!this.begin()) return
    if (!this.pane!.draw()) this.fail()
    else if (!things.weather.isSettled) this.wait()
  }

  private begin() {
    const { things } = this.shelf
    try {
      this.pane ??= this.makePane(this.fail)
    } catch {
      this.isBroken = true
      return false
    }
    if (!things.ball || !this.pane.show(things.ball)) return false
    things.isApart = true
    this.shelf.paint(1)
    return true
  }

  /** It goes back into the picture, and stands still there. */
  private fail = () => {
    const { isApart } = this.shelf.things
    this.isBroken = true
    this.stop()
    // There may be a book on the canvas by now.
    if (isApart) this.shelf.paint(1)
  }
}
