// What there is to draw, by its number, and how each shader gets to know those. This needs no
// other file, as both the shaders and the light that goes into them need it.

export const PLAIN = 0
export const LEATHER = 1
export const PAPER = 2
export const EDGES = 3
/** Draws only the shadow, leaving the real page visible underneath. */
export const WINDOW = 4
export const WOOD = 5
export const BRASS = 6
export const BRICK = 7
/** These two let what is behind them show through, so they are drawn last. */
export const GLASS = 8
/** A small light. `st` is how far from its middle a spot is, from -1 to 1. */
export const GLOW = 9
/** What moves in the snow globe, which has a small shader of its own. */
export const SNOW = 10

/** Goes first in every fragment shader. `PHONE` picks the lighter version. */
export const head = (phone: boolean) => `#version 300 es
precision highp float;
precision highp sampler2DShadow;
${phone ? '#define PHONE' : ''}
#define PLAIN ${PLAIN}
#define LEATHER ${LEATHER}
#define PAPER ${PAPER}
#define EDGES ${EDGES}
#define WINDOW ${WINDOW}
#define WOOD ${WOOD}
#define BRASS ${BRASS}
#define BRICK ${BRICK}
#define GLASS ${GLASS}
#define GLOW ${GLOW}
`
