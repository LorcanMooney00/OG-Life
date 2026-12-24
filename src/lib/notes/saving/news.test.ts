import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { openApp } from './fakes/fakeApp'
import { fakeServer, type FakeServer } from './fakes/fakeServer'

const [alex, sam] = ['alex', 'sam']
const wait = (seconds: number) => vi.advanceTimersByTimeAsync(seconds * 1000)

let server: FakeServer
let app: ReturnType<typeof openApp>
/** Alex has seen a page of Sam's, and the one that Alex wrote on last. */
beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse('2026-12-24T09:00:00Z') })
  server = fakeServer()
  server.add(sam, 'a', 'milk')
  app = openApp(server, alex)
  app.refresh()
})
afterEach(() => void vi.useRealTimers())

const sees = (act: () => void) => {
  act()
  app.refresh()
  return app.snapshot().news
}

describe('what is news', () => {
  it('is nothing the first time the pages are read', () =>
    expect(app.snapshot().news).toEqual({}))

  it('is what they wrote, with the page as it was here', () => {
    expect(sees(() => server.change(sam, 'a', 'milk\neggs'))).toEqual({
      a: { by: sam, was: 'milk' },
    })
    // It stays the oldest that has not been seen.
    const news = sees(() => server.change(sam, 'a', 'milk\neggs\ntea'))
    expect(news).toEqual({ a: { by: sam, was: 'milk' } })
    app.read(['a'])
    expect(app.snapshot().news).toEqual({})
    expect(sees(() => {})).toEqual({})
  })

  it('is a page that is all new', () =>
    expect(sees(() => server.add(sam, 'b', 'eggs'))).toEqual({
      b: { by: sam, was: null },
    }))

  it('is not a tick, a heading, or the front', () => {
    expect(sees(() => server.change(sam, 'a', '☑ milk'))).toEqual({})
    expect(sees(() => server.change(sam, 'a', '# milk'))).toEqual({})
    expect(sees(() => server.keepAtFront('a', true))).toEqual({})
  })

  it('is no more when they have changed it back', () => {
    sees(() => server.change(sam, 'a', 'milk\neggs'))
    expect(sees(() => server.change(sam, 'a', '☑ milk'))).toEqual({})
  })

  it('is not what this person did, here or on another device', async () => {
    app.write('a', 'milk\ntea')
    await wait(3)
    expect(sees(() => server.change(alex, 'a', 'milk\ntea\njam'))).toEqual({})
    expect(sees(() => server.add(alex, 'b', 'eggs'))).toEqual({})
    expect(sees(() => server.tearOut(alex, 'b'))).toEqual({})
  })

  it('does not say whose lines are whose if both wrote elsewhere', () => {
    const news = sees(() => {
      server.change(alex, 'a', 'milk\ntea')
      server.change(sam, 'a', 'milk\ntea\neggs')
    })
    expect(news).toEqual({ a: { by: sam } })
  })

  it('is a page that they tore out', () => {
    expect(sees(() => server.tearOut(sam, 'a'))).toEqual({
      a: { by: sam, was: 'milk' },
    })
    app.read(['a'])
    expect(sees(() => {})).toEqual({})
    expect(sees(() => server.putBack('a'))).toEqual({})
  })

  it('is not one that came and went without being seen', () => {
    const news = sees(() => {
      server.add(sam, 'b', 'eggs')
      server.tearOut(sam, 'b')
    })
    expect(news).toEqual({})
  })
})

describe('news on a page that is written on here', () => {
  it('has only their lines, whatever is sent in between', async () => {
    app.write('a', 'milk\nmine')
    sees(() => server.change(sam, 'a', 'milk\neggs'))
    expect(app.page('a')!.body).toBe('milk\nmine\neggs')
    expect(app.news('a')).toEqual({ by: sam, was: 'milk\nmine' })
    app.write('a', 'milk\nmine too\neggs')
    expect(app.news('a')!.was).toBe('milk\nmine too')
    await wait(3)
    expect(sees(() => {})).toEqual({ a: { by: sam, was: 'milk\nmine too' } })
    sees(() => server.change(sam, 'a', 'milk\nmine too\neggs\njam'))
    expect(app.news('a')!.was).toBe('milk\nmine too')
  })

  it('has it when a save finds that they wrote', async () => {
    app.write('a', 'milk\nmine')
    server.change(sam, 'a', 'milk\neggs')
    await wait(3)
    expect(app.news('a')).toEqual({ by: sam, was: 'milk\nmine' })
  })

  it('takes a new page of theirs with a line of one’s own', () => {
    sees(() => server.add(sam, 'b', '☐ eggs\n☐ jam'))
    app.write('b', '☑ eggs\n☐ jam')
    expect(app.news('b')).toEqual({ by: sam, was: null })
    app.write('b', '☑ eggs\n☐ jam\n☐ mine')
    expect(app.news('b')).toEqual({ by: sam, was: '☐ mine' })
  })

  it('goes when their lines are rubbed out, or the page is torn out', () => {
    sees(() => server.change(sam, 'a', 'milk\neggs'))
    app.write('a', 'milk')
    expect(app.news('a')).toBeUndefined()
    sees(() => server.add(sam, 'b', 'tea'))
    app.tearOut('b')
    app.putBack('b')
    expect(app.news('b')).toBeUndefined()
  })

  it('is not told of a lost reply with their lines on top', async () => {
    let isLost = true
    app.network.fate = (request) => {
      if (request !== 'change' || !isLost) return 'ok'
      isLost = false
      return 'unanswered'
    }
    app.write('a', 'milk\nmine')
    await wait(2.5)
    server.change(sam, 'a', 'milk\nmine\neggs')
    await wait(20)
    expect(app.news('a')).toEqual({ by: sam, was: 'milk\nmine' })
  })
})

it('is nothing to tell when who tore a page out has no account any more', () => {
  server.tearOut(sam, 'a')
  const [page] = server.torn()
  app.receive([], [{ ...page, torn_by: null }], '2')
  expect(app.snapshot()).toMatchObject({
    notes: [],
    torn: [{ id: 'a', body: 'milk', tornBy: '' }],
    news: {},
  })
})

it('is still there after closing the app', () => {
  sees(() => server.change(sam, 'a', 'milk\neggs'))
  const again = openApp(server, alex, { device: app.device })
  expect(again.snapshot()).toEqual(app.snapshot())
  expect(again.news('a')).toEqual({ by: sam, was: 'milk' })
  expect(again.version()).toBe(server.version())
})
