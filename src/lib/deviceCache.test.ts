import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { clearCache, clearOtherCaches } from './deviceCache'

const mine = ['og:cache:me:goals', 'og:cache:me:shopping']
const theirs = ['og:cache:you:goals', 'og:cache:you:agenda']
// An old Personal book and changes that are still to be sent are nowhere else.
const onlyHere = ['og:personal:you', 'og:outbox:you:1']
let saved: Record<string, string>

beforeEach(() => {
  const names = [...mine, ...theirs, ...onlyHere]
  saved = Object.fromEntries(names.map((name) => [name, '[]']))
  const value = (name: string) => delete saved[name]
  // As in a browser, its keys are what it holds and not what it can do.
  vi.stubGlobal(
    'localStorage',
    Object.defineProperty(saved, 'removeItem', { value }),
  )
})
afterEach(() => vi.unstubAllGlobals())

it('forgets the lists of whoever signs out', () => {
  clearCache('me')
  expect(Object.keys(saved)).toEqual([...theirs, ...onlyHere])
})

it('forgets the lists that somebody else left behind', () => {
  clearOtherCaches('me')
  expect(Object.keys(saved)).toEqual([...mine, ...onlyHere])
})

it('leaves those of a guest who is still here', () => {
  clearOtherCaches('me', 'you')
  expect(Object.keys(saved)).toEqual([...mine, ...theirs, ...onlyHere])
})
