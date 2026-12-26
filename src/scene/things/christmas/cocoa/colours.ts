import { spotOf, type Tone } from '../../../bricks/palette'

/** Where a colour is that lies between two tones, from 0 to 1. Those have to be in line in
 * the palette. */
function blend(from: Tone, to: Tone) {
  const [a, b] = [spotOf(from, 'emerald'), spotOf(to, 'emerald')]
  return (t: number) => a + (b - a) * Math.max(0, Math.min(1, t))
}

/** The glaze, from deep to pale. */
export const green = blend('fir1', 'fir3')
/** Hot chocolate, from the dark of it to its froth. */
export const brown = blend('cone0', 'cone1')
/** Raisins and currants. */
export const fruit = blend('bark0', 'bark2')
/** Pastry, from the sugar on it over pale to well baked. */
export const baked = blend('sugar', 'crust2')
