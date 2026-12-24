import { describe, expect, it } from 'vitest'
import { aisleBrands } from './aisleBrands'
import { aisleOf } from './aisleOf'
import { aisleWords } from './aisleWords'

describe('the aisle that something is in', () => {
  it('is the one that the word is listed under', () => {
    for (const lists of [aisleWords, aisleBrands])
      for (const [aisle, words] of Object.entries(lists))
        for (const word of words.split(','))
          expect(`${word.trim()}: ${aisleOf(word)}`).toBe(
            `${word.trim()}: ${aisle}`,
          )
  })

  it.each([
    ['Ice cream', 'frozen'],
    ['Peanut butter', 'breakfast'],
    ['Butter beans', 'cupboard'],
    ['Coconut milk', 'cupboard'],
    ['Cream crackers', 'snacks'],
    ['Dishwasher salt', 'household'],
    ['Bath salts', 'toiletries'],
    ['Red peppers', 'produce'],
    ['Black pepper', 'cupboard'],
  ])('goes by all of "%s": %s', (written, aisle) =>
    expect(aisleOf(written)).toBe(aisle),
  )

  it.each([
    ['Chicken soup', 'cupboard'],
    ['Milk chocolate', 'snacks'],
    ['Chocolate milk', 'dairy'],
    ['Orange juice', 'drinks'],
    ['Apple tart', 'bakery'],
    ['White wine vinegar', 'cupboard'],
    ['Chocolate chip cookies', 'snacks'],
    ['Tomato and basil soup', 'cupboard'],
    ['Beef tomatoes', 'produce'],
  ])(
    'takes the last word of "%s" to be the thing itself: %s',
    (written, aisle) => expect(aisleOf(written)).toBe(aisle),
  )

  it.each([
    ['Fanta orange', 'drinks'],
    ['Weetabix chocolate', 'breakfast'],
    ['Yoghurt strawberry', 'dairy'],
    ['Juice (apple)', 'drinks'],
    ['Soup - tomato', 'cupboard'],
  ])('takes what else "%s" says to be the flavour: %s', (written, aisle) =>
    expect(aisleOf(written)).toBe(aisle),
  )

  it.each([
    ['Chicken for the stir fry', 'meat'],
    ['Tuna in brine', 'cupboard'],
    ['Crackers for cheese', 'snacks'],
    ['Food for the dog', 'pets'],
  ])('knows what "%s" is about: %s', (written, aisle) =>
    expect(aisleOf(written)).toBe(aisle),
  )

  it.each([
    ['Frozen berries', 'frozen'],
    ['Tin of tomatoes', 'cupboard'],
    ['Dried apricots', 'cupboard'],
    ['Dried dog food', 'pets'],
    ['Tin foil', 'household'],
    ['Can of Coke', 'drinks'],
    ['Baby shampoo', 'baby'],
    ['Baby potatoes', 'produce'],
    ['Hot dog buns', 'bakery'],
    ['Pineapple in juice', 'cupboard'],
    ['Fresh tomato soup', 'chilled'],
  ])('sees how "%s" is kept, or whose it is: %s', (written, aisle) =>
    expect(aisleOf(written)).toBe(aisle),
  )

  it('does not mind how it is written', () => {
    for (const written of ['TOMATO', '4 tomatoes', ' tomatos ', 'Brocolli'])
      expect(aisleOf(written)).toBe('produce')
    for (const written of ['Loaf', '2 loaves', 'Crumpet', 'Eclairs'])
      expect(aisleOf(written)).toBe('bakery')
    for (const written of ['Yogurt', 'creme fraiche', "goat's cheese"])
      expect(aisleOf(written)).toBe('dairy')
    for (const written of ['Clingfilm', 'cling film', 'tinfoil'])
      expect(aisleOf(written)).toBe('household')
  })

  it('says so when it does not know', () => {
    for (const written of ['', '  ', '123', '🎂', 'Lotto ticket'])
      expect(aisleOf(written)).toBe('other')
  })
})
