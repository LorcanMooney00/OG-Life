import { Landscape } from './Landscape'
import './BookBinding.css'

// Margin's 390 × 800 hardback artwork. Stretch the seams with the board,
// keeping the engraved landscape and lettering at their original aspect.
const weave = Array.from({ length: 132 }, (_, i) => `M0 ${i * 6.1}H390`).join(
  ' ',
)
const ruling = Array.from(
  { length: 22 },
  (_, i) => `M20 ${90 + i * 32}H375`,
).join(' ')

export function Ruling() {
  return (
    <svg
      className="book-ruling"
      viewBox="0 0 390 800"
      preserveAspectRatio="none"
    >
      <path
        d={ruling}
        stroke="#817E72"
        strokeOpacity=".53"
        strokeWidth="1.25"
      />
      <path
        d="M51 34V775"
        stroke="#A55B43"
        strokeOpacity=".62"
        strokeWidth="1.35"
      />
    </svg>
  )
}

export function BookBinding({
  label,
  cloth,
}: {
  label: string
  cloth: string
}) {
  return (
    <>
      <div className="book-edges" aria-hidden="true">
        <div style={{ backgroundColor: cloth }} />
      </div>
      <div
        className="binding-layer"
        style={{ backgroundColor: cloth }}
        aria-hidden="true"
      >
        <div className="board-front">
          <svg
            viewBox="0 0 390 800"
            preserveAspectRatio="none"
            fill="none"
            stroke="currentColor"
          >
            <path
              d={weave}
              stroke="#FFE4C2"
              strokeOpacity=".075"
              strokeWidth="1.2"
            />
            <rect
              x="10%"
              y="1.7%"
              width="87%"
              height="96.6%"
              rx="7"
              stroke="#E2C79E"
              strokeOpacity=".48"
              strokeDasharray="4 5"
              strokeWidth="1.4"
            />
            <rect
              x="14%"
              y="4%"
              width="79%"
              height="92%"
              rx="3"
              strokeOpacity=".78"
              strokeWidth="1.6"
            />
            <rect
              x="15.3%"
              y="4.65%"
              width="76.4%"
              height="90.7%"
              strokeOpacity=".48"
            />
          </svg>
          <div className="board-stamp">
            OG Life
            <i />
            <span>{label}</span>
          </div>
          <Landscape />
          <div className="gilt-light" />
        </div>
        <div className="board-shade" />
      </div>
      <div
        className="binding-back"
        style={{ backgroundColor: cloth }}
        aria-hidden="true"
      >
        <div className="board-inside" />
        <div className="board-shade" />
      </div>
    </>
  )
}

export function DeskLamp() {
  return (
    <div className="desk-lamp" aria-hidden="true">
      {[
        [16, 22, 3, 46, 0.5],
        [72, 16, 2, 30, 0.45],
        [84, 38, 2.5, 54, 0.4],
        [30, 70, 2, 38, 0.35],
        [58, 80, 3, 62, 0.4],
        [8, 52, 2, 26, 0.3],
      ].map(([x, y, size, drift, opacity]) => (
        <i
          key={x}
          data-drift={drift}
          style={{
            left: x + '%',
            top: y + '%',
            width: size,
            height: size,
            opacity,
          }}
        />
      ))}
    </div>
  )
}
