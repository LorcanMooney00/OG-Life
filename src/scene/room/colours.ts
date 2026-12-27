import { tone } from './paint'

// The room is painted bottle green all over, by day and in the evening. The lamp is so warm
// that the green has to be a colder one then, or it would look like olives. `--paint` in
// room.css is what that comes to at the head of the page, and the pictures that are there
// before the scene have to be made anew after any change, see test/room/still/make.ts.

/** The plaster over the rail. */
export const WALL = tone('#2d483c', '#1d3d39')
/** The painted wood under it, and the cornice. What shines on it comes on top. */
export const PANELS = tone('#284136', '#1b3a35')
export const CEILING = tone('#304a3f', '#1a3431')
