// How the pictures in public/room are read. Sizes are in metres, and in the room 1 m is
// about 700 units. Across a picture is to the right, and down it is down the wall, or on
// the floor from the wall to the reader. 128 is level, and the mean of everything.
uniform sampler2D plaster, oak, wear, paint, enamel, surroundings;

vec2 slopeOf(vec2 c){ return (c * 255. - 128.) / 127.; }

// The room behind the reader as a surface sees it that shines along `r`, from 0, almost a
// mirror, to 1. At 1 it is all the soft light that falls on something matt that faces `r`.
vec3 roomSeen(vec3 r, float rough){
  vec2 p = vec2(atan(r.x, r.z) * .1591549 + .5, clamp(acos(clamp(r.y, -1., 1.)) * .3183099, .004, .996));
  float at = clamp(rough, 0., 1.) * 3., low = min(floor(at), 2.);
  vec3 c = mix(textureLod(surroundings, vec2(p.x, (p.y + low) * .25), 0.).rgb,
    textureLod(surroundings, vec2(p.x, (p.y + low + 1.) * .25), 0.).rgb, at - low);
  return 12. * c * c * c;
}

struct Material {
  vec3 base;   // Its colour, in linear light.
  vec2 slope;  // How it rises along the picture, across and down. 1 is 45 degrees.
  float rough; // 0 is a mirror, 1 is chalk.
  float gloss; // How much it reflects when seen straight on.
};

// `p` is a place on the wall or on the floor, in metres.
Material plastered(vec2 p, vec3 colour){
  vec4 c = texture(plaster, p / .75);
  return Material(colour * (1. + .3 * (c.b - .502)), slopeOf(c.rg) * .25, .92, .02);
}
Material painted(vec2 p, vec3 colour){
  vec4 c = texture(paint, p / vec2(1.2, .3));
  return Material(colour * (1. + .1 * (c.b - .502)), slopeOf(c.rg) * .12, .42 - .3 * (c.b - .502), .045);
}
Material enamelled(vec2 p, vec3 colour){
  vec4 c = texture(enamel, p / vec2(1.6, .8));
  float haze = c.g - .502;
  return Material(colour * (1. - .06 * haze), (c.rb - c.g) * .05, .16 + .35 * haze, .045);
}
Material boards(vec2 p){
  vec2 st = p / vec2(2.4, 1.2);
  vec3 c = texture(oak, st).rgb;
  float bent = slopeOf(texture(wear, st).rr).x * .12, worn = texture(wear, p / 3.3).g - .502;
  // Varnish sinks into the open grain, which is darker than the wood around it.
  float open = clamp((texture(oak, st, 4.).g - c.g) * 7., 0., 1.);
  return Material(pow(c, vec3(2.2)), vec2(0, bent), .3 + .3 * worn + .3 * open, .045 * (1. - .6 * open));
}
