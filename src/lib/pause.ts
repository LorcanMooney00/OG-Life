/** Lets the page answer a finger, and paint what is due, in the middle of a long job. */
export const pause = () => new Promise<void>((done) => setTimeout(done, 4))

/** Waits until what is on the page now has been painted. */
export const painted = () =>
  new Promise<void>((done) => {
    const soon = () => void setTimeout(done)
    if (document.hidden) soon()
    else requestAnimationFrame(soon)
  })
