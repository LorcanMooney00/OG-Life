/**
 * Goes from the middle along the first three columns of a matrix. Every shader
 * gets its matrices as columns, because a single real one anywhere in it makes
 * it far slower to build, most of all in Safari.
 */
export const along = `
#define ALONG(m, v) (m[0] * (v).x + m[1] * (v).y + m[2] * (v).z)
`

/** What every lighting file is given to work with, and the shared uniforms. */
export const surface = `${along}
in vec3 at, facing;
in vec2 st;
in float open;
uniform int kind;
uniform vec3 colour, lamp, pool;
uniform vec2 texel;
uniform float eye, reach, settle, grainScale, dim, shelter, warmth;
uniform vec4 light[4];
uniform sampler2D art, back, grain;

struct Surface {
  vec3 base;    // Colour of the material itself, in linear light.
  vec3 n;       // Normal with the fine relief, for light and highlights.
  vec3 flat_;   // Normal of the shape alone, for shadows and broad light.
  vec4 print;   // What is drawn on it: leather uses red as height, green as gold.
  float height; // Height of the grain, from 0 to 1.
  float rough;  // 0 is a mirror, 1 is chalk.
  float gloss;  // How much it reflects when seen straight on.
  float gold;   // 1 where it is metal.
};

vec3 linear(vec3 c){ return pow(c, vec3(2.2)); }

// Artwork has the shape of what it covers, and only a spine is this narrow.
bool isSpine(){ return texel.y < texel.x * .3; }
`
