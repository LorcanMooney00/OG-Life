import '../../src/index.css'
import '../../src/components/Bookshelf.css'
import '../../src/notebook.css'
import './shelf.css'
import { lookOf } from '../../src/lib/notebooks'
import {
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
  /** 0 while the books are in view, 1 for the shelf below them. */
  let below = 0
  const look = (to: number) => {
    if (to !== below) watch(to ? 'Looking down' : 'Looking up', 900)
    shelf.look((below = to))
  }
  let from = 0
  let last = { y: 0, at: 0, speed: 0 }
  let dragged = false
  host.onpointerdown = (e) => {
    host.setPointerCapture(e.pointerId)
    from = e.clientY
    last = { y: from, at: e.timeStamp, speed: 0 }
    dragged = false
  }
  host.onpointermove = (e) => {
    if (!host.hasPointerCapture(e.pointerId)) return
    const gone = from - e.clientY
    if (!dragged && Math.abs(gone) < 10) return
    dragged = true
    const time = Math.max(1, e.timeStamp - last.at)
    last = { y: e.clientY, at: e.timeStamp, speed: (last.y - e.clientY) / time }
    // Past either end it follows less and less, so nobody feels a wall.
    const at = below + gone / shelf.drop()
    const over = at < 0 ? at : Math.max(0, at - 1)
    shelf.look(at - over + over / (1 + 4 * Math.abs(over)) / 3, true)
  }
  host.onpointerup = (e) => {
    if (dragged) {
      const gone = (from - e.clientY) / shelf.drop()
      const flick = Math.abs(last.speed) > 0.35 ? Math.sign(last.speed) : 0
      const to = flick ? Number(flick > 0) : Number(below + gone > 0.5)
      if (to === below) shelf.look(to)
      return look(to)
    }
    const low = e.clientY / host.clientHeight
    if (!below) return low > 0.76 ? look(1) : undefined
    if (low < 0.42) return look(0)
    shelf.build((garden) => garden.grow())
    watch('Flowers', 3200)
  }
  host.onwheel = (e) => {
    if (Math.abs(e.deltaY) > 8) look(Number(e.deltaY > 0))
  }
  find('#all').onclick = () => {
    look(1)
    shelf.build((garden) => {
      garden.earnAll()
      garden.grow()
    })
    watch('Everything', 3400)
  }
  find('#again').onclick = () =>
    shelf.build((garden) => {
      garden.again()
      garden.glow()
    })
  find('#book').onclick = async () => {
    if (below) {
      look(0)
      await new Promise((done) => setTimeout(done, 500))
    }
    const box = host.getBoundingClientRect()
    library.pick(4)
    shelf.stop()
    below = 0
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
