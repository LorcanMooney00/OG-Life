#!/bin/zsh
# The pictures of the whiteboard in public/board, from the model in board.py. It needs
# Blender 5 and cwebp. With names it makes only those, as in: make.sh top foot
#
#   BLENDER=/path/to/Blender test/whiteboard/make.sh [names...]
set -e
here=${0:a:h} to=$here/../../public/board out=$(mktemp -d)
typeset -A samples scale quality alpha more name
samples=(wall 96 skirting 96 enamel 200 floor 64) scale=(enamel 1 floor 0.75 castor 6)
quality=(left 94 right 94 middle 90 blue 90 black 90 wall 76 enamel 97 traces 5) alpha=(traces 100)
# Or the packer would take the grain of the plaster for noise.
more=(wall '-sns 0 -f 0')
name=(foot tray middle pens wall plaster enamel surface)
for part in ${@:-top foot left right middle blue black wall skirting enamel traces floor castor}; do
  for mode in light dark; do
    # The turn to the board darkens these two itself.
    [[ $part = (floor|castor) && $mode = dark ]] && continue
    $BLENDER --background --factory-startup --python-exit-code 1 --python $here/shoot.py \
      -- $part $mode ${samples[$part]:-160} ${scale[$part]:-3} $out > $out/log || { cat $out/log; exit 1 }
    file=$to/${name[$part]:-$part}${${mode:#light}:+-dark}.webp
    # A skirting board is the same all along: a strip of it will do.
    if [ $part = skirting ]; then cwebp -quiet -lossless -crop 60 0 6 360 $out/skirting-$mode.png -o $file
    elif [ $part = castor ]; then cwebp -quiet -q 86 -alpha_q 90 -crop 0 36 192 232 -resize 96 0 $out/castor-light.png -o $file
    else cwebp -quiet -q ${quality[$part]:-82} -alpha_q ${alpha[$part]:-90} -m 6 -sharp_yuv ${=more[$part]} $out/$part-$mode.png -o $file; fi
    echo $file
  done
done
