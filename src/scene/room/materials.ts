import { image } from '../image'
import type { Picture } from '../renderer'

/**
 * The pictures in public/room: what the surfaces are made of, and the room behind the
 * reader, which shines on them, by day and in the evening. What is in which channel
 * stands beside the code that reads it.
 */
export const FILES = [
  ...(['plaster', 'oak', 'wear', 'paint', 'enamel'] as const),
  ...(['day', 'evening'] as const),
]

/** `walnut` is the wood of the bookcase. Its alpha is how deep its pores are. */
export type Materials = Record<(typeof FILES)[number] | 'walnut', Picture>

export const fetchMaterials = () =>
  Promise.all(FILES.map((name) => image(`/room/${name}.webp`)))

/** Hands them to the graphics chip. */
export function makeMaterials(
  images: HTMLImageElement[],
  walnut: Picture,
  picture: (source: HTMLImageElement) => Picture,
) {
  const made = FILES.map((name, i) => [name, picture(images[i])] as const)
  return { ...Object.fromEntries(made), walnut } as Materials
}
