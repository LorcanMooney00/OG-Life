// Shows the surfaces of the room in the light of the scene. `show` draws one view, and
// the address can hold one, too: ?x=0&y=-1200&size=0.5&look=dark
import { bindLight, light } from "../../../../src/scene/room/light";
import { SOME_ROOM } from "../../../../src/scene/room/plan";
import materials from "../materials.glsl?raw";
import room from "./room.glsl?raw";

const FILES = ["plaster", "oak", "wear", "paint", "enamel", "day", "evening"];
/** The wall, the paint, the enamel, and what the wood is multiplied by. */
const LOOKS = {
  light: ["#d6c7ac", "#e3dac9", "#f2f2ef", "#ffffff"],
  dark: ["#54463a", "#353330", "#15161a", "#8a7b70"],
};
/** So many units are a metre. */
const UNIT = 700;
/** Which surface fills the picture, instead of all of the room. */
const ONLY = ["room", "plaster", "paint", "enamel", "oak"];

export type View = {
  /** The spot on the wall in the middle, and how many dots there are for a unit. */
  x: number;
  y: number;
  size: number;
  look: keyof typeof LOOKS;
  only: string;
  /** How many times as steep all relief is. */
  deep: number;
  /** How far from the wall the eye is, in units. */
  far: number;
  width: number;
  height: number;
};

const canvas = document.querySelector("canvas")!;
const gl = canvas.getContext("webgl2", { preserveDrawingBuffer: true })!;
const linear = (hex: string) =>
  [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);

function shader(type: number, source: string) {
  const made = gl.createShader(type)!;
  gl.shaderSource(made, "#version 300 es\n" + source);
  gl.compileShader(made);
  if (!gl.getShaderParameter(made, gl.COMPILE_STATUS))
    throw new Error(gl.getShaderInfoLog(made) ?? "");
  return made;
}
const program = gl.createProgram();
const corner = "vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1.";
for (const part of [
  shader(
    gl.VERTEX_SHADER,
    `void main(){ gl_Position = vec4(${corner}, 0, 1); }`,
  ),
  shader(
    gl.FRAGMENT_SHADER,
    "precision highp float;\n" + light + materials + room,
  ),
])
  gl.attachShader(program, part);
gl.linkProgram(program);
gl.useProgram(program);
const at = (name: string) => gl.getUniformLocation(program, name);

async function load(name: string) {
  const image = new Image();
  image.src = `/room/${name}.webp`;
  await image.decode();
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_MIN_FILTER,
    gl.LINEAR_MIPMAP_LINEAR,
  );
  const sharp = gl.getExtension("EXT_texture_filter_anisotropic");
  if (sharp)
    gl.texParameteri(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  return texture;
}
const loaded = Promise.all(FILES.map(load));

async function show(asked: Partial<View>) {
  const textures = await loaded;
  const view: View = {
    ...{ x: 1100, y: -1300, size: 0.5, look: "light", only: "room" },
    ...{ deep: 1, width: 1280, height: 800, far: 0, ...asked },
  };
  const { x, y, size, look, only, width, height, deep } = view;
  const plan = { ...SOME_ROOM, isDark: look === "dark" };
  // As far away as the scene has the reader for this size of screen.
  const far = view.far || (2.3 * Math.max(height, width * 0.62)) / size;
  canvas.width = width;
  canvas.height = height;
  gl.viewport(0, 0, width, height);
  bindLight(gl, { program, at }, plan);
  if (only !== "room") {
    // Nothing keeps the light off.
    const none = Array<number>(6).fill(1e6);
    gl.uniform3fv(at("boxFrom"), none);
    gl.uniform3fv(at("boxTo"), none);
  }
  gl.uniform3f(at("viewer"), x, y, plan.wall + far);
  gl.uniform1f(at("fine"), 1 / (size * far));
  gl.uniform2f(at("screen"), width, height);
  gl.uniform1f(at("focal"), size * far);
  gl.uniform1f(at("unit"), UNIT);
  gl.uniform1f(at("deep"), deep);
  gl.uniform1f(at("only"), ONLY.indexOf(only));
  gl.uniform3f(at("plate"), plan.floor, plan.rail, plan.wall);
  const { left, foot, right, top } = plan.board;
  gl.uniform4f(at("board"), left, foot, right, top);
  const names = ["wallTint", "paintTint", "boardTint", "woodTint"];
  names.forEach((name, i) => gl.uniform3fv(at(name), linear(LOOKS[look][i])));
  const behind = look === "dark" ? "evening" : "day";
  const units = ["plaster", "oak", "wear", "paint", "enamel", "surroundings"];
  units.forEach((name, i) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    const file = name === "surroundings" ? behind : name;
    gl.bindTexture(gl.TEXTURE_2D, textures[FILES.indexOf(file)]);
    gl.uniform1i(at(name), i);
  });
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  const wrong = gl.getError() || gl.getProgramInfoLog(program);
  if (wrong) throw new Error("Could not draw: " + wrong);
}

const asked = Object.fromEntries(
  [...new URLSearchParams(location.search)].map(([name, value]) => [
    name,
    Number.isNaN(Number(value)) ? value : Number(value),
  ]),
);
Object.assign(globalThis, { show });
void show(asked);
