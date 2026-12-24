import { describe, expect, it } from 'vitest'
import { openApp } from './fakes/fakeApp'
import {
  alex,
  asked,
  meanwhile,
  once,
  open,
  sam,
  server,
  wait,
} from './fakes/fakeSetting'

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

  it('gives back what was undone, though they wrote on what had taken its place', async () => {
    server.add(sam, 'a', '☐ milk\n☐ bread')
    let isBack = false
    const app = open({
      fate(request) {
        if (isBack) return 'ok'
        return request === 'change' ? 'unanswered' : 'lost'
      },
    })
    app.write('a', 'Thursday')
    await wait(3)
    server.change(sam, 'a', 'Where is our list?')
    app.write('a', '☐ milk\n☐ bread')
    isBack = true
    await wait(20)
    expect(server.page('a')!.body.split('\n').sort()).toEqual(
      ['☐ milk', '☐ bread', 'Where is our list?'].sort(),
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
