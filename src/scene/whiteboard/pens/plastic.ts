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

/** Each tone has a column of numbers, from 0 to 1 in the middle of that. What is on
 * either side is left free: at the rim of something round, a dot is far outside of what
 * it belongs to, and would have the next tone. The same goes for how far down all that is
 * which isn't a label. */
const [COLUMN, SIDE, DOWN] = [16, 7.5, -40]
const spot = (name: Tone, n: number) => names.indexOf(name) * COLUMN + SIDE + n

/** How the shader is told what a spot is, in place of where it is on a picture. `held`
 * is how deep the ridges for a thumb are there, and `ridge` counts them. */
export const plastic = (name: Tone, held = 0, ridge = 0): [number, number] => [
  spot(name, held),
  DOWN - ridge,
]
/** The same on the body of a pen: where on its label that is, across and down. */
export const labelled = (
  name: Tone,
  across: number,
  down: number,
): [number, number] => [spot(name, across), down]

/** A pen, whatever part of it that is. */
export const pen = `
uniform vec4 tones[${names.length}];
const int BODY = ${names.indexOf('body')};
uniform sampler2D label; // Where there are bands (r) and words (g), in the ink of the pen.
${polished}
void main(){
  vec3 n = normalize(facing);
  float column = floor(st.x / ${COLUMN}.), part = clamp(st.x - column * ${COLUMN}. - ${SIDE}, 0., 1.);
  float turn = st.y * 6.2831853, each = fwidth(st.y);
  vec4 tone = tones[int(clamp(column, 0., ${names.length - 1}.))];
  // Its words run into each other before they could flicker.
  float dot_ = fine * (viewer.z - at.z);
  vec2 on = vec2(part, st.y);
  float print = max(texture(label, on).r, texture(label, on, 2.5 * smoothstep(.6, 1.6, dot_)).g);
  float isLabel = step(${DOWN / 2}., st.y);
  vec3 c = mix(tone.rgb, tones[BODY].rgb, isLabel * (1. - print));
  float rough = mix(tone.a, tones[BODY].a - .16 * print, isLabel);
  // The ridges, for as long as one can tell them apart.
  float held = (1. - isLabel) * part, seen = held * (1. - smoothstep(.2, .55, each));
  float turns = length(fwidth(facing)) + 3.14 * each * seen;
  n = normalize(n + cross(n, vec3(1, 0, 0)) * sin(turn) * .5 * seen);
  rough = sqrt(rough * rough + .05 * (held - seen));
  // The thin shade under a clip goes before it could flicker. That is where ridges are
  // counted, which they are only on the outside of a cap.
  float thin = step(st.y, ${DOWN - 1}.) * smoothstep(.8, 2.4, dot_);
  float free = max(open, .85 * thin) * (1. - .12 * held - .16 * seen * cos(turn));
  result = shown(polished(c, n, turns, rough, .04, free));
}`
