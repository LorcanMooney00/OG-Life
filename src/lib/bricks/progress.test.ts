import { describe, expect, it } from 'vitest'
import { progressOf, type Part } from './progress'
import type { Task } from './tasks'

const task = (id: string, at?: string, points = 1): Task => ({
  id,
  points,
  done: at ? { at, stones: ['emerald'] } : undefined,
})
const sizes = (parts: Part[]) =>
  parts.map(({ id, size }) => id + ' ' + size.toFixed(3))

describe('how far a picture is', () => {
  it('is empty without anything to do', () => {
    expect(progressOf([], [])).toEqual({
      parts: [],
      laid: 0,
      earned: 0,
      left: 0,
    })
  })

  it('has a part for every task, in the order they were ticked', () => {
    const tasks = [task('a', '3'), task('b'), task('c', '1'), task('d', '2')]
    const { parts, laid, earned, left } = progressOf([], tasks)
    expect(sizes(parts)).toEqual(['c 0.250', 'd 0.250', 'a 0.250'])
    expect([laid, earned, left]).toEqual([0, 0.75, 1])
  })

  it('gives a task for the week two bricks where one for a day has one', () => {
    const tasks = [task('day', '1'), task('week', '2', 2), task('other')]
    expect(sizes(progressOf([], tasks).parts)).toEqual([
      'day 0.250',
      'week 0.500',
    ])
  })

  it('keeps what stands when more is written on the list', () => {
    const built = progressOf([], [task('a', '1'), task('b')]).parts
    const more = [task('a', '1'), task('b', '2'), task('c'), task('d')]
    const { parts, laid } = progressOf(built, more)
    expect(sizes(parts)).toEqual(['a 0.500', 'b 0.167'])
    expect(laid).toBe(0.5)
  })

  it('is no longer whole when more is written on a finished list', () => {
    const built = progressOf([], [task('a', '1')]).parts
    const { laid, earned } = progressOf(built, [task('a', '1'), task('b')])
    expect([laid, earned]).toEqual([0.5, 0.5])
  })

  it('is whole once the last thing to do is erased', () => {
    const built = progressOf([], [task('a', '1'), task('b')]).parts
    const { laid, earned, left } = progressOf(built, [task('a', '1')])
    expect([laid, earned, left]).toEqual([0.5, 1, 0])
  })

  it('loses the bricks of a tick that is taken back', () => {
    const built = progressOf([], [task('a', '1'), task('b', '2')]).parts
    const { parts, laid } = progressOf(built, [task('a'), task('b', '2')])
    expect(sizes(parts)).toEqual(['b 0.500'])
    expect(laid).toBe(0.5)
  })

  it('is whole with three quarters where that is enough', () => {
    const tasks = 'abcdefgh'.split('').map((id, i) => task(id, i < 6 ? id : ''))
    expect(progressOf([], tasks, 0.75)).toMatchObject({ earned: 1, left: 0 })
    tasks[0] = task('a')
    expect(progressOf([], tasks, 0.75).left).toBe(1)
  })

  // Many weeks with ticks, changes of mind and new things to do, in any order.
  it('is whole exactly when all is done, whatever happened before', () => {
    let seed = 7
    const random = (n: number) =>
      (seed = (seed * 48271) % 2147483647) && seed % n
    // Looked at once at the end, as 48,000 steps are too many to expect one by one.
    const wrong: object[] = []
    for (let story = 0; story < 2000; story++) {
      let tasks: Task[] = []
      let built: Part[] = []
      for (let step = 0; step < 24; step++) {
        const one = tasks[random(tasks.length || 1)]
        const what = random(6)
        if (what < 2 || !one)
          tasks = [...tasks, task(`${step}`, '', 1 + random(2))]
        else if (what === 2) tasks = tasks.filter((other) => other !== one)
        else {
          const done = one.done ? '' : `${step}`.padStart(2, '0')
          const next = task(one.id, done, one.points)
          tasks = tasks.map((other) => (other === one ? next : other))
        }
        const { parts, laid, earned, left } = progressOf(built, tasks)
        const all = tasks.length > 0 && tasks.every(({ done }) => done)
        const sum = parts.reduce((sum, { size }) => sum + size, 0)
        const right =
          (left === 0 && tasks.length > 0) === all &&
          earned > 1 - 1e-9 === all &&
          laid <= earned + 1e-9 &&
          parts.every(({ size }) => size > 0) &&
          Math.abs(sum - earned) < 0.005
        if (!right) wrong.push({ story, step, all, sum, laid, earned, left })
        if (random(3) === 0) built = parts
      }
    }
    expect(wrong.slice(0, 3)).toEqual([])
  })
})
