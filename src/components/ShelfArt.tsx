// Adapted from Margin's OpeningShelf and tabFlip. The stage uses the same
// 390 x 800 coordinate space, including the projected edges above each spine.
import { memo, useId } from 'react'

import { bindings } from '../lib/bindings'
const SIDE = 0.2
const TOP = 0.045

const WOOD_GRAIN = Array.from({ length: 60 }, (_, i) => {
  const y = i * 14
  const bend = Math.sin(i * 0.6) * 11
  return `M0 ${y} q80 ${bend} 180 0 t220 1 m-400 3 q110 ${bend} 185 0 t220 1`
}).join(' ')

export const DeskWood = memo(function DeskWood() {
  const id = useId().replace(/:/g, '')
  return (
    <svg
      aria-hidden="true"
      className="shelf-art"
      viewBox="0 0 390 800"
      preserveAspectRatio="none"
    >
      <defs>
        <radialGradient id={id + 'pool'} cx="76%" cy="37%" r="91%">
          <stop offset="0" stopColor="#BF7D43" />
          <stop offset="0.34" stopColor="#89522D" />
          <stop offset="0.72" stopColor="#4A2A1D" />
          <stop offset="1" stopColor="#241617" />
        </radialGradient>
        <linearGradient id={id + 'beam'} x1="0%" y1="0%" x2="86%" y2="36%">
          <stop offset="0.27" stopColor="#FFAE5D" stopOpacity={0} />
          <stop offset="0.43" stopColor="#FFCB85" stopOpacity={0.11} />
          <stop offset="0.46" stopColor="#FFCA83" stopOpacity={0.03} />
          <stop offset="0.52" stopColor="#FFE6B1" stopOpacity={0.19} />
          <stop offset="0.71" stopColor="#FFBB6D" stopOpacity={0.055} />
          <stop offset="0.84" stopColor="#FFBB6D" stopOpacity={0} />
        </linearGradient>
      </defs>
      <rect width={390} height={800} fill={`url(#${id}pool)`} />
      <path d={WOOD_GRAIN} stroke="#1B100B" strokeOpacity={0.24} fill="none" />
      <path
        d="M0 168H390M0 437H390M0 689H390"
        stroke="#1F140E"
        strokeOpacity={0.55}
      />
      <path
        d="M0 169H390M0 438H390M0 690H390"
        stroke="#FFCA83"
        strokeOpacity={0.19}
      />
      <rect width={390} height={800} fill={`url(#${id}beam)`} />
    </svg>
  )
})

function ClothShade({ id }: { id: string }) {
  return (
    <linearGradient id={id} x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0" stopColor="#0F0804" stopOpacity={0.8} />
      <stop offset="0.055" stopColor="#1B100B" stopOpacity={0.32} />
      <stop offset="0.105" stopColor="#EBC49E" stopOpacity={0.18} />
      <stop offset="0.16" stopColor="#FFF3CA" stopOpacity={0.24} />
      <stop offset="0.24" stopColor="#FFECB8" stopOpacity={0.09} />
      <stop offset="0.4" stopColor="#FFE8BE" stopOpacity={0.02} />
      <stop offset="0.72" stopColor="#1F0E09" stopOpacity={0.08} />
      <stop offset="0.84" stopColor="#22160E" stopOpacity={0.25} />
      <stop offset="1" stopColor="#0F0804" stopOpacity={0.9} />
    </linearGradient>
  )
}

const PLANK_GRAIN = Array.from({ length: 31 }, (_, i) => {
  const y = 2 + i * 2.8
  const bend = Math.sin(i * 0.43) * 4
  return `M0 ${y} C68 ${y + bend} 119 ${y - 4} 170 ${y} S310 ${y + bend} 390 ${y - 1}`
}).join(' ')

const CLOTH_THREADS = Array.from(
  { length: 128 },
  (_, i) => `M2 ${i * 3.4}h64`,
).join(' ')

export const ShelfFrame = memo(function ShelfFrame() {
  const id = useId().replace(/:/g, '')
  return (
    <svg
      aria-hidden="true"
      className="shelf-art"
      viewBox="0 0 390 800"
      preserveAspectRatio="none"
    >
      <defs>
        <radialGradient id={id + 'back'} cx="64%" cy="47%" r="85%">
          <stop offset="0" stopColor="#573828" />
          <stop offset="0.69" stopColor="#291711" />
          <stop offset="1" stopColor="#100906" />
        </radialGradient>
        <linearGradient id={id + 'lip'} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0" stopColor="#D8A469" />
          <stop offset="0.06" stopColor="#996039" />
          <stop offset="0.14" stopColor="#6C3D21" />
          <stop offset="0.65" stopColor="#512B19" />
          <stop offset="0.8" stopColor="#412013" />
          <stop offset="0.87" stopColor="#885433" />
          <stop offset="1" stopColor="#25140E" />
        </linearGradient>
        <linearGradient id={id + 'shade'} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0" stopColor="#100704" stopOpacity={0.92} />
          <stop offset="0.34" stopColor="#100704" stopOpacity={0.48} />
          <stop offset="1" stopColor="#100704" stopOpacity={0} />
        </linearGradient>
        <linearGradient id={id + 'deck'} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0" stopColor="#21110A" />
          <stop offset="0.62" stopColor="#765035" />
          <stop offset="1" stopColor="#AA7243" />
        </linearGradient>
        <linearGradient id={id + 'light'} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0" stopColor="#1A0A03" stopOpacity={0.5} />
          <stop offset="0.32" stopColor="#F4B971" stopOpacity={0.1} />
          <stop offset="0.68" stopColor="#FFCF94" stopOpacity={0.04} />
          <stop offset="1" stopColor="#120905" stopOpacity={0.4} />
        </linearGradient>
      </defs>
      <rect width={390} height={540} fill={`url(#${id}back)`} />
      <g opacity={0.22} stroke="#100704">
        <path d="M66 90V529M204 90V529M343 90V529" strokeWidth={3} />
        <path d="M68 90V529M206 90V529M345 90V529" stroke="#916340" />
        <path
          transform="translate(390 93) rotate(90) scale(1.12 5)"
          d={PLANK_GRAIN}
          fill="none"
          strokeWidth={0.23}
        />
      </g>
      <rect width={390} height={70} fill="#68412A" />
      <rect y={68} width={390} height={25} fill={`url(#${id}lip)`} />
      <rect y={93} width={390} height={103} fill={`url(#${id}shade)`} />
      <rect y={528} width={390} height={54} fill={`url(#${id}deck)`} />
      <path
        d="M12 528L-35 582M142 528L128 582M273 528L295 582M375 528L419 582"
        stroke="#221108"
        strokeOpacity={0.5}
        fill="none"
      />
      <rect y={582} width={390} height={31} fill={`url(#${id}lip)`} />
      {[0, 526].map((y) => (
        <g key={y} transform={`translate(0 ${y})`}>
          <path
            d={PLANK_GRAIN}
            stroke="#2B1006"
            strokeOpacity={0.26}
            strokeWidth={0.9}
            fill="none"
          />
          <path
            d="M0 39Q83 35 123 38T289 39T390 36M24 49Q86 46 165 49T353 50"
            fill="none"
            stroke="#FFC98B"
            strokeOpacity={0.24}
          />
          <rect width={390} height={87} fill={`url(#${id}light)`} />
        </g>
      ))}
      <rect y={613} width={390} height={52} fill={`url(#${id}shade)`} />
    </svg>
  )
})

const PAPER_TOP = 'M7 5Q26 8 46 5V21H7Z'
const LEAF_EDGES = [
  8, 10.4, 12, 14.8, 16, 19, 20.3, 23.6, 25, 28.5, 30, 32, 35.4, 37, 39, 42.3,
  44,
]
  .map((x) => `M${x} ${5 + (6 * (x - 7) * (46 - x)) / (39 * 39)}V20`)
  .join(' ')

function ShelfEdges({
  width,
  height,
  cloth,
}: {
  width: number
  height: number
  cloth: string
}) {
  const id = useId().replace(/:/g, '')
  const side = width * SIDE
  const top = height * TOP
  return (
    <>
      <svg
        width={side * 1.2}
        height={height + top}
        y={-top}
        x={width - side * 0.2}
        viewBox="0 0 12 418"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id={id + 'board'} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0" stopColor="#0E0604" stopOpacity={0.88} />
            <stop offset="0.24" stopColor="#100906" stopOpacity={0.56} />
            <stop offset="0.39" stopColor="#F4BE81" stopOpacity={0.23} />
            <stop offset="0.52" stopColor="#21120E" stopOpacity={0.31} />
            <stop offset="1" stopColor="#0E0604" stopOpacity={0.75} />
          </linearGradient>
        </defs>
        <path d="M0 21L12 0V403L0 417Z" fill={cloth} />
        <path d="M0 21L12 0V403L0 417Z" fill={`url(#${id}board)`} />
        <path
          d="M6 20L11 10V397L6 403Z"
          fill="none"
          stroke="#E7B974"
          strokeOpacity={0.36}
          strokeWidth={0.8}
        />
        <path d="M3 19V410" stroke="#130905" strokeOpacity={0.8} />
      </svg>
      <svg
        width={width + side}
        height={(top * 4) / 3}
        y={-top}
        viewBox="0 0 60 24"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id={id + 'paper'} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0" stopColor="#49311F" />
            <stop offset="0.09" stopColor="#AE8B60" />
            <stop offset="0.25" stopColor="#EBD4A8" />
            <stop offset="0.68" stopColor="#F4E3BD" />
            <stop offset="0.88" stopColor="#CEAF81" />
            <stop offset="1" stopColor="#584129" />
          </linearGradient>
          <linearGradient id={id + 'gutter'} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0" stopColor="#382110" stopOpacity={0.33} />
            <stop offset="0.4" stopColor="#714628" stopOpacity={0} />
            <stop offset="0.7" stopColor="#422513" stopOpacity={0.26} />
            <stop offset="1" stopColor="#180D08" stopOpacity={0.96} />
          </linearGradient>
        </defs>
        <g transform="matrix(1 0 -0.55556 1 10 0)">
          {/* The left board's inner face is visible down to the recessed sheets. */}
          <path d="M4 0L7 5V21H4Z" fill={cloth} />
          <path d="M4 0L7 5V21H4Z" fill="#170D08" fillOpacity={0.62} />
          <path d={PAPER_TOP} fill={`url(#${id}paper)`} />
          <path
            d={LEAF_EDGES}
            stroke="#67472B"
            strokeOpacity={0.38}
            strokeWidth={0.55}
          />
          <path
            d="M13 6V19M21 6.6V19M31 6.6V19M38 6V19"
            stroke="#FFF5D6"
            strokeOpacity={0.7}
          />
          <path d={PAPER_TOP} fill={`url(#${id}gutter)`} />
          <path
            d="M7 5.3Q26 8.3 46 5.3"
            stroke="#FFEBC9"
            strokeOpacity={0.48}
            strokeWidth={0.6}
            fill="none"
          />
          <path
            d="M0 18V1Q0 0 1 0H4V20H0ZM46 20V0H49Q50 0 50 1V18Z"
            fill={cloth}
          />
          <path
            d="M0.7 18V0.6H3.5M46.5 18V0.6H49.5"
            stroke="#FFDBA8"
            strokeOpacity={0.65}
            fill="none"
          />
          <path d="M3.7 0V19M49.7 1V18" stroke="#1D0C06" strokeOpacity={0.7} />
        </g>
        {/* The rolled cloth lip overlaps the sewn headband nearest the viewer. */}
        <path d="M0 18Q25 13 50 18V24H0Z" fill={cloth} />
        <path
          d="M4 19Q25 13 46 19"
          stroke="#321C10"
          strokeWidth={3}
          fill="none"
        />
        <path
          d="M4 18Q25 12 46 18"
          stroke="#D3AC74"
          strokeDasharray="1.3 1.8"
          strokeWidth={1.4}
          fill="none"
        />
        <path
          d="M1 20Q25 15 49 20"
          stroke="#FFE0AA"
          strokeOpacity={0.5}
          fill="none"
        />
      </svg>
    </>
  )
}

export const ShelfSpine = memo(function ShelfSpine({
  index,
  label,
}: {
  index: number
  label: string
}) {
  const { w, h, cloth } = bindings[index]
  const width = Math.max(43, w)
  const height = h
  const id = useId().replace(/:/g, '')
  const gold = '#E5C28A'
  const center = w / 2
  const textWidth = h - 207
  const title = label.length > 21 ? label.slice(0, 20) + '…' : label
  const fontSize = Math.min(17, textWidth / (0.62 * title.length))
  const edges = <ShelfEdges width={width} height={height} cloth={cloth} />
  const shape = `M0 5Q0 0 ${center} 0T${w} 5V${h - 5}Q${w} ${h} ${center} ${h}T0 ${h - 5}Z`
  return (
    <svg
      className="spine-art"
      aria-hidden="true"
      viewBox={`0 0 ${width * (1 + SIDE)} ${height}`}
      preserveAspectRatio="none"
      overflow="visible"
    >
      {edges}
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${w} ${h}`}
        preserveAspectRatio="none"
      >
        <defs>
          <ClothShade id={id + 'cloth'} />
          <linearGradient id={id + 'rib'} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0" stopColor="#190B05" stopOpacity={0.7} />
            <stop offset="0.2" stopColor="#FFF2C4" stopOpacity={0.46} />
            <stop offset="0.5" stopColor="#E4A360" stopOpacity={0.09} />
            <stop offset="0.83" stopColor="#100804" stopOpacity={0.66} />
            <stop offset="1" stopColor="#130704" stopOpacity={0.16} />
          </linearGradient>
          <linearGradient id={id + 'wear'} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0" stopColor="#F4CB95" stopOpacity={0.28} />
            <stop offset="0.055" stopColor="#EFC794" stopOpacity={0.05} />
            <stop offset="0.64" stopColor="#27180D" stopOpacity={0} />
            <stop offset="0.96" stopColor="#160904" stopOpacity={0.2} />
            <stop offset="1" stopColor="#100604" stopOpacity={0.61} />
          </linearGradient>
        </defs>
        <path d={shape} fill={cloth} />
        <path
          d={CLOTH_THREADS}
          stroke="#FFE4C2"
          strokeOpacity={0.075}
          strokeWidth={0.65}
        />
        <rect
          x={5}
          y={9}
          width={w - 10}
          height={h - 18}
          rx={2}
          fill="none"
          stroke={gold}
          strokeOpacity={0.48}
        />
        <path
          d={`M3 7Q${center} 2 ${w - 3} 7M3 ${h - 6}Q${center} ${h - 2} ${w - 3} ${h - 6}`}
          fill="none"
          stroke={gold}
          strokeOpacity={0.66}
        />
        {[23, h - 48, h - 24].map((y) => (
          <g key={y} transform={`translate(0 ${y})`}>
            <path
              d={`M0 5Q${center} 1 ${w} 5V10Q${center} 6 0 10Z`}
              fill="#170A05"
              fillOpacity={0.43}
            />
            <path
              d={`M0 -4Q${center} -9 ${w} -4V7Q${center} 2 0 7Z`}
              fill={`url(#${id}rib)`}
            />
            <path
              d={`M1 -4Q${center} -9 ${w - 1} -4M1 6Q${center} 1 ${w - 1} 6`}
              stroke={gold}
              strokeOpacity={0.82}
              strokeWidth={1.2}
              fill="none"
            />
          </g>
        ))}
        {index % 2 === 0 ? (
          <g transform={`translate(${center} 87)`} stroke={gold} fill="none">
            <path d="M0-29Q-18-9 0 7Q18-9 0-29ZM0-16V40M0 24Q-12 21-12 11Q-2 12 0 24ZM0 32Q12 27 12 18Q2 20 0 32Z" />
          </g>
        ) : (
          <g transform={`translate(${center} 88)`}>
            <rect
              x={6 - center}
              y={-36}
              width={w - 12}
              height={72}
              rx={2}
              fill="#23130D"
              fillOpacity={0.54}
              stroke={gold}
              strokeOpacity={0.7}
            />
            <path
              d="M0-24V24M-7 0H7M0-14L7 0 0 14-7 0Z"
              stroke={gold}
              fill="none"
            />
            <path d="M0-5L3 0 0 5-3 0Z" fill={gold} />
          </g>
        )}
        <path d={shape} fill={`url(#${id}wear)`} />
        <path d={shape} fill={`url(#${id}cloth)`} />
        <text
          transform={`translate(${center - fontSize * 0.32} 146) rotate(90)`}
          fontSize={fontSize}
          fontFamily="Literata,Georgia,serif"
          fill="#FFE3AB"
        >
          {title}
        </text>
      </svg>
    </svg>
  )
})
