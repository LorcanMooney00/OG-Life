/** Next to an iPhone or a Mac the room looks dull on the screen of an Android phone, with
 * exactly the same colours in it. So there, and nowhere else, all of them are richer. */
export const isRich = /Android/.test(navigator.userAgent)

/** How much lighter what is neither black nor white gets, and how much stronger colours. */
export const LIFT = 0.2
export const STRONGER = 1.2

/** As the brightness of a colour is reckoned in a filter of a page, for the pictures of the
 * room to be just as rich, see `RichPictures`. */
const LUMA = [0.213, 0.715, 0.072]

/** A colour of the screen as it is shown on this device. */
export const rich = isRich
  ? `
vec3 rich(vec3 c){
  c = clamp(c, 0., 1.);
  c += ${LIFT.toFixed(3)} * c * (1. - c);
  return clamp(mix(vec3(dot(c, vec3(${LUMA.join()}))), c, ${STRONGER.toFixed(3)}), 0., 1.);
}
`
  : `
vec3 rich(vec3 c){ return c; }
`
