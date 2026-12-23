import { clamp, out, smooth } from '../easing'

/** Stretches the whole opening evenly. Higher is slower. */
export const PACE = 1.4
/** How many leaves turn. The last one turns over the real page. */
export const LEAVES = 4

/** When each part of an opening begins, in milliseconds before `PACE`. */
export function timeline(launch: boolean, fromShelf: boolean, phone: boolean) {
  const start = launch ? 420 : 0
  const land = fromShelf ? start + 900 : 420
  const opening = land - 60
  const leaves = opening + 330
  const stagger = 150
  const turning = 720
  const last = leaves + stagger * (LEAVES - 1) + 130
  const lifts = Array.from({ length: LEAVES }, (_, i) =>
    i === LEAVES - 1 ? last : leaves + stagger * i,
  )
  // On a phone the second half of the last turn happens off screen.
  const end = last + turning * (phone ? 0.68 : 0.94)
  const fade = 170
  return { fromShelf, start, land, opening, lifts, turning, last, end, fade }
}
export type Timeline = ReturnType<typeof timeline>

/** How far along each part is, `t` milliseconds in, from 0 to 1. */
export function progress(
  { fromShelf, start, opening, last }: Timeline,
  t: number,
  late: number,
) {
  // How far the shelf itself still has to come, so this one shrinks to 0.
  const behind = late * Math.exp(-t / 110)
  // Out of the row, then round to face the reader on its way to the desk.
  const pull = smooth(clamp((t - start) / 430))
  const swing = fromShelf ? smooth(clamp((t - start - 270) / 630)) : 1
  // Or in from the side, when it does not come off the shelf.
  const slide = fromShelf ? 1 : out(clamp(t / 460))
  const open = smooth(clamp((t - opening) / 760))
  // Closer, until the page is exactly as large as the real one.
  const zoom = smooth(clamp((t - opening - 180) / (last - opening - 180)))
  return { t, behind, pull, swing, slide, open, zoom }
}
export type Progress = ReturnType<typeof progress>
