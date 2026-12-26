"""Makes letters as thick as a stroke around each of them would.

The same stroke is more of a small letter than of a large one. Browsers tell a typeface how
large its letters are, as `opsz`, and here it moves its outlines by that.
"""
from copy import deepcopy
from itertools import product

from fontTools.ttLib import newTable
from fontTools.ttLib.tables._f_v_a_r import Axis
from fontTools.ttLib.tables.otTables import VarRegionAxis
from fontTools.ttLib.tables.TupleVariation import TupleVariation
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.varLib.models import VariationModel

from outline import thicker

# The sizes of letters, in pixels, between which the thickness is right. At `NONE` it is
# gone, and nothing is ever that large.
SMALLEST, LARGEST, NONE = 12, 100, 200
# After the points of a letter come four that say how much room it takes, and that stays.
SAME_ROOM = [(0, 0)] * 4


def add_size(font):
    """Lets a typeface that looks the same at every size know which one it has."""
    if 'fvar' not in font:
        # It says how the weights belong together that are in other files.
        if 'STAT' in font:
            del font['STAT']
        font['fvar'], font['avar'] = newTable('fvar'), newTable('avar')
        gvar = font['gvar'] = newTable('gvar')
        gvar.version, gvar.reserved, gvar.variations = 1, 0, {}
    size = Axis()
    size.axisTag = 'opsz'
    size.axisNameID = font['name'].addMultilingualName({'en': 'Size of the letters'})
    size.minValue, size.defaultValue, size.maxValue = SMALLEST, NONE, NONE
    font['fvar'].axes.append(size)
    # Letters that are twice as large get half of it, which is not a straight line.
    sizes = [SMALLEST * (LARGEST / SMALLEST) ** (n / 24) for n in range(25)]
    curve = {(px - NONE) / (NONE - SMALLEST): -SMALLEST / px for px in sizes}
    font['avar'].segments['opsz'] = {**curve, 0.0: 0.0, 1.0: 1.0}
    # The room that letters take changes with their weight only.
    for table in ('GDEF', 'HVAR', 'MVAR'):
        store = table in font and getattr(font[table].table, 'VarStore', None)
        if store:
            store.VarRegionList.RegionAxisCount += 1
            for region in store.VarRegionList.Region:
                same = VarRegionAxis()
                same.StartCoord = same.PeakCoord = same.EndCoord = 0
                region.VarRegionAxis.append(same)


def corners(font):
    """The smallest and the largest size with the lightest and the heaviest weight. All
    others are in between, on a straight line."""
    axes = font['fvar'].axes
    ends = [sorted({a.minValue, a.defaultValue, a.maxValue}) for a in axes]
    places = [dict(zip([a.axisTag for a in axes], at)) for at in product(*ends)]
    usual = {a.axisTag: a.defaultValue for a in axes}
    ways = [{t: (p[t] > usual[t]) - (p[t] < usual[t]) for t in p} for p in places]
    return places, VariationModel(ways, list(usual))


def thicken(font, stroke):
    """Makes the letters as thick as with a stroke of so many pixels around them."""
    if 'fvar' not in font or all(a.axisTag != 'opsz' for a in font['fvar'].axes):
        add_size(font)
    places, model = corners(font)
    looks = [instantiateVariableFont(deepcopy(font), place)['glyf'] for place in places]
    em = font['head'].unitsPerEm
    sizes = [place['opsz'] for place in places]
    thick = [0 if px == NONE else stroke / 2 / px * em for px in sizes]

    glyphs, room = font['glyf'], font['hmtx'].metrics
    drawn = [name for name in font.getGlyphOrder() if glyphs[name].numberOfContours]
    edges = {name: glyphs[name].xMin for name in drawn}
    for name in drawn:
        glyph = glyphs[name]
        glyph.removeHinting()
        # A letter with an accent is made of two others, which have it already.
        if glyph.isComposite():
            assert not any(hasattr(part, 'transform') for part in glyph.components)
            continue
        changes = font['gvar'].variations.setdefault(name, [])
        for change in changes:
            points = [*glyph.coordinates, *SAME_ROOM]
            change.calcInferredDeltas(points, glyph.endPtsOfContours)
        moves = [thicker(look[name], by) for look, by in zip(looks, thick)]
        for move, place in zip(*model.getDeltasAndSupports(moves)):
            if not place:
                glyph.coordinates += move
                continue
            more = TupleVariation(place, [*move, *SAME_ROOM])
            same = [change for change in changes if change.axes == place]
            if same:
                same[0] += more
            else:
                changes.append(more)
        for change in changes:
            change.roundDeltas()
    for name in drawn:
        glyphs[name].recalcBounds(glyphs)
        wide, left = room[name]
        room[name] = wide, left + glyphs[name].xMin - edges[name]

    # What fits letters to the dots of a screen doesn't know the thick ones, and nobody
    # writes downwards.
    for table in ('cvt ', 'fpgm', 'prep', 'gasp', 'vhea', 'vmtx', 'VVAR'):
        if table in font:
            del font[table]
