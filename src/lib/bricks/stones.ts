import type { Person } from '../space'

/** The two people's birthstones. What each of them ticks is built in theirs. */
export type Stone = 'emerald' | 'ruby'

export const otherStone = (stone: Stone): Stone =>
  stone === 'emerald' ? 'ruby' : 'emerald'

/**
 * The stone of whoever is signed in. Their partner has the other one, whatever
 * else is known, so that nobody has to guess who did what.
 */
export function myStone(me: Person, partner?: Person): Stone {
  if (me.stone) return me.stone
  if (partner?.stone) return otherStone(partner.stone)
  return partner && partner.id < me.id ? 'ruby' : 'emerald'
}

/** Whose stone it is, for whoever has `stone` themselves. */
export const stonesFor = (me: string, stone: Stone) => (by: string) =>
  by === me ? stone : otherStone(stone)
