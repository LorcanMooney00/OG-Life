// A piece of the room with nothing in it but its surfaces, worked out for each dot from
// where the eye is. The light is that of the scene.
uniform vec3 wallTint, paintTint, boardTint, woodTint, plate; // `plate`: floor, rail, wall.
uniform vec4 board; // Left, foot, right and top.
uniform vec2 screen;
uniform float focal, unit, only, deep;
out vec4 result;

vec3 tilted(vec3 right, vec3 down, vec3 n, vec2 slope){ return normalize(n - deep * (right * slope.x + down * slope.y)); }

vec3 seen(Material m, vec3 p, vec3 n, float bare, float open){
  vec3 v = normalize(viewer - p);
  float facing = clamp(dot(n, v), .03, 1.), glance = pow(1. - facing, 5.);
  float shine = m.gloss + (1. - m.rough) * .75 * glance;
  vec3 c = m.base * lit(p, n, bare, open);
  // The room, and in it the lamp with a highlight of its own.
  vec3 way = toLamp(p), h = normalize(way + v);
  float a2 = pow(m.rough, 4.), nh = max(dot(n, h), 0.);
  float d = a2 / (3.14159 * pow(nh * nh * (a2 - 1.) + 1., 2.));
  c += roomSeen(reflect(-v, n), m.rough) * shine * open;
  c += lampTone * bare * d * shine * max(dot(n, way), 0.) * pooled(p) * .5;
  return c;
}

void main(){
  vec3 way = vec3((gl_FragCoord.xy - .5 * screen) / focal, -1.);
  // Both places are worked out for every dot, so that the pictures blur as they should.
  float far = viewer.z - plate.z, low = (viewer.y - plate.x) / max(-way.y, 1e-4);
  vec3 w = viewer + way * far, f = viewer + way * min(low, 1e5);
  vec2 onWall = vec2(w.x, -w.y) / unit, onFloor = vec2(f.x, f.z - plate.z) / unit;
  Material a = plastered(onWall, wallTint), b = painted(onWall, paintTint), c = enamelled(onWall, boardTint);
  Material d = boards(onFloor);
  d.base *= woodTint;
  vec3 right = vec3(1, 0, 0), up = vec3(0, 1, 0), out_ = vec3(0, 0, 1);
  float bare = shaded(w, toLamp(w)), open = roomy(w);
  bool isBoard = only == 0. && w.x > board.x && w.x < board.z && w.y > board.y && w.y < board.w;
  vec3 light;
  if (only == 4. || (only == 0. && w.y < plate.x)) light = seen(d, f, tilted(right, out_, up, d.slope), shaded(f, toLamp(f)), roomy(f));
  else if (only == 3. || isBoard) light = seen(c, vec3(w.xy, plate.z + 30.), tilted(right, -up, out_, c.slope), 1., 1.);
  else if (only == 2. || (only == 0. && w.y < plate.y)) {
    // The rail and the skirting, whose edges are round.
    float y = (w.y - plate.x) / unit, over = (plate.y - w.y) / unit, round_ = 0.;
    if (only == 0.) {
      round_ += smoothstep(.012, 0., over) - .9 * smoothstep(.012, 0., abs(over - .038)) * step(over, .05);
      round_ += .9 * smoothstep(.014, 0., abs(y - .121));
      open *= 1. - .35 * exp(-max(over - .05, 0.) / .02) * step(.05, over);
    }
    light = seen(b, w, tilted(right, -up, normalize(vec3(0, round_, 1)), b.slope), bare, open);
  } else light = seen(a, w, tilted(right, -up, out_, a.slope), bare, open);
  result = shown(light);
}
