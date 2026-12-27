import { pause } from '../../lib/pause'
import { image, plain } from '../image'
import type { Picture } from '../renderer'

/**
 * The pictures in public/room, each with its mean colour: what the surfaces are made of, and
 * the room behind the reader, which shines on them, by day and in the evening. What is in
 * which channel stands beside the code that reads it.
 */
export const FILES = {
  plaster: '#808080',
  damask: '#808080',
  oak: '#be9c79',
  wear: '#808080',
  enamel: '#808080',
  day: '#5c5a59',
  evening: '#37332e',
}
type Name = keyof typeof FILES
type Source = HTMLImageElement | HTMLCanvasElement

/** `walnut` is the wood of the bookcase. Its alpha is how deep its pores are. */
export type Materials = Record<Name | 'walnut', Picture>

const names = Object.keys(FILES) as Name[]

/** Where one doesn't come, that surface is only a little plainer. */
export const fetchMaterials = () =>
  Promise.all(
    names.map((name) =>
      image(`/room/${name}.webp`).catch(() => plain(FILES[name])),
    ),
  )

/** Hands them to the graphics chip, one at a time, as each holds up the page for a moment. */
export async function makeMaterials(
  images: Source[],
  walnut: Picture,
  picture: (source: Source) => Picture,
) {
  const made: Partial<Materials> = { walnut }
  for (const [i, name] of names.entries()) {
    await pause()
    made[name] = picture(images[i])
  }
  return made as Materials
}
