import type { Screen } from './scene'

/**
 * The two screens that there are pictures for: a phone, and anything that is wider than
 * high. With the board just as the app hangs it there, and how it is looked at: its ends,
 * once they are in sight, its upper rail, and its foot.
 */
export const SCREENS: Record<string, Omit<Screen, 'isDark'>> = {
  narrow: {
    ...{ size: [390, 844], board: [1829, 780], top: 64 },
    pens: { blue: 556.5, green: 914.5, black: 1272.5 },
    tilts: { side: 0.08, up: -0.18, down: 0.2 },
  },
  wide: {
    ...{ size: [1440, 900], board: [2112, 688], top: 90 },
    pens: { blue: 638, green: 1056, black: 1474 },
    tilts: { side: 0.33, up: -0.17, down: 0.16 },
  },
}
