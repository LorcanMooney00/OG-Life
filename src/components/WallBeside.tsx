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
      <div className="beside-far">
        <i className="far-wall" data-fades="" />
        <i className="far-panel" data-fades="" data-rises="" />
        <i className="far-skirting" />
        <i className="far-cast" data-rises="" />
      </div>
      <i className="beside-shade" data-fades="" />
      <i className="beside-floor" />
      <i className="beside-floor" />
      <i className="beside-floor" />
      <i className="beside-floor" />
      {ends.map((end) => (
        <div key={end} className="board-leg" data-end={end}>
          <i className="leg-cast" />
          <i className="leg-castor" data-back="" />
          <i className="leg-foot" />
          <i className="leg-post" />
          <i className="leg-castor" />
        </div>
      ))}
      <i className="board-bar" />
    </div>
  </div>
)
