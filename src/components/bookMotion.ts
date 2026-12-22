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

function hinge(bow: number, index: number) {
  return Array.from({ length: 41 }, (_, i) => {
    const p = i / 40
    const turn = index === 0 ? ease(p) : p * p * (3 - 2 * p)
    const lift = Math.sin(Math.PI * turn)
    return {
      transform: `perspective(2400px) rotateY(${-180 * turn}deg) skewY(${-bow * lift}deg) scaleX(${1 - 0.055 * lift})`,
      // Switch stacks edge-on so the most recent sheet lands on top.
      zIndex:
        index === 0
          ? turn < 0.5
            ? 60
            : 4
          : turn < 0.5
            ? 41 - index
            : 10 + index,
    }
  })
}

export function openVolume(
  root: HTMLElement,
  index: number,
  from: number,
  pickup: DOMRect | null,
) {
  const plane = root.querySelector<HTMLElement>('.bound-volume')!
  const shelf = root.querySelector<HTMLElement>('.opening-shelf')!
  const spine = shelf.querySelectorAll<HTMLElement>('.book-slot')[index]
  const launch = from === index
  const slot = launch ? spine.getBoundingClientRect() : pickup
  const bounds = plane.getBoundingClientRect()
  // Keep the full pickup and give each leaf room to cross the hinge.
  const start = launch ? 310 : 0
  const land = start + (slot ? 800 : 540)
  const open = land + 260
  const coverDuration = 860
  const first = open + 340
  const zoomStart = first + 200
  const end = first + Math.max(...leaves.map((l) => l.delay + l.duration)) + 100
  const animations: Animation[] = []
  function play(
    el: Element,
    frames: Keyframe[],
    delay: number,
    duration: number,
    easing = 'linear',
  ) {
    const animation = el.animate(frames, {
      delay,
      duration,
      fill: 'backwards',
      easing,
    })
    animations.push(animation)
    return animation
  }
  const visible = { visibility: 'visible' }
  if (slot) {
    play(
      shelf,
      [
        { ...visible, opacity: 1 },
        { ...visible, opacity: 1, offset: land / open },
        { ...visible, opacity: 0 },
      ],
      0,
      open,
    )
    play(
      shelf.querySelector('.shelf-stage')!,
      [{ transform: 'none' }, { transform: 'translateY(-105%)' }],
      land * 0.62,
      open - land * 0.62,
      'ease-in-out',
    )
    play(spine, [{ opacity: 0 }, { opacity: 0 }], 0, open)
  }

  // Project the spine and board onto the same hinge. Their widths follow
  // cosine and sine so the spine remains solid as the front rotates in.
  const x = slot
    ? slot.left + slot.width / 2 - bounds.left - bounds.width / 2
    : Math.sign(index - from) * bounds.width * 0.75
  const y = slot
    ? slot.top + slot.height / 2 - bounds.top - bounds.height / 2
    : 0
  const initialScale = slot ? slot.height / (bounds.height + 24) : 0.48
  const thickness = slot ? slot.width / initialScale : 0
  const restingScale = 0.59
  const samples = Array.from({ length: 61 }, (_, i) => i / 60)
  function pose(
    dx: number,
    dy: number,
    scale: number,
    tilt: number,
    roll: number,
  ) {
    return `perspective(1200px) translate(${dx}px,${dy}px) rotateX(${tilt}deg) rotateZ(${roll}deg) scale(${scale})`
  }
  const pickupFrames = samples.map((p) => {
    const travel = (1 - Math.cos(Math.PI * p)) / 2
    const lift = Math.sin(Math.PI * p)
    const scale =
      initialScale + (restingScale - initialScale) * travel + 0.025 * lift
    const world = pose(
      x * (1 - ease(p)),
      y * (1 - travel) - bounds.height * 0.04 * lift,
      scale,
      26 * ease(p),
      -6 * travel + 2 * lift,
    )
    const angle = (travel * Math.PI) / 2
    const face = slot ? Math.sin(angle) : 1
    const side = slot ? Math.cos(angle) : 0
    return { world, face, side, p }
  })
  if (slot) {
    const movingSpine = root.querySelector<HTMLElement>('.moving-spine')!
    movingSpine.style.width = thickness + 'px'
    play(
      movingSpine,
      pickupFrames.map(({ world, face, side }) => ({
        ...visible,
        transform: `${world} translateX(${-(bounds.width / 2 + 16) * face}px) scaleX(${side})`,
      })),
      start,
      land - start,
    )
  }
  const camera = play(
    plane,
    [
      ...pickupFrames.map(({ world, side, face, p }) => ({
        transform: `${world} translateX(${(thickness / 2) * side}px) scaleX(${face})`,
        offset: (start + p * (land - start)) / end,
      })),
      ...samples.map((p) => {
        const settle = 1 - Math.pow(1 - p * p, 3)
        const scale = Math.pow(restingScale, 1 - settle)
        const depth = (1 - scale) / (1 - restingScale)
        return {
          transform:
            pose(0, 0, scale, 26 * depth, -6 * depth) +
            ' translateX(0px) scaleX(1)',
          offset: (zoomStart + p * (end - zoomStart)) / end,
        }
      }),
    ],
    0,
    end,
  )
  const cover = plane.querySelector('.binding-layer')!
  const board = hinge(0, 0)
  const hold = (
    el: Element,
    frames: Keyframe[],
    delay: number,
    duration: number,
  ) => play(el, frames, delay, duration).effect?.updateTiming({ fill: 'both' })
  hold(
    cover,
    board.map((frame) => ({ ...frame, ...visible })),
    open,
    coverDuration,
  )
  hold(
    cover.querySelector('.board-front')!,
    [{ opacity: 1 }, { opacity: 0 }],
    open + coverDuration / 2 - 2,
    4,
  )
  hold(
    cover.querySelector('.board-inside')!,
    [{ opacity: 0 }, { opacity: 1 }],
    open + coverDuration / 2 - 2,
    4,
  )
  play(
    cover.querySelector('.board-shade')!,
    board.map((_, i) => ({ opacity: 0.34 * Math.sin(Math.PI * ease(i / 40)) })),
    open,
    coverDuration,
  )
  play(
    cover.querySelector('.gilt-light')!,
    [
      { opacity: 0, transform: 'translateX(52%)' },
      {
        opacity: 0.52,
        transform: 'translateX(-11%)',
        offset: (land - start) / (open + coverDuration / 2 - start),
      },
      { opacity: 0, transform: 'translateX(-46%)' },
    ],
    start,
    open + coverDuration / 2 - start,
  )
  const lamp = root.querySelector('.desk-lamp')!
  play(
    lamp,
    [
      { ...visible, opacity: 0 },
      { ...visible, opacity: 1, offset: land / end },
      { ...visible, opacity: 1, offset: zoomStart / end },
      { ...visible, opacity: 0 },
    ],
    0,
    end,
  )
  lamp.querySelectorAll('i').forEach((mote) => {
    const d = Number(mote.dataset.drift)
    play(
      mote,
      [
        { transform: 'none' },
        { transform: `translate(${d * 0.35}px,${-d}px)` },
      ],
      0,
      end,
    )
  })
  play(
    plane.querySelector('.book-edges')!,
    [
      { ...visible, opacity: 1 },
      { ...visible, opacity: 1, offset: zoomStart / end },
      { ...visible, opacity: 0 },
    ],
    0,
    end,
  )
  plane.querySelectorAll('.opening-leaf').forEach((el, i) => {
    const { bow, delay, duration } = leaves[i]
    const frames = hinge(bow, i + 1)
    const at = first + delay
    play(
      el,
      [
        ...frames.map((frame, j) => ({
          ...frame,
          ...visible,
          offset: ((j / 40) * duration) / (end - at),
        })),
        { ...frames[40], ...visible, offset: 1 },
      ],
      at,
      end - at,
    )
    const title = el.querySelector('span')
    if (title)
      play(
        title,
        [{ opacity: 1 }, { opacity: 0 }],
        at + duration * 0.45,
        duration * 0.05,
      ).effect?.updateTiming({ fill: 'both' })
    play(
      el.querySelector('.glint')!,
      [
        { opacity: 0, transform: 'translateX(32%)' },
        { opacity: 1, transform: 'translateX(0)' },
        { opacity: 0, transform: 'translateX(-33%)' },
      ],
      at,
      duration,
    )
  })
  function clear() {
    animations.forEach((a) => a.cancel())
    root.removeEventListener('pointerdown', clear, true)
    window.removeEventListener('keydown', clear)
  }
  camera.onfinish = clear
  root.addEventListener('pointerdown', clear, true)
  window.addEventListener('keydown', clear)
  return clear
}
