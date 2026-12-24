import { createOutbox } from '../../../outbox'
import type { Store } from '../device'
import { fakeClient, type Network } from './fakeClient'
import type { FakeServer } from './fakeServer'
import { createPages } from '../pages'
import { savePage } from '../save'
import { createNotes } from '../store'

type Tab = { isOpen: boolean; closed: Promise<void> }
const never = new Promise<never>(() => {})

/** For tests: what one device keeps. It can be full, and it can have two tabs. */
export class FakeDevice {
  rows = new Map<string, string>()
  room = Infinity
  /** Each open tab is told of what another one writes. */
  listeners = new Set<(key: string, by?: Tab) => void>()
  private last: Promise<unknown> = Promise.resolve()

  write(key: string, value: string, by?: Tab) {
    const rows = [...this.rows].filter(([other]) => other !== key)
    const taken = this.room < Infinity ? rows.flat().join('').length : 0
    if (taken + value.length > this.room) throw new Error('QuotaExceededError')
    this.rows.set(key, value)
    this.listeners.forEach((listener) => listener(key, by))
  }
  /** What a tab sees of it. Nothing that a closed one still does counts. */
  storeFor(tab: Tab): Store {
    const { rows, listeners } = this
    return {
      get length() {
        return rows.size
      },
      key: (i) => [...rows.keys()][i] ?? null,
      getItem: (key) => rows.get(key) ?? null,
      setItem: (key, value) => {
        if (tab.isOpen) this.write(key, value, tab)
      },
      removeItem(key) {
        if (tab.isOpen && rows.delete(key))
          listeners.forEach((listener) => listener(key, tab))
      },
    }
  }
  /** One tab at a time, as the browser's own lock has it. */
  exclusive(tab: Tab, task: () => Promise<void>) {
    const mine = this.last.then(() => (tab.isOpen ? task() : never))
    this.last = Promise.race([mine, tab.closed])
    return mine
  }
}

/** For tests: the app of one person on one device, without its screens. */
export function openApp(
  server: FakeServer,
  me: string,
  {
    device = new FakeDevice(),
    ...changes
  }: Partial<Network> & { device?: FakeDevice } = {},
) {
  let end = () => {}
  const closed = new Promise<void>((done) => (end = done))
  const tab: Tab = { isOpen: true, closed }
  const network: Network = {
    fate: () => 'ok',
    delay: () => 20,
    hears: () => tab.isOpen,
    ...changes,
  }
  const store = device.storeFor(tab)
  const pages = createPages(me, store)
  const client = fakeClient(server, me, network)
  const prefix = 'og:outbox:' + me + ':'
  const outbox = createOutbox({
    prefix,
    store,
    async send(change) {
      if (change.kind === 'note') await savePage(client, pages, change.page.id)
    },
    exclusive: (task) => device.exclusive(tab, task),
  })
  const notes = createNotes(pages, outbox)
  const listener = (key: string, by?: Tab) => {
    if (by === tab) return
    pages.catchUp(key)
    if (key.startsWith(prefix)) outbox.sync()
  }
  device.listeners.add(listener)
  outbox.sync()
  if (outbox.snapshot().pending) void outbox.flush()

  return {
    ...notes,
    device,
    network,
    pages,
    outbox,
    /** Has the lists at once, as if they had been asked for just now. */
    refresh: () =>
      notes.receive(server.rows(), server.torn(), server.version()),
    /** Asks for them as usePlannerData does, which takes a moment. */
    async load() {
      await outbox.flush()
      if (outbox.snapshot().pending || network.fate('list', '') !== 'ok') return
      const revision = outbox.revision()
      const version = server.version()
      const wait = () =>
        new Promise((done) => setTimeout(done, network.delay()))
      await wait()
      const rows = server.rows()
      await wait()
      const torn = server.torn()
      await wait()
      if (!tab.isOpen || revision !== outbox.revision()) return
      if (version !== notes.version()) notes.receive(rows, torn, version)
    },
    page: (id: string) => pages.shown(id),
    news: (id: string) => notes.snapshot().news[id],
    isUnsent: (id: string) => notes.snapshot().unsent.includes(id),
    close() {
      tab.isOpen = false
      device.listeners.delete(listener)
      end()
    },
  }
}
export type App = ReturnType<typeof openApp>
