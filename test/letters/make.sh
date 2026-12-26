#!/bin/sh
# Makes the letters of the board, src/fonts, from the typefaces in node_modules. To be run
# again when one of those has changed, or how thick a marker is. It needs Python and takes
# about twenty seconds:
#
#   sh test/letters/make.sh
set -e
here=$(cd "$(dirname "$0")" && pwd)
rest=$(mktemp -d)
trap 'rm -rf "$rest"' EXIT
python3 -m venv "$rest"
"$rest/bin/pip" install --quiet --disable-pip-version-check \
  fonttools==4.69.1 brotli==1.2.1
"$rest/bin/python" -B "$here/make.py"
