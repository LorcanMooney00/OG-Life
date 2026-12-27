import type { Size } from './dots'
import type { Screen } from './scene'

/**
 * The two screens that there are pictures for: a phone, and anything that is wider than
 * high. With the board just as the app hangs it there, and how it is looked at: its ends,
 * once they are in sight, its upper rail, and its foot.
 */
export type Form = 'narrow' | 'wide'
type Kind = Omit<Screen, 'isDark'> & {
  /** The board that both ends are taken from. */
  ends: Size
}
export const SCREENS: Record<Form, Kind> = {
  narrow: {
    ...{ size: [393, 852], board: [1633, 697], top: 64 },
    pens: { blue: 497.5, green: 816.5, black: 1135.5 },
    tilts: { side: 0.1, up: -0.18, down: 0.17 },
    ends: [1633, 697],
  },
  wide: {
    ...{ size: [1470, 830], board: [1658, 631], top: 90 },
    pens: { blue: 503, green: 829, black: 1155 },
    tilts: { side: 0.335, up: -0.155, down: 0.146 },
    // With less written on it, it is no wider than the screen, and one sees both of them.
    ends: [1378, 618],
  },
}
