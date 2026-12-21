// The foil landscape from Margin’s hardback, adapted for inline SVG.
const TREES = [
  [15, 134, 1.15],
  [27, 135, 0.72],
  [39, 137, 1.45],
  [53, 138, 0.9],
  [66, 140, 0.62],
  [79, 140, 0.48],
  [193, 139, 0.52],
  [205, 136, 0.94],
  [218, 134, 0.68],
  [231, 130, 1.28],
  [245, 129, 1.65],
]

/** A single foil impression, sized independently of the cover's aspect ratio. */
export function Landscape() {
  return (
    <svg
      className="engraving"
      aria-hidden="true"
      viewBox="0 0 260 180"
      fill="none"
    >
      <g
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.6}
      >
        <circle cx={156} cy={62} r={25} fill="currentColor" />
        <path d="M156 28V15 M138 32l-5-10 M174 32l6-11 M185 42l10-6 M191 57l14-2 M126 43l-10-6" />
        <path
          d="M10 105 53 73 67 83 105 45 150 94 185 66 247 109"
          strokeWidth={2.2}
        />
        <path d="m67 83-16 20 34-32 19-21-9 24 11-7 12 13-7-17 27 31 M52 76l-9 16 11-7 6 6 M185 69l-10 21 11-9 20 16-11-18" />
        <path d="M7 119Q48 98 77 103T129 113Q167 96 197 101T253 114 M53 128Q82 115 119 121T196 115 M12 134Q61 135 107 144 M249 127Q211 131 166 144" />
        <path d="M94 133h48m10 0h18m-57 7h30m-20 7h38m-62 6h32m5 5h14m-32 6h13" />
        <path
          d="M63 40q8-2 12 4 2-7 10-9 M81 22q6 0 8 4 3-5 8-5"
          strokeWidth={2.2}
        />
        {TREES.map(([x, y, scale]) => (
          <path
            key={x}
            transform={`translate(${x} ${y}) scale(${scale})`}
            d="M0 0V-33 M-4-23 0-31 4-23 M-6-17 0-26 6-17 M-8-10 0-21 8-10 M-9-4 0-15 9-4"
          />
        ))}
      </g>
    </svg>
  )
}
