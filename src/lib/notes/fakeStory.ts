import { expect, vi } from 'vitest'
import { FakeDevice, openApp, type App } from './fakeApp'
import type { Fate } from './fakeClient'
import { fakeServer } from './fakeServer'
import { bodyOf, linesOf, wordsIn, type Line } from './lines'
import { rememberWriters } from './writers'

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

type Someone = {
  id: string
  device: FakeDevice
  apps: App[]
  /** When something was asked last about each page, which can still be on its way. */
  asked: Map<string, number>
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
  const everyone: Someone[] = people.map(({ id }) => ({
    id,
    device: new FakeDevice(),
    apps: [],
    asked: new Map(),
    isOnline: true,
  }))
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
              : 'ok'
      say(who.id, 'asks:', request, page, JSON.stringify(fate))
      if (fate === 'unanswered') isUnheard(app, page)
      return fate
    }
    const delay = () => (isCalm || random() < 0.8 ? 40 : upTo(4000))
    const app = openApp(server, who.id, { device: who.device, fate, delay })
    who.apps.push(app)
  }
  function close(who: Someone) {
    for (const [id, at] of who.asked)
      if (Date.now() - at < ARRIVED) isUnheard(who.apps[0], id)
    who.apps.splice(0).forEach((app) => app.close())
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
  const rubOut = (text: string) => wordsOf(text).forEach((w) => removed.add(w))
  function newWord(who: Someone): string {
    const letters = Array.from({ length: 5 }, () =>
      pick([...'bcdfgklmnprstvw']),
    )
    const word = who.id[0] + letters.join('')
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
      say(who.id, 'writes on', id, JSON.stringify(before), JSON.stringify(body))
      app.write(id, body)
      // Rubbed out bare is torn out once the page is left.
      if (!wordsIn(body)) app.tearOut(id, before)
      else if (random() < 0.3) app.flush()
    } else if (n < 0.56) {
      if (note) {
        say(who.id, 'tears out', note.id)
        app.tearOut(note.id)
      }
    } else if (n < 0.61) {
      const page = pick(torn)
      if (page) {
        say(who.id, 'puts back', page.id)
        app.putBack(page.id)
      }
    } else if (n < 0.65) {
      if (note) {
        say(who.id, 'front', note.id, !note.front)
        app.keepAtFront(note.id, !note.front)
      }
    } else if (n < 0.85) {
      say(who.id, 'loads')
      void app.load()
    } else if (n < 0.9) {
      who.isOnline = !who.isOnline || random() < 0.5
      say(who.id, who.isOnline ? 'is online' : 'is offline')
    } else if (n < 0.94) {
      say(who.id, 'closes the app')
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

  const all = pages.flatMap(({ body }) => body.split('\n'))
  for (const word of written) {
    if (removed.has(word)) continue
    const lines = all.filter((line) => wordsOf(line).includes(word))
    expect(lines.length, word + ' is there').toBeGreaterThan(0)
    // Lines that both changed have a name before them, and can share words.
    const isShared = lines.some((line) => /Alex: |Sam: /.test(line))
    // Neither is it told whether a line got there on which the other wrote since.
    const isInDoubt =
      unheard.has(word) &&
      lines.some((line) => new Set(wordsOf(line).map(([by]) => by)).size > 1)
    if (!isWild && !isShared && !isInDoubt)
      expect(lines, word + ' is there once').toHaveLength(1)
  }
}
