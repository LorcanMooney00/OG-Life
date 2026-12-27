import { clothOf } from './bindings'
import type { Person, Preferences } from './space'

export const books = [
  { id: 'calendar', label: 'Calendar', url: '/app?screen=calendar' },
  { id: 'shopping', label: 'Shopping', url: '/app?screen=shopping' },
  { id: 'notes', label: 'Notes', url: '/app?screen=notes' },
  { id: 'goals', label: 'Goals', url: '/app?screen=goals' },
  { id: 'settings', label: 'Settings', url: '/app/settings' },
] as const
export type BookId = (typeof books)[number]['id']
/** It is on the whiteboard, and at the end of the row of books is a jar with pens for that. */
export const overview = { id: 'home', label: 'Overview', url: '/app' } as const
/** What stands in a row on the shelf, and what the head of a wide page has. */
export const row = [...books, overview] as const
export const tabs = [overview, ...books] as const
/** The picture album has a shelf of its own, below the row of books. */
const album = {
  id: 'album',
  label: 'Picture album',
  url: '/app?screen=album',
} as const
/** Whatever opens from the shelves: the row with the books, and then the album. */
export const volumes = [...row, album] as const
export type VolumeId = (typeof volumes)[number]['id']

/** Every cloth is dark enough for gold lettering. */
export const cloths = [
  ['Oxblood', '#6d2a26'],
  ['Chestnut', '#864c2f'],
  ['Ochre', '#94672c'],
  ['Olive', '#565a32'],
  ['Forest', '#2f4f40'],
  ['Teal', '#274b58'],
  ['Navy', '#29365a'],
  ['Plum', '#4a3a50'],
  ['Rose', '#87465a'],
  ['Charcoal', '#35322f'],
] as const

/** `font` is the family each kind of handwriting loads under. */
export const hands = {
  everyday: { label: 'Everyday', font: 'Kalam' },
  printed: { label: 'Printed', font: 'Patrick Hand' },
  flowing: { label: 'Flowing', font: 'Caveat' },
  typed: { label: 'Typed', font: 'Literata' },
} as const
export type Hand = keyof typeof hands

export const papers = {
  plain: 'Plain',
  lined: 'Lined',
  dotted: 'Dotted',
  squared: 'Squared',
} as const
export type Paper = keyof typeof papers

/** What someone changed about one book. Anything missing is the original. */
export type Cover = { name?: string; cloth?: string }

export type Look = {
  covers: { name: string; cloth: string; plate: string; owner: string }[]
  hand: Hand
  paper: Paper
}

export function together(names: string[]) {
  return names.length < 2
    ? (names[0] ?? '')
    : names.slice(0, -1).join(', ') + ' & ' + names.at(-1)
}

/** Everything that makes the books someone's own, with defaults filled in. */
export function lookOf(
  prefs: Pick<Preferences, 'books' | 'hand' | 'paper' | 'title'>,
  me: Pick<Person, 'name'>,
  partners: Pick<Person, 'name'>[],
): Look {
  const owner = together([me.name, ...partners.map((p) => p.name)])
  return {
    covers: volumes.map(({ id, label }, i) => {
      const { name, cloth } =
        (id !== 'album' && id !== 'home' && prefs.books?.[id]) || {}
      return {
        name: name?.trim() || label,
        cloth: cloths.find(([, colour]) => colour === cloth)?.[1] ?? clothOf(i),
        owner,
        plate: prefs.title.trim() || owner,
      }
    }),
    hand:
      prefs.hand && Object.hasOwn(hands, prefs.hand) ? prefs.hand : 'everyday',
    paper:
      prefs.paper && Object.hasOwn(papers, prefs.paper) ? prefs.paper : 'plain',
  }
}
