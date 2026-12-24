import '../../books/goals-lock.css'

/** A padlock, drawn with the same pen as the icons. Its bow swings open. */
export function Lock({ open, size = 24 }: { open: boolean; size?: number }) {
  return (
    <svg
      className="pen-lock"
      data-open={open || undefined}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d="M4.85 9.93Q7.82 10.3 8.94 10.27Q10.07 10.23 11.11 10.03Q12.16 9.82 13.59 9.75Q15.02 9.67 16.43 9.84Q17.83 10 18.43 10.23L18.79 10.62Q19.18 12.76 19.22 13.98Q19.26 15.2 19 16.64Q18.75 18.08 18.86 20.74L18.71 21.07Q16.12 20.72 14.64 20.73Q13.17 20.74 12.07 20.94Q10.97 21.15 9.9 21.24Q8.84 21.33 7.39 21.18Q5.94 21.03 4.77 20.78Q5.14 18.3 5.21 17.25Q5.29 16.21 5.04 15.01Q4.79 13.81 4.78 12.39Q4.77 10.96 5.27 9.66" />
      <path
        className="lock-bow"
        d="M7.85 9.83Q7.72 7.17 8.35 5.79Q8.98 4.42 9.97 3.66Q10.96 2.91 11.94 3.09Q12.92 3.27 13.98 4.11Q15.05 4.94 15.68 5.99Q16.32 7.03 16.2 8.09Q16.07 9.14 15.66 9.68"
      />
      <path d="M12.12 15.32L12.3 17.28" />
    </svg>
  )
}
