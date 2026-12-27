/** After how much of the wall its pattern begins anew, in metres. The still pictures of the
 * wall go by it, see test/room/still/wall.ts: two of it across, and one down. */
const REPEAT = 'vec2(.375, .75)'
/** How far its threads are apart, in metres. */
const THREAD = '.0036'

/**
 * The paper on the wall: a damask in one colour. Its pattern is only woven another way than
 * its ground, so it is a little lighter and shines more, and it is a little raised.
 * In all of this the mean is nothing, so the wall has the same colour as without it.
 */
export const damask = `
uniform sampler2D damask;

// How it slopes to the right and downwards, how much of the pattern there is, less the mean of
// that, and how light its threads are. All of it fades by itself where a dot is large,
// and the threads before they are too thin for that.
vec4 damasked(vec2 st, vec2 dot_){
  vec3 d = (texture(damask, st / ${REPEAT}).rgb * 255. - 128.) / vec3(110, 110, 180);
  // They lie across in the ground and upright in the pattern, as they do in silk.
  vec2 thread = sin(st.yx * (6.2831853 / ${THREAD}));
  vec2 fades = 1. - smoothstep(.12 * ${THREAD}, .34 * ${THREAD}, dot_.yx);
  thread *= fades;
  return vec4(d.xy * .6, d.z, mix(thread.x, thread.y, clamp(d.z + .52, 0., 1.)));
}

// How much lighter or darker that makes the paper which faces that way, with the lamp over there
// and so much of its light. Silk throws that back towards whoever stands on the other side.
float silken(vec4 paper, vec3 n, vec3 way, float there){
  float turned = max(dot(n, normalize(way + normalize(viewer - at))), 0.);
  turned *= turned;
  turned *= turned;
  return paper.z * (.15 + .32 * turned * turned * min(there, 1.5)) + .035 * paper.w;
}
`
