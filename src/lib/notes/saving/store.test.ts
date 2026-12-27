import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeDevice, openApp } from './fakes/fakeApp'
import { fakeServer, type FakeServer } from './fakes/fakeServer'

const [alex, sam] = ['alex', 'sam']
const wait = (seconds: number) => vi.advanceTimersByTimeAsync(seconds * 1000)

let server: FakeServer
let asked: string[]
const open = () => {
  const app = openApp(server, alex, {
    before: (request) => void asked.push(request),
  })
  app.refresh()
  return app
}

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse('2026-12-24T09:00:00Z') })
  server = fakeServer()
  asked = []
})
afterEach(() => void vi.useRealTimers())

describe('writing', () => {
  it('is on the page at once and on the server a moment after', async () => {
    const app = open()
    app.write('a', 'milk')
    expect(app.page('a')).toMatchObject({
      body: 'milk',
      creator: alex,
      signed: { [alex]: '2026-12-24T09:00:00.000Z' },
    })
    expect(app.isUnsent('a')).toBe(true)
    await wait(1.9)
    expect(asked).toEqual([])
    await wait(0.2)
    expect(server.page('a')).toMatchObject({ body: 'milk', created_by: alex })
    expect(app.isUnsent('a')).toBe(false)
    expect(app.version()).toBeUndefined()
  })

  it('waits for the last letter, but not longer than ten seconds', async () => {
    const app = open()
    let body = ''
    for (let i = 0; i < 24; i++) {
      app.write('a', (body += 'x'))
      await wait(1)
    }
    expect(asked).toEqual(['add', 'change'])
    await wait(2)
    expect(asked).toEqual(['add', 'change', 'change'])
    expect(server.page('a')!.body).toBe(body)
  })

  it('has one change waiting for a page, however long there is no signal', async () => {
    const app = open()
    app.network.fate = () => 'lost'
    for (let i = 1; i < 30; i++) {
      app.write('a', 'x'.repeat(i))
      app.write('b', 'y'.repeat(i))
      await wait(3)
    }
    expect(app.outbox.snapshot()).toMatchObject({ pending: 2, waiting: true })
    // The next words take all of it with them once there is one.
    app.network.fate = () => 'ok'
    app.write('a', 'x'.repeat(30))
    await wait(6)
    expect(server.page('a')!.body).toBe('x'.repeat(30))
    expect(server.page('b')!.body).toBe('y'.repeat(29))
    expect(app.outbox.snapshot()).toMatchObject({ pending: 0, waiting: false })
  })

  it('goes at once when the page is left or the app is hidden', async () => {
    const app = open()
    app.write('a', 'milk')
    app.flush()
    await wait(0.1)
    expect(server.page('a')!.body).toBe('milk')
    // Also what is written while the last of it is still on its way.
    app.write('a', 'milk and')
    app.flush()
    app.write('a', 'milk and eggs')
    app.flush()
    await wait(0.1)
    expect(server.page('a')!.body).toBe('milk and eggs')
  })

  it('sends first what was written first, as the server dates it then', async () => {
    // As it is for somebody who wrote without an account, and makes one.
    const device = new FakeDevice()
    const before = openApp(server, alex, { device, fate: () => 'lost' })
    for (const id of ['c', 'a', 'b', 'c']) {
      before.write(id, 'Page ' + id + before.page(id)?.body)
      await wait(60)
    }
    before.close()
    for (const key of device.rows.keys())
      if (key.startsWith('og:outbox:')) device.rows.delete(key)

    openApp(server, alex, { device })
    await wait(5)
    const dates = ['a', 'b', 'c'].map((id) => server.page(id)!.created_at)
    expect(new Set(dates).size).toBe(3)
    expect(dates).toEqual([...dates].sort())
  })

  it('asks once about each page, however many there are', async () => {
    // As many come along when somebody makes an account. It took seconds.
    const app = open()
    const holds = vi.spyOn(app.outbox, 'holds')
    for (let i = 0; i < 50; i++) app.write('page' + i, 'Page ' + i)
    app.flush()
    expect(holds).toHaveBeenCalledTimes(50)
    await wait(5)
    expect(server.page('page49')!.body).toBe('Page 49')
  })

  it('sends no page without words, and nothing when nothing changed', async () => {
    const app = open()
    app.write('a', '☐ ')
    await wait(3)
    app.write('b', 'milk')
    await wait(3)
    app.write('b', 'milk')
    app.write('b', '')
    await wait(3)
    expect(asked).toEqual(['add'])
    app.write('b', 'milk')
    await wait(3)
    expect(asked).toEqual(['add'])
    expect(app.snapshot().unsent).toEqual([])
  })

  it('moves this person’s time for words, and not for ticks', async () => {
    server.add(sam, 'a', '☐ milk')
    const app = open()
    const { signed } = app.page('a')!
    await wait(5)
    app.write('a', '☑ milk')
    expect(app.page('a')!.signed).toEqual(signed)
    app.write('a', '☑ milk\n☐ eggs')
    const at = '2026-12-24T09:00:05.000Z'
    expect(app.page('a')!.signed).toEqual({ ...signed, [alex]: at })
  })

  it('leaves the rest of the pages as they were', async () => {
    server.add(sam, 'a', 'milk')
    server.add(sam, 'b', 'eggs')
    const app = open()
    const before = app.snapshot()
    app.refresh()
    expect(app.snapshot()).toBe(before)
    app.write('a', 'oat milk')
    expect(app.snapshot().notes[1]).toBe(before.notes[1])
  })
})

describe('tearing out, putting back and the front', () => {
  it('goes at once', async () => {
    server.add(sam, 'a', 'milk')
    const app = open()
    app.keepAtFront('a', true)
    await wait(0.1)
    expect(server.page('a')!.front).toBe(true)
    app.tearOut('a')
    expect(app.snapshot()).toMatchObject({ notes: [], torn: [{ id: 'a' }] })
    await wait(0.1)
    expect(server.torn()).toMatchObject([{ id: 'a', torn_by: alex }])
    app.putBack('a')
    expect(app.snapshot()).toMatchObject({ notes: [{ id: 'a' }], torn: [] })
    await wait(0.1)
    expect(server.page('a')).toMatchObject({ body: 'milk', front: true })
  })

  it('leaves nothing to send when it was undone before it was sent', async () => {
    server.add(sam, 'a', 'milk')
    const app = open()
    app.network.fate = () => 'lost'
    app.tearOut('a')
    app.keepAtFront('a', true)
    app.putBack('a')
    app.keepAtFront('a', false)
    await wait(1)
    expect(app.snapshot().unsent).toEqual([])
    app.network.fate = () => 'ok'
    asked = []
    await wait(60)
    expect(asked).toEqual([])
  })

  it('sends the last words before the page goes', async () => {
    const app = open()
    app.write('a', 'milk')
    app.tearOut('a')
    // The last letters can come in a moment later.
    app.write('a', 'milk and eggs')
    expect(app.snapshot().notes).toEqual([])
    await wait(5)
    expect(server.rows()).toEqual([])
    expect(server.torn()).toMatchObject([{ body: 'milk and eggs' }])
    app.write('a', 'milk, eggs and tea')
    await wait(5)
    expect(server.rows()).toEqual([])
    expect(server.torn()).toMatchObject([{ body: 'milk, eggs and tea' }])
    expect(app.snapshot()).toMatchObject({ notes: [], unsent: [] })
  })

  it('keeps the earlier words of one that was rubbed out bare', async () => {
    server.add(sam, 'a', 'milk')
    const app = open()
    app.write('a', 'Thursday')
    app.write('a', '')
    expect(app.leave('a')).toBe('milk\nThursday')
    app.write('b', '☐ ')
    expect(app.leave('b')).toBeUndefined()
    await wait(3)
    expect(server.torn()).toMatchObject([{ id: 'a', body: 'milk\nThursday' }])
    expect(app.snapshot()).toMatchObject({ notes: [], torn: [{ id: 'a' }] })
  })

  it('keeps what the other person had crossed out on it', async () => {
    server.add(sam, 'a', 'milk\nbread')
    const app = open()
    app.leave('a')
    server.change(sam, 'a', 'Thursday')
    app.refresh()
    app.open('a', app.snapshot().news.a!.was!)
    // The phone is put away and taken out again.
    app.read(['a'])
    app.write('a', '')
    expect(app.leave('a')).toBe('milk\nbread\nThursday')
  })

  it('keeps what they wrote and took away again while it was open', async () => {
    server.add(sam, 'a', 'milk')
    const app = open()
    app.open('a', 'milk')
    for (const body of ['milk\nbread', 'Thursday']) {
      server.change(sam, 'a', body)
      app.refresh()
    }
    app.write('a', '')
    expect(app.leave('a')).toBe('milk\nbread\nThursday')
  })

  it('keeps them as well when the app is closed before the page is', async () => {
    server.add(sam, 'a', 'milk')
    const app = open()
    app.write('a', 'Thursday')
    await wait(3)
    app.write('a', '')
    app.close()
    openApp(server, alex, { device: app.device })
    await wait(1)
    expect(server.torn()).toMatchObject([{ id: 'a', body: 'milk\nThursday' }])
  })

  it('finds something to put back of one that was only here for a moment', async () => {
    const app = open()
    app.write('a', 'eggs')
    await wait(3)
    app.write('a', '')
    app.leave('a')
    await wait(1)
    expect(server.torn()).toMatchObject([{ id: 'a', body: 'eggs' }])
  })

  it('puts back what the other person tore out, with their front', async () => {
    server.add(sam, 'a', 'milk')
    server.keepAtFront('a', true)
    server.tearOut(sam, 'a')
    const app = open()
    expect(app.snapshot().torn).toMatchObject([{ id: 'a', tornBy: sam }])
    app.putBack('a')
    app.write('a', 'milk and eggs')
    await wait(3)
    expect(server.page('a')).toMatchObject({
      body: 'milk and eggs',
      front: true,
      created_by: sam,
      version: 2,
    })
  })

  it('has the last one torn out first', async () => {
    for (const id of ['a', 'b', 'c']) server.add(sam, id, id)
    const app = open()
    for (const id of ['b', 'c', 'a']) {
      app.tearOut(id)
      await wait(1)
    }
    const order = () => app.snapshot().torn.map(({ id }) => id)
    expect(order()).toEqual(['a', 'c', 'b'])
    app.refresh()
    expect(order()).toEqual(['a', 'c', 'b'])
  })
})
