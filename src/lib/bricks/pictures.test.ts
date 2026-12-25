import { describe, expect, it } from 'vitest'
import { doneTogether, newGoal, tick, without, type Goal } from '../goals'
import { buildUp, picturesOf, waits, type Built } from './pictures'
import { myStone } from './stones'

const today = new Date(2027, 0, 7, 10) // A Thursday.
const goal = (title: string, changes: Partial<Goal> = {}) =>
  newGoal({
    ...{ id: title, title, creator: 'me', shared: true },
    ...{ kind: 'day', start: '2027-01-04', repeat: 'daily' },
    ...changes,
  })
const ticked = (goal: Goal, by: string, ...days: string[]) =>
  days.reduce((goal, day) => tick(goal, day, by), goal)
const look = (goals: Goal[], built: Built = {}) =>
  picturesOf(goals, today, {
    ...{ stone: 'emerald', built },
    stoneOf: (id) => (id === 'me' ? 'emerald' : 'ruby'),
  })

const bed = goal('Bed')
const dishes = goal('Dishes')
const hoover = goal('Hoover', { kind: 'week', repeat: 'weekly' })

const near = (n: number): number => expect.closeTo(n, 9)

describe('the pictures on the shelves', () => {
  it('builds today with the stones of whoever ticked', () => {
    const page = '2027-01-07'
    const goals = [
      ticked(bed, 'alex', page),
      doneTogether(ticked(dishes, 'me', page), page, true),
      goal('Post', { start: '2027-01-07', repeat: 'once' }),
      goal('Tomorrow', { start: '2027-01-08', repeat: 'once' }),
    ]
    const { day } = look(goals)
    expect(day.stones).toHaveLength(2)
    expect(day.stones).toContainEqual(['ruby'])
    expect(day.stones).toContainEqual(['emerald', 'ruby'])
    expect(day.earned).toBeCloseTo(2 / 3)
    expect(day.left).toBe(1)
  })

  it('never lets a private goal into a shared picture, or the other way', () => {
    const secret = goal('Present', { shared: false, repeat: 'once' })
    const { day, week, own, past } = look([secret])
    expect([day.has, week.lake.has, own.has, past.length]).toEqual([
      ...[false, false, true],
      0,
    ])
    expect(look([bed]).own.has).toBe(false)
  })

  it('lights a lantern for every day that is finished whole', () => {
    const goals = [
      ticked(bed, 'me', '2027-01-04', '2027-01-05', '2027-01-06'),
      ticked(dishes, 'alex', '2027-01-04', '2027-01-06'),
      hoover,
    ]
    const { lake, lanterns, left } = look(goals).week
    expect(lanterns.earned).toBeCloseTo(2 / 7)
    expect(lake.earned).toBe(0)
    expect(left).toBe(5 + 1)
  })

  it('builds the whole lake with days alone, or with week tasks alone', () => {
    const all = ['04', '05', '06', '07', '08', '09', '10'].map(
      (day) => '2027-01-' + day,
    )
    for (const goals of [
      [ticked(bed, 'me', ...all)],
      [ticked(hoover, 'me', '2027-01-04')],
    ]) {
      const { lake, lanterns, left } = look(goals).week
      expect([lake.earned, lanterns.earned, left]).toEqual([1, 1, 0])
    }
  })

  it('keeps what is built when the first of the other kind is written', () => {
    const days = ['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07']
    const done = ticked(bed, 'me', ...days)
    let built = buildUp({}, look([done]), 'week')
    const { lake } = look([done, hoover], built).week
    expect([lake.laid, lake.earned]).toEqual([4 / 7, 4 / 7].map(near))
    const all = look([done, ticked(hoover, 'alex', '2027-01-04')], built).week
    expect([all.lake.laid, all.lake.earned]).toEqual([near(4 / 7), near(1)])

    const swept = ticked(hoover, 'me', '2027-01-04')
    built = buildUp({}, look([swept]), 'week')
    const { lanterns } = look([swept, bed], built).week
    expect([lanterns.laid, lanterns.earned]).toEqual([
      near(1 - 7 / 9),
      near(2 / 9),
    ])
    // And it goes if that is taken back.
    expect(look([hoover, bed], built).week.lanterns.laid).toBe(0)
  })

  it('leaves a skipped task out, for holidays', () => {
    const { day } = look([
      without(bed, '2027-01-07'),
      ticked(dishes, 'me', '2027-01-07'),
    ])
    expect(day.earned).toBe(1)
  })

  it('builds only what is new after that, and starts afresh the next day', () => {
    const one = [ticked(bed, 'me', '2027-01-07'), dishes]
    const before = look(one)
    expect(waits(before, 'day')).toBe(true)
    const built = buildUp({}, before, 'day')
    expect(waits(look(one, built), 'day')).toBe(false)
    const two = [one[0], ticked(dishes, 'alex', '2027-01-07')]
    expect(look(two, built).day).toMatchObject({ laid: 0.5, earned: 1 })
    const tomorrow = picturesOf(two, new Date(2027, 0, 8), {
      ...{ stone: 'emerald', stoneOf: () => 'ruby', built },
    })
    expect(tomorrow.day).toMatchObject({ laid: 0, earned: 0, has: true })
  })

  it('keeps the last four weeks there was something to do in, gaps too', () => {
    const since = { start: '2026-11-30', repeat: 'weekly' } as const
    const long = goal('Bins', { kind: 'week', ...since })
    const { past } = look([ticked(long, 'me', '2026-12-28', '2026-12-14')])
    expect(past.map(({ lake }) => [lake.page, lake.earned])).toEqual([
      ['2026-12-07', 0],
      ['2026-12-14', 1],
      ['2026-12-21', 0],
      ['2026-12-28', 1],
    ])
    expect(past.map(({ number }) => number - past[0].number)).toEqual([
      0, 1, 2, 3,
    ])
    expect(look([bed]).past).toEqual([])
  })

  it('has a month of one’s own, whole with three quarters of its points', () => {
    const own = { shared: false, start: '2027-01-01' }
    const run = goal('Run', { ...own, repeat: 'weekends' }) // 10 days
    const read = goal('Read', {
      ...{ ...own, start: '2027-01-04' },
      ...{ kind: 'week', repeat: 'weekly' }, // 4 weeks
    })
    const attic = goal('Attic', { ...own, kind: 'month', repeat: 'once' })
    expect(look([run, read, attic]).own.left).toBe(
      Math.ceil(0.75 * (10 + 4 * 2 + 4)),
    )
  })
})

it('gives two people two different stones, whatever is known', () => {
  const [a, b] = ['a', 'b'].map((id) => ({ id, name: id }))
  expect([myStone(a, b), myStone(b, a)]).toEqual(['emerald', 'ruby'])
  const ruby = { ...a, stone: 'ruby' as const }
  expect([myStone(ruby, b), myStone(b, ruby)]).toEqual(['ruby', 'emerald'])
  expect(myStone(a)).toBe('emerald')
})
