/* What is woven into the wallpaper, drawn in a page by damask.mjs. The tile is 200 wide and
400 high here, y goes down, and 0, 0 is the middle of the flower. Only the right half is
drawn by hand, the left one is its mirror image. */

const TURN = Math.PI / 180
/** How wide the ground shows between two leaves that lie over each other. */
const GAP = 3.4

/** A leaf with a pointed tip that bends to one side, from its stalk. 0 is up, 90 to the
 * right. */
function leaf([x, y], way, long, wide, bend = 0) {
  const path = new Path2D()
  path.moveTo(0, 0)
  path.bezierCurveTo(
    ...[-wide * 0.75, -long * 0.22],
    ...[-wide * 0.62 + bend * 0.25, -long * 0.68],
    ...[bend, -long],
  )
  path.bezierCurveTo(
    ...[wide * 0.62 + bend * 0.45, -long * 0.7],
    ...[wide * 0.75, -long * 0.22],
    ...[0, 0],
  )
  const placed = new Path2D()
  placed.addPath(path, new DOMMatrix().translate(x, y).rotate(way))
  return placed
}

const point = ([a, b, c, d], t) =>
  [0, 1].map((i) => {
    const s = 1 - t
    return (
      s * s * s * a[i] +
      3 * s * s * t * b[i] +
      3 * s * t * t * c[i] +
      t * t * t * d[i]
    )
  })
/** Which way a curve goes there, as for a leaf. */
function heading(curve, t) {
  const [a, b] = [point(curve, t - 0.01), point(curve, t + 0.01)]
  return Math.atan2(b[0] - a[0], a[1] - b[1]) / TURN
}

/** A stalk along a curve, as wide as `wide` says for how far along it is. */
function stalk(curve, wide) {
  const [left, right] = [[], []]
  for (let i = 0; i <= 40; i++) {
    const t = i / 40
    const [x, y] = point(curve, t)
    const way = heading(curve, t) * TURN
    const [dx, dy] = [Math.cos(way), Math.sin(way)].map(
      (n) => (n * wide(t)) / 2,
    )
    left.push([x - dx, y - dy])
    right.unshift([x + dx, y + dy])
  }
  const path = new Path2D()
  for (const [i, dot] of [...left, ...right].entries())
    i ? path.lineTo(...dot) : path.moveTo(...dot)
  path.closePath()
  return path
}

/** The same on the right and on the left. */
function both(pen, draw) {
  draw()
  pen.save()
  pen.scale(-1, 1)
  draw()
  pen.restore()
}
/** Takes away what is under it, and a little around it. */
function cut(pen, path, gap = GAP) {
  pen.save()
  pen.globalCompositeOperation = 'destination-out'
  pen.lineJoin = 'round'
  pen.lineWidth = 2 * gap
  pen.stroke(path)
  pen.fill(path)
  pen.restore()
}
/** Over what is there, with some of the ground around it. */
function lay(pen, path, gap) {
  cut(pen, path, gap)
  pen.fill(path)
}

/** The net: a branch that swings from the side of the flower up to its top. The flower above
 * and beside this one has the same branch at its foot. */
function net(pen) {
  const branch = [
    [100, 0],
    [100, -78],
    [0, -122],
    [0, -200],
  ]
  both(pen, () => {
    pen.fill(stalk(branch, () => 5))
    // Like laurel, in pairs. The first ones lie over the next.
    lay(pen, leaf(point(branch, 0.8), heading(branch, 0.84), 32, 13), 1.8)
    for (let i = 5; i >= 0; i--) {
      const t = 0.14 + 0.115 * i
      for (const side of [-1, 1]) {
        const way = heading(branch, t + 0.04) + side * 24
        lay(pen, leaf(point(branch, t), way, 33, 13, side * 5), 1.8)
      }
    }
  })
}

/** Where two branches meet: a palmette that stands there, a bud that hangs, and a clasp. */
function crown(pen) {
  both(pen, () => {
    lay(pen, leaf([2, -200], 62, 34, 13, 7), 2.8)
    lay(pen, leaf([1, -200], 30, 46, 16, 9), 2.8)
  })
  lay(pen, leaf([0, -200], 0, 58, 19), 2.8)
  lay(pen, leaf([0, -192], 180, 50, 20))
  const clasp = new Path2D()
  clasp.ellipse(0, -199, 13, 6, 0, 0, 2 * Math.PI)
  lay(pen, clasp, 2.8)
}

/** The stem, and long leaves that sweep out from it under the flower. */
function leaves(pen) {
  both(pen, () => {
    lay(pen, leaf([1, 126], 38, 52, 19, 11))
    lay(pen, leaf([1, 110], 32, 33, 14, 9), 2.8)
  })
  const stem = [
    [0, 142],
    [0, 120],
    [0, 90],
    [0, 60],
  ]
  lay(
    pen,
    stalk(stem, (t) => 9 - 3 * Math.sin(Math.PI * t)),
    2,
  )
}

/** Its petals are like a fan, the outer ones under the inner ones, with their tips turned
 * out. In the middle of it is a fruit with a flame inside. */
function flower(pen) {
  const foot = [0, 56]
  both(pen, () => {
    lay(pen, leaf(foot, 52, 78, 26, 15))
    lay(pen, leaf(foot, 30, 108, 34, 15))
    lay(pen, leaf(foot, 13, 140, 38, 9))
  })
  lay(pen, leaf(foot, 0, 170, 48))
  lay(pen, leaf([0, 58], 0, 112, 64), 4)
  cut(pen, leaf([0, 47], 0, 88, 45), 0)
  both(pen, () => lay(pen, leaf([0, 45], 14, 54, 18, 4), 2.6))
  lay(pen, leaf([0, 47], 0, 74, 19), 2.6)
  // Its calyx.
  both(pen, () => {
    lay(pen, leaf([0, 78], 52, 44, 16, 9))
    lay(pen, leaf([0, 80], 20, 42, 17, 6))
  })
  lay(pen, leaf([0, 82], 0, 40, 15))
}

/** All over the wall, one after the other. */
globalThis.layers = [net, crown, leaves, flower]
