import { Mesh } from '../../../geometry'

/** What the train is made of: painted wood in two colours, bare wood, brass, and what has
 * the colours of the palette. */
export const stuff = () => ({
  ...{ red: new Mesh(), green: new Mesh(), bare: new Mesh() },
  ...{ brass: new Mesh(), tones: new Mesh() },
})
export type Stuff = ReturnType<typeof stuff>
