/** Without another one for so long, a trackpad has let go. */
const LETS_GO = 400

/** When fingers on a trackpad that have taken the reader to the other wall last moved. */
let last = -Infinity

/** They have just done so. */
export const goneAcross = () => void (last = performance.now())

/** Whether that is still the same movement. All of it was a wish to be there, and nothing
 * there gets larger for what is left of it. It goes by when the fingers moved, as a browser
 * that is busy with the way there tells of that late. */
export function isGoingAcross({ timeStamp }: Pick<Event, 'timeStamp'>) {
  if (timeStamp - last > LETS_GO) return false
  last = Math.max(last, timeStamp)
  return true
}
