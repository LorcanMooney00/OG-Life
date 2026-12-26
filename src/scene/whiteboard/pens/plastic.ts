import { tone } from '../../room/paint'
import { polished } from './polished'

/** What a pen is made of: the inks, which its cap has the colour of, its body, and the
 * tip that is wet with the blue one. The number is how rough that is. In the evening the
 * writing on the board is shown brighter than anything in the room. Next to that a cap
 * in just its colour would be pale, so it is a stronger one. */
const TONES = {
  blue: [tone('#1a49a6', '#78b3ff'), 0.16],
  green: [tone('#07582f', '#6ee09a'), 0.16],
  red: [tone('#bf211d', '#ff8d76'), 0.16],
  black: [tone('#24282b', '#f1f3ee'), 0.16],
  body: [tone('#f3efe4', '#2b2927'), 0.4],
  tip: [tone('#0f2d6e', '#5b9cf2'), 0.6],
} as const
export type Tone = keyof typeof TONES
const names = Object.keys(TONES) as Tone[]

const looks = [false, true].map(
  (isDark) =>
    new Float32Array(
      names.flatMap((name) => {
        const [colour, rough] = TONES[name]
        return [...colour(isDark), rough]
      }),
    ),
)
/** All of them as the shader takes them, in one of the two looks. */
export const tonesFor = (isDark: boolean) => looks[+isDark]

/** How the shader is told what a spot is, in place of where it is on a picture. Each
 * tone has a column, whose sides are left free, as a dot at an edge may be a little
 * outside. `held` is how deep the ridges for a thumb are there, and `ridge`
 * counts them. */
export const plastic = (name: Tone, held = 0, ridge = 0): [number, number] => [
  names.indexOf(name) + 0.25 + 0.5 * held,
  -1 - ridge,
]
/** The same on the body of a pen: where on its label that is, across and down. */
export const labelled = (
  name: Tone,
  across: number,
  down: number,
): [number, number] => [names.indexOf(name) + 0.25 + 0.5 * across, down]

/** A pen, whatever part of it that is. */
export const pen = `
uniform vec4 tones[${names.length}];
const int BODY = ${names.indexOf('body')};
uniform sampler2D label; // Where there are bands (r) and words (g), in the ink of the pen.
${polished}
void main(){
  vec3 n = normalize(facing);
  float part = fract(st.x) * 2. - .5, turn = st.y * 6.2831853, each = fwidth(st.y);
  vec4 tone = tones[int(st.x)];
  // Its words run into each other before they could flicker.
  float dot_ = fine * (viewer.z - at.z);
  vec2 on = vec2(part, st.y);
  float print = max(texture(label, on).r, texture(label, on, 2.5 * smoothstep(.6, 1.6, dot_)).g);
  float isLabel = step(-.5, st.y);
  vec3 c = mix(tone.rgb, tones[BODY].rgb, isLabel * (1. - print));
  float rough = mix(tone.a, tones[BODY].a - .16 * print, isLabel);
  // The ridges, for as long as one can tell them apart.
  float held = (1. - isLabel) * clamp(part, 0., 1.), seen = held * (1. - smoothstep(.2, .55, each));
  float turns = length(fwidth(facing)) + 3.14 * each * seen;
  n = normalize(n + cross(n, vec3(1, 0, 0)) * sin(turn) * .5 * seen);
  rough = sqrt(rough * rough + .05 * (held - seen));
  result = shown(polished(c, n, turns, rough, .04, open * (1. - .12 * held - .16 * seen * cos(turn))));
}`
