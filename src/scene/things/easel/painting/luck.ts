/** Chance, but the same every time for the same seed. */
export class Luck {
  private seed: number

  constructor(seed: number) {
    this.seed = seed
  }

  /** From 0 to 1. */
  chance() {
    this.seed = (this.seed * 16807) % 2147483647
    return this.seed / 2147483647
  }
  /** So much more or less than nothing. */
  about(much: number) {
    return (this.chance() * 2 - 1) * much
  }
  /** One of these. */
  one<T>(all: T[]) {
    return all[Math.floor(this.chance() * all.length)]
  }
}
