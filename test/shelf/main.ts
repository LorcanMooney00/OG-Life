import '../../src/index.css'
import '../../src/components/Bookshelf.css'
import '../../src/notebook.css'
import './shelf.css'
import { lookAround } from '../../src/components/shelf/lookAround'
import { names, stopAt, ways } from '../../src/components/shelf/places'
import { albumOf, latestOf } from '../../src/lib/bricks/album'
import {
  buildUp,
  picturesOf,
  type Built,
  type Place,
} from '../../src/lib/bricks/pictures'
import { mondayOf } from '../../src/lib/calendarGrid'
import { addDays, toYmd } from '../../src/lib/date'
import {
  doneTogether,
  newGoal,
  pageOf,
  tick,
  type Goal,
} from '../../src/lib/goals'
import type { StoneOf } from '../../src/lib/bricks/tasks'
import { indexOf } from '../../src/lib/addresses'
import { lookOf } from '../../src/lib/notebooks'
import type { Way } from '../../src/scene/gaze'
import {
  dressAlbum,
  dressLibrary,
  prepareLibrary,
  readyLibrary,
} from '../../src/scene/library'

// The shelf on its own, to see on a real phone whether it moves smoothly. It
// knows nobody, asks for no login and saves nothing.

const find = <T extends HTMLElement>(what: string) =>
  document.querySelector<T>(what)!
const host = find('.shelf-stage')
const said = find('output')

/** Counts the pictures from now on, for as long as `busy` says. */
function watch(name: string, ms: number) {
  const gaps: number[] = []
  let last = performance.now()
  const end = last + ms
  const tick = (now: number) => {
    gaps.push(now - last)
    last = now
    if (now < end) return requestAnimationFrame(tick)
    const all = gaps.slice(1).sort((a, b) => a - b)
    const rate = (1000 * all.length) / all.reduce((a, b) => a + b, 0)
    const { canvas, width } = readyLibrary()!.renderer
    const sharp = canvas.width / width
    results.push({ name, rate, slowest: all.at(-1)!, sharp })
    const { rate: r, slowest, sharp: s } = results.at(-1)!
    said.textContent =
      `${name}: ${r.toFixed(0)} pictures a second\n` +
      `longest wait ${slowest.toFixed(0)} ms, sharpness ${s.toFixed(1)}`
  }
  requestAnimationFrame(tick)
}
const results: {
  name: string
  rate: number
  slowest: number
  sharp: number
}[] = []

/** Two people and what they have done so far, as nobody signs in here. */
const today = new Date()
const page = (kind: Goal['kind'], ago = 0) => pageOf(kind, addDays(today, -ago))
const times = (n: number) => Array.from({ length: n }, (_, i) => i)
const sample = (kind: Goal['kind'], i: number, shared = true, ago = 0) =>
  newGoal({
    ...{ id: [kind, shared, i, ago].join(), title: '', creator: 'me' },
    ...{ kind, shared, start: page(kind, ago) },
  })
const done = (goal: Goal, i: number) => {
  const ticked = tick(goal, goal.start, i % 2 ? 'alex' : 'me')
  return doneTogether(ticked, goal.start, i % 3 === 2)
}
/** The first `n` are ticked. */
const some = (n: number, goals: Goal[]) =>
  goals.map((goal, i) => (i < n ? done(goal, i) : goal))
const goalsWith = (ticks: number, days: number) => [
  ...some(
    ticks,
    times(6).map((i) => sample('day', i)),
  ),
  ...times(6).flatMap((ago) =>
    toYmd(mondayOf(today)) <= page('day', ago + 1) && ago < days
      ? [done(sample('day', 0, true, ago + 1), ago)]
      : [],
  ),
  ...some(
    ticks + 1,
    times(5).map((i) => sample('week', i)),
  ),
  ...some(
    ticks * 2,
    times(12).map((i) => sample('day', i, false)),
  ),
  ...[7, 14, 21, 28].flatMap((ago) =>
    some(
      ago === 21 ? 3 : 4,
      times(4).map((i) => sample('week', i, true, ago)),
    ),
  ),
]
let built: Built = {}
let goals = goalsWith(2, 1)
const stoneOf: StoneOf = (id) => (id === 'me' ? 'emerald' : 'ruby')
const pictures = () =>
  picturesOf(goals, today, { stone: 'emerald', built, stoneOf })
for (const place of Object.keys(names) as Place[])
  built = buildUp(built, pictures(), place)
const first = built
goals = goalsWith(4, 3)

const noOne = { books: undefined, hand: undefined, paper: undefined, title: '' }
dressLibrary(lookOf(noOne, { name: 'One' }, [{ name: 'Other' }]))
dressAlbum(latestOf(albumOf(goals, today, stoneOf)))
const began = performance.now()
const library = await prepareLibrary()
if (!library) said.textContent = 'This phone cannot draw the books.'
else {
  const ready = performance.now() - began
  const still = new URLSearchParams(location.search).has('still')
  const open = (animate: boolean) =>
    library.showShelf(host, pictures(), () => {}, {
      ...{ animate, isAgain: false, page: null },
    })
  let shelf = open(!still)
  if (!still) watch('Shelf comes up', 1200)
  let at: Way = [0, 0]
  const { go, tapped } = lookAround(host, {
    look: (way, motion) => shelf.look(way, motion),
    view: () => shelf.at(),
    whereIs: (x, y) => shelf.whereIs(x, y),
    reach: () => shelf.reach(),
    arrived(way) {
      at = way
      const place = placeAt(way)
      watch(place ? names[place] : 'Looking around', 900)
      if (place) shelf.glow(place)
    },
  })
  /** The picture that is looked at. The album has none to build. */
  const placeAt = (way: Way) => {
    const stop = stopAt(way)
    return stop === 'album' ? undefined : stop
  }
  const build = (place: Place) => {
    shelf.grow(place)
    built = buildUp(built, pictures(), place)
    shelf.show(pictures())
    watch(names[place] + ', building', 3200)
  }
  host.onclick = (e) => {
    if (tapped(e.clientX, e.clientY)) return
    const place = placeAt(at)
    if (place) build(place)
  }
  find('#all').onclick = () => {
    const place = placeAt(at) ?? 'day'
    go(ways[place])
    built = {}
    goals = goalsWith(12, 6)
    shelf.show(pictures())
    build(place)
  }
  find('#again').onclick = () => {
    built = first
    goals = goalsWith(4, 3)
    shelf.show(pictures())
    const place = placeAt(at)
    if (place) shelf.glow(place)
  }
  find('#book').onclick = async () => {
    const index = indexOf(stopAt(at) === 'album' ? 'album' : 'goals')
    if (stopAt(at) !== 'album' && at.some(Boolean)) {
      go([0, 0])
      await new Promise((done) => setTimeout(done, 500))
    }
    const box = host.getBoundingClientRect()
    library.pick(index)
    shelf.stop()
    watch('Book opens', 2200)
    const page = new DOMRect(0, 0, box.width, box.height - 78)
    const stock = {
      ...{ leaf: '#fbf6ea', ink: '#2a1f17' },
      ...{ rule: '#d9cfb8', margin: '#c98f7a' },
    }
    library.openBook(host, page, index, { stock }, () => {
      shelf = open(true)
    })
  }
  Object.assign(window, {
    test: { results, library, ready, shelf: () => shelf },
  })
}
document.body.dataset.ready = ''
