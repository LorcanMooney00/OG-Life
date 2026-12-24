import { expect, vi } from 'vitest'
import { createActs } from './fakeActs'
import { FakeDevice, openApp, type App } from './fakeApp'
import type { Fate } from './fakeClient'
import { fakeServer } from './fakeServer'
import { keepFullest } from '../../fullest'
import { bodyOf, linesOf, wordsIn, type Line } from '../../lines'
import { rememberWriters } from '../writers'

const people = [
  { id: 'alex', name: 'Alex' },
  { id: 'sam', name: 'Sam' },
]
rememberWriters(people)

/** Numbers that look random and are the same every time. */
function numbersFrom(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
}

/** Lets time pass, with everything that happens in it. */
async function pass(ms: number) {
  let isOver = false
  setTimeout(() => (isOver = true), ms)
  while (!isOver) {
    vi.advanceTimersToNextTimer()
    for (let i = 0; i < 60; i++) await null
  }
}

/** A page that is open, with what it is torn out with if it is left bare. */
type Visit = {
  app: App
  id: string
  full: ReturnType<typeof keepFullest>
  end: () => void
}
type Someone = {
  /** Whose device it is, and a name for the device, which its words begin with. */
  id: string
  name: string
  device: FakeDevice
  apps: App[]
  visits: Visit[]
  /** When something was asked last about each page, which can still be on its way. */
  asked: Map<string, number>
  /** The pages that were rubbed out bare and not left yet. */
  bare: Set<string>
  isOnline: boolean
}
/** By then every request has got there, or never will. */
const ARRIVED = 8000

/**
 * For tests: a story of two people who write on the same few pages, tear them out,
 * lose the signal and close the app. Every word in it is another one, so that at the
 * end each can be looked for. In a wild one they cut lines up and move them as well.
 * The same number gives the same story, and `told` hears what happens in it.
 */
export async function playStory(seed: number, isWild: boolean, told: string[]) {
  const random = numbersFrom(seed)
  vi.spyOn(Math, 'random').mockImplementation(random)
  const upTo = (n: number) => Math.floor(random() * n)
  const pick = <T>(all: readonly T[]) => all[upTo(all.length)]
  const say = (...words: unknown[]) =>
    void told.push([new Date().toISOString().slice(14, 23), ...words].join(' '))

  const server = fakeServer((random() - 0.5) * 10_000)
  let isCalm = false
  // One of them can have a laptop as well.
  const laptop = random() < 0.5 ? [{ id: 'alex', name: 'laptop' }] : []
  const devices = [...people.map(({ id }) => ({ id, name: id })), ...laptop]
  const everyone: Someone[] = devices.map((device) => ({
    ...device,
    device: new FakeDevice(),
    apps: [],
    visits: [],
    asked: new Map(),
    bare: new Set(),
    isOnline: true,
  }))
  const acts = createActs()
  function open(who: Someone) {
    const fate = (request: string, page: string): Fate => {
      if (!request.startsWith('read')) who.asked.set(page, Date.now())
      if (isCalm) return 'ok'
      const n = who.isOnline ? random() : 0
      const fate =
        n < 0.05
          ? 'lost'
          : n < 0.15
            ? 'unanswered'
            : n < 0.17
              ? { code: 'P0001' }
              : n < 0.2
                ? 'repeated'
                : 'ok'
      say(who.name, 'asks:', request, page, JSON.stringify(fate))
      if (fate === 'unanswered') isUnheard(app, page)
      return fate
    }
    const delay = () => (isCalm || random() < 0.8 ? 40 : upTo(4000))
    const app = openApp(server, who.id, { device: who.device, fate, delay })
    who.apps.push(app)
    // Those that were left bare are torn out as soon as the app is opened.
    for (const id of who.bare) acts.add(id, { by: who.name, what: 'tears out' })
    who.bare.clear()
  }
  function close(who: Someone) {
    for (const [id, at] of who.asked)
      if (Date.now() - at < ARRIVED) {
        acts.leaveOut(id)
        isUnheard(who.apps[0], id)
      }
    who.visits.splice(0).forEach((visit) => visit.end())
    who.apps.splice(0).forEach((app) => app.close())
  }

  /** As NotePage does it. */
  function visit(who: Someone, app: App, id: string): Visit {
    const open = who.visits.find((visit) => visit.app === app)
    if (open?.id === id) return open
    if (open) leave(who, open)
    const body = () => app.page(id)?.body ?? ''
    const full = keepFullest(body())
    const end = app.subscribe(() => full.show(body()))
    const visit = { app, id, full, end }
    who.visits.push(visit)
    return visit
  }
  function leave(who: Someone, visit: Visit) {
    const { app, id, full, end } = visit
    end()
    who.visits.splice(who.visits.indexOf(visit), 1)
    app.flush()
    app.read([id])
    who.bare.delete(id)
    const note = app.snapshot().notes.find((note) => note.id === id)
    if (!note || wordsIn(note.body)) return
    say(who.name, 'leaves bare', id, JSON.stringify(full.get()))
    acts.add(id, { by: who.name, what: 'tears out' })
    app.tearOut(id, full.get())
  }
  let count = 0
  const written = new Set<string>()
  const removed = new Set<string>()
  const wordsOf = (text: string) =>
    (text.match(/\w+/g) ?? []).filter((word) => written.has(word))
  /** Words of which someone never heard whether they got there. */
  const unheard = new Set<string>()
  const isUnheard = (app: App | undefined, page: string) =>
    wordsOf(app?.page(page)?.body ?? '').forEach((word) => unheard.add(word))
  /** Words on lines that someone else has changed or rubbed out. */
  const shared = new Set<string>()
  const rubOut = (text: string) => wordsOf(text).forEach((w) => removed.add(w))
  function newWord(who: Someone): string {
    const letters = Array.from({ length: 5 }, () =>
      pick([...'bcdfgklmnprstvw']),
    )
    const word = who.name[0] + letters.join('')
    if (written.has(word)) return newWord(who)
    written.add(word)
    return word
  }

  // They have two pages with something on them already.
  for (const who of everyone) {
    const lines = Array.from({ length: 3 }, () => '☐ ' + newWord(who))
    server.add(who.id, 'page' + ++count, lines.join('\n'))
  }
  for (const who of everyone) {
    open(who)
    who.apps[0].refresh()
  }

  /** What someone does to the lines of a page. */
  function edit(who: Someone, lines: Line[]): Line[] {
    const i = upTo(lines.length)
    const line = lines[i]
    const put = (...now: Line[]) => lines.toSpliced(i, 1, ...now)
    const n = random()
    if (!line?.text || n < 0.35) {
      const kind = pick(['plain', 'open'] as const)
      return lines.toSpliced(i, 0, { kind, text: newWord(who) })
    }
    for (const word of wordsOf(line.text))
      if (word[0] !== who.name[0]) shared.add(word)
    if (n < 0.5) return put({ ...line, text: line.text + ' ' + newWord(who) })
    if (n < 0.6) return put({ ...line, text: newWord(who) + ' ' + line.text })
    if (n < 0.8)
      return put({ ...line, kind: line.kind === 'open' ? 'ticked' : 'open' })
    if (!isWild || n < 0.88) {
      rubOut(line.text)
      return put()
    }
    if (n < 0.91) return [...put(), line]
    if (n < 0.94) {
      const words = line.text.split(' ')
      const [gone] = words.splice(upTo(words.length), 1)
      rubOut(gone)
      return put({ ...line, text: words.join(' ') })
    }
    if (n < 0.97) {
      const at = upTo(line.text.length)
      const [a, b] = [line.text.slice(0, at), line.text.slice(at)]
      // A word that is cut in two is not looked for any more.
      rubOut(line.text)
      return put({ ...line, text: a }, { ...line, text: b })
    }
    rubOut(line.text)
    return put({ ...line, text: newWord(who) })
  }

  type Move = 'tears out' | 'puts back' | 'front'
  function move(who: Someone, app: App, id: string, what: Move) {
    const page = app.page(id)
    // One that never had words is just gone.
    if (!page) return
    const front = what === 'front' ? !page.front : undefined
    say(who.name, what, id, front ?? '')
    acts.add(id, { by: who.name, what, front })
    if (what === 'tears out') app.tearOut(id)
    else if (what === 'puts back') app.putBack(id)
    else app.keepAtFront(id, front!)
  }
  /** Often the opposite right after it, while the first is still on its way. */
  async function moveAndPerhapsBack(
    ...[who, app, id, what]: Parameters<typeof move>
  ) {
    move(who, app, id, what)
    while (random() < 0.4) {
      await pass(upTo(random() < 0.5 ? 100 : 1500))
      const isOut = app.snapshot().torn.some((page) => page.id === id)
      if (what === 'front' && !isOut) move(who, app, id, 'front')
      else move(who, app, id, isOut ? 'puts back' : 'tears out')
    }
  }

  /** One thing that someone does. */
  async function act() {
    const who = pick(everyone)
    if (!who.apps.length) open(who)
    const app = pick(who.apps)
    const { notes, torn } = app.snapshot()
    const note = pick(notes)
    const n = random()
    if (n < 0.5) {
      const isNew = !note || (notes.length < 4 && random() < 0.05)
      const id = isNew ? 'page' + ++count : note.id
      const before = isNew ? '' : note.body
      const now = edit(who, before ? linesOf(before) : [])
      const body = bodyOf(now)
      const { full } = visit(who, app, id)
      say(
        who.name,
        'writes on',
        id,
        JSON.stringify(before),
        JSON.stringify(body),
      )
      acts.add(id, { by: who.name, what: 'writes' })
      full.write(body)
      app.write(id, body)
      if (wordsIn(body)) who.bare.delete(id)
      else who.bare.add(id)
      if (random() < 0.3) app.flush()
    } else if (n < 0.53) {
      if (note) {
        // All of it goes by accident, and is wanted again.
        const page = visit(who, app, note.id)
        say(who.name, 'empties', note.id)
        // What was only written just now can't always be had again.
        const saved = server.page(note.id)?.body ?? ''
        wordsOf(note.body)
          .filter((word) => !saved.includes(word))
          .forEach(rubOut)
        page.full.write('')
        app.write(note.id, '')
        // Nor can a few new words of one's own on a page that got much shorter.
        const kept = wordsOf(page.full.get())
        wordsOf(note.body)
          .filter((word) => word[0] === who.name[0] && !kept.includes(word))
          .forEach(rubOut)
        who.bare.add(note.id)
        await pass(upTo(3000))
        if (who.visits.includes(page)) leave(who, page)
        await pass(upTo(random() < 0.5 ? 100 : 3000))
        if (random() < 0.7) move(who, app, note.id, 'puts back')
      }
    } else if (n < 0.58) {
      if (note) await moveAndPerhapsBack(who, app, note.id, 'tears out')
    } else if (n < 0.62) {
      const page = pick(torn)
      if (page) await moveAndPerhapsBack(who, app, page.id, 'puts back')
    } else if (n < 0.66) {
      if (note) await moveAndPerhapsBack(who, app, note.id, 'front')
    } else if (n < 0.69) {
      const open = pick(who.visits)
      if (open) leave(who, open)
    } else if (n < 0.86) {
      say(who.name, 'loads')
      void app.load()
    } else if (n < 0.9) {
      who.isOnline = !who.isOnline || random() < 0.5
      say(who.name, who.isOnline ? 'is online' : 'is offline')
    } else if (n < 0.94) {
      say(who.name, 'closes the app')
      close(who)
    } else if (n < 0.97) {
      if (who.apps.length < 2) open(who)
    } else app.read(notes.map(({ id }) => id))
    await pass(random() < 0.5 ? upTo(300) : upTo(6000))
  }

  for (let i = 0; i < 40; i++) await act()

  // Then all have a signal again, and look into their book.
  isCalm = true
  say('the end')
  for (const who of everyone) {
    close(who)
    who.isOnline = true
    open(who)
  }
  for (let i = 0; i < 3; i++) {
    await pass(8000)
    for (const { apps } of everyone) void apps[0].load()
  }
  await pass(8000)

  const pages = [...server.rows(), ...server.torn()]
  type Shown = { id: string; body: string; front?: boolean }
  const lookOf = (rows: Shown[]) =>
    rows
      .map(({ id, body, front }) => JSON.stringify([id, body, front]))
      .sort()
      .join(' ')
  for (const { apps, id } of everyone) {
    const { notes, torn, unsent } = apps[0].snapshot()
    for (const page of unsent)
      say(id, 'still has', JSON.stringify(apps[0].pages.draft(page)))
    for (const page of unsent)
      say('server has', JSON.stringify(server.page(page) ?? server.torn()))
    expect(unsent).toEqual([])
    expect(apps[0].outbox.snapshot().pending).toBe(0)
    expect(lookOf(notes), id + ' sees the book').toBe(lookOf(server.rows()))
    expect(lookOf(torn), id + ' sees the rest').toBe(lookOf(server.torn()))
  }
  everyone.forEach(close)
  acts.check(server)

  const linesWith = (word: string, among: Shown[]) =>
    among
      .flatMap(({ body }) => body.split('\n'))
      .filter((line) => wordsOf(line).includes(word))
  // When a page is added again, the server can keep a torn-out copy by itself.
  const originals = pages.filter(({ id }) => !id.includes('-'))
  for (const word of written) {
    if (removed.has(word)) continue
    const lines = linesWith(word, pages)
    expect(lines.length, word + ' is there').toBeGreaterThan(0)
    // Lines that both changed can share words. They have a name before them, unless
    // one person did it on two devices.
    const by = new Set(lines.flatMap(wordsOf).map(([first]) => first))
    const isShared =
      (by.has('a') && by.has('l')) ||
      lines.some((line) => /Alex: |Sam: /.test(line))
    // Neither is it told whether a line got there that someone else changed since.
    const isInDoubt =
      unheard.has(word) && lines.flatMap(wordsOf).some((w) => shared.has(w))
    if (!isWild && !isShared && !isInDoubt)
      expect(
        linesWith(word, originals).length,
        word + ' is there once: ' + lines,
      ).toBeLessThan(2)
  }
}
