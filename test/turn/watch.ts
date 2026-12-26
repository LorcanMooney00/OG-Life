/** Counts the pictures while the page is moved, and says how smooth that was. */
export function watchTurns(said: HTMLElement) {
  let gaps: number[] = []
  let last = 0
  const tick = (now: number) => {
    requestAnimationFrame(tick)
    const isTurning = !!document.querySelector('[data-between]')
    if (isTurning && last) gaps.push(now - last)
    last = now
    if (isTurning || gaps.length < 5) return
    const sum = gaps.reduce((a, b) => a + b, 0)
    said.textContent =
      `${((1000 * gaps.length) / sum).toFixed(0)} pictures a second, ` +
      `longest wait ${Math.max(...gaps).toFixed(0)} ms, ${sum.toFixed(0)} ms in all`
    gaps = []
  }
  requestAnimationFrame(tick)
}
