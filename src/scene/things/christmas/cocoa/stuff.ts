import { Mesh } from '../../../geometry'

/** What it is all made of: stoneware, the bare clay under its glaze, what is as white and
 * as dull as marshmallows, and what has the colours of the palette. */
export const stuff = () => ({
  ...{ stone: new Mesh(), clay: new Mesh() },
  ...{ white: new Mesh(), tones: new Mesh() },
})
export type Stuff = ReturnType<typeof stuff>
