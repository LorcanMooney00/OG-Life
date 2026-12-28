# The surfaces of the room

`make.sh` makes everything in `public/room`. None of the pictures has any light or shadow in it: the shaders do that, so one file serves the light and the dark look. All of them go on without a seam.

In the room 1 m is about 700 units (times `k`). In every channel but the colour of the oak, 128 is level, or the mean of it, so the smallest mip level is exactly the plain colour.

| Picture                    | Stands for                                                             | What is in it                                                                                                                            | Read in `src/scene`         |
| -------------------------- | ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| `plaster.webp`             | Red and green 0.75 x 0.75 m, blue 2.6 x 2.6 m and turned by 20 degrees | Red and green: slope to the right and downwards, times 0.12. Blue: soft clouds, for how light the wall is.                               | `room/walls.ts`             |
| `damask.webp`              | 0.375 x 0.75 m                                                         | Red and green: slope to the right and downwards, times 0.6. Blue: how much of the raised, silky pattern there is, less the mean of that. | `room/damask.ts`            |
| `oak.webp`                 | 4.14 m along the boards x 1.5 m, eight boards of 19 cm                 | The colour, in sRGB. Its mean is `#be9d79`.                                                                                              | `room/boards.ts`            |
| `wear.webp`                | Red as `oak.webp`, green 3.3 x 3.3 m                                   | Green: how dull the varnish is. Red: slope across the boards, times 0.12, which nothing reads since the floor is parquet.                | `room/boards.ts`            |
| `enamel.webp`              | 1.6 x 0.8 m                                                            | Green: haze that is left after wiping. Red less green, and blue less green: which way the laminate is bent.                              | `whiteboard/laminate.ts`    |
| `day.webp`, `evening.webp` | The whole room behind the reader                                       | Four pictures one under the other, for roughness 0, 1/3, 2/3 and 1. `c` stands for `12 c³` of light.                                     | `around` in `room/light.ts` |

`boards.ts` cuts the blocks of the parquet out of the boards of `oak.webp` and knows where those end, so their joints have to stay where they are.

## How they are made

- **Plaster** (`plaster.py`): trowelled stroke by stroke on a tile that wraps round. The grain comes from a scan. Strokes that one could recognise would show that the tile repeats, so they are small, cross each other in five layers, and are all as strong as each other. What is broad is only in the clouds.
- **Damask** (`damask.mjs`, `damask-motif.js`): the paper on the wall, drawn as curves in Chrome and made into a height. Every second column hangs half as far down. The still pictures of the wall in `test/room/still` are cut from a tile of 0.75 x 0.75 m, so it has to begin anew after exactly that.
- **Oak** (`oak.py`): sixteen real boards, cut out of two scans, given our own colour and laid anew. The shader cuts every block of the herringbone out of one of them, and stains it.
- **Wear, paint, enamel** (`wear.py`, `paint.py`, `enamel.py`): worked out, without any source.
- **Day and evening** (`around.py`): four large soft lights on a plain ground, blurred for each roughness. The numbers in the script are those that the pictures were made with. The brass has been fitted once more since, and has its own in `whiteboard/behind.ts`. The evening tone of the panelling was measured with these pictures, so measure it again after a change. The enamel shows windows and lamps of its own, see `whiteboard/laminate.ts`.

## Scans

All from [Poly Haven](https://polyhaven.com), CC0. `make.sh` says where to put them.

- [Beige Wall 001](https://polyhaven.com/a/beige_wall_001), Dimitrios Savva and Rico Cilliers
- [Wood Floor](https://polyhaven.com/a/wood_floor) and [Oak Wood Planks](https://polyhaven.com/a/oak_wood_planks), Dimitrios Savva

The panelling was painted once. `./make.sh paint` still makes `paint.webp` for that, but nothing
uses it now that it is of walnut.
