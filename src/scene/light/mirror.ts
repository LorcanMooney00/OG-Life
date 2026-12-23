import type { Frame, Program, Stage } from '../renderer'

/** What polished wood shows of the things standing on it. */
export class Mirror {
  private stage: Stage

  constructor(stage: Stage) {
    this.stage = stage
  }

  /** Runs before the picture is drawn. */
  draw(frame: Frame) {
    void frame
  }

  /** Hands the main picture what `mirrored` reads. Uses texture unit 6. */
  bind(main: Program) {
    void main
    void this.stage
  }
}

export const mirror = `
// Light arriving from the things reflected in this spot.
vec3 mirrored(Surface s, vec3 v, float ao){ return vec3(0); }
`
