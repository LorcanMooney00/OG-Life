/** Three strokes of the pen to hold a line by. */
export function IconGrip({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M4.2 7.3Q8.1 6.5 12 6.9Q16.2 7.4 19.6 6.6M4.6 12.2Q8.4 12.7 12.2 12.1Q16 11.6 20.1 12.2M4 17.4Q8.3 16.8 12 17.2Q15.8 17.6 19.3 16.9" />
    </svg>
  )
}

export function IconPencil() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M4.1 20.1Q4.5 17.6 5.4 15.3Q10.6 9.8 15.9 4.7Q17.2 3.6 18.6 4.8Q20.3 6.3 19.1 7.8Q14.2 13.4 8.9 18.4Q6.6 19.6 4.1 20.1M14.1 6.6Q15.9 8 17.3 9.7M5.6 15.4Q7.6 16.4 8.7 18.2" />
    </svg>
  )
}
