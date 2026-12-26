import { useSyncExternalStore } from 'react'
import { readCache, writeCache } from '../deviceCache'
import type { Kept } from './album'

// The pictures that are in the album for good, as far as this device knows.

const known = new Map<string, Kept[] | null>()
const listeners = new Set<() => void>()

/** Null before the server has said which there are. */
export function keptOn(userId: string) {
  if (!known.has(userId)) known.set(userId, readCache(userId, 'album'))
  return known.get(userId)!
}

export function setKept(userId: string, all: Kept[]) {
  known.set(userId, all)
  writeCache(userId, 'album', all)
  for (const tell of listeners) tell()
}

function listen(tell: () => void) {
  listeners.add(tell)
  return () => listeners.delete(tell)
}
export const useKept = (userId: string) =>
  useSyncExternalStore(listen, () => keptOn(userId))
