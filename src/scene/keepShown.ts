/** Taken away again as soon as this, there is no memory for it. */
const SOON = 5000

type Scene = { renderer: { canvas: EventTarget } }

/** Does something as soon as somebody can see the page. Gives back what calls it off. */
function onceInSight(then: () => void) {
  const stop = () => document.removeEventListener('visibilitychange', look)
  const look = () => {
    if (document.hidden) return
    stop()
    then()
  }
  document.addEventListener('visibilitychange', look)
  look()
  return stop
}

/**
 * Lets `show` draw on the canvas as soon as that is ready, and once more on a new one
 * whenever the device has taken the graphics away. A phone does so when it is short of
 * memory, above all to an app that is out of sight, and what was on show stays black.
 * It is only made again for somebody who is there to see it.
 *
 * `show` gives back what takes it off the canvas, so that the plain page is there in the
 * meantime. The function that this gives back does so for good.
 */
export function keepShown<S extends Scene>(
  {
    ready,
    prepare,
  }: { ready: () => S | null; prepare: () => Promise<unknown> },
  show: (scene: S, isAgain: boolean) => () => void,
) {
  let isOver = false
  let leave = () => {}
  function begin(isAgain: boolean) {
    const scene = ready()
    if (isOver || !scene) return
    const { canvas } = scene.renderer
    const takeOff = show(scene, isAgain)
    /** Made again and lost at once, while somebody was looking on. */
    let isInVain = isAgain && !document.hidden
    const hope = () => void (isInVain = false)
    const time = setTimeout(hope, SOON)
    const lost = () => {
      leave()
      if (isInVain) return
      leave = onceInSight(() => {
        leave = () => {}
        void prepare().then(() => begin(true))
      })
    }
    document.addEventListener('visibilitychange', hope)
    canvas.addEventListener('webglcontextlost', lost)
    leave = () => {
      leave = () => {}
      clearTimeout(time)
      document.removeEventListener('visibilitychange', hope)
      canvas.removeEventListener('webglcontextlost', lost)
      takeOff()
    }
  }
  if (ready()) begin(false)
  else void prepare().then(() => begin(false))
  return () => {
    isOver = true
    leave()
  }
}
