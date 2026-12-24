import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeDevice, openApp } from './fakes/fakeApp'
import { fakeServer, type FakeServer } from './fakes/fakeServer'

const [alex, sam] = ['alex', 'sam']
const wait = (seconds: number) => vi.advanceTimersByTimeAsync(seconds * 1000)

let server: FakeServer
let device: FakeDevice
const open = () => openApp(server, alex, { device })
beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse('2026-12-24T09:00:00Z') })
  server = fakeServer()
  device = new FakeDevice()
  server.add(sam, 'a', 'milk')
})
afterEach(() => void vi.useRealTimers())

describe('closing the app and opening it again', () => {
  it('has every letter, and sends it without a page being opened', async () => {
    const app = open()
    app.refresh()
    app.write('a', 'milk\neggs')
    app.write('b', 'tea')
    app.close()
    const again = open()
    expect(again.page('a')!.body).toBe('milk\neggs')
    expect(again.page('b')!.body).toBe('tea')
    await wait(1)
    expect(server.page('a')!.body).toBe('milk\neggs')
    expect(server.page('b')!.body).toBe('tea')
  })

  it('has the newest words with no signal, also right after a save', async () => {
    const app = open()
    app.refresh()
    app.write('a', 'milk\neggs')
    await wait(3)
    app.close()
    const again = open()
    expect(again.page('a')).toMatchObject({ body: 'milk\neggs', version: 2 })
    expect(again.snapshot()).toMatchObject({ ready: true, unsent: [] })
    expect(again.version()).toBeUndefined()
  })

  it('knows what got there while it was closed', async () => {
    const app = open()
    app.refresh()
    app.write('a', 'milk\neggs')
    app.write('b', 'tea')
    await wait(2.03)
    app.close()
    await wait(60)
    server.change(sam, 'a', server.page('a')!.body + '\n6 jars')
    const again = open()
    await wait(10)
    expect(server.page('a')!.body).toBe('milk\neggs\n6 jars')
    expect(server.page('b')).toMatchObject({ body: 'tea', version: 1 })
    expect(again.snapshot().unsent).toEqual([])
  })

  it('still knows whose lines are whose on a page with news', () => {
    const app = open()
    app.refresh()
    server.change(sam, 'a', 'milk\nbread')
    app.refresh()
    app.write('a', 'milk\nbread\neggs')
    app.close()
    expect(open().news('a')).toEqual({ by: sam, was: 'milk\neggs' })
  })

  it('tears out a page that was left bare, with the words it had', async () => {
    const app = open()
    app.refresh()
    app.write('a', '')
    app.write('b', 'x')
    app.write('b', '')
    app.close()
    const again = open()
    await wait(1)
    expect(again.snapshot()).toMatchObject({ notes: [], unsent: [] })
    expect(server.torn()).toMatchObject([{ id: 'a', body: 'milk' }])
    expect(server.page('b')).toBeUndefined()
  })

  it('leaves no more behind than the list and its news', async () => {
    const app = open()
    app.refresh()
    app.write('a', 'milk\neggs')
    await wait(3)
    app.close()
    open().close()
    expect([...device.rows]).toEqual([
      ['og:cache:alex:news', '{}'],
      ['og:cache:alex:notes', expect.any(String)],
    ])
  })
})

describe('two tabs of the same person', () => {
  it('show the same page, whichever is written in', async () => {
    const [one, two] = [open(), open()]
    one.refresh()
    expect(two.snapshot()).toEqual(one.snapshot())
    one.write('a', 'milk\neggs')
    expect(two.page('a')!.body).toBe('milk\neggs')
    two.write('a', 'milk\neggs\ntea')
    expect(one.page('a')!.body).toBe('milk\neggs\ntea')
    await wait(5)
    expect(server.page('a')!.body).toBe('milk\neggs\ntea')
    for (const tab of [one, two]) {
      expect(tab.snapshot()).toMatchObject({ unsent: [], news: {} })
      expect(tab.page('a')!.version).toBe(server.page('a')!.version)
    }
    server.change(sam, 'a', 'milk\neggs\ntea\njam')
    one.refresh()
    expect(two.news('a')).toEqual({ by: sam, was: 'milk\neggs\ntea' })
    two.read(['a'])
    expect(one.snapshot().news).toEqual({})
  })

  it('lose nothing when one sends what is still written in the other', async () => {
    const [one, two] = [open(), open()]
    one.refresh()
    one.network.delay = two.network.delay = () => 1000
    one.write('a', 'milk\neg')
    // The other tab sends it, as it has the connection first.
    one.flush()
    await wait(0.5)
    one.write('a', 'milk\neggs')
    two.write('b', 'tea')
    await wait(30)
    expect(server.page('a')!.body).toBe('milk\neggs')
    expect(server.page('b')!.body).toBe('tea')
    expect(one.snapshot().unsent).toEqual([])
    expect(two.snapshot().unsent).toEqual([])
  })

  it('send what the other one had no time for', async () => {
    const [one, two] = [open(), open()]
    one.refresh()
    one.write('a', 'milk\neggs')
    one.close()
    two.refresh()
    await wait(3)
    expect(server.page('a')!.body).toBe('milk\neggs')
  })

  it('do not go back to a list from before the other one saved', async () => {
    const [one, two] = [open(), open()]
    one.refresh()
    const [rows, torn] = [server.rows(), server.torn()]
    one.write('a', 'milk\neggs')
    await wait(3)
    two.receive(rows, torn, 'before')
    expect(one.page('a')!.body).toBe('milk\neggs')
    expect(two.page('a')!.body).toBe('milk\neggs')
  })

  it.each(['ok', 'unanswered'] as const)(
    'know their words again if the other wrote over what was asked, and it is %s',
    async (fate) => {
      const [one, two] = [open(), open()]
      one.refresh()
      let isFirst = true
      one.network.fate = () => {
        const now = isFirst ? fate : 'ok'
        isFirst = false
        return now
      }
      one.network.delay = () => 1000
      one.write('a', 'milk\nLittle Wom')
      one.flush()
      await wait(0.5)
      // Browsers tell each other a moment later, and this letter came before that.
      const key = 'og:draft:alex:a'
      const { tried, ...draft } = JSON.parse(device.rows.get(key)!)
      expect(tried.body).toBe('milk\nLittle Wom')
      const body = 'milk\nLittle Women'
      device.write(key, JSON.stringify({ ...draft, body, edits: 2 }))
      await wait(30)
      expect(server.page('a')!.body).toBe(body)
      expect(two.page('a')!.body).toBe(body)
    },
  )

  it('keep what someone else wrote that the other had not heard of yet', async () => {
    const [one, two] = [open(), open()]
    one.refresh()
    one.write('a', 'milk\nbrea')
    const key = 'og:draft:alex:a'
    const early = JSON.parse(device.rows.get(key)!)
    server.change(sam, 'a', 'eggs\nmilk')
    two.refresh()
    const next = { ...early, body: 'milk\nbread', edits: 2 }
    device.write(key, JSON.stringify(next))
    const both = 'eggs\nmilk\nbread'
    expect(one.page('a')!.body).toBe(both)
    expect(two.page('a')!.body).toBe(both)
    expect(JSON.parse(device.rows.get(key)!).body).toBe(both)
    await wait(30)
    expect(server.page('a')!.body).toBe(both)
  })

  it('send nothing in the middle of a word that is written in the other', async () => {
    const [one, two] = [open(), open()]
    one.refresh()
    one.network.delay = two.network.delay = () => 500
    one.write('a', 'milk\nW')
    await wait(2.2)
    // The first letter is on its way, and both will hear that it is there.
    for (const word of ['Wo', 'Wom', 'Wome', 'Women']) {
      one.write('a', 'milk\n' + word)
      await wait(1.5)
      expect(server.page('a')!.body).toBe('milk\nW')
    }
    await wait(3)
    expect(server.page('a')!.body).toBe('milk\nWomen')
  })

  it('stand by what was written last, when the other did not know of it', async () => {
    const [one, two] = [open(), open()]
    one.refresh()
    one.write('a', 'milk\neg')
    const key = 'og:draft:alex:a'
    const early = device.rows.get(key)!
    one.write('a', 'milk\neggs')
    // Browsers tell each other a moment later. Here comes what is too old.
    two.write('b', 'tea')
    device.write(key, early)
    expect(one.page('a')!.body).toBe('milk\neggs')
    expect(JSON.parse(device.rows.get(key)!).body).toBe('milk\neggs')
    expect(two.page('a')!.body).toBe('milk\neggs')
  })
})

describe('a device that is full', () => {
  it('gives up lists before a letter is lost, and no more than it must', () => {
    const app = open()
    app.refresh()
    // Half-written words are kept beside them, and nobody else has those.
    for (const name of ['jotted', 'agenda', 'month'])
      device.rows.set('og:cache:alex:' + name, 'x'.repeat(1000))
    device.room = 3500
    app.write('a', 'milk\n' + 'y'.repeat(700))
    expect([...device.rows.keys()]).toEqual([
      'og:cache:alex:news',
      'og:cache:alex:jotted',
      'og:cache:alex:month',
      'og:draft:alex:a',
    ])
    app.close()
    expect(open().page('a')!.body).toHaveLength(705)
  })

  it('has its list again once there is room', async () => {
    const app = open()
    app.refresh()
    const list = device.rows.get('og:cache:alex:notes')!
    device.room = 700
    app.write('a', 'milk\n' + 'y'.repeat(300))
    expect(device.rows.has('og:cache:alex:notes')).toBe(false)
    device.room = Infinity
    app.write('a', 'milk')
    app.refresh()
    expect(device.rows.get('og:cache:alex:notes')).toBe(list)
  })

  it('still sends what it has no room for', async () => {
    const app = open()
    app.refresh()
    device.room = 100
    app.write('a', 'milk\neggs')
    expect(app.page('a')!.body).toBe('milk\neggs')
    await wait(3)
    expect(server.page('a')!.body).toBe('milk\neggs')
    expect(app.page('a')!.body).toBe('milk\neggs')
    expect(app.snapshot().unsent).toEqual([])
  })
})

it('forgets everything when someone signs out', async () => {
  const app = open()
  app.refresh()
  app.network.delay = () => 1000
  app.write('a', 'milk\neggs')
  app.flush()
  await wait(1)
  app.pages.clear()
  app.outbox.clear()
  expect(app.snapshot()).toMatchObject({ ready: false, notes: [], unsent: [] })
  await wait(10)
  expect([...device.rows.keys()]).toEqual([])
  expect(app.snapshot().notes).toEqual([])
})

describe('the first start after the pages got a book', () => {
  const keep = (...entries: object[]) =>
    device.rows.set('og:cache:alex:space', JSON.stringify({ entries }))
  /** As it was kept before pages were counted and signed. */
  function oldRow(id: string) {
    const { created_by, created_at, body } = server
      .rows()
      .find((row) => row.id === id)!
    return { id, created_by, created_at, body, due_at: null, done: false }
  }

  it('has them before any list came in, and writes over nothing', async () => {
    server.add(sam, 'b', 'Ring the vet\nabout Biscuit')
    // It had one line less here when the server began to count.
    keep(oldRow('a'), { ...oldRow('b'), body: 'Ring the vet' })
    const app = open()
    expect(app.snapshot()).toMatchObject({ ready: true, news: {}, unsent: [] })
    expect(app.snapshot().notes).toHaveLength(2)
    app.write('b', 'Ring the vet\nat 10')
    await wait(5)
    const lines = server.page('b')!.body.split('\n').sort()
    expect(lines).toEqual(['Ring the vet', 'about Biscuit', 'at 10'])
    expect(app.snapshot().unsent).toEqual([])
  })

  it('still has them when what they were kept with is written anew', () => {
    const reminder = { ...oldRow('a'), id: 'r', due_at: '2026-12-26T09:00Z' }
    keep(oldRow('a'), reminder)
    open().close()
    keep()
    expect(
      open()
        .snapshot()
        .notes.map(({ id }) => id),
    ).toEqual(['a'])
  })

  it('has no news of what is as it was, and does of the rest', async () => {
    server.add(sam, 'b', 'tea')
    keep(oldRow('a'), oldRow('b'))
    await wait(60)
    server.change(sam, 'b', 'tea\nhoney')
    const app = open()
    app.refresh()
    expect(app.snapshot().news).toEqual({ b: { by: sam, was: 'tea' } })
  })

  it('does not take an empty list for all there is', () => {
    keep()
    expect(open().snapshot().ready).toBe(false)
  })
})
