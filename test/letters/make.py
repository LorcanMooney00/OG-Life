"""The letters on the board are the ones of the books, as thick as a marker makes them.

They have names of their own, as whoever changes a typeface may not go on using a name that
its makers have kept for themselves. Adobe has done that with "Source".
"""
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

from thicker import thicken

root = Path(__file__).parents[2]
packages = root / 'node_modules'
fonts = root / 'src/fonts'

# Which typeface becomes which, and how thick the stroke is that a marker adds to it, in
# pixels.
LETTERS = {
    'board-everyday-400': ('kalam', '400', 'Board Everyday', 0.45),
    'board-everyday-700': ('kalam', '700', 'Board Everyday', 0.45),
    'board-print': ('patrick-hand', '400', 'Board Print', 0.45),
    'board-printed': ('patrick-hand', '400', 'Board Printed', 0.6),
    'board-flowing-400': ('caveat', '400', 'Board Flowing', 0.5),
    'board-flowing-700': ('caveat', '700', 'Board Flowing', 0.5),
    'board-typed': ('literata', 'standard', 'Board Typed', 0.35),
    'board-typed-print': ('source-sans-3', 'wght', 'Board Typed Print', 0.35),
}
# The two that a printer would use have every weight and size in one file. Of those the
# board needs these: from, usually, up to.
NEEDED = {
    'literata': {'wght': (400, 400, 700), 'opsz': (20, 20, 30)},
    'source-sans-3': {'wght': (400, 400, 700)},
}


def rename(font, family, style):
    """Says what it is now, and keeps what it says about its makers."""
    names = font['name']
    full = family + ' ' + style
    texts = {
        0: names.getDebugName(0),
        1: family,
        2: style,
        3: full,
        4: full,
        5: names.getDebugName(5),
        6: full.replace(' ', '') if style == 'Regular' else full.replace(' ', '-'),
        10: names.getDebugName(4) + ', with the thickness of a marker',
        13: 'This Font Software is licensed under the SIL Open Font License, Version 1.1.',
        14: 'https://openfontlicense.org',
    }
    # The others are for what can be changed about it.
    names.names = [name for name in names.names if name.nameID > 255]
    for number, text in texts.items():
        names.setName(text, number, 3, 1, 0x409)


def make(file, package, which, family, stroke):
    """Gives back who made the typeface that it is made from."""
    (start,) = packages.glob(f'@fontsource*/{package}/files/{package}-latin-{which}-normal.woff2')
    font = TTFont(start, recalcTimestamp=False)
    if package in NEEDED:
        font = instantiateVariableFont(font, NEEDED[package])
        font['fvar'].instances = []
        font['name'].removeUnusedNames(font)
    rename(font, family, 'Bold' if which == '700' else 'Regular')
    thicken(font, stroke)
    end = fonts / f'{file}.woff2'
    font.flavor = 'woff2'
    font.save(end)
    print(end.name, end.stat().st_size)
    return font['name'].getDebugName(0)


def licence(owners):
    """One for all of them, as they have the same."""
    files = [f'@fontsource*/{package}/LICENSE' for package, *_ in LETTERS.values()]
    texts = [next(packages.glob(file)).read_text() for file in files]
    (terms,) = {text.split('\n', 1)[1] for text in texts}
    first = 'The letters of the board, made by test/letters from typefaces of'
    (fonts / 'LICENSE.txt').write_text('\n'.join([first, *owners, terms]))


fonts.mkdir(exist_ok=True)
licence(dict.fromkeys([make(file, *what) for file, what in LETTERS.items()]))
