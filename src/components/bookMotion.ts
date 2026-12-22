import { mobileBook } from './mobileBook'

// Margin's openingFlip clock, in milliseconds from the title page lifting.
export const leaves = [
  { delay: 0, duration: 1080, bow: 2.4, tint: '#f8f1df' },
  { delay: 330, duration: 1030, bow: 3.8, tint: '#ebe2ce' },
  { delay: 605, duration: 1020, bow: 3.2, tint: '#f6efdf' },
  { delay: 910, duration: 1100, bow: 2.7, tint: '#f8f1df' },
]

function ease(p: number) {
  return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2
}

export type PickupPosition = { slot: DOMRect; shelfY: number; tabLabel: string }

function progress(t: number, start: number, duration: number) {
  return Math.max(0, Math.min(1, (t - start) / duration))
}

// One frame drives the shelf, camera and both sides of every sheet.
export function openVolume(
  root: HTMLElement,
  index: number,
  from: number,
  pickup: PickupPosition | null,
) {
  const plane = root.querySelector<HTMLElement>('.bound-volume')!
  const shelf = root.querySelector<HTMLElement>('.opening-shelf')!
  const tab = shelf.querySelector<HTMLElement>('.hold-notch')!
  const rack = shelf.querySelector<HTMLElement>('.shelf-stage')!
  const spine = shelf.querySelectorAll<HTMLElement>('.book-slot')[index]
  const moving = root.querySelector<HTMLElement>('.moving-spine')!
  const cover = plane.querySelector<HTMLElement>('.binding-layer')!
  const lining = plane.querySelector<HTMLElement>('.binding-back')!
  const shade = cover.querySelector<HTMLElement>('.board-shade')!
  const innerShade = lining.querySelector<HTMLElement>('.board-shade')!
  const foil = cover.querySelector<HTMLElement>('.gilt-light')!
  const edges = plane.querySelector<HTMLElement>('.book-edges')!
  const lamp = root.querySelector<HTMLElement>('.desk-lamp')!
  const motes = Array.from(lamp.querySelectorAll('i'), (el) => ({
    el,
    drift: Number(el.dataset.drift),
  }))
  const backs = plane.querySelectorAll<HTMLElement>('.leaf-back')
  const pages = Array.from(
    plane.querySelectorAll<HTMLElement>('.opening-leaf'),
    (el, i) => ({
      el,
      ...leaves[i],
      back: backs[i],
      backGlint: backs[i].querySelector<HTMLElement>('.glint')!,
      glint: el.querySelector<HTMLElement>('.glint')!,
    }),
  )
  const launch = from === index
  const slot = launch ? spine.getBoundingClientRect() : pickup?.slot
  const bounds = plane.getBoundingClientRect()
  if (!bounds.width || !bounds.height) return
  const start = launch ? 310 : 0
  const land = start + (slot ? 800 : 540)
  const open = land + 260
  const first = open + 340
  const zoomStart = first + 200
  const settled = first + Math.max(...leaves.map((l) => l.delay + l.duration))
  const end = settled + 100
  const mobile = matchMedia('(pointer: coarse), (max-width:680px)').matches
  const drawing = mobile ? mobileBook(root, bounds, index, leaves) : null
  if (mobile && !drawing) return
  const lastLift = first + leaves[leaves.length - 1].delay
  const zoomEnd = drawing ? lastLift + 60 : settled
  const initialScale = slot ? slot.height / (bounds.height + 24) : 0.48
  // The final sixth of the spine SVG is the exposed side of the book.
  const thickness = slot ? slot.width / 1.2 / initialScale : 0
  const x = slot
    ? slot.left + slot.width / 2.4 - bounds.left - bounds.width / 2
    : Math.sign(index - from) * bounds.width * 0.75
  const y = slot
    ? slot.top + slot.height / 2 - bounds.top - bounds.height / 2
    : 0
  const rackY = pickup?.shelfY ?? 0
  const surfaces = [
    plane,
    shelf,
    tab,
    rack,
    spine,
    moving,
    cover,
    innerShade,
    lining,
    shade,
    foil,
    edges,
    lamp,
    ...pages.flatMap(({ el, back, glint, backGlint }) => [
      el,
      back,
      glint,
      backGlint,
    ]),
  ]
  if (pickup) {
    tab.querySelector('span')!.textContent = pickup.tabLabel
    tab.hidden = false
  }
  if (slot) {
    shelf.style.visibility = 'visible'
    spine.style.opacity = '0'
    moving.style.width = thickness + 'px'
    moving.style.visibility = 'visible'
  }
  root.classList.add('opening-book', drawing ? 'painted-book' : 'layered-book')
  if (drawing) {
    shelf.style.visibility = 'visible'
    if (!slot) rack.style.visibility = 'hidden'
  } else {
    lamp.style.visibility = 'visible'
    edges.style.visibility = 'visible'
  }

  // Each side stays in its own stack. Fade the last few pixels at the
  // hinge before the texture gets narrow enough to alias into a streak.
  function project(turn: number, bow: number) {
    const lift = Math.sin(Math.PI * turn)
    const width = 1 - 0.055 * lift
    return `perspective(2400px) rotateY(${-180 * turn}deg) skewY(${-bow * lift}deg) scaleX(${width})`
  }
  function fold(
    front: HTMLElement,
    back: HTMLElement,
    turn: number,
    bow: number,
    leftOpacity: number,
  ) {
    const edge = 0.006
    front.style.transform = project(Math.min(turn, 0.5 - edge), bow)
    back.style.transform = project(Math.max(turn, 0.5 + edge), bow)
    front.style.opacity = String(progress(0.5 - turn, 0, edge))
    back.style.opacity = String(leftOpacity * progress(turn - 0.5, 0, edge))
  }
  let shelfGone = false
  function paint(t: number) {
    const p = progress(t, start, land - start)
    const travel = (1 - Math.cos(Math.PI * p)) / 2
    const lift = Math.sin(Math.PI * p)
    const zoom = progress(t, zoomStart, zoomEnd - zoomStart)
    const remaining = Math.pow(1 - zoom * zoom, 3)
    const scale =
      p < 1
        ? initialScale + (0.59 - initialScale) * travel + 0.025 * lift
        : Math.pow(0.59, remaining)
    const depth = (1 - scale) / 0.41
    const dx = x * (1 - ease(p))
    const dy = y * (1 - travel) - bounds.height * 0.04 * lift
    const tilt = 26 * ease(p) * depth
    const roll = -6 * travel * depth + 2 * lift
    const world = mobile
      ? `translate(${dx}px,${dy}px) rotate(${roll}deg) scale(${scale},${scale * Math.cos((tilt * Math.PI) / 180)})`
      : `perspective(1200px) translate(${dx}px,${dy}px) rotateX(${tilt}deg) rotateZ(${roll}deg) scale(${scale})`
    const face = slot ? Math.sin((travel * Math.PI) / 2) : 1
    const side = slot ? Math.cos((travel * Math.PI) / 2) : 0
    if (slot && !shelfGone) {
      if (pickup) {
        const slide = ease(progress(t, 0, 250))
        tab.style.transform = `translate(-50%,${100 * slide}%)`
        tab.style.opacity = String(1 - slide)
      }
      const retreat = ease(
        progress(
          t,
          start + (land - start) * 0.55,
          open - start - (land - start) * 0.55,
        ),
      )
      rack.style.transform = `translateY(${rackY - (bounds.height + Math.abs(rackY)) * retreat}px)`
      if (!drawing)
        shelf.style.opacity = String(1 - progress(t, land, open - land))
      moving.style.opacity = String(progress(side, 0.025, 0.08))
      moving.style.transform = `${world} translateX(${-(bounds.width / 2 + 16) * face}px) scaleX(${Math.max(0.025, side)})`
      if (t >= open) {
        rack.style.visibility = 'hidden'
        if (!drawing) shelf.style.visibility = 'hidden'
        shelfGone = true
      }
    }
    const turn = ease(progress(t, open, 860))
    const offset = (thickness / 2) * side
    if (drawing) {
      // The book fills the viewport before removing the wood behind it.
      shelf.style.opacity = String(1 - progress(t, zoomEnd, 80))
      drawing.paint(
        t - first,
        { dx, dy, roll, tilt, scale, face, turn, depth, travel },
        offset,
        progress(t, zoomEnd + 80, 120),
      )
      return
    }
    plane.style.opacity = face < 0.002 ? '0' : '1'
    plane.style.transform = `${world} translateX(${offset}px) scaleX(${Math.max(0.002, face)})`
    // Let the shadow from the left stack recede before the camera stops.
    const leftOpacity = 1 - ease(progress(zoom, 0.78, 0.22))
    fold(cover, lining, turn, 0, leftOpacity)
    shade.style.opacity = String(0.34 * Math.sin(Math.PI * Math.min(turn, 0.5)))
    innerShade.style.opacity = String(
      0.34 * Math.sin(Math.PI * Math.max(turn, 0.5)),
    )
    foil.style.opacity = String(0.52 * travel * Math.max(0, 1 - 2 * turn))
    foil.style.transform = `translateX(${52 - 63 * travel - 70 * turn}%)`
    lamp.style.opacity = String(travel * depth)
    edges.style.opacity = String(depth)
    for (const { el, drift } of motes) {
      el.style.transform = `translate(${(drift * 0.35 * t) / end}px,${(-drift * t) / end}px)`
    }
    pages.forEach(({ el, back, delay, duration, bow, glint, backGlint }) => {
      const q = progress(t, first + delay, duration)
      const angle = q * q * (3 - 2 * q)
      fold(el, back, angle, bow, leftOpacity)
      const light = angle < 0.5 ? glint : backGlint
      light.style.opacity = String(Math.sin(Math.PI * angle))
      light.style.transform = `translateX(${32 - 65 * angle}%)`
    })
  }
  let frame = 0
  let elapsed = 0
  let last: number | undefined
  let stopped = false
  function clear() {
    if (stopped) return
    stopped = true
    cancelAnimationFrame(frame)
    root.classList.remove('opening-book', 'painted-book', 'layered-book')
    drawing?.canvas.removeEventListener('contextlost', clear)
    drawing?.dispose()
    // React owns the cloth colour, ruling and slot sizes even if a new
    // route interrupts the turn. Only clear the properties painted here.
    for (const { style } of surfaces) {
      style.transform = ''
      style.opacity = ''
      style.visibility = ''
    }
    moving.style.width = ''
    tab.hidden = true
    for (const { el } of motes) el.style.transform = ''
    root.removeEventListener('pointerdown', clear, true)
    window.removeEventListener('keydown', clear)
    document.removeEventListener('visibilitychange', clear)
  }
  function tick(now: number) {
    // A long frame during route loading should not skip the pickup or a leaf.
    if (last !== undefined) elapsed += Math.min(48, now - last)
    last = now
    if (elapsed >= end) return clear()
    paint(elapsed)
    frame = requestAnimationFrame(tick)
  }
  paint(0)
  frame = requestAnimationFrame(tick)
  drawing?.canvas.addEventListener('contextlost', clear)
  root.addEventListener('pointerdown', clear, true)
  window.addEventListener('keydown', clear)
  document.addEventListener('visibilitychange', clear)
  return clear
}
