/**
 * A light is a flat shine that faces whoever stands right before the shelves. As it looks
 * the same from everywhere, it turns on its spot for all who come from another side, bit by
 * bit as they go away from the shelves. `off` is how far a part of it is from the `middle`
 * that it turns about, and `toReader` is what to add to that. In front of the books it is
 * nothing, to the last digit.
 *
 * It goes by where the eyes are, which are at `eye`, and not by where they look. What is at
 * the edge of the picture is seen from quite another side than what is in the middle.
 */
export const toReader = `
uniform float eye, apart;

// Which way the reader is from there, as one sees that from above: across, and out.
vec2 wayToReader(vec3 middle){
  if (apart <= 0.) return vec2(0, 1);
  return normalize(mix(vec2(0, 1), normalize(vec2(-middle.x, eye - middle.z)), apart));
}
vec3 toReader(vec3 off, vec3 middle){
  vec2 way = wayToReader(middle);
  return off.x * vec3(way.y - 1., 0, -way.x) + off.z * vec3(way.x, 0, way.y - 1.);
}
`
