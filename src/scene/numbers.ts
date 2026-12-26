type Block = Float32Array<ArrayBuffer> | Uint32Array<ArrayBuffer>

/** Room for so many at the least. */
const FIRST = 256

/**
 * Numbers that are added to, in one block of memory. When that is full they go on in one
 * twice as large. A plain list takes twice the space for each number and is copied far
 * more often, and with all that there is in the room that is a lot for a phone.
 */
export class Numbers<T extends Block> {
  block: T
  length = 0
  private make: (size: number) => T
  private last?: T

  constructor(make: (size: number) => T) {
    this.make = make
    this.block = make(0)
  }

  /** All that there are by now. Once more are added, this is without those. */
  get all(): T {
    if (this.last?.length !== this.length)
      this.last = this.block.subarray(0, this.length) as T
    return this.last!
  }

  /** Makes room for so many more. */
  expect(count: number) {
    const { block, length } = this
    const size = length + count
    if (size <= block.length) return
    this.block = this.make(Math.max(FIRST, 2 * block.length, size))
    this.block.set(block)
  }
  /** Adds so many, and says where in `block` they go. */
  more(count: number) {
    this.expect(count)
    const at = this.length
    this.length += count
    return at
  }
}
