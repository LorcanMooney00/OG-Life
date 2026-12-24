const IN_WORDS =
  'one two three four five six seven eight nine ten eleven twelve'.split(' ')
const NUMBER = String.raw`(?:\d{1,4}(?:[./-]\d{1,3}| ?[½¼¾])?|[½¼¾])`
/** Written against the number, as in "500g". */
const SHORT = 'g|gr|gms?|kgs?|ml|cl|l|L|ltrs?|oz|lbs?|pts?|pks?'
const MEASURE = 'gram|kilo|litre|pint|pound|ounce|pack|pkt|tbsp|tsp'
const HOLDER =
  'bag|bale|ball|bar|block|bottle|box|bunch|can|carton|case|clove|crate|cup|' +
  'handful|head|jar|loaf|multipack|naggin|net|packet|pair|piece|pot|pouch|' +
  'punnet|roll|sachet|sheet|slab|slice|stick|tin|tray|tub|tube'
const MANY = `(?:${MEASURE}|${HOLDER})e?s|loaves`

/** Ways to say how many, each with a plainer one. */
const plainer: [RegExp, string][] = [
  [/^\( ?(.+?) ?\)$/, '$1'], // (2)
  [/^x ?(?=\d)/, ''], // x2
  [/(\d) ?x$/, '$1'], // 2x
  [/(\d),(?=\d)/, '$1.'], // 1,5
  [/(\d) ?[-–] ?(?=\d)/, '$1-'], // 2 – 3
  [/(^| )1\/2(?!\d)/, '½'], // 1 1/2
  [/^(.+[^\d ]) ?x ?(\d+)$/, '$2 x $1'], // 500g x 2
  [/(\d) ?x ?(?=[\d½])/, '$1 x '], // 2x500g
  [/^an? (?=.)/, ''], // a six pack
  [/^an?$/, '1'],
  [/^half(?: an?\b|(?= ))/, '½'], // half a pound
  [/^½ dozen/, '6'],
  [/^(?:1 )?dozen/, '12'],
  [/^(few|couple|bit|lot)(?: of)?$/, 'a $1'],
  [new RegExp(`^(?=(?:${SHORT}|${MEASURE}|${HOLDER}) of)`), '1 '], // tin of
]

/** Not a decimal, which may be a price, nor "00 flour" or "2027 diary". */
const count = new RegExp(
  `^(?:(?!0|\\d{4}|\\d+\\.)${NUMBER}(?: x [1-9]\\d*)?|` +
    'a (?:few|couple|bit|lot))$',
)
/** "500g", "2 tins of", "2 x 1.5l" or "2kg bag of" */
const size = new RegExp(
  `^(\\d+ x )?(${NUMBER})[ -]?(?:x )?` +
    `(?:(${SHORT})|(${MEASURE}|${MANY})|(${HOLDER}))` +
    `( (?:${HOLDER}|${MANY}))?(?: of)?$`,
)

/** "2 tins" for "Two tins of", or null for words that are no amount. */
export function readAmount(words: string): string | null {
  const inDigits = words.replace(/[×*]/g, 'x').replace(/[a-z]+/gi, (word) => {
    const small = word.toLowerCase()
    // An l by hand is so like a 1 that some write "2L".
    return word === 'L' ? word : String(IN_WORDS.indexOf(small) + 1 || small)
  })
  const said = plainer.reduce(
    (all, [way, to]) => all.replace(way, to),
    inDigits,
  )
  if (count.test(said)) return said.replace('x', '×')
  const [, times = '', number, short, many, one, holder = ''] =
    said.match(size) ?? []
  // "2 tin foil" and "3 pot noodles" are not in tins or pots.
  if (!number || (one && number !== '1')) return null
  return (
    times.replace('x', '×') + number + (short ?? ` ${many ?? one}`) + holder
  )
}
