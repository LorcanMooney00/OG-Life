import type { Stone } from '../../lib/bricks/stones'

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
  noon0: '#d6e2df',
  noon1: '#afccd4',
  noon2: '#86b0c4',
  noon3: '#6794b2',
  // And for the things that are not made of bricks.
  vine0: '#1c3a22',
  vine1: '#29522e',
  vine2: '#3a6b39',
  vine3: '#7f9d5c',
  hide0: '#17110f',
  hide1: '#2a1f1a',
  glass: '#152230',
  iris: '#3b5877',
  glaze1: '#3f6c78',
  wood0: '#b07c46',
  wood1: '#8a5c33',
  garnet: '#6e1220',
  ruby: '#a81131',
  // And for the robin: snow, as any warmer white is yellow under the lamp, and
  // the lightest of its feathers.
  frost: '#dfebfb',
  bark3: '#76523b',
  // And for Christmas.
  fir0: '#142c1d',
  fir1: '#1e4229',
  fir2: '#2d5a37',
  fir3: '#4c7a4c',
  fir4: '#6d9860',
  // Mirrored glass, which is tinted gold already, and the cap of a bauble.
  ballGold: '#fff2cf',
  ballGreen: '#2fd08a',
  ballRed: '#ff3a5e',
  ballCap: '#c9b396',
  // Its presents and its lantern: satin, twine, berries, wax from the flame
  // down, so that one runs into the next, and a cone.
  satin0: '#e0aa45',
  satin1: '#a06c22',
  satin2: '#f0e4cc',
  twine: '#dcc49a',
  berry: '#b5101f',
  wax0: '#ffd48c',
  wax1: '#ecd3a4',
  wax2: '#c2a27a',
  cone0: '#4a2e1d',
  cone1: '#8b6039',
  // And its mince pies, from sugar to well baked, so that one runs into the next.
  sugar: '#fbf3e4',
  crust0: '#efcd92',
  crust1: '#dda256',
  crust2: '#b26c2b',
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

/**
 * Where in the picture of all colours the bare plate has its own from. That is the same
 * for all of the plate, so the place can tell the light which spot of it this is: how many
 * studs from its left side and from its top. Below `middle` is the plate itself, above it
 * are its studs.
 */
export const BARE = { middle: 2, studs: 2000 }

/**
 * Every colour side by side, so that bricks of all colours are one shape. Above and below
 * them is only that of the bare plate.
 */
export function paletteArt() {
  const canvas = document.createElement('canvas')
  canvas.width = all.length
  canvas.height = 3
  const pen = canvas.getContext('2d')!
  pen.fillStyle = others.board
  pen.fillRect(0, 0, all.length, 3)
  all.forEach((colour, i) => {
    pen.fillStyle = colour
    pen.fillRect(i, 1, 1, 1)
  })
  return canvas
}
