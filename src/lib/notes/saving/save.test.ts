import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { openApp } from './fakes/fakeApp'
import type { Fate, Network } from './fakes/fakeClient'
import { fakeServer, type FakeServer } from './fakes/fakeServer'
import { rememberWriters } from './writers'

const [alex, sam] = ['alex', 'sam']
rememberWriters([
  { id: alex, name: 'Alex' },
  { id: sam, name: 'Sam' },
])
const wait = (seconds: number) => vi.advanceTimersByTimeAsync(seconds * 1000)

let server: FakeServer
/** What was asked of the server, in order. */
let asked: string[]
function open(network: Partial<Network> = {}) {
  const app = openApp(server, alex, {
    ...network,
    fate(request, id) {
      asked.push(request)
      return network.fate?.(request, id) ?? 'ok'
    },
  })
  app.refresh()
  return app
}
/** Longer than a torn-out page is kept. */
const aMonthPasses = () => vi.setSystemTime(Date.now() + 31 * 24 * 60 * 60_000)
/** The first request of this name goes this way, and the others arrive. */
function once(name: string, fate: Fate) {
  let isDone = false
  return (request: string): Fate => {
    if (isDone || request !== name) return 'ok'
    isDone = true
    return fate
  }
}
/** Something the other person does just before the first request of this name. */
function meanwhile(name: string, act: () => void) {
  let isDone = false
  return (request: string) => {
    if (isDone || request !== name) return
    isDone = true
    act()
  }
}

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse('2026-12-24T09:00:00Z') })
  server = fakeServer()
  asked = []
})
afterEach(() => void vi.useRealTimers())

describe('when the other person was first', () => {
  it('puts both together and tries again', async () => {
    server.add(sam, 'a', 'milk')
    const app = open()
    server.change(sam, 'a', 'milk\nbread')
    app.write('a', 'eggs\nmilk')
    await wait(3)
    expect(asked).toEqual(['change', 'read', 'change'])
    expect(server.page('a')!.body).toBe('eggs\nmilk\nbread')
    expect(app.page('a')!.body).toBe('eggs\nmilk\nbread')
    expect(app.snapshot().unsent).toEqual([])
  })

  it('keeps the page if each rubbed out what the other had left', async () => {
    server.add(sam, 'a', 'milk\neggs')
    const app = open()
    server.change(sam, 'a', 'milk')
    app.write('a', 'eggs')
    await wait(3)
    expect(server.page('a')!.body).toBe('milk')
    expect(app.page('a')!.body).toBe('milk')
    expect(app.snapshot().unsent).toEqual([])
  })

  it('is all there again if it was rubbed out bare as they wrote', async () => {
    server.add(sam, 'a', 'milk\nbread')
    const app = open()
    app.write('a', '')
    server.change(sam, 'a', 'milk\n6 loaves of bread')
    app.refresh()
    expect(app.page('a')!.body).toBe('milk\n6 loaves of bread')
    // Ticks are no reason to have it back.
    app.write('a', '')
    server.change(sam, 'a', '☑ milk\n6 loaves of bread')
    app.refresh()
    expect(app.page('a')!.body).toBe('')
  })

  it('goes on for as long as they keep writing', async () => {
    server.add(sam, 'a', 'milk')
    let n = 0
    const app = open({
      before: (request) => {
        if (request === 'change' && n < 4)
          server.change(sam, 'a', server.page('a')!.body + '\nsam ' + ++n)
      },
    })
    app.write('a', 'milk\nalex')
    await wait(3)
    expect(server.page('a')!.body.split('\n').sort()).toEqual(
      ['milk', 'alex', 'sam 1', 'sam 2', 'sam 3', 'sam 4'].sort(),
    )
  })

  it('names both when they gave the same line other words', async () => {
    server.add(sam, 'a', 'Leave by 10')
    const app = open()
    server.change(sam, 'a', 'Leave by 8')
    app.write('a', 'Leave by 9')
    await wait(3)
    expect(server.page('a')!.body).toBe('Alex: Leave by 9\nSam: Leave by 8')
  })

  it('does not send twice what was typed while a save was on its way', async () => {
    server.add(sam, 'a', 'Shop')
    const app = open({ delay: () => 1000 })
    app.write('a', 'Shop\nmil')
    await wait(2.5)
    app.write('a', 'Shop\nmilk')
    server.change(sam, 'a', 'Shop\njam')
    await wait(20)
    expect(server.page('a')!.body.split('\n').sort()).toEqual(
      ['Shop', 'jam', 'milk'].sort(),
    )
  })

  it('takes in what a list brings, on top of what is not sent yet', async () => {
    server.add(sam, 'a', 'milk')
    const app = open()
    app.write('a', 'milk\neggs')
    server.change(sam, 'a', 'milk\nbread')
    app.refresh()
    expect(app.page('a')!.body).toBe('milk\neggs\nbread')
    await wait(3)
    expect(asked).toEqual(['change'])
    expect(server.page('a')!.body).toBe('milk\neggs\nbread')
  })

  it('does not mind that they moved it to the front', async () => {
    server.add(sam, 'a', 'milk')
    const app = open()
    app.write('a', 'milk\neggs')
    server.keepAtFront('a', true)
    app.refresh()
    expect(app.page('a')).toMatchObject({ body: 'milk\neggs', front: true })
    await wait(3)
    expect(server.page('a')).toMatchObject({ body: 'milk\neggs', front: true })
  })
})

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
      asked = []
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

describe('when it is taken back while the request is on its way', () => {
  // It takes half a second to get there, and as long again to be answered.
  const slowly = { delay: () => 500 }
  const moments = [0.3, 0.7]

  it.each(moments)('is in the book after Undo, %s s later', async (later) => {
    server.add(sam, 'a', 'milk')
    const app = open(slowly)
    app.tearOut('a')
    await wait(later)
    app.putBack('a')
    expect(app.snapshot()).toMatchObject({
      notes: [{ id: 'a' }],
      unsent: ['a'],
    })
    await wait(20)
    expect(server.rows()).toMatchObject([{ id: 'a', body: 'milk' }])
    expect(app.snapshot()).toMatchObject({ notes: [{ id: 'a' }], unsent: [] })
  })

  it.each(moments)('is torn out again, %s s later', async (later) => {
    server.add(sam, 'a', 'milk')
    server.tearOut(sam, 'a')
    const app = open(slowly)
    app.putBack('a')
    await wait(later)
    app.tearOut('a')
    await wait(20)
    expect(server.rows()).toEqual([])
    expect(app.snapshot()).toMatchObject({ torn: [{ id: 'a' }], unsent: [] })
  })

  it.each(moments)('is not at the front, %s s later', async (later) => {
    server.add(sam, 'a', 'milk')
    const app = open(slowly)
    app.keepAtFront('a', true)
    await wait(later)
    app.keepAtFront('a', false)
    await wait(20)
    expect(server.page('a')!.front).toBe(false)
    expect(app.page('a')).toMatchObject({ front: false })
  })

  it('is not at the front, though a list with their words came first', async () => {
    server.add(sam, 'a', 'milk')
    const app = open(slowly)
    app.keepAtFront('a', true)
    await wait(0.3)
    app.keepAtFront('a', false)
    server.change(sam, 'a', 'milk\nbread')
    app.refresh()
    await wait(20)
    expect(server.page('a')).toMatchObject({
      body: 'milk\nbread',
      front: false,
    })
  })

  it('is torn out again, though the look after that was refused', async () => {
    server.add(sam, 'a', 'milk')
    server.tearOut(sam, 'a')
    const app = open({ ...slowly, fate: once('read', { code: '42501' }) })
    app.putBack('a')
    await wait(0.7)
    app.tearOut('a')
    await wait(20)
    expect(server.rows()).toEqual([])
    expect(app.snapshot()).toMatchObject({ torn: [{ id: 'a' }], unsent: [] })
  })

  it('is in the book when the app was closed before the answer', async () => {
    server.add(sam, 'a', 'milk')
    const app = open(slowly)
    app.tearOut('a')
    await wait(0.7)
    app.putBack('a')
    app.close()
    const again = openApp(server, alex, { device: app.device })
    await wait(20)
    expect(server.rows()).toMatchObject([{ id: 'a', body: 'milk' }])
    expect(again.snapshot()).toMatchObject({ notes: [{ id: 'a' }], unsent: [] })
  })

  it('is in the book when the answer was lost', async () => {
    server.add(sam, 'a', 'milk')
    const app = open({ ...slowly, fate: once('tear', 'unanswered') })
    app.tearOut('a')
    await wait(0.7)
    app.putBack('a')
    await wait(20)
    expect(server.rows()).toMatchObject([{ id: 'a', body: 'milk' }])
  })
})

describe('when a reply is lost', () => {
  it('finds a new page that got there and does not add it twice', async () => {
    const app = open({ fate: once('add', 'unanswered') })
    app.write('a', 'milk')
    await wait(10)
    expect(asked).toEqual(['add', 'read'])
    expect(server.rows()).toMatchObject([{ body: 'milk', version: 1 }])
    expect(app.snapshot().unsent).toEqual([])
  })

  it('sends it again when it did not get there', async () => {
    const app = open({ fate: once('add', 'lost') })
    app.write('a', 'milk')
    await wait(10)
    expect(asked).toEqual(['add', 'read', 'read torn', 'read', 'add'])
    expect(server.rows()).toMatchObject([{ body: 'milk' }])
  })

  it('does not bring back a new page that they tore out since', async () => {
    const app = open({
      fate: once('add', 'unanswered'),
      before: meanwhile('read', () => server.tearOut(sam, 'a')),
    })
    app.write('a', 'milk')
    await wait(10)
    expect(server.rows()).toEqual([])
    expect(app.page('a')).toMatchObject({ body: 'milk', tornBy: sam })
    expect(app.snapshot().unsent).toEqual([])
  })

  it('knows its own words again beside what they wrote since', async () => {
    server.add(sam, 'a', 'Shop\nbread')
    const app = open({
      fate: once('change', 'unanswered'),
      before: meanwhile('read', () =>
        server.change(sam, 'a', 'Shop\nbread\neggs\njam'),
      ),
    })
    app.write('a', 'Shop\nbread\neggs')
    await wait(2.1)
    app.write('a', 'Shop\nbread\neggs\ntea')
    await wait(20)
    expect(server.page('a')!.body.split('\n').sort()).toEqual(
      ['Shop', 'bread', 'eggs', 'jam', 'tea'].sort(),
    )
  })

  it('would rather have a line twice than not at all', async () => {
    server.add(sam, 'a', 'Shop')
    const app = open({
      fate: once('change', 'unanswered'),
      before: meanwhile('read', () => server.change(sam, 'a', 'Shop\n6 eggs')),
    })
    app.write('a', 'Shop\neggs')
    await wait(20)
    // Those can be Sam's own, or Alex's with a number before them.
    expect(server.page('a')!.body.split('\n').sort()).toEqual(
      ['Shop', 'eggs', '6 eggs'].sort(),
    )
  })

  it('brings back what they rubbed out before the reply was missed', async () => {
    server.add(sam, 'a', 'Shop\nbread')
    const app = open({
      fate: once('change', 'unanswered'),
      before: meanwhile('read', () => server.change(sam, 'a', 'Shop')),
    })
    app.write('a', 'Shop\nbread\neggs')
    await wait(20)
    // For all that can be known here, it never got there.
    expect(server.page('a')!.body).toBe('Shop\neggs')
    expect(app.page('a')!.body).toBe('Shop\neggs')
  })

  it('is not misled by what this person does on another device', async () => {
    server.add(sam, 'a', 'Shop')
    let hasSignal = false
    const phone = open({ fate: () => (hasSignal ? 'ok' : 'lost') })
    phone.write('a', 'Shop\ncandles')
    await wait(8)
    server.change(alex, 'a', 'Shop\nlemons')
    await wait(4)
    server.change(sam, 'a', 'Shop\nlemons\ntea')
    hasSignal = true
    await wait(60)
    expect(server.page('a')!.body.split('\n').sort()).toEqual(
      ['Shop', 'candles', 'lemons', 'tea'].sort(),
    )
  })

  it('knows its own words again when they only got a box since', async () => {
    const app = open({
      fate: once('add', 'unanswered'),
      before: meanwhile('read', () => server.change(sam, 'a', '☐ milk')),
    })
    app.write('a', 'milk')
    await wait(2.1)
    app.write('a', 'milk and eggs')
    await wait(20)
    expect(server.page('a')!.body).toBe('☐ milk and eggs')
  })

  it('sends a tick again, whatever they wrote in the meantime', async () => {
    server.add(sam, 'a', '☐ milk')
    const app = open({
      fate: once('change', 'lost'),
      before: meanwhile('read', () =>
        server.change(sam, 'a', '☐ milk\n☐ bread'),
      ),
    })
    app.write('a', '☑ milk')
    await wait(20)
    expect(server.page('a')!.body).toBe('☑ milk\n☐ bread')
  })

  it('knows it when it arrives late, after the app was closed', async () => {
    const app = open({ fate: () => 'lost' })
    app.write('a', 'milk')
    await wait(2.1)
    app.write('a', 'milk and eggs')
    app.close()
    const again = openApp(server, alex, {
      device: app.device,
      // It was nowhere to be found, and gets there a moment after that.
      before: meanwhile('add', () => server.add(alex, 'a', 'milk')),
    })
    await wait(10)
    expect(server.rows()).toMatchObject([{ body: 'milk and eggs' }])
    expect(again.page('a')!.body).toBe('milk and eggs')
  })

  it('has no doubts left once the page has changed', async () => {
    server.add(sam, 'a', '☐ milk')
    const app = open({ fate: once('change', 'lost') })
    app.write('a', '☐ milk\ntea')
    await wait(2.1)
    server.change(sam, 'a', '☑ milk')
    app.refresh()
    // It can't get there any more, so the tea that comes next is Sam's.
    app.write('a', '☑ milk\nbread')
    server.change(sam, 'a', '☑ milk\ntea')
    app.refresh()
    await wait(5)
    expect(server.page('a')!.body.split('\n').sort()).toEqual(
      ['☑ milk', 'bread', 'tea'].sort(),
    )
  })

  it.each(['add', 'change', 'tear', 'front', 'put back'])(
    'does not mind when the browser asks twice, for %s',
    async (request) => {
      server.add(sam, 'a', 'milk')
      const app = open({ delay: () => 500, fate: once(request, 'repeated') })
      const id = request === 'add' ? 'b' : 'a'
      app.write(id, 'milk\nLittle Wom')
      await wait(2.8)
      app.write(id, 'milk\nLittle Women')
      await wait(9)
      app.tearOut(id)
      await wait(5)
      app.putBack(id)
      await wait(5)
      app.keepAtFront(id, true)
      await wait(9)
      const page = { id, body: 'milk\nLittle Women', front: true }
      expect(server.page(id)).toMatchObject(page)
      expect(app.page(id)).toMatchObject(page)
      expect(app.snapshot().unsent).toEqual([])
    },
  )

  it('does the rest again, which does no harm', async () => {
    for (const id of ['a', 'b', 'c']) server.add(sam, id, id)
    server.tearOut(sam, 'c')
    let replies = 0
    const app = open({
      fate: (request) =>
        request !== 'read' && replies++ < 3 ? 'unanswered' : 'ok',
    })
    app.keepAtFront('a', true)
    app.tearOut('b')
    app.putBack('c')
    await wait(60)
    expect(server.page('a')!.front).toBe(true)
    expect(server.torn()).toMatchObject([{ id: 'b', torn_by: alex }])
    expect(server.page('c')!.body).toBe('c')
    expect(app.snapshot().unsent).toEqual([])
  })
})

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
      kept: true,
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
