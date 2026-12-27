/** Whether something is none of what a hand moves here, but on top of that. */
export type IsElsewhere = (on: Element) => boolean

/** A slip of paper lies on the board, and so does the shelf. */
export const onSlip: IsElsewhere = (on) => !!on.closest('dialog')
