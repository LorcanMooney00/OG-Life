import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  alex,
  asked,
  meanwhile,
  open,
  sam,
  server,
  wait,
} from './fakes/fakeSetting'

/** Longer than a torn-out page is kept. */
const aMonthPasses = () => vi.setSystemTime(Date.now() + 31 * 24 * 60 * 60_000)

describe('when the other person tore it out', () => {
  beforeEach(() => server.add(sam, 'a', 'milk'))

  it('puts it back with what was written here', async () => {
    const app = open()
    app.write('a', 'milk\neggs')
    server.tearOut(sam, 'a')
    app.refresh()
    expect(app.snapshot()).toMatchObject({ torn: [], notes: [{ id: 'a' }] })
    await wait(3)
    expect(asked).toEqual(['put back', 'read', 'change'])
    expect(server.page('a')).toMatchObject({
      body: 'milk\neggs',
      created_by: sam,
    })
  })

  it('finds that out by itself as well', async () => {
    const app = open()
    server.tearOut(sam, 'a')
    app.write('a', 'milk\neggs')
    await wait(3)
    expect(server.page('a')!.body).toBe('milk\neggs')
    expect(app.snapshot().unsent).toEqual([])
  })

  it('lets it go when it was only ticked or put at the front here', async () => {
    const app = open()
    server.tearOut(sam, 'a')
    app.write('a', '☑ milk')
    app.keepAtFront('a', true)
    await wait(3)
    expect(server.rows()).toEqual([])
    expect(app.snapshot()).toMatchObject({ notes: [], unsent: [] })
    expect(app.page('a')).toMatchObject({ body: 'milk', tornBy: sam })
  })

  it('forgets a tick from between putting it back and tearing it out', async () => {
    server.tearOut(sam, 'a')
    const app = open({ fate: () => 'lost' })
    app.putBack('a')
    app.write('a', '☑ milk')
    app.tearOut('a')
    app.network.fate = () => 'ok'
    await wait(60)
    expect(app.page('a')).toMatchObject({ body: 'milk', tornBy: sam })
    expect(app.snapshot()).toMatchObject({ notes: [], unsent: [] })
    expect(server.torn()).toMatchObject([{ body: 'milk', torn_by: sam }])
  })

  it('is content when both tore it out', async () => {
    const app = open()
    server.tearOut(sam, 'a')
    app.tearOut('a')
    await wait(3)
    expect(server.torn()).toMatchObject([{ torn_by: sam }])
    expect(app.snapshot().unsent).toEqual([])
  })

  it('adds it again when it is nowhere any more', async () => {
    const app = open()
    server.keepAtFront('a', true)
    app.refresh()
    server.tearOut(sam, 'a')
    app.network.fate = () => 'lost'
    app.write('a', 'milk\neggs')
    await wait(3)
    aMonthPasses()
    expect(server.torn()).toEqual([])
    app.network.fate = () => 'ok'
    void app.outbox.flush(true)
    await wait(10)
    expect(server.page('a')).toMatchObject({ body: 'milk\neggs', front: true })
    expect(app.snapshot().unsent).toEqual([])
  })

  it('finds it when they put it back between two looks for it', async () => {
    const app = open({
      before: meanwhile('read torn', () => server.putBack('a')),
    })
    server.tearOut(sam, 'a')
    app.write('a', 'milk\neggs')
    await wait(3)
    expect(asked).toEqual(['change', 'read', 'read torn', 'read', 'change'])
    expect(server.page('a')!.body).toBe('milk\neggs')
  })

  it('puts both together when both add a page again', async () => {
    const add = () => server.add(sam, 'a', 'milk\nbread')
    const app = open({ before: meanwhile('add', add) })
    server.tearOut(sam, 'a')
    aMonthPasses()
    app.write('a', 'oat milk')
    await wait(10)
    expect(server.page('a')!.body).toBe('oat milk\nbread')
    expect(app.page('a')!.body).toBe('oat milk\nbread')
  })

  it('keeps words of a page that is nowhere and torn out here too', async () => {
    const app = open({ fate: () => 'lost' })
    server.tearOut(sam, 'a')
    app.write('a', 'milk\neggs')
    app.tearOut('a')
    aMonthPasses()
    app.network.fate = () => 'ok'
    void app.outbox.flush(true)
    await wait(10)
    expect(server.torn()).toMatchObject([{ body: 'milk\neggs', torn_by: alex }])
    expect(app.snapshot()).toMatchObject({ notes: [], unsent: [] })
  })

  describe('and changes their mind between any two looks for it', () => {
    /** From the third request on, up to this one. */
    const openUpTo = (last: number) =>
      open({
        before() {
          if (asked.length < 3 || asked.length > last) return
          if (server.page('a')) server.tearOut(sam, 'a')
          else server.putBack('a')
        },
      })

    it('has every line once, however it comes back', async () => {
      const app = openUpTo(5)
      app.write('a', 'milk\neggs')
      app.flush()
      await wait(1)
      server.change(sam, 'a', 'milk\neggs\nbread')
      server.tearOut(sam, 'a')
      asked.length = 0
      app.write('a', 'milk\neggs\ntea')
      await wait(10)
      expect(asked.slice(2, 6)).toEqual(['read torn', 'read', 'add', 'read'])
      expect(server.page('a')!.body.split('\n').sort()).toEqual(
        ['milk', 'eggs', 'bread', 'tea'].sort(),
      )
    })

    it('adds it beside the copy that is torn out', async () => {
      const app = openUpTo(4)
      server.tearOut(sam, 'a')
      app.write('a', 'milk\neggs')
      await wait(10)
      const words = 'milk\neggs'
      expect(server.page('a')).toMatchObject({ body: words, version: 2 })
      expect(server.torn()).toMatchObject([{ body: 'milk', torn_by: sam }])
      app.write('a', words + '\ntea')
      await wait(3)
      expect(server.page('a')).toMatchObject({ created_by: alex, version: 3 })
      expect(app.snapshot().unsent).toEqual([])
    })
  })

  it('leaves a page in the book that they wrote on in the meantime', async () => {
    const app = open()
    server.change(sam, 'a', 'milk\nbread')
    app.tearOut('a')
    await wait(3)
    expect(server.page('a')!.body).toBe('milk\nbread')
    expect(app.snapshot()).toMatchObject({ torn: [], unsent: [] })
    expect(app.news('a')).toEqual({ by: sam, was: 'milk' })
  })

  it('tears it out if they only ticked something', async () => {
    const app = open()
    server.change(sam, 'a', '☑ milk')
    app.tearOut('a')
    await wait(3)
    expect(server.torn()).toMatchObject([{ body: '☑ milk', torn_by: alex }])
  })
})
