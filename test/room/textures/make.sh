#!/bin/zsh
# The surfaces of the room in public/room. It needs Blender 5 for its Python, cwebp and
# dwebp, and a folder with the scans that README.md names: the colour of the floors as a
# jpg in 4K and the relief of the wall as an exr in 8K. With names it makes only those:
# make.sh oak wear
# The damask needs none of that but cwebp, node, Chrome, and a folder in whose node_modules
# there is playwright-core: PLAYWRIGHT=/path/to/folder test/room/textures/make.sh damask
#
#   BLENDER=/path/to/Blender.app SCANS=/path/to/scans test/room/textures/make.sh [names...]
set -e
export PYTHONDONTWRITEBYTECODE=1
here=${0:a:h} to=${OUT:-$here/../../../public/room} rest=$(mktemp -d)
python=($BLENDER/Contents/Resources/*/python/bin/python3.*(N[1]))
mkdir -p $to
(($#)) || set -- plaster damask oak wear enamel day evening
for part; do
  case $part in
    plaster) $python $here/plaster.py $SCANS/beige_wall_001-nor_gl-8k.exr $to/plaster.webp ;;
    damask) node $here/damask.mjs $to/damask.webp ;;
    oak) $python $here/oak.py $SCANS/wood_floor-Diffuse.jpg $SCANS/oak_wood_planks-Diffuse.jpg $to/oak.webp $rest/relief.npy ;;
    wear) $python $here/wear.py $rest/relief.npy $to/wear.webp ;; # After the oak, whose relief it holds.
    paint | enamel) $python $here/$part.py $to/$part.webp ;;
    day | evening) $python $here/around.py $part $to/$part.webp ;;
    *) echo "There is no $part"; exit 1 ;;
  esac
done
rm -r $rest
