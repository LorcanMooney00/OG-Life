import { describe, expect, it } from 'vitest'
import type { ShoppingItem } from '../../types'
import { persistShoppingChange } from './database'
import { fakeDatabase, item } from './fakeDatabase'
import { circle, crossOut, uncircle, write } from './list'

const long = '2026-01-01T10:00:00Z'
const old = (name: string, changes?: Partial<ShoppingItem>) =>
  item({
    id: name,
    name,
    purchased: true,
    createdAt: long,
    boughtAt: long,
    ...changes,
  })
const here = [old('Rice'), old('Oil'), old('Carrots')]
const without = (...ids: string[]) => here.filter(({ id }) => !ids.includes(id))

describe('when the other person was quicker, and this phone has not heard', () => {
  it('writes a word again that they rubbed out', async () => {
    const { client, names, toGet, row } = fakeDatabase(without('Rice', 'Oil'))
    const next = write(here, [
      { name: 'oil', quantity: null },
      { name: 'rice', quantity: '3' },
      { name: 'Candles', quantity: null },
    ])
    await persistShoppingChange(client, 'me', here, next)
    expect(toGet().sort()).toEqual(['Candles', 'Oil', 'Rice'])
    expect(names()).toHaveLength(4)
    expect(row('Rice')).toMatchObject({ quantity: '3', created_by: 'me' })
  })

  it('keeps what was bought here, but not a word that is off the list', async () => {
    const { client, names } = fakeDatabase([])
    const milk = item({ id: 'Milk' })
    await persistShoppingChange(client, 'me', [milk], crossOut([milk], 'Milk'))
    expect(names()).toEqual(['Milk'])
    const circled = circle(here, 'Rice')
    await persistShoppingChange(
      client,
      'me',
      circled,
      uncircle(circled, 'Rice'),
    )
    expect(names()).toEqual(['Milk'])
  })

  it('does not rub out what they have circled', async () => {
    const { client, names, toGet } = fakeDatabase(circle(here, 'Carrots'))
    await persistShoppingChange(client, 'me', here, [])
    expect(toGet()).toEqual(['Carrots'])
    // And Undo brings back the others, though that one is still there.
    await persistShoppingChange(client, 'me', [], here)
    expect(names().sort()).toEqual(['Carrots', 'Oil', 'Rice'])
    expect(toGet()).toEqual(['Carrots'])
  })

  it('does not lose what they bought when it is taken off here', async () => {
    const milk = item({ id: 'Milk' })
    const { client, names } = fakeDatabase(crossOut([milk], 'Milk'))
    await persistShoppingChange(client, 'me', [milk], [])
    expect(names()).toEqual(['Milk'])
  })
})

it('takes an old word that Undo brings back for neither bought nor written today', async () => {
  const { client, row } = fakeDatabase([])
  const [today] = crossOut([item({ id: 'Milk' })], 'Milk')
  await persistShoppingChange(client, 'me', [], [old('Rice'), today])
  expect(row('Rice')).toMatchObject({ sort_order: 0, created_at: long })
  expect(row('Milk')).toMatchObject({ purchased: true, sort_order: 1 })
})
