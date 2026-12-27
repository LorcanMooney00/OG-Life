type Binding = {
  thick: number
  tall: number
  cloth: string
  emblem: string
}

// In the order of `books`. `thick` and `tall` are the size of the spine on a
// shelf 800 high, and `out` is how far it stands in front of the row. All of
// them are slimmer on a phone, which is too narrow for them. `emblem` is drawn
// in gold foil on a 100 x 100 grid.
export const bindings = [
  {
    thick: 45,
    tall: 392,
    out: -5,
    cloth: '#94672c',
    emblem:
      'M62 14A38 38 0 1 0 86 62A31 31 0 0 1 62 14ZM80 18V34M72 26H88M92 42V50M88 46H96',
  },
  {
    thick: 53,
    tall: 424,
    out: 3,
    cloth: '#2f4f40',
    emblem:
      'M12 44H88L78 88H22ZM26 44C28 4 72 4 74 44M34 44 38 88M50 44V88M66 44 62 88M16 59H84M19 74H81',
  },
  {
    thick: 43,
    tall: 380,
    out: -7,
    cloth: '#864c2f',
    emblem:
      'M16 92C28 60 46 28 88 8C90 38 72 68 34 72M88 8C60 32 42 52 27 76M56 36 58 54M45 47 45 63M68 25 73 38',
  },
  {
    thick: 46,
    tall: 408,
    out: -1,
    cloth: '#274b58',
    emblem:
      'M50 94V30M50 30C34 24 34 10 50 4C66 10 66 24 50 30M50 56C46 38 30 34 16 36C20 52 32 60 50 56M50 56C54 38 70 34 84 36C80 52 68 60 50 56M50 82C46 66 32 62 20 64C24 78 34 86 50 82M50 82C54 66 68 62 80 64C76 78 66 86 50 82',
  },
  {
    thick: 44,
    tall: 398,
    out: -4,
    cloth: '#4a3a50',
    emblem:
      'M50 4 58 42 96 50 58 58 50 96 42 58 4 50 42 42ZM50 4V96M4 50H96M71 29 58 42M71 71 58 58M29 71 42 58M29 29 42 42M50 24A26 26 0 1 1 49.9 24',
  },
]

/** The picture album. It stands on its own and shows its cover, which is `wide`. */
export const albumBinding = {
  thick: 46,
  tall: 318,
  wide: 250,
  cloth: '#29365a',
  emblem:
    'M65 22A15 15 0 1 0 35 22A15 15 0 1 0 65 22M91.6 41.3A15 15 0 1 0 61.6 41.3A15 15 0 1 0 91.6 41.3M81.5 72.7A15 15 0 1 0 51.5 72.7A15 15 0 1 0 81.5 72.7M48.5 72.7A15 15 0 1 0 18.5 72.7A15 15 0 1 0 48.5 72.7M38.4 41.3A15 15 0 1 0 8.4 41.3A15 15 0 1 0 38.4 41.3M58 50A8 8 0 1 0 42 50A8 8 0 1 0 58 50',
}

/** The tab at the foot of the board is of this cloth. There is no book for that, but a jar
 * with pens at the end of the row. Bottle green stands out from the burgundy wall. */
const boardCloth = '#1f4238'

export const bindingOf = (index: number): Binding =>
  bindings[index] ?? albumBinding
/** The cloth that belongs to each of `volumes`. */
export const clothOf = (index: number) =>
  index === bindings.length ? boardCloth : bindingOf(index).cloth
