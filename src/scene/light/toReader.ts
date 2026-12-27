/**
 * A light is a flat shine that faces whoever stands right before the shelves. As it looks
 * the same from everywhere, it turns on its spot for all others. `off` is how far a part of
 * it is from the middle that it turns about, and this is what to add to that. Straight ahead
 * it is nothing, to the last digit.
 *
 * Needs `camera`, whose last numbers are the way ahead.
 */
export const toReader = `
vec3 toReader(vec3 off){
  vec3 right = vec3(-camera[2].w, 0, camera[0].w);
  return off.x * (right - vec3(1, 0, 0)) + off.z * (vec3(-right.z, 0, right.x) - vec3(0, 0, 1));
}
`
