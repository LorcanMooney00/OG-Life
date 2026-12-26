/** How bright a small light is once the shelf is lit, and that is its `dim`. */
const FULL = 1.38

// What shows what is behind it. The colour is light that is added, and the last
// number is how much it hides.
export const clear = `
vec4 litUp(){
  float far = length(st), near = max(1. - far, 0.);
  float heart = grainScale > 0. ? 1. - smoothstep(grainScale * .6, grainScale, far) : 0.;
  vec3 tint = pow(colour, vec3(1. / 2.2));
  float on = min(dim / ${FULL.toFixed(2)}, 1.) * (1. - settle);
  return vec4(tint * near * near * near * .5 + mix(tint, vec3(1), .45) * heart, heart) * on;
}

// It reflects the window and the lamp, and most of all where it turns away.
vec4 glass(vec3 v){
  vec3 n = normalize(facing);
  if (!gl_FrontFacing) n = -n;
  float edge = pow(1. - clamp(dot(n, v), 0., 1.), 3.);
  vec3 seen = around(reflect(-v, n), toward(at), .3) * pooling(at) * dim;
  return vec4(grade(seen * (.05 + .5 * edge)) * (.5 + .5 * edge), .04 + .3 * edge);
}
`
