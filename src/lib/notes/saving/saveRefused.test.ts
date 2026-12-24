import { describe, expect, it } from 'vitest'
import { alex, asked, open, sam, server, wait } from './fakes/fakeSetting'

describe('when the server refuses', () => {
  const long = 'x'.repeat(20_001)

  it('says why, keeps the words, and tries again with the next change', async () => {
    server.add(sam, 'a', 'milk')
    const app = open()
    app.write('a', long)
    await wait(3)
    expect(app.outbox.snapshot()).toMatchObject({
      pending: 0,
      rejected: '“' + 'x'.repeat(39) + '…”',
      reason: 'That page is too long to save.',
      kept: 'a',
    })
    expect(app.page('a')!.body).toBe(long)
    expect(app.snapshot()).toMatchObject({ unsent: ['a'], refused: ['a'] })
    await wait(60)
    expect(asked).toEqual(['change'])
    app.write('a', long.slice(1))
    expect(app.snapshot()).toMatchObject({ unsent: ['a'], refused: [] })
    await wait(3)
    expect(server.page('a')!.body).toBe(long.slice(1))
    expect(app.snapshot().unsent).toEqual([])
    expect(app.outbox.snapshot().rejected).toBeNull()
  })

  it('still does the rest of what was done to the page', async () => {
    server.add(sam, 'a', 'milk')
    const app = open()
    app.write('a', long)
    app.keepAtFront('a', true)
    await wait(10)
    expect(server.page('a')).toMatchObject({ body: 'milk', front: true })
    app.tearOut('a')
    await wait(10)
    expect(server.torn()).toMatchObject([{ body: 'milk' }])
    expect(app.page('a')).toMatchObject({ body: long, tornBy: alex })
    await wait(60)
    expect(app.outbox.snapshot().pending).toBe(0)
  })

  it('does not hold up other pages, nor grow with every try', async () => {
    const app = open({
      fate: (request) => (request === 'add' ? { code: 'P0001' } : 'ok'),
    })
    server.add(sam, 'b', 'bread')
    app.refresh()
    app.write('a', 'milk')
    app.write('b', 'bread\neggs')
    await wait(10)
    expect(server.page('b')!.body).toBe('bread\neggs')
    expect(app.page('a')!.body).toBe('milk')
    expect(app.snapshot().unsent).toEqual(['a'])
  })
})
