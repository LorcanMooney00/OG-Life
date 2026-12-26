/** Waits until what is on the page now has been painted. */
export const painted = () =>
  new Promise<void>((done) => {
    const soon = () => void setTimeout(done)
    if (document.hidden) soon()
    else requestAnimationFrame(soon)
  })
