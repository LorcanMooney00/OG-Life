import { describe, expect, it } from 'vitest'
import { asked, open, sam, server, wait } from './fakes/fakeSetting'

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
