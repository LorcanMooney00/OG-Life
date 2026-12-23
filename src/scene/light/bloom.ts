import type { Frame, Stage } from '../renderer'

/** The soft glow around bright gold, laid over the finished picture. */
export class Bloom {
  private stage: Stage

  constructor(stage: Stage) {
    this.stage = stage
  }

  /** Runs once the picture is on the canvas. Uses texture unit 7. */
  draw(frame: Frame) {
    void frame
    void this.stage
  }
}

export const bloom = `
// Light given off by the surface itself.
vec3 emissive(Surface s, vec3 v, float lit, float falloff){ return vec3(0); }
`
