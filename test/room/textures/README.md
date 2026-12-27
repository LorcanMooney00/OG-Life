# The surfaces of the room

`make.sh` makes everything in `public/room`. None of the pictures has any light or shadow in it: the shaders do that, so one file serves the light and the dark look. All of them go on without a seam.

In the room 1 m is about 700 units (times `k`). In every channel but the colour of the oak, 128 is level, or the mean of it, so the smallest mip level is exactly the plain colour.

| Picture | Stands for | What is in it | Read in `src/scene` |
| --- | --- | --- | --- |
| `plaster.webp` | Red and green 0.75 x 0.75 m, blue 2.6 x 2.6 m and turned by 20 degrees | Red and green: slope to the right and downwards, times 0.25. Blue: soft clouds, for how light the wall is. | `room/walls.ts` |
| `oak.webp` | 4.14 m along the boards x 1.5 m, eight boards of 19 cm | The colour, in sRGB. Its mean is `#be9d79`. | `room/boards.ts` |
| `wear.webp` | Red as `oak.webp`, green 3.3 x 3.3 m | Red: slope across the boards, times 0.12. Green: how dull the varnish is. | `room/boards.ts` |
| `paint.webp` | 1.2 m along the brush x 0.3 m | Red and green: slope, times 0.12 at most. Blue: how thick the paint is. | `room/satin.ts` |
| `enamel.webp` | 1.6 x 0.8 m | Green: haze that is left after wiping. Red less green, and blue less green: which way the laminate is bent. | `whiteboard/laminate.ts` |
| `day.webp`, `evening.webp` | The whole room behind the reader | Four pictures one under the other, for roughness 0, 1/3, 2/3 and 1. `c` stands for `12 c³` of light. | `around` in `room/light.ts` |

`boards.ts` knows where the boards of `oak.webp` end, so their joints have to stay where they are.

## How they are made

- **Plaster** (`plaster.py`): trowelled stroke by stroke on a tile that wraps round. The grain comes from a scan. Strokes that one could recognise would show that the tile repeats, so they are small, cross each other in five layers, and are all as strong as each other. What is broad is only in the clouds.
- **Oak** (`oak.py`): sixteen real boards, cut out of two scans, given our own colour and laid anew. The shader moves every row along by another piece.
- **Wear, paint, enamel** (`wear.py`, `paint.py`, `enamel.py`): worked out, without any source.
- **Day and evening** (`around.py`): four large soft lights on a plain ground, blurred for each roughness. The numbers in the script are those that the pictures were made with. The brass has been fitted once more since, and has its own in `whiteboard/behind.ts`. The evening tone of the panelling was measured with these pictures, so measure it again after a change. The enamel shows windows and lamps of its own, see `whiteboard/laminate.ts`.

## Scans

All from [Poly Haven](https://polyhaven.com), CC0. `make.sh` says where to put them.

- [Beige Wall 001](https://polyhaven.com/a/beige_wall_001), Dimitrios Savva and Rico Cilliers
- [Wood Floor](https://polyhaven.com/a/wood_floor) and [Oak Wood Planks](https://polyhaven.com/a/oak_wood_planks), Dimitrios Savva
