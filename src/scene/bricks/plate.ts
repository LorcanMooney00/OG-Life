import { LEAN, LINE } from './frame'
import { BARE } from './palette'
import { GAP, STUD } from './pieces'

// The shade on the bare plate of a picture, for a reader who has stepped back from the
// shelf. From there a stud is hardly as high as one dot of the shadow map, which shows
// each of them in another way, and none at all below a shelf. But a plate is so regular
// that all of its own shade can be worked out.

/** How much of its height a stud counts for, how soft its shade is, in studs, and how
 * strong. With these the average one looks as it does right at the shelf, where the map
 * shows them all, and a plate as a whole is just as light. */
const TALL = 0.65
const SOFT = 0.138
const MUCH = 0.78
/** By this part of the way back all of the shade is worked out. By three times as much
 * the map has nothing more of it. */
const SOON = 0.15
/** How high something may be for the map to leave it out, in studs: right by the frame
 * as high as that is, and further in only as high as a stud, as there may be bricks. */
const FRAME = 2.1
const STUDS = STUD.height + 0.02
/** Where the one goes over into the other. No shade is so soft that it reaches this far. */
const REACH = [3.8, 4.8]
/** About how large a stud is in the scene, and how much longer than high the way of the
 * lamp's light is. */
const UNIT = 12.5
const LONG = 1.1

const [sin, cos] = [Math.sin(LEAN), Math.cos(LEAN)]
const n = (value: number) => value.toFixed(4)

export const plate = `
uniform float away; // How far the reader has stepped back, from 0 at the shelf to 1.

// Whether the shade is worked out here.
bool isPlate(){ return kind == BRICK && away > 0. && st.y > ${n(BARE.middle - 0.5)}; }

// Where on the plate this is, in studs from its upper left corner, and how far out.
vec3 onPlate(){
  vec2 p = vec2(st.x, st.y - ${n(BARE.middle)}) * ${n(BARE.studs)};
  return vec3(p.x, abs(p.y), p.y > 0. ? ${n(STUD.height)} : 0.);
}

// Whether a brick lies on the stud here. One sees down to the plate between two of them,
// and that is dark by the map, and stays so. The frame hides its first row of studs from
// the lamp, so there the next one tells.
bool isCovered(vec3 p){
  vec3 to = vec3(max(floor(p.xy), 1.) + .5 - p.xy, ${n(STUD.height)} - p.z) * ${n(UNIT)};
  to = at + vec3(to.x, to.z * ${n(sin)} - to.y * ${n(cos)}, to.z * ${n(cos)} + to.y * ${n(sin)});
  to = (ALONG(light, to) + light[3]).xyz * .5 + .5;
  float above = (to.z - textureLod(depths, to.xy, 0.).r) * reach;
  return above > ${n(0.1 * UNIT * LONG)} && above < ${n((FRAME - STUD.height) * UNIT * LONG)};
}

// The map is to leave out whatever is nearer than this on the way to the lamp.
float leftOut(){
  vec3 p = onPlate();
  if (isCovered(p)) return 0.;
  float high = mix(${n(FRAME)}, ${n(STUDS)}, smoothstep(${REACH.map(n)}, min(p.x, p.y)));
  float gone = clamp(away * ${n(0.5 / SOON)} - .5, 0., 1.);
  return max(min(high, ${n(FRAME)} * gone * gone * gone) - p.z, 0.) * ${n(UNIT * LONG)};
}

// How much of the lamp gets past the studs and the line around them, where a dot of the
// screen is \`wide\` studs. The shade of a stud is its round top, moved away from the lamp.
float plate(float wide){
  vec3 p = onPlate();
  vec2 slant = vec2(lamp.x, dot(lamp.yz, vec2(${n(-cos)}, ${n(sin)}))) / dot(lamp.yz, vec2(${n(sin)}, ${n(cos)}));
  vec2 stud = fract(p.xy + slant * ${n(STUD.height * TALL)}) - .5, edge = p.xy + slant * (${n(LINE.out)} - p.z) - ${n(LINE.wide - GAP / 2)};
  float blur = SHADE_LAMP * ${n(LINE.out * LONG)} + .5 * wide;
  edge = smoothstep(-blur, blur, edge);
  blur = length(vec2(${n(SOFT)}, .5 * wide));
  float lit = 1. - (p.z > 0. ? 0. : ${n(MUCH)}) * smoothstep(-blur, blur, ${n(STUD.radius)} - length(stud));
  return mix(1., lit * edge.x * edge.y, smoothstep(0., ${n(SOON)}, away));
}

// That together with what the map says. As long as the map has some of the same shade in
// it, that counts once.
float both(float lit, float own){
  return mix(min(lit, own), lit * own, smoothstep(${n(3 * SOON)}, ${n(4 * SOON)}, away));
}
`
