/**
 * The lamp: which way it is from any spot, and how much of its light gets
 * there. Everything that is lit or shines asks here, so it all agrees. Only the
 * shadow map keeps to the one direction in `lamp`.
 *
 * Needs the uniforms `lamp`, `pool` and `settle`.
 */
export const lamp = `
vec3 toward(vec3 p){ return lamp; }

// From 1 in the middle of the pool of light to nearly nothing far outside it.
float pooling(vec3 p){
  vec2 away = (p.xy - pool.xy) / pool.z;
  return mix(mix(.13, 1., exp(-dot(away, away))), 1., settle);
}
`
