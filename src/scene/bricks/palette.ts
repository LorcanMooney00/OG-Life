/** The two people's birthstones. A blossom takes the one of whoever ticked. */
export type Stone = 'emerald' | 'ruby'
/** From the darkest to the palest. */
type Shade = 0 | 1 | 2 | 3 | 4 | 5

const stones: Record<Stone, string[]> = {
  emerald: ['#012e1e', '#02452c', '#035c39', '#07784a', '#3fa877', '#a3dbbf'],
  ruby: ['#5e0619', '#840b26', '#a81131', '#c42a4c', '#dd6f8a', '#f1bcc6'],
}
const others = {
  // The frame, and the empty board in it.
  frame: '#1b1310',
  board: '#5d4d40',
  gold0: '#d9a441',
  gold1: '#edc468',
  cream: '#efe4cb',
  ink: '#17100b',
  leaf0: '#2c3517',
  leaf1: '#39441d',
  leaf2: '#475325',
  leaf3: '#5f6b36',
  bark0: '#38231a',
  bark1: '#493024',
  bark2: '#5b3e2d',
  dawn0: '#eddcbd',
  dawn1: '#e8d0a8',
  dawn2: '#e2c092',
  dawn3: '#d9ab7f',
  dusk0: '#f2cb9f',
  dusk1: '#eab08f',
  dusk2: '#d78f8d',
  dusk3: '#b1748f',
  dusk4: '#82608f',
  dusk5: '#5a5182',
  hill0: '#22324b',
  hill1: '#304565',
  hill2: '#48607f',
  snow0: '#c5ccd6',
  snow1: '#e9e7e1',
  lake0: '#1b4a66',
  lake1: '#27607e',
  lake2: '#3d7f9a',
  lake3: '#7db0bb',
  night0: '#0d1930',
  night1: '#12213c',
  night2: '#182c4a',
  night3: '#213a5c',
  pond0: '#0e303c',
  pond1: '#143e49',
  pond2: '#1c515c',
}
/** A shade is in the stone of whoever ticked, and a name is always the same. */
export type Tone = Shade | keyof typeof others

const all = [...stones.emerald, ...stones.ruby, ...Object.values(others)]

/** Where along the picture below a colour is. */
export function spotOf(tone: Tone, stone: Stone) {
  const i =
    typeof tone === 'string'
      ? stones.emerald.length * 2 + Object.keys(others).indexOf(tone)
      : (stone === 'ruby' ? stones.emerald.length : 0) + tone
  return (i + 0.5) / all.length
}

/** Every colour side by side, so that bricks of all colours are one shape. */
export function paletteArt() {
  const canvas = document.createElement('canvas')
  canvas.width = all.length
  canvas.height = 1
  const pen = canvas.getContext('2d')!
  all.forEach((colour, i) => {
    pen.fillStyle = colour
    pen.fillRect(i, 0, 1, 1)
  })
  return canvas
}
