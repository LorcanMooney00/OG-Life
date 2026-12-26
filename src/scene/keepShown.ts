/** Taken away again as soon as this, there is no memory for it. */
const SOON = 5000

type Scene = { renderer: { canvas: EventTarget } }

/**
 * Lets `show` draw on the canvas as soon as that is ready, and once more on a new one
 * whenever the device has taken the graphics away. A phone does so when it is short of
 * memory, above all to an app that is out of sight, and what was on show stays black.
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
    const shownAt = performance.now()
    const takeOff = show(scene, isAgain)
    const lost = () => {
      leave()
      if (isAgain && performance.now() - shownAt < SOON) return
      void prepare().then(() => begin(true))
    }
    canvas.addEventListener('webglcontextlost', lost)
    leave = () => {
      leave = () => {}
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
