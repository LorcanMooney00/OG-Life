import { afterEach, beforeEach, describe, it, vi } from 'vitest'
import { playStory } from './fakes/fakeStory'

const MORNING = Date.parse('2026-12-24T09:00:00Z')
/** It takes about a second, unless the computer is busy with other things. */
const TIME = { timeout: 60_000 }

beforeEach(() => void vi.useFakeTimers({ now: MORNING }))
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

/** Plays so many of them, and tells the first one that goes wrong. */
async function play(count: number, isWild: boolean) {
  for (let seed = 1; seed <= count; seed++) {
    vi.setSystemTime(MORNING)
    const told: string[] = []
    try {
      await playStory(seed, isWild, told)
    } catch (error) {
      const story = ['Story ' + seed + ' goes wrong:', ...told].join('\n')
      throw new Error(story, { cause: error })
    }
    vi.clearAllTimers()
  }
}

describe('two people on the same pages, with all that can happen', () => {
  it('see the same in the end, with every line there once', TIME, () =>
    play(100, false),
  )

  it('lose no words even when lines are cut up and moved', TIME, () =>
    play(100, true),
  )
})
