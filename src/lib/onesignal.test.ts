import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { linkOneSignalUser } from './onesignal'

type Alert = { path?: string; view?: string }
const phone = vi.hoisted(() => ({ tap: (() => {}) as (alert: Alert) => void }))
vi.mock('react-onesignal', () => ({ default: {} }))
vi.mock('./widgetBridge', () => ({ isAndroidNative: () => true }))
vi.mock('@capacitor/core', () => ({
  registerPlugin: () => ({
    login: async () => {},
    async addListener(name: string, callback: (alert: Alert) => void) {
      if (name === 'open') phone.tap = callback
    },
  }),
}))

const assign = vi.fn()
beforeEach(() => {
  vi.stubEnv('VITE_ONESIGNAL_APP_ID', 'app')
  vi.stubGlobal('window', new EventTarget())
  vi.stubGlobal('location', { pathname: '/app', search: '', assign })
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  assign.mockClear()
})

describe('an alert that is tapped on a phone', () => {
  it.each([
    ['a note', '/app?screen=notes', '', '/app?screen=notes'],
    [
      'a reminder',
      '/app?screen=notes',
      'Reminders',
      '/app?screen=calendar&page=agenda',
    ],
    [
      'a to-do',
      '/app?screen=calendar&date=2020-01-06',
      'Week',
      '/app?screen=calendar&date=2020-01-06&view=Week',
    ],
  ])('opens the place of %s', async (_, path, view, url) => {
    await linkOneSignalUser('alex')
    phone.tap({ path, view })
    expect(assign.mock.calls).toEqual([[url]])
  })
  it('opens nothing else', async () => {
    await linkOneSignalUser('alex')
    phone.tap({ path: '/app?screen=notes&entry=1' })
    phone.tap({ path: 'https://elsewhere.test/app' })
    expect(assign).not.toHaveBeenCalled()
  })
})
