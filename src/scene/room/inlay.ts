import { tone } from './paint'

/** The two woods that are let into the oak. As that, they are darker in the evening. */
export const BAND = tone('#54301c', '#3c2517')
export const MAPLE = tone('#e2c592', '#bda983')

// The border of the floor along both walls. All sizes are for a `k` of 1, as in `Plan`.

/** How far from the skirting each of its joints is: a plain run of oak, a line of maple, a
 * band of walnut, a line of maple, and then the field begins. */
export const EDGES = [130, 139, 184, 193]
/** How wide those joints are. What is let in was glued, and fits better. */
const GAPS = [1.5, 0.7, 0.7, 1.5]
/** How long the pieces of oak and of walnut are, and how far from the corner of the room the
 * first ones end, along the wall of the floor and along the other. */
export const PIECE = 1400
const FIRST = [
  [1130, 700],
  [860, 1240],
]
/** How long the picture of the oak is, and where the longer one of the two boards in each of
 * its rows begins, for a length of 1. A piece of the border is cut out of one of these, so
 * none of the joints in the picture is in it. */
export const LONG = 2900
export const CUTS = [
  0.4209, 0.667, 0.9141, 0.7197, 0.9775, 0.2119, 0.5801, 0.7441,
]
/** How much is left out at the ends of a board in the picture, and at its sides. */
export const END = 0.012
const SIDE = 0.03
/** After how much of the walnut its print begins anew. */
const GRAIN = 860
/** The mean colours of both pictures, as light. */
const OAKEN = [0.5184, 0.3397, 0.1938]
const NUTTY = [0.166, 0.062, 0.022]

const n = (value: number) => value.toFixed(5)
const vec = (values: number[]) =>
  `vec${values.length}(${values.map(n).join(', ')})`

/** Goes after `boards`. */
export const inlay = `
uniform sampler2D walnut;
uniform vec3 bandTone, mapleTone;

const vec4 EDGES = ${vec(EDGES)}, GAPS = ${vec(GAPS)};
const float CUTS[${CUTS.length}] = float[](${CUTS.map(n).join(', ')});

// How much of a dot so wide a joint takes that is so far off. A thin one fades, and never
// falls between two dots.
vec4 joints(vec4 off, vec4 gap, vec4 wide){
  return clamp((gap + wide - 2. * abs(off)) / (2. * wide), vec4(0), min(vec4(1), gap / wide));
}
// How the wood slopes beside its joints, where its edges are a hair round. Right in the joint
// it goes over from one to the other within a dot, as a step there would crawl.
vec4 rounded(vec4 off, vec4 wide){ return clamp(2. * off / wide, -1., 1.) * exp(-abs(off) / 1.6) * min(vec4(1), 3. / wide); }

// The border, for a spot that is so far from the skirting of either wall, and beyond it the
// field as it is. The two halves of it meet on the diagonal from the corner of the room.
Boards inlaid(vec3 p, vec2 from, Boards field){
  // From here on everything goes along the nearer wall and away from it. First how far a dot
  // goes on the floor, across the picture and down.
  bool aside = from.y < from.x;
  float dot_ = fine * away(p) / laid.y, slant = dot_ / max(viewer.y - p.y, 1.);
  vec2 spot = from.yx, right = vec2(-ahead.z * inwards, ahead.x) * dot_, down = (p - viewer).xz * vec2(inwards, 1) * slant;
  if (aside) { spot = from; right = right.yx; down = down.yx; }
  // Each edge goes over into the next dot a little.
  vec2 wide = 1.5 * sqrt(right * right + down * down) + .001;
  vec4 off = spot.y - EDGES;
  if (off.w > wide.y + 8.) return field;

  // How much of the dot is beyond each joint, and so what it has of every wood.
  vec4 past_ = clamp(off / wide.y + .5, 0., 1.);
  float plain = 1. - past_.x, band = past_.y - past_.z, maple = past_.x - past_.y + past_.z - past_.w;

  // Which piece of oak it is and which of walnut, and how far along it.
  vec2 long_ = (spot.x - (aside ? ${vec(FIRST[1])} : ${vec(FIRST[0])})) / ${n(PIECE)};
  vec2 piece = floor(long_ + 1.);
  long_ += 1. - piece;
  // The joint at the end of a piece, and the mitre.
  vec2 end = (long_ - step(.5, long_)) * ${n(PIECE)};
  float mitre = (spot.x - spot.y) * .7071;
  vec4 ends = vec4(end, mitre, 1e4);
  vec4 widths = vec4(wide.xx, 1.0607 * length(vec2(right.x - right.y, down.x - down.y)) + .001, 1);
  vec4 across = joints(ends, vec4(1.2, .7, 1.1, 0), widths);
  // In the dot where two pieces meet their grain goes over into plain wood, or the steps from
  // one row of dots to the next would show.
  vec4 grainy = clamp(abs(ends) / widths, 0., 1.);

  vec3 c = field.tone * past_.w;
  float pore = 0.;
  if (plain > 0.) {
    float row = mod(3. * piece.x + (aside ? 4. : 2.), ${n(CUTS.length)});
    vec2 st = vec2(CUTS[int(row)] + ${n(END)} + long_.x * ${n(PIECE / LONG)}, (row + clamp(spot.y / EDGES.x, ${n(SIDE)}, ${n(1 - SIDE)})) / ${n(CUTS.length)});
    vec2 size = vec2(${n(1 / LONG)}, ${n(1 / (EDGES[0] * CUTS.length))});
    vec3 grain = linear(textureGrad(oak, st, right * size, down * size).rgb) / ${vec(OAKEN)};
    // Stain goes deeper into the dark of the grain.
    grain *= mix(vec3(1), grain, .6);
    c += plain * mix(vec3(1), grain, grainy.x * grainy.z);
  }
  if (band + maple > 0.) {
    vec2 st = vec2(long_.y * ${n(PIECE)}, spot.y) / ${n(GRAIN)} + fract((piece.y + (aside ? 5.5 : 1.)) * vec2(.371, .618));
    vec4 print = textureGrad(walnut, st, right / ${n(GRAIN)}, down / ${n(GRAIN)});
    vec3 grain = mix(vec3(1), linear(print.rgb) / ${vec(NUTTY)}, grainy.y * grainy.z);
    // Maple has hardly any grain. What it has goes the same way.
    c += (band * bandTone * grain + maple * mapleTone * (.92 + .08 * grain.g)) / colour;
    pore = (print.a * 255. - 128.) / 127. * .25 * band;
  }

  // The field has its own joints, and ends at the last one of these.
  float here = 1. - past_.w;
  vec4 gaps = joints(off, GAPS, vec4(wide.y));
  float gap = min(dot(gaps, vec4(1)) + plain * across.x + band * across.y + here * across.z, 1.);
  vec4 round_ = rounded(off, vec4(wide.y)), turned = rounded(ends, widths);
  float slope = .16 * dot(round_, vec4(1)) - pore, slopes = .16 * (plain * turned.x + band * turned.y);
  float near = dot(abs(round_), vec4(1)) + plain * abs(turned.x) + band * abs(turned.y) + here * abs(turned.z);
  float whole = (1. - .7 * gap) * (1. - .12 * min(near, 1.));

  // To the right, and towards the reader.
  vec2 bent = aside ? vec2(inwards * slope, slopes) : vec2(inwards * slopes, slope);
  // An edge that is turned to the reader is lighter, and one that is turned away is darker.
  vec2 to = (viewer - p).xz;
  c *= whole * (1. - clamp(1.6 * dot(bent, to) / max(length(to), 1.), -.3, .3));
  return Boards(c, mix(whole, whole * field.whole, past_.w), field.bent * past_.w + bent.x, field.dull);
}
`
