// A phone that runs short of memory ends the app without a word, and opens it again. Then
// the same would end it once more. So whatever has done so twice in a row is left out
// until somebody opens the app anew, which gives it another try.

/** What moves, and can keep still as well. The way back is another one than the way there,
 * which would go well each time, and so excuse it. */
const moves = [
  'toShelf',
  'toBoard',
  'launch',
  'opens',
  'closes',
  'page',
] as const
/** What asks the most of a phone: the scene as it starts, a photo for the album, and those. */
export type Heavy = 'start' | 'photo' | (typeof moves)[number]

/** How often in a row each of them has ended the app, and which goes on `now`, `since` when.
 * That is still there at the next start if the app has ended in the middle of it. */
const ENDS = 'og:heavy-ends'
const ENOUGH = 2
/** Then the app opens again right away, by itself or by whoever was thrown out. After longer
 * than that it was only swiped away before it could hear of it. */
const RIGHT_AWAY = 60_000
/** What is left out in this session. */
const LEFT_OUT = 'og:heavy-left-out'

/** So often it looks whether something still goes on, and it is over after being quiet so
 * many times in a row. That is a second or so later than anyone can see. */
const LOOK = 500
const QUIET = 3
/** Whatever takes longer is not what this is about, as when there is hardly any signal. */
const LONGEST = 20_000

// Without storage there is nothing to go by, and the app is as ever.
function read(storage: 'localStorage' | 'sessionStorage', key: string) {
  try {
    return { ...JSON.parse(globalThis[storage].getItem(key) ?? '{}') }
  } catch {
    return {}
  }
}
function write(
  storage: 'localStorage' | 'sessionStorage',
  key: string,
  what: object,
) {
  try {
    globalThis[storage].setItem(key, JSON.stringify(what))
  } catch {
    // It may be full, or switched off.
  }
}

const ends: Partial<Record<Heavy, number>> & { now?: Heavy; since?: number } =
  read('localStorage', ENDS)
const leftOut: Partial<Record<Heavy, boolean>> = read(
  'sessionStorage',
  LEFT_OUT,
)
/** What has just ended the app once too often. */
export const oneTooMany = countEnd()

function countEnd() {
  const { now, since = 0 } = ends
  if (!now) return
  delete ends.now
  delete ends.since
  const isEnd = Date.now() - since < RIGHT_AWAY
  if (isEnd) ends[now] = (ends[now] ?? 0) + 1
  write('localStorage', ENDS, ends)
  if (!isEnd || ends[now]! < ENOUGH) return
  leftOut[now] = true
  write('sessionStorage', LEFT_OUT, leftOut)
  return now
}

export const isLeftOut = (what: Heavy) => !!leftOut[what]
/** Nothing moves, as for somebody who has asked their device for that. */
export const isStill = moves.some(isLeftOut)

/** What looks after each of those that go on, the latest at the end. */
const goingOn = new Map<Heavy, ReturnType<typeof setInterval>>()

function note() {
  ends.now = [...goingOn.keys()].at(-1)
  ends.since = ends.now && Date.now()
  write('localStorage', ENDS, ends)
}
function isOver(what: Heavy) {
  clearInterval(goingOn.get(what))
  goingOn.delete(what)
}
/** The phone is put away, or the page is loaded again. An end is no wonder then. */
function letBe() {
  if (!goingOn.size) return
  for (const what of [...goingOn.keys()]) isOver(what)
  note()
}

/** Something heavy begins, for as long as `goesOn` says so, or for a moment. */
export function heavy(what: Heavy, goesOn = () => false) {
  if (document.hidden) return
  addEventListener('pagehide', letBe)
  document.addEventListener('visibilitychange', letBe)
  isOver(what)
  const began = performance.now()
  let quiet = 0
  const look = () => {
    quiet = goesOn() ? 0 : quiet + 1
    if (quiet < QUIET && performance.now() - began < LONGEST) return
    isOver(what)
    delete ends[what]
    note()
  }
  goingOn.set(what, setInterval(look, LOOK))
  note()
}
