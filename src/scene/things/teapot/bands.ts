/** How large the picture of all that the teapot is made of is, both ways. */
export const SIZE = 512
/** From where to where down the picture each of them has its own. */
export const bands = {
  pot: [0, 236],
  lid: [244, 330],
  cup: [338, 440],
  wood: [446, 488],
  cane: [494, 510],
}
export type Band = keyof typeof bands

/** Where in the picture that is, from 0 at the top of its band to 1 at its foot. */
export function down(band: Band, far: number) {
  const [from, to] = bands[band]
  return (from + (to - from) * Math.max(0, Math.min(1, far))) / SIZE
}
