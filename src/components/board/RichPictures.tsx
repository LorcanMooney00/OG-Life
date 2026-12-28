import { isRich, LIFT, STRONGER } from '../../scene/light/rich'

/** So many steps are as good as the curve. */
const STEPS = 16
const curve = Array.from({ length: STEPS + 1 }, (_, i) => {
  const c = i / STEPS
  return (c + LIFT * c * (1 - c)).toFixed(4)
}).join(' ')

/** Makes the pictures of the room as rich as the room is on this device, or the colours
 * would change once that is drawn. `still.css` asks for it. */
export function RichPictures() {
  if (!isRich) return null
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }}>
      <filter
        id="rich"
        {...{ x: 0, y: 0, width: 1, height: 1 }}
        colorInterpolationFilters="sRGB"
      >
        <feComponentTransfer>
          <feFuncR type="table" tableValues={curve} />
          <feFuncG type="table" tableValues={curve} />
          <feFuncB type="table" tableValues={curve} />
        </feComponentTransfer>
        <feColorMatrix type="saturate" values={String(STRONGER)} />
      </filter>
    </svg>
  )
}
