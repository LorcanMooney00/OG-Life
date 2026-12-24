import { describe, expect, it } from 'vitest'
import { MAX_ITEM_NAME, readLine } from './readLine'

/** "Milk: 2" for two of them, and "Milk" when nothing was said. */
const read = (text: string) =>
  readLine(text).map(({ name, quantity }) =>
    quantity ? `${name}: ${quantity}` : name,
  )

describe('how many there are to get', () => {
  it.each([
    '2 milk',
    '2x milk',
    '2 x milk',
    'x2 milk',
    'milk x2',
    'milk x 2',
    'milk × 2',
    'milk (2)',
    'Milk - 2',
    'two milk',
    '  2   milk ',
  ])('finds two in "%s"', (line) =>
    expect(readLine(line)).toEqual([{ name: 'Milk', quantity: '2' }]),
  )

  it.each([
    ['eggs 12', 'Eggs: 12'],
    ['a dozen eggs', 'Eggs: 12'],
    ['half a dozen eggs', 'Eggs: 6'],
    ['a cucumber', 'Cucumber: 1'],
    ['half a melon', 'Melon: ½'],
    ['2-3 onions', 'Onions: 2-3'],
    ['a few bananas', 'Bananas: a few'],
    ['500g mince', 'Mince: 500g'],
    ['mince 500 g', 'Mince: 500g'],
    ['2 x 500g mince', 'Mince: 2 × 500g'],
    ['500g mince x2', 'Mince: 2 × 500g'],
    ['coke 6x330ml', 'Coke: 6 × 330ml'],
    ['2kg potatoes', 'Potatoes: 2kg'],
    ['2kg bag of spuds', 'Spuds: 2kg bag'],
    ['1.5l milk', 'Milk: 1.5l'],
    ['1,5l milk', 'Milk: 1.5l'],
    ['2L milk', 'Milk: 2L'],
    ['1 1/2 lb mince', 'Mince: 1½lb'],
    ['half a pound of rashers', 'Rashers: ½ pound'],
    ['2 tins of tomatoes', 'Tinned tomatoes: 2'],
    ['4 x 400g tins of Tomatoes', 'Tinned tomatoes: 4 × 400g'],
    ['2 tins of San Marzano tomatoes', 'Tinned San Marzano tomatoes: 2'],
    ['jar of peppers', 'Jarred peppers: 1'],
    ['2 cans of coke', 'Coke: 2 cans'],
    ['jar of honey', 'Honey: 1 jar'],
    ['2 bags spinach', 'Spinach: 2 bags'],
    ['Tin of beans', 'Beans: 1 tin'],
    ['a bag of oranges', 'Oranges: 1 bag'],
    ['3 packs of crisps', 'Crisps: 3 packs'],
    ['6 pack of beer', 'Beer: 6 pack'],
    ['Tayto (6 pack)', 'Tayto: 6 pack'],
  ])('%s', (line, thing) => expect(read(line)).toEqual([thing]))
})

describe('a number that belongs to the name', () => {
  it.each([
    ...[
      '7up',
      '7 up',
      '2% milk',
      '100% orange juice',
      '00 flour',
      '2027 diary',
    ],
    ...['WD40', 'WD 40', 'Omega 3', 'Vitamin B12', 'Vitamin B 12', 'Heinz 57'],
    ...['Factor 50', 'SPF 50 sun cream', 'No7 cream', 'No 7 cream'],
    ...['Size 4 nappies', 'Nappies size 4', 'AA batteries', 'Heineken 0.0'],
    ...['3 in 1 oil', '5 a day', '90 minute pizza', 'Pizza for 2'],
    ...['Coke Zero', 'After Eight', 'Tin foil', 'Bag for life', 'iPhone cable'],
    ...['Mac and cheese', '2 milk and 3 bread', 'Milk (for Nana)'],
  ])('leaves "%s" whole', (line) =>
    expect(readLine(line)).toEqual([{ name: line, quantity: null }]),
  )

  it.each([
    ['4 AA batteries', 'AA batteries: 4'],
    ['2 7 up', '7 up: 2'],
    ['2 x 2% milk', '2% milk: 2'],
    ['2 x 00 flour', '00 flour: 2'],
    ['omega 3 x 2', 'Omega 3: 2'],
    ['nappies size 4 x2', 'Nappies size 4: 2'],
    ['2 sliced pans', 'Sliced pans: 2'],
    ['3 pot noodles', 'Pot noodles: 3'],
    ['2 bags for life', 'Bags for life: 2'],
    ['2 M&Ms', 'M&Ms: 2'],
  ])('still counts "%s"', (line, thing) => expect(read(line)).toEqual([thing]))
})

describe('several things at once', () => {
  it.each([
    ['2 milk, bread;500g mince\nham', 'Milk: 2|Bread|Mince: 500g|Ham'],
    ['mac and cheese, bread, and eggs', 'Mac and cheese|Bread|Eggs'],
    ['1,5l milk,eggs', 'Milk: 1.5l|Eggs'],
    ['fruit (apples, pears), milk', 'Fruit (apples, pears)|Milk'],
    ['milk, 2 Milk, MILK', 'Milk: 2'],
    ['2 milk, 3 milk', 'Milk: 2'],
    ['mince, 500g, eggs, a dozen', 'Mince: 500g|Eggs: 12'],
    ['2 milk, milk, 3', 'Milk: 2'],
    ['tomatoes, 2 tins, 6 tomatoes', 'Tinned tomatoes: 2|Tomatoes: 6'],
    ['Dairy:\n- Milk\n- Eggs: 6\nBakery:\nBread', 'Milk|Eggs: 6|Bread'],
  ])('%s', (line, things) => expect(read(line).join('|')).toBe(things))

  it('drops the marks a pasted list has before each thing', () => {
    const marks = '-,*,•,1.,2),[ ],[x],- [ ],☐,☑,✓'.split(',')
    for (const mark of marks) {
      expect(read(`${mark} milk`)).toEqual(['Milk'])
      expect(read(`${mark} 2 x milk`)).toEqual(['Milk: 2'])
    }
    expect(read('1. Milk\r\n2. 7up\r\n\r\n3. Eggs')).toHaveLength(3)
  })

  it('leaves out what is empty', () =>
    expect(read(' , ;\n- \n-----\n☐\n...\n')).toEqual([]))
})

describe('whatever is typed', () => {
  it('keeps to what the database takes, in whole letters', () => {
    expect(readLine('x'.repeat(900))[0].name).toHaveLength(MAX_ITEM_NAME)
    const [{ name }] = readLine('🥑'.repeat(900))
    expect([...name]).toEqual(Array(MAX_ITEM_NAME).fill('🥑'))
  })

  it('never throws, and is quick with a long list', () => {
    const odd = [
      '',
      '(',
      'x',
      'x2',
      'a',
      'of',
      '2 x',
      '½ ½',
      '1/0',
      '__proto__',
    ]
    for (const text of odd) {
      expect(() => readLine(text)).not.toThrow()
      expect(() => readLine((text + ' ').repeat(50_000))).not.toThrow()
    }
    const lines = Array.from({ length: 500 }, (_, i) => `- 2 x thing no ${i}`)
    const start = performance.now()
    expect(readLine(lines.join('\n'))).toHaveLength(500)
    expect(performance.now() - start).toBeLessThan(500)
  })
})
