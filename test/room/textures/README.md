# The surfaces of the room

`make.sh` makes everything in `public/room`. None of the pictures has any light or shadow in it: the shader does that, so one file serves the light and the dark look. All of them go on without a seam. How a shader reads them is in `materials.glsl`.

In the room 1 m is about 700 units (times `k`). In every channel but the colour of the oak, 128 is level, or the mean of it, so the smallest mip level is exactly the plain colour.

| Picture                    | Stands for                                                             | What is in it                                                                                               |
| -------------------------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `plaster.webp`             | Red and green 0.75 x 0.75 m, blue 2.6 x 2.6 m and turned by 20 degrees | Red and green: slope to the right and downwards, times 0.25. Blue: soft clouds, for how light the wall is.  |
| `oak.webp`                 | 3.6 m along the boards x 1.5 m, eight boards of 19 cm                  | The colour, in sRGB. Its mean is `#be9d79`.                                                                 |
| `wear.webp`                | Red as `oak.webp`, green 3.3 x 3.3 m                                   | Red: slope across the boards, times 0.12. Green: how dull the varnish is.                                   |
| `paint.webp`               | 1.2 m along the brush x 0.3 m                                          | Red and green: slope, times 0.12. Blue: how thick the paint is.                                             |
| `enamel.webp`              | 1.6 x 0.8 m                                                            | Green: haze that is left after wiping. Red less green, and blue less green: slope of the steel, times 0.03. |
| `day.webp`, `evening.webp` | The whole room behind the reader                                       | Four pictures one under the other, for roughness 0, 1/3, 2/3 and 1. `c` stands for `12 c³` of light.        |

## How they are made

- **Plaster** (`plaster.py`): trowelled stroke by stroke on a tile that wraps round. The grain comes from a scan. Strokes that one could recognise would show that the tile repeats, so they are small and all as strong as each other. What is broad is only in the clouds.
- **Oak** (`oak.py`): sixteen real boards, cut out of two scans, given our own colour and laid anew. The shader moves every row along by another piece.
- **Wear, paint, enamel** (`wear.py`, `paint.py`, `enamel.py`): worked out, without any source.
- **Day and evening** (`around.py`, `around_pack.py`): a small room in Blender, seen from in front of the wall, and blurred for each roughness.

`look/` is a page that shows all of them in the light of the scene: `npx vite --config test/room/textures/look/vite.config.ts`. The address chooses what it shows, such as `?only=plaster&size=0.5&look=dark`.

## Scans

All from [Poly Haven](https://polyhaven.com), CC0. `make.sh` says where to put them.

- [Beige Wall 001](https://polyhaven.com/a/beige_wall_001), Dimitrios Savva and Rico Cilliers
- [Wood Floor](https://polyhaven.com/a/wood_floor) and [Oak Wood Planks](https://polyhaven.com/a/oak_wood_planks), Dimitrios Savva
