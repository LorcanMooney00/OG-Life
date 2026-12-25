import '../../src/index.css'
import '../../src/components/Bookshelf.css'
import '../../src/notebook.css'
import './shelf.css'
import { lookOf } from '../../src/lib/notebooks'
import type { Place } from '../../src/scene/bricks/gallery'
import type { Way } from '../../src/scene/gaze'
import {
  dressLibrary,
  prepareLibrary,
  readyLibrary,
} from '../../src/scene/library'
import { lookAround } from './swipe'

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

const noOne = { books: undefined, hand: undefined, paper: undefined, title: '' }
dressLibrary(lookOf(noOne, { name: 'One' }, [{ name: 'Other' }]))
const began = performance.now()
const library = await prepareLibrary()
if (!library) said.textContent = 'This phone cannot draw the books.'
else {
  const ready = performance.now() - began
  const still = new URLSearchParams(location.search).has('still')
  let shelf = library.showShelf(host, !still, () => {})
  if (!still) watch('Shelf comes up', 1200)
  const names: Record<Place, string> = {
    ...{ day: 'Today', week: 'This week', own: 'Just you' },
  }
  const places: Record<string, Place> = {
    ...{ '-1,0': 'day', '0,1': 'week', '1,0': 'own' },
  }
  const placeAt = (way: Way): Place | undefined => places[way.join()]
  const { go, step, at } = lookAround(host, () => shelf, {
    arrived: (way) => {
      const place = placeAt(way)
      watch(place ? names[place] : 'Looking around', 900)
      if (place) shelf.build((pictures) => pictures.glow(place))
    },
    tapped: (x, y) => {
      const [across, down] = [x / host.clientWidth, y / host.clientHeight]
      // Whatever shows at an edge is looked at with a tap on it.
      if (across < 0.08 || across > 0.92) return step(0, across < 0.5 ? -1 : 1)
      if (down > 0.9) return step(1, 1)
      if (down < 0.3 && at()[1]) return step(1, -1)
      const place = placeAt(at())
      if (!place) return
      shelf.build((pictures) => pictures.grow(place))
      watch(names[place] + ', building', 3200)
    },
  })
  /** Where the reader is, or today's picture for someone still at the books. */
  const here = () => {
    if (!placeAt(at())) go([-1, 0])
    return placeAt(at())!
  }
  find('#all').onclick = () => {
    const place = here()
    shelf.build((pictures) => {
      pictures.empty(place)
      pictures.earnAll(place)
      pictures.grow(place)
    })
    watch(names[place] + ', all of it', 3400)
  }
  find('#again').onclick = () =>
    shelf.build((pictures) => {
      pictures.again()
      const place = placeAt(at())
      if (place) pictures.glow(place)
    })
  find('#book').onclick = async () => {
    if (at().some(Boolean)) {
      go([0, 0])
      await new Promise((done) => setTimeout(done, 500))
    }
    const box = host.getBoundingClientRect()
    library.pick(4)
    shelf.stop()
    watch('Book opens', 2200)
    const page = new DOMRect(0, 0, box.width, box.height - 78)
    const stock = {
      ...{ leaf: '#fbf6ea', ink: '#2a1f17' },
      ...{ rule: '#d9cfb8', margin: '#c98f7a' },
    }
    library.openBook(host, page, 4, { stock }, () => {
      shelf = library.showShelf(host, true, () => {})
    })
  }
  Object.assign(window, {
    test: { results, library, ready, shelf: () => shelf },
  })
}
document.body.dataset.ready = ''
