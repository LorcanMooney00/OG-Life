# The surfaces of the room

`make.sh` makes everything in `public/room`. None of the pictures has any light or shadow in it: the shader does that, so one file serves the light and the dark look. All of them go on without a seam. How a shader reads them is in `materials.glsl`.

In the room 1 m is about 700 units (times `k`). In every channel but the colour of the oak, 128 is level, or the mean of it, so the smallest mip level is exactly the plain colour.

| Picture | Stands for | What is in it |
| --- | --- | --- |
| `plaster.webp` | 0.75 x 0.75 m | Red and green: slope to the right and downwards, times 0.25. Blue: tone. |
| `oak.webp` | 2.4 x 1.2 m, eight boards of 15 cm that lie across | The colour, in sRGB. Its mean is `#8e6542`. |
| `wear.webp` | Red as `oak.webp`, green 3.3 x 3.3 m | Red: slope across the boards, times 0.12. Green: how dull the varnish is. |
| `paint.webp` | 1.2 x 0.3 m, brushed across | Red and green: slope, times 0.12. Blue: how thick the paint is. |
| `enamel.webp` | 1.6 x 0.8 m | Green: haze that is left after wiping. Red less green, and blue less green: slope of the steel, times 0.05. |
| `day.webp`, `evening.webp` | The whole room behind the reader | Four pictures one under the other, for roughness 0, 1/3, 2/3 and 1. `c` stands for `12 c³` of light. |

## How they are made

- **Plaster** (`plaster.py`): trowelled stroke by stroke on a tile that wraps round. The grain comes from a scan.
- **Oak** (`oak.py`): real boards, cut out of two scans of floors, evened in tone and laid anew.
- **Wear, paint, enamel** (`wear.py`, `paint.py`, `enamel.py`): worked out, without any source.
- **Day and evening** (`around.py`, `around_pack.py`): a small room in Blender, seen from in front of the wall, and blurred for each roughness.

`lit.py` shows a tile in the light of the scene.

## Scans

All from [Poly Haven](https://polyhaven.com), CC0. `make.sh` says where to put them.

- [Beige Wall 001](https://polyhaven.com/a/beige_wall_001), Dimitrios Savva and Rico Cilliers
- [Wood Floor](https://polyhaven.com/a/wood_floor), Dimitrios Savva
- [Laminate Floor 02](https://polyhaven.com/a/laminate_floor_02)
