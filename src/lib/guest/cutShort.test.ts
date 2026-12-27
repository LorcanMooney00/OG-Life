import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { alex, NOW, openPage, waitingIn, writeAll } from './fakeGuest'
import { fakeStorage } from './fakeStorage'

// A phone can end the app at any moment, and what comes along is in one place only.
// So this stops it at each of its steps, and looks whether the next start has it all.

let device: ReturnType<typeof fakeStorage>
beforeEach(() => {
  vi.useFakeTimers({ now: NOW })
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

async function openWithAll() {
  device = fakeStorage()
  const page = await openPage()
  writeAll(page, alex.email)
  return page
}

/** Opens the app once more. Some can be on their way twice, but nothing is missing. */
async function expectAll(when: string) {
  const page = await openPage()
  page.arrive(alex)
  const changes = waitingIn(device.rows)
  const kinds = changes.map(({ kind }) => kind)
  for (const kind of ['calendar', 'tick', 'shopping', 'goals', 'reminders'])
    expect(kinds, when).toContain(kind)
  // The server has no tick without its plan.
  expect(kinds.indexOf('tick'), when).toBeGreaterThan(kinds.indexOf('calendar'))
  expect(JSON.stringify(changes), when).not.toContain('guest-')
  const { notes } = page.notesFor('alex').snapshot()
  expect(notes, when).toMatchObject([{ id: 'key', creator: 'alex' }])
  expect(page.guestHere(), when).toBeNull()
}

it('loses nothing, wherever the app is ended', async () => {
  let isOver = false
  for (let end = 0; !isOver; end++) {
    const page = await openWithAll()
    let steps = 0
    device.watch(() => {
      if (steps++ >= end) throw new Error('The app is gone')
    })
    page.arrive(alex)
    device.watch(() => {})
    isOver = steps <= end
    await expectAll('ended after ' + end)
    if (isOver) expect(end).toBeGreaterThan(20)
  }
})

it('loses nothing when two tabs hear of it at the same moment', async () => {
  let isOver = false
  for (let at = 1; !isOver; at++) {
    const page = await openWithAll()
    const other = await openPage()
    let steps = 0
    device.watch(() => {
      if (++steps !== at) return
      device.watch(() => {})
      other.arrive(alex)
    })
    page.arrive(alex)
    device.watch(() => {})
    isOver = steps < at
    await expectAll('met at ' + at)
    if (isOver) expect(at).toBeGreaterThan(20)
  }
})

it('loses nothing, wherever the room on the device ends', async () => {
  let tries = 0
  for (let left = 0; left < 4000; left += 40) {
    const page = await openWithAll()
    device.fillUp(left)
    page.arrive(alex)
    if (page.guestHere()) tries++
    device.makeRoom()
    await expectAll('with room for ' + left)
  }
  expect(tries).toBeGreaterThan(5)
})
