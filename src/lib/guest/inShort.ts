const ROOM = 40

const quoted = (name: string) =>
  `“${name.length > ROOM ? name.slice(0, ROOM - 1).trimEnd() + '…' : name}”`

/** The first two by name, and how many more there are: “Dentist”, “Milk” and 3 more. */
export function inShort(names: string[]): string {
  // A page can be without words.
  const said = names.filter(Boolean).slice(0, 2).map(quoted)
  const others = names.length - said.length
  if (!said.length) return others === 1 ? 'A page' : others + ' pages'
  if (others) said.push(others + ' more')
  const last = said.pop()
  return said.length ? `${said.join(', ')} and ${last}` : last!
}
