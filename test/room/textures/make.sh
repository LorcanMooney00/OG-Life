#!/bin/zsh
# The surfaces of the room in public/room. It needs Blender 5, cwebp and dwebp, and a
# folder with the scans that README.md names: the colour of the floors as a jpg in 4K and
# the relief of the wall as an exr in 8K. With names it makes only those: make.sh oak wear
#
#   BLENDER=/path/to/Blender.app SCANS=/path/to/scans test/room/textures/make.sh [names...]
set -e
here=${0:a:h} to=$here/../../../public/room out=${OUT:-$(mktemp -d)}
python=($BLENDER/Contents/Resources/*/python/bin/python3.*(N[1]))
mkdir -p $to
for part in ${@:-plaster oak wear paint enamel day evening}; do
  case $part in
    plaster) $python $here/plaster.py $SCANS/beige_wall_001-nor_gl-8k.exr $to/plaster.webp ;;
    oak) $python $here/oak.py $SCANS/wood_floor-Diffuse.jpg $SCANS/laminate_floor_02-Diffuse.jpg $to/oak.webp $out/relief.npy ;;
    wear) $python $here/wear.py $out/relief.npy $to/wear.webp ;; # After the oak, whose relief it holds.
    paint | enamel) $python $here/$part.py $to/$part.webp ;;
    day | evening)
      $BLENDER/Contents/MacOS/Blender --background --factory-startup --python-exit-code 1 \
        --python $here/around.py -- $part $out/$part.exr > $out/log || { cat $out/log; exit 1 }
      $python $here/around_pack.py $out/$part.exr $to/$part.webp ;;
  esac
done
