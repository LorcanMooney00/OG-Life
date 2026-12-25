import type { Stone } from '../../lib/bricks/stones'
import '../../books/goals-brick.css'

const stud =
  'M13.75 10.4Q13.95 8.1 13.65 5.85Q16.3 6.05 19 5.7Q18.9 8 19.2 10.2'

/**
 * A toy brick from the front, drawn with the same pen as the lock and coloured
 * in. Done together, its right half is the other one's.
 */
export function Brick({ stone, halved }: { stone: Stone; halved: boolean }) {
  return (
    <svg
      className="pen-brick"
      data-stone={stone}
      data-halved={halved || undefined}
      width="24"
      height="24"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d="M5 10.4Q4.75 8 5.15 5.95Q7.6 5.55 10.3 5.9Q10.55 8 10.3 10.4" />
      <path d={stud} />
      <path d="M3.05 10.55Q5.2 10.05 8.1 10.3Q12.4 10.6 16.2 10.25Q19.2 10.05 21 10.4Q21.5 12.4 21.2 14.6Q20.9 17.6 21.35 20.4Q18.6 21 15.3 20.75Q10.9 20.45 7.6 20.85Q4.9 21.1 2.75 20.7Q3.15 18 2.85 15.4Q2.6 12.8 3.05 10.55Z" />
      <g>
        <path d={stud} />
        <path d="M12.15 10.45Q14.4 10.4 16.2 10.25Q19.2 10.05 21 10.4Q21.5 12.4 21.2 14.6Q20.9 17.6 21.35 20.4Q18.6 21 15.3 20.75Q13.6 20.6 11.95 20.65Q12.35 17.9 12.05 15.4Q11.8 12.9 12.15 10.45Z" />
      </g>
    </svg>
  )
}
