// Four strokes and one across, the way anyone counts on paper. Every other
// bundle is drawn a little differently, so a long day doesn't look stamped.
const bundles = [
  [
    'M4.7 4.4Q3.5 13 4.2 23.1',
    'M11.5 3Q12 12.6 10.8 22.4',
    'M18.3 4.7Q17.3 14 18.2 24',
    'M25.5 3.5Q25.4 12 24.3 22.7',
    'M1.3 19.3Q14 15 30 6.4',
  ],
  [
    'M4.1 3.4Q4.9 13 3.8 22.6',
    'M11.8 4.6Q10.6 14 11.2 23.8',
    'M18 3.2Q18.6 12 17.4 22.8',
    'M24.8 4.2Q24 13.6 25 23.4',
    'M1.6 20.4Q17 14.2 30.2 7.9',
  ],
]

export function Tally({
  done,
  total,
  label,
}: {
  done: number
  total: number
  label: string
}) {
  // A long day is counted in smaller strokes, so it still fits on one line.
  const size = total > 10 ? 1.06 : 1.24
  return (
    <div
      className="measure tally"
      role="progressbar"
      aria-label={label}
      aria-valuenow={done}
      aria-valuemax={total}
    >
      {Array.from({ length: Math.ceil(total / 5) }, (_, b) => {
        const strokes = bundles[b % 2].slice(0, total - b * 5)
        const width = strokes.length === 5 ? 32 : strokes.length * 7 + 2
        return (
          <svg
            key={b}
            width={width * size}
            height={27 * size}
            viewBox={`0 0 ${width} 27`}
            aria-hidden="true"
          >
            {strokes.map((d, i) => (
              <g key={i} data-inked={b * 5 + i < done || undefined}>
                <path d={d} />
                <path d={d} pathLength="1" />
              </g>
            ))}
          </svg>
        )
      })}
    </div>
  )
}

/** A loop drawn round a word or two. */
export function PenLoop() {
  return (
    <svg
      className="pen-loop"
      aria-hidden="true"
      viewBox="0 0 80 36"
      preserveAspectRatio="none"
    >
      <path
        d="M19 5.6Q42 .9 62 5Q79.4 9.2 77.8 19.4Q75.6 32 43 33.8Q7 34.9 2.8 20.6Q.6 7.6 27 3.8Q37 2.3 48 2.9"
        pathLength="1"
      />
    </svg>
  )
}

/** "1 of 4", and at last "All done" with a loop round it. */
export function Count({ done, total }: { done: number; total: number }) {
  const all = done === total
  return (
    <small
      className="count"
      data-done={all || undefined}
      data-full={total + ' of ' + total}
      aria-live="polite"
    >
      {all ? 'All done' : done + ' of ' + total}
      <PenLoop />
    </small>
  )
}
