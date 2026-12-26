import './WallBeside.css'

const ends = ['left', 'right']

/**
 * What is around the board while the reader turns to it: the wall, the floor, and
 * the stand that carries it. `wall` in the scene puts it all in its place and moves
 * it along with the shelves, and `roomPictures` draws what is on a canvas.
 */
export const WallBeside = () => (
  <div className="beside" aria-hidden="true">
    <div className="beside-room">
      <div className="beside-far">
        <canvas className="far-wall" data-fades="" />
        <canvas className="far-panel" data-fades="" />
        <canvas className="far-cast" />
      </div>
      <canvas className="beside-shade" data-fades="" />
      <canvas className="beside-floor" />
      <canvas className="beside-floor" />
      <canvas className="beside-floor" />
      <canvas className="beside-floor" />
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
