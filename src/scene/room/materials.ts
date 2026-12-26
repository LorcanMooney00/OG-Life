import { image, plain } from '../image'
import type { Picture } from '../renderer'

/**
 * The pictures in public/room, each with its mean colour: what the surfaces are made of, and
 * the room behind the reader, which shines on them, by day and in the evening. What is in
 * which channel stands beside the code that reads it.
 */
export const FILES = {
  plaster: '#808080',
  oak: '#be9c79',
  wear: '#808080',
  paint: '#808080',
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

/** Hands them to the graphics chip. */
export function makeMaterials(
  images: Source[],
  walnut: Picture,
  picture: (source: Source) => Picture,
) {
  const made = names.map((name, i) => [name, picture(images[i])] as const)
  return { ...Object.fromEntries(made), walnut } as Materials
}
