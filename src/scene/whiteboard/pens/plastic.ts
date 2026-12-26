import { tone } from '../../room/paint'
import { polished } from './polished'

/** What a pen is made of: the inks, which its cap has the colour of, its body, and the
 * tip that is wet with the blue one. The number is how rough that is. */
const TONES = {
  blue: [tone('#1a49a6', '#93c5ff'), 0.16],
  green: [tone('#07582f', '#8be0a6'), 0.16],
  red: [tone('#bf211d', '#ffa095'), 0.16],
  black: [tone('#24282b', '#f1f3ee'), 0.16],
  body: [tone('#f3efe4', '#e6dfd0'), 0.4],
  tip: [tone('#0f2d6e', '#5c8fce'), 0.6],
} as const
export type Tone = keyof typeof TONES
const names = Object.keys(TONES) as Tone[]

/** All of them as the shader takes them, in one of the two looks. */
export const tonesFor = (isDark: boolean) =>
  new Float32Array(
    names.flatMap((name) => {
      const [colour, rough] = TONES[name]
      return [...colour(isDark), rough]
    }),
  )

/** How the shader is told what a spot is, in place of where it is on a picture. Each
 * tone has a column. `held` is how deep the ridges for a thumb are there, and `ridge`
 * counts them. */
export const plastic = (name: Tone, held = 0, ridge = 0): [number, number] => [
  names.indexOf(name) + 0.05 + 0.9 * held,
  -1 - ridge,
]
/** The same on the body of a pen: where on its label that is, across and down. */
export const labelled = (
  name: Tone,
  across: number,
  down: number,
): [number, number] => [names.indexOf(name) + 0.05 + 0.9 * across, down]

/** A pen, whatever part of it that is. */
export const pen = `
uniform vec4 tones[${names.length}];
uniform sampler2D art;     // The label: what is printed in the ink of the pen (r), and in black (g).
uniform vec3 paper, print; // What is under that, and the black.
${polished}
void main(){
  vec3 n = normalize(facing);
  float part = (fract(st.x) - .05) / .9, turn = st.y * 6.2831853, each = fwidth(st.y);
  vec4 tone = tones[int(st.x)], label = texture(art, vec2(part, st.y));
  float isLabel = step(-.5, st.y);
  vec3 c = mix(tone.rgb, mix(mix(paper, tone.rgb, label.r), print, label.g), isLabel);
  float rough = mix(tone.a, .42 - .16 * label.r, isLabel);
  // The ridges, for as long as one can tell them apart.
  float held = (1. - isLabel) * clamp(part, 0., 1.), seen = held * (1. - smoothstep(.2, .55, each));
  n = normalize(n + cross(n, vec3(1, 0, 0)) * sin(turn) * .5 * seen);
  rough = sqrt(rough * rough + .05 * (held - seen));
  result = shown(polished(c, n, rough, open * (1. - .12 * held - .16 * seen * cos(turn))));
}`
