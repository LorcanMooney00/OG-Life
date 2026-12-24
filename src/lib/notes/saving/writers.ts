import type { Person } from '../../space'

const names = new Map<string, string>()

/** For the lines that both gave other words, which begin with who wrote them. */
export function rememberWriters(people: Person[]) {
  for (const { id, name } of people) names.set(id, name)
}
export const writerName = (id: string) => names.get(id)
