import type { Program, Stage } from '../renderer'

const vertex = `#version 300 es
void main(){ gl_Position = vec4(ivec2(gl_VertexID & 1, gl_VertexID >> 1) * 4 - 1, 0, 1); }`

const fragment = `#version 300 es
precision highp float;
uniform sampler2D source;
uniform bool wood;
uniform vec4 shape;
out vec4 result;

vec4 near(float x, float y, float blur){
  return textureLod(source, (gl_FragCoord.xy + vec2(x, y)) / vec2(textureSize(source, 0)), blur);
}
// Red is the height, and gold (green) is pressed in further still.
float height(float x, float y, float blur){ return dot(near(x, y, blur).rg, vec2(1, -shape.w)); }
// How much the height changes from one side of this spot to the other.
vec2 slope(float r, float blur){
  return vec2(height(r, 0., blur) - height(-r, 0., blur), height(0., r, blur) - height(0., -r, blur));
}
vec2 store(vec2 v){ return (clamp(v, -1., 1.) * 127. + 128.) / 255.; }

void main(){
  vec4 c = texelFetch(source, ivec2(gl_FragCoord.xy), 0);
  if (wood) {
    // Pores are thin dark dashes along the grain, so only the slope across it
    // matters. Wood that is only a little darker is a change of colour.
    float level = near(0., 0., 4.).g - .02, pore = 0.;
    for (float r = 1.; r < 4.; r++)
      pore += (max(level - near(0., -r, .5).g, 0.) - max(level - near(0., r, .5).g, 0.)) / r;
    result = vec4(c.rgb, store(vec2(pore * 3.)).x);
  } else {
    result = vec4(c.rg, store(slope(1., 0.) * shape.x + slope(2., 1.) * shape.y + slope(4., 2.) * shape.z));
  }
}`

// How much of the slope comes from fine, middling and broad shapes, then how
// much further in the gold is pressed. Grain is rounded, a stamped line crisp.
const shapes = {
  grain: [0.4, 0.5, 0.6, 0],
  foil: [0.6, 0.6, 0.3, 0.16],
  wood: [0, 0, 0, 0],
}
export type Carved = keyof typeof shapes

/**
 * Works out the slope of a height map once, when its picture loads, and keeps
 * it in the channels the picture does not use. Drawing it then costs nothing
 * extra, and it blurs with distance like any other picture instead of
 * shimmering.
 */
export class Relief {
  private stage: Stage
  private program: Program
  private target: WebGLFramebuffer

  constructor(stage: Stage) {
    this.stage = stage
    this.program = stage.program(vertex, fragment)
    this.target = stage.gl.createFramebuffer()
  }

  /** Grain and foil keep their slope in blue and alpha, wood in alpha alone. */
  carve(
    texture: WebGLTexture,
    { width, height }: { width: number; height: number },
    material: Carved,
  ) {
    const { gl } = this.stage
    const copy = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, copy)
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, width, height)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.target)
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      copy,
      0,
    )
    gl.viewport(0, 0, width, height)
    gl.useProgram(this.program.program)
    this.stage.texture(this.program, 0, 'source', texture)
    gl.uniform1i(this.program.at('wood'), Number(material === 'wood'))
    gl.uniform4fv(this.program.at('shape'), shapes[material])
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, width, height)
    gl.generateMipmap(gl.TEXTURE_2D)
    // In this order, or the framebuffer holds on to the copy.
    gl.deleteTexture(copy)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  }
}

export const relief = `
const float HIDE = 7.;      // How many times the grain repeats up a book.
const float PEBBLE = .24;   // Depth of the leather's grain.
const float FOLD = .08;     // Depth of the wider creases across it.
const float STRIKE = 1.5;   // How deep foil and lines are pressed.
const float FLAT = .65;     // How smooth the foil itself is.
const float PORES = .7;     // Depth of the pores in the walnut.
const float BRUSHED = 2.;   // Brush lines along the brass.
const float SHEETS = 2.2;   // Shade between the sheets at the edge of the pages.
const float TOOTH = .35;    // Roughness of lifted paper.
const float WEAVE = .2;     // Threads in the cloth and rings on the pot.
const vec3 ABOVE = vec3(-.5, 1., 0.); // Soft light from above, so relief shows in shade.

// Slopes are stored with 128 as level.
vec2 slopeOf(vec2 c){ return (c * 255. - 128.) / 127.; }

// The artwork has the shape of what it covers, so this keeps patterns round on
// a narrow spine as well as on a wide cover.
vec2 shaped(){ return st * vec2(texel.y / texel.x, 1.); }

// Height of the leather's grain. Its slope comes with it, for \`relief\`.
vec2 pebble;
float hide(){
  vec4 g = texture(grain, shaped() * HIDE);
  pebble = slopeOf(g.ba);
  return g.r;
}

// Tilt a normal by a slope along each direction of the texture, without stored
// tangents. A slope of 1 is 45 degrees.
vec3 emboss(vec3 n, vec2 uv, vec2 slope){
  vec3 dx = dFdx(at), dy = dFdy(at);
  vec2 du = dFdx(uv), dv = dFdy(uv);
  vec3 a = cross(dy, n), b = cross(n, dx);
  vec3 t = a * du.x + b * dv.x, s = a * du.y + b * dv.y;
  vec2 k = slope * inversesqrt(max(vec2(dot(t, t), dot(s, s)), 1e-20));
  return normalize(n - (t * k.x + s * k.y) * sign(dot(dx, a)));
}

// Noise averages a half, so used as a slope it fades out by itself with distance.
void relief(inout Surface s){
  vec2 slope;
  if (kind == LEATHER) {
    slope = pebble * PEBBLE;
    const mat2 turn = mat2(.8, .6, -.6, .8);
    slope += slopeOf(texture(grain, turn * shaped() * HIDE * .31).ba) * turn * FOLD;
    // Stamping presses the grain flat, most of all under the foil.
    slope *= (1. - s.gold * .75) * smoothstep(.2, .5, s.print.r + s.gold);
    slope += slopeOf(s.print.ba) * STRIKE * (1. - s.gold * FLAT);
  } else if (kind == WOOD) {
    slope = vec2(0, slopeOf(s.print.aa).x * PORES);
  } else if (kind == BRASS) {
    slope = vec2(0, (texture(noises, st * vec2(4., 18.)).b - .5) * BRUSHED);
  } else if (kind == EDGES) {
    // Single sheets when close, and the bundles they fall into from further away.
    // Mostly shade between them: this side of a book hardly sees the lamp.
    float pile = texture(noises, st * vec2(.0009, .009)).b + texture(noises, st * vec2(.0007, .003) + .37).b - 1.;
    s.base *= max(.4, 1. + pile * SHEETS);
    // Paper changes tone where it turns away from the lamp, and tilting it across
    // that line would look torn.
    slope = vec2(0, pile * .25 * smoothstep(0., .2, abs(dot(s.n, lamp))));
  } else if (kind == PAPER) {
    // Shaded without tilting it, which on a whole screen of paper is far quicker.
    // Light that rakes across a sheet shows the most tooth.
    if (settle < 1.)
      s.base *= 1. + (texture(noises, shaped() * 8.).g - .5) * TOOTH * (1.2 - abs(dot(s.n, lamp))) * (1. - settle);
    return;
  } else if (kind == PLAIN) {
    // Threads both ways, or just the rings left by the wheel.
    vec2 p = st * vec2(4., 6.);
    slope = vec2((texture(noises, p.yx).b - .5) * grainScale, texture(noises, p).b - .5) * WEAVE;
  } else return;
  s.n = emboss(s.n, st, slope);
  s.base *= max(.65, 1. + dot(s.n - s.flat_, ABOVE));
}
`
