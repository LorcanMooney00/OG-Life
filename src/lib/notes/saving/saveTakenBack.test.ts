import { describe, expect, it } from 'vitest'
import { openApp } from './fakes/fakeApp'
import { alex, once, open, sam, server, wait } from './fakes/fakeSetting'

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
