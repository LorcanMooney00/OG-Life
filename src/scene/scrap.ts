import { Mesh, place } from './geometry'
import type { Item, Solid } from './item'
import { LEATHER, SNOW, WOOD } from './kinds'
import { EVENING } from './light/lamp'
import { Weather } from './snow/weather'
import type { Light } from './stage'

/**
 * A shader is slow the first time it draws, too. One scrap of leather over
 * polished wood uses them all, so none has to start while a book is moving.
 */
export function scrapOf(
  solid: (name: string, mesh: Mesh) => Solid,
  snows: boolean,
): [items: Item[], view: Light] {
  const scrap = {
    solid: solid('scrap', new Mesh().sheet(-9, -9, 9, 9, 0)),
    model: place([0, 0, 0]),
  }
  return [
    [
      {
        ...scrap,
        kind: WOOD,
        casts: false,
        varnish: [
          [0, 0, 0],
          [0, 0, 1],
        ],
      },
      { ...scrap, kind: LEATHER },
      ...(snows ? [{ ...scrap, kind: SNOW, weather: new Weather() }] : []),
    ],
    { depth: 0, pool: [0, 0, 64], evening: EVENING, settle: 0, dim: 1 },
  ]
}
