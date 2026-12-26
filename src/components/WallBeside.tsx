import './WallBeside.css'

const ends = ['left', 'right']

/**
 * What is around the board while the reader turns to it: the wall, the floor, and
 * the stand that carries it. `wall` in the scene puts it all in its place and moves
 * it along with the shelves.
 */
export const WallBeside = () => (
  <div className="beside" aria-hidden="true">
    <div className="beside-room">
      <i className="beside-floor" />
      <i className="beside-rail" />
      <i className="beside-skirting" />
      <i className="beside-shade" />
      <i className="board-cast" />
      {ends.map((end) => (
        <div key={end} className="board-leg" data-end={end}>
          <i className="leg-cast" />
          <i className="leg-post" />
          <i className="leg-knob" />
          <i className="leg-castor" data-back="" />
          <i className="leg-foot" />
          <i className="leg-tip" />
          <i className="leg-castor" />
        </div>
      ))}
      <i className="board-bar" />
    </div>
  </div>
)
