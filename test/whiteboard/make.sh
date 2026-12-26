#!/bin/zsh
# The pictures of the whiteboard in public/board, from the model in board.py. It needs
# Blender 5 and cwebp. With names it makes only those, as in: make.sh top foot
#
#   BLENDER=/path/to/Blender test/whiteboard/make.sh [names...]
#
# In room.webp, for the reader who steps back, the frame reaches from 19.42% to 80.58%
# across and from 27.79% to 67.60% down.
set -e
here=${0:a:h} to=$here/../../public/board out=$(mktemp -d)
typeset -A samples scale quality alpha name
samples=(wall 96 skirting 96 enamel 200 front 90 floor 64) scale=(wall 1.5 enamel 1 front 1.3 floor 0.75 castor 6)
quality=(wall 80 enamel 97 traces 5 front 86) alpha=(traces 100)
name=(foot tray today pens wall plaster enamel surface front room)
for part in ${@:-top foot left right today black green wall skirting enamel traces front floor castor}; do
  for mode in light dark; do
    # The turn to the board darkens these two itself.
    [[ $part = (floor|castor) && $mode = dark ]] && continue
    $BLENDER --background --factory-startup --python-exit-code 1 --python $here/shoot.py \
      -- $part $mode ${samples[$part]:-160} ${scale[$part]:-3} $out > $out/log || { cat $out/log; exit 1 }
    file=$to/${name[$part]:-$part}${${mode:#light}:+-dark}.webp
    # A skirting board is the same all along: a strip of it will do.
    if [ $part = skirting ]; then cwebp -quiet -lossless -crop 60 0 6 360 $out/skirting-$mode.png -o $file
    elif [ $part = castor ]; then cwebp -quiet -q 86 -alpha_q 90 -crop 0 36 192 232 -resize 96 0 $out/castor-light.png -o $file
    else cwebp -quiet -q ${quality[$part]:-82} -alpha_q ${alpha[$part]:-90} -m 6 -sharp_yuv $out/$part-$mode.png -o $file; fi
    echo $file
  done
done
