import { describe, expect, it } from 'vitest'
import { merge } from './merge'

const writers = { mine: 'Alex', theirs: 'Sam' }
const page = (...lines: string[]) => lines.join('\n')
const list = page('Packing', '☐ boots', '☐ passports', '☐ cards')

/** What Alex and Sam made of the page, and what is on it afterwards. */
type Story = [name: string, mine: string, theirs: string, both: string]

describe('two people writing on one page', () => {
  it.each<Story>([
    [
      'leaves alone what only one of them changed, ticked, added or rubbed out',
      page('Packing for Cork', '☑ boots', '☐ passports', '☐ cards'),
      page('Packing', '☐ boots', '☐ cards', '☐ chargers'),
      page('Packing for Cork', '☑ boots', '☐ cards', '☐ chargers'),
    ],
    [
      'keeps what both wrote in one place, first what is under the pen here',
      list + page('', '☐ scissors', '☐ tape'),
      list + page('', '☐ chargers'),
      list + page('', '☐ scissors', '☐ tape', '☐ chargers'),
    ],
    [
      'has a line once that both of them wrote there, with its tick',
      list + page('', '☐ tape', '☐ scissors'),
      list + page('', '☐ chargers', '☑ scissors'),
      list + page('', '☐ tape', '☐ chargers', '☑ scissors'),
    ],
    [
      'has it once as well where the next line is gone on one side',
      page('Packing', '☐ boots', '☐ tape', '☐ passports', '☐ cards'),
      page('Packing', '☐ boots', '☐ tape', '☐ cards'),
      page('Packing', '☐ boots', '☐ tape', '☐ cards'),
    ],
    [
      'and where that one got other words on the other side',
      page('Packing', '☐ boots', '☐ jam', '☐ tape', '☐ cards'),
      page('Packing', '☐ boots', '☐ tape', '☐ passports and money', '☐ cards'),
      page(
        'Packing',
        '☐ boots',
        '☐ jam',
        '☐ tape',
        '☐ passports and money',
        '☐ cards',
      ),
    ],
    [
      'puts words from one and a tick from the other together',
      list.replace('boots', 'walking boots'),
      list.replace('☐ boots', '☑ boots'),
      list.replace('☐ boots', '☑ walking boots'),
    ],
    [
      'keeps a line that one rubbed out and the other wrote more on',
      page('Packing', '☐ passports', '☐ cards'),
      list.replace('boots', 'boots, the brown ones'),
      list.replace('boots', 'boots, the brown ones'),
    ],
    [
      'does not keep one for a tick alone',
      page('Packing', '☐ passports', '☐ cards'),
      list.replace('☐ boots', '☑ boots'),
      page('Packing', '☐ passports', '☐ cards'),
    ],
    [
      'takes the longer one if it has all of the other in it',
      list.replace('cards', 'deck of cards'),
      list.replace('cards', 'a deck of cards, and the rules'),
      list.replace('cards', 'a deck of cards, and the rules'),
    ],
    [
      'keeps both when both gave a line other words, each with its name',
      list.replace('passports', 'passports (mine is in the desk)'),
      list.replace('☐ passports', '☑ passports, all three'),
      page(
        'Packing',
        '☐ boots',
        '☑ Alex: passports (mine is in the desk)',
        '☑ Sam: passports, all three',
        '☐ cards',
      ),
    ],
    [
      'does not take a word for part of a longer one',
      list.replace('boots', 'boots for Ann'),
      list.replace('boots', 'boots for Annie'),
      list.replace('boots', 'Alex: boots for Ann\n☐ Sam: boots for Annie'),
    ],
    [
      'takes away what both rubbed out',
      page('Packing'),
      page('Packing'),
      'Packing',
    ],
    [
      'follows the one who shortened a line, or left nothing of it',
      page('Pack', '', '☐ passports', '☐ cards'),
      list + '\n☐ tape',
      page('Pack', '', '☐ passports', '☐ cards', '☐ tape'),
    ],
    [
      'keeps what was written while the other cleared the page',
      list + '\n☐ tape',
      '',
      '☐ tape',
    ],
    ['is the other page if nothing was done here', list, 'Packing', 'Packing'],
    ['is this page if nothing was done there', 'Packing', list, 'Packing'],
  ])('%s', (_, mine, theirs, both) =>
    expect(merge(list, mine, theirs, writers)).toBe(both),
  )

  it('starts from nothing on a page that neither had before', () =>
    expect(merge('', 'milk\neggs', 'milk\nbread', writers)).toBe(
      'milk\neggs\nbread',
    ))

  it('needs no names when both were written by the same person', () =>
    expect(merge('Ring Pat', 'Ring Pat at 9', 'Ring Pat at 10')).toBe(
      'Ring Pat at 9\nRing Pat at 10',
    ))
})

describe('a line that has had a name put before it', () => {
  const was = 'Leave by 10'
  const both = page('Alex: Leave by 9', 'Sam: Leave by 8')

  it('goes on as the same line, also if its writer has not seen the name', () => {
    expect(merge('Leave by 9', 'Leave by 9 sharp', both, writers)).toBe(
      page('Alex: Leave by 9 sharp', 'Sam: Leave by 8'),
    )
    expect(
      merge(
        both,
        both.replace('8', '8:15'),
        both.replace('9', '9:30'),
        writers,
      ),
    ).toBe(page('Alex: Leave by 9:30', 'Sam: Leave by 8:15'))
  })
  it('is not there a second time as it was a moment ago', () => {
    const film = 'Paddington in Peru'
    const [was, now] = [film + ' at 8', film + ' at 8 or so']
    const twins = [`Sam: ${film} at 9`, 'Alex: ' + was]
    const right = page(twins[0], 'Alex: ' + now)
    // It was put beside Sam's while Alex went on writing.
    expect(merge(was, now, page(...twins), writers)).toBe(right)
    // The same when Alex never heard that it had got there.
    expect(merge(film, now, page(...twins), writers)).toBe(right)
    const sams = { mine: 'Sam', theirs: 'Alex' }
    expect(merge(was, page(...twins), now, sams)).toBe(right)
  })
  it('nor when one person wrote both, on two devices', () =>
    expect(
      merge(
        'Ring Pat',
        'Ring Pat at 9',
        page('Ring Pat, Ann', 'Ring Pat at 9'),
      ),
    ).toBe(page('Ring Pat, Ann', 'Ring Pat at 9')))
  it('is not taken for one beside it that is a line of its own', () => {
    const theirs = page('milk 2l, eggs, tea', 'milk 2l')
    expect(merge('milk', 'milk 2l, eggs', theirs)).toBe(theirs)
    expect(merge('Ring Pat', 'Ring Pete', page('Ring Pat', 'Ring Pete'))).toBe(
      page('Ring Pete', 'Ring Pete'),
    )
    expect(merge('milk', 'milk, eggs', page('oat milk', 'eggs'), writers)).toBe(
      page('Alex: milk, eggs', 'Sam: oat milk', 'eggs'),
    )
    expect(
      merge(
        page('Ring Pat', 'Ring Pat at 9'),
        page('Ring Pat at 9', 'Ring Pat at 9'),
        page('Ring Pat, Ann', 'Ring Pat at 9 for the key'),
        writers,
      ),
    ).toBe(
      page(
        'Alex: Ring Pat at 9',
        'Sam: Ring Pat, Ann',
        'Ring Pat at 9 for the key',
      ),
    )
  })
  it('never gets a second one', () => {
    const [mine, theirs] = ['Alex: Leave at noon', 'Alex: Leave by train']
    const twice = merge('Alex: Leave by 9', mine, theirs, writers)
    expect(twice).toBe(page(mine, theirs))
  })
  it('loses it when one of them takes it away', () =>
    expect(merge(both, page(was, 'Sam: Leave by 8'), both, writers)).toBe(
      page(was, 'Sam: Leave by 8'),
    ))
  it.each([
    ['keep their own', 'Leave by 9', 'Leave by 8'],
    ['give in', 'Leave by 8', 'Leave by 9'],
    ['keep their own, with the name', 'Alex: Leave by 9', 'Sam: Leave by 8'],
  ])('stays beside the other if both tidy up at once and %s', (_, a, b) => {
    const trip = (...lines: string[]) => page('Trip', ...lines, 'Bring wine')
    expect(merge(trip(both), trip(a), trip(b), writers)).toBe(trip(both))
    expect(merge(trip(both), trip(a), trip('Buy oil', b), writers)).toBe(
      a.endsWith('9')
        ? trip('Alex: Leave by 9', 'Buy oil', 'Sam: Leave by 8')
        : trip('Buy oil', both),
    )
  })
  it.each([
    ['another thing', 'Alex: tickets', 'Sam: hotel'],
    ['a line without a name', 'milk for us', 'milk for Biscuit'],
  ])('goes if they rub out %s each', (_, a, b) =>
    expect(merge(page(a, b), a, b, writers)).toBe(''),
  )
  it('goes with the other one if the same person rubs out both', () =>
    expect(
      merge(page('Trip', both), 'Trip', page('Trip', both, 'Oil'), writers),
    ).toBe(page('Trip', 'Oil')))
  it('is gone when one rubs it out and the other has only named it', () =>
    expect(merge('Leave by 9', '', 'Alex: Leave by 9', writers)).toBe(''))
})
