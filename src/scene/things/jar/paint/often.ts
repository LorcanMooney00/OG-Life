/** So many numbers from 0 to 1 that look like chance, and are the same ones every time. */
export const often = <T>(
  many: number,
  each: (n: (which: number) => number) => T,
): T[] =>
  Array.from({ length: many }, (_, i) =>
    each((which) => {
      const n = Math.sin((i + 1) * 12.9898 + which * 78.233) * 43758.5453
      return n - Math.floor(n)
    }),
  )
