/**
 * What wood, brass and enamel have in common, for a shader that begins with the light of
 * the room: fine relief, what the frame keeps the light off, and how all of it goes over
 * into each other where a dot covers more than one of them.
 */
export const gloss = `
uniform sampler2D noises;
uniform vec4 edge;    // The outer edge of the frame: left, foot, right, top.
uniform float front;  // Where the enamel is.
// How the wall, the thin line of brass, the enamel, the wall under the ledge, and the
// wood of the frame look on the whole.
uniform vec3 beside_[5];
const float HIGH = 7.5, TOP = 10.; // How high the frame is over that, and until where.
const vec2 NOSE = vec2(8., 54.);   // How far under the frame the nose of the ledge ends, and how far out.
const float LINE = 20., IN = 24.;  // Where the line of brass begins, and where the enamel does.
const float SLEEVE = 50.;          // How far from the corner the sleeves end.

// Tilts a normal by a slope along each direction of the texture. A slope of 1 is 45 degrees.
vec3 emboss(vec3 n, vec2 uv, vec2 slope){
  vec3 dx = dFdx(at), dy = dFdy(at);
  vec2 du = dFdx(uv), dv = dFdy(uv);
  vec3 a = cross(dy, n), b = cross(n, dx);
  vec3 t = a * du.x + b * dv.x, s = a * du.y + b * dv.y;
  vec2 k = slope * inversesqrt(max(vec2(dot(t, t), dot(s, s)), 1e-20));
  return normalize(n - (t * k.x + s * k.y) * sign(dot(dx, a)));
}

// How much is thrown back, which is more at a low glance.
float thrown(vec3 n, vec3 v, float straight){
  return straight + (1. - straight) * pow(1. - clamp(dot(n, v), 0., 1.), 5.);
}

// How far in a spot is from the edge of the frame, and how far along from its corner.
vec2 onFrame(vec2 p){
  vec2 c = min(p - edge.xy, edge.zw - p);
  return vec2(min(c.x, c.y), max(c.x, c.y));
}

// How much of the lamp gets past the frame's own top, on its upper side and on the one that
// the lamp is on, to what is further in and lower than that.
float overFrame(vec3 p, vec3 way){
  vec2 far = vec2(way.x < 0. ? p.x - edge.x : edge.z - p.x, edge.w - p.y);
  float down = max(front + HIGH - p.z, 0.), soft = .5 + LARGE * down;
  vec2 past = smoothstep(-soft, soft, far - abs(way.xy) / way.z * down - TOP);
  // What is as high as the top, or further out, has nothing before it.
  return max(mix(1., past.x * past.y, smoothstep(0., .8, down)), step(min(far.x, far.y), TOP));
}

// How much of it gets past the nose of the ledge to what is under that.
float underNose(vec3 p, vec3 way){ return under(edge.y - NOSE.x - p.y, front + NOSE.y - p.z, p, way); }

// How much of its light the enamel keeps beside the frame. Right there hardly any gets in, and
// further in a little is missing, most of it on the upper side and on the one that the lamp is on.
float framed(vec2 p){
  vec4 far = max(vec4(p - edge.xy, edge.zw - p) - IN, 0.);
  vec4 near = far * inversesqrt(far * far + 10.), soft_ = 1. - min(far / 28., 1.);
  soft_ = 1. - soft_ * soft_;
  if (lampAt.x > p.x) soft_ = soft_.zyxw;
  return mix(.6, 1., near.x * near.y * near.z * near.w) * mix(.9, 1., soft_.x * soft_.w) * mix(.96, 1., soft_.y * soft_.z);
}

// From afar a dot covers more than one curve, and would flicker while it glides past. How
// far it is on its way to showing all of them as one, when it is that large.
float merged(float dot_){ return smoothstep(.45, 1.5, dot_); }
// How much of such a dot is further in than a line, when its middle is so far in. All that
// meet at the line reckon with it.
float across(float in_, float dot_){ return clamp(in_ / dot_ + .5, 0., 1.); }

// Which way the frame faces on the whole: outwards at its outer edge, a little inwards at
// the inner one, and to the front in between.
vec3 onTheWhole(vec2 p){
  vec2 c = min(p - edge.xy, edge.zw - p), side = sign(p - .5 * (edge.xy + edge.zw));
  float in_ = min(c.x, c.y);
  float lean = .8 - .8 * smoothstep(0., 5., in_) - .35 * smoothstep(8., 14., in_) * step(in_, LINE);
  return normalize(vec3(side * (c.x < c.y ? vec2(lean, 0) : vec2(0, lean)), 1));
}
// And the ledge: up at the top of its nose, and more and more down under that.
vec3 ledgeOnTheWhole(vec2 p){ return normalize(vec3(0, mix(.5, -.9, smoothstep(0., 12., edge.y - p.y)), .6)); }
`
