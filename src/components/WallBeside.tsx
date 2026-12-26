import './WallBeside.css'

/**
 * What is around the board while the reader turns to it: the wall that it hangs on,
 * and the floor. `wall` in the scene puts it all in its place and moves
 * it along with the shelves, and `roomPictures` draws what is on a canvas.
 */
export const WallBeside = () => (
  <div className="beside" aria-hidden="true">
    <div className="beside-room">
      <div className="beside-far">
        <canvas className="far-wall" />
        <canvas className="far-panel" />
        <canvas className="far-cast" />
        <div className="far-end">
          <div />
        </div>
      </div>
      <canvas className="beside-shade" />
      <canvas className="beside-floor" />
      <canvas className="beside-floor" />
      <canvas className="beside-floor" />
      <canvas className="beside-floor" />
    </div>
  </div>
)
