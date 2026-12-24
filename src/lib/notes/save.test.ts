import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { openApp } from './fakeApp'
import type { Fate, Network } from './fakeClient'
import { fakeServer, type FakeServer } from './fakeServer'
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
    fate(request) {
      asked.push(request)
      return network.fate?.(request) ?? 'ok'
    },
  })
  app.refresh()
  return app
}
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
    vi.setSystemTime(Date.now() + 31 * 24 * 60 * 60_000)
    expect(server.torn()).toEqual([])
    app.network.fate = () => 'ok'
    void app.outbox.flush(true)
    await wait(10)
    expect(server.page('a')).toMatchObject({ body: 'milk\neggs', front: true })
    expect(app.snapshot().unsent).toEqual([])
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
    expect(asked).toEqual(['add', 'read', 'read torn', 'add'])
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

  it('knows its own words again under what they wrote since', async () => {
    server.add(sam, 'a', 'Shop\nbread')
    const app = open({
      fate: once('change', 'unanswered'),
      before: meanwhile('read', () =>
        server.change(sam, 'a', 'Shop\nbread\n6 eggs\njam'),
      ),
    })
    app.write('a', 'Shop\nbread\neggs')
    await wait(2.1)
    app.write('a', 'Shop\nbread\neggs\ntea')
    await wait(20)
    expect(server.page('a')!.body.split('\n').sort()).toEqual(
      ['Shop', 'bread', '6 eggs', 'jam', 'tea'].sort(),
    )
  })

  it('does not bring back what they rubbed out since', async () => {
    server.add(sam, 'a', 'Shop\nbread')
    const app = open({
      fate: once('change', 'unanswered'),
      before: meanwhile('read', () => server.change(sam, 'a', 'Shop')),
    })
    app.write('a', 'Shop\nbread\neggs')
    await wait(20)
    expect(server.page('a')!.body).toBe('Shop')
    expect(app.page('a')!.body).toBe('Shop')
  })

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
    expect(app.isUnsent('a')).toBe(true)
    await wait(60)
    expect(asked).toEqual(['change'])
    app.write('a', long.slice(1))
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
